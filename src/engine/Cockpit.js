import * as THREE from 'three';
import { createCarbonTexture, createHexShieldTexture } from './ProceduralTextures.js';
import { getFinishParams, sanitizeCustomization } from './CarCustomization.js';

/**
 * First-person motorsport cockpit for COCKPIT camera mode:
 * vented carbon-fiber hood, tubular roll-cage A-pillars, Alcantara/carbon
 * flat-bottom racing steering wheel, digital motorsport cluster, Holo-Shield wrap,
 * Phase-Shift wireframe mode, and boost/warp peripheral speed-lines.
 */
export class Cockpit {
  constructor(scene) {
    this.scene = scene;

    this.rig = new THREE.Group();
    this.scene.add(this.rig);

    this.steeringWheel = null;
    this.holoShieldMesh = null;
    this.holoShieldMat = null;
    this.shieldFlashTimer = 0;
    this.glassMat = null;
    this.phaseMaterials = [];
    this._isPhased = false;

    this.speedLinesGroup = null;
    this.speedLines = [];
    this.speedLineAlpha = 0;
    this.boostLineMat = null;
    this.warpLineMat = null;

    this.hudCanvas = null;
    this.hudCtx = null;
    this.hudTexture = null;
    this._hudFrameCounter = 0;
    this.fenderPaintMat = null;

    this.carbonTex = createCarbonTexture();
    this._localEye = new THREE.Vector3(0, 1.30, 0.22);
    this._worldEye = new THREE.Vector3();
    this._pitchQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.05, 0, 0));

    this._buildExteriorHood();
    this._buildRollCageAndWindshield();
    this._buildDashboardAndHUD();
    this._buildRacingWheel();
    this._buildHoloShield();
    this._buildSpeedLines();
  }

  _buildExteriorHood() {
    const carbonMat = new THREE.MeshPhysicalMaterial({
      map: this.carbonTex,
      color: '#22262e',
      roughness: 0.48,
      metalness: 0.25,
      clearcoat: 0.35
    });
    const fenderPaintMat = new THREE.MeshPhysicalMaterial({
      color: '#c81d32',
      roughness: 0.22,
      metalness: 0.55,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08
    });
    this.fenderPaintMat = fenderPaintMat;
    const ventMat = new THREE.MeshStandardMaterial({ color: '#111317', roughness: 0.7 });
    this.phaseMaterials.push(carbonMat, fenderPaintMat);

    // Sculpted vented carbon hood visible beyond the windshield
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.1, 1.62), carbonMat);
    hood.position.set(0, 0.66, -1.52);
    hood.rotation.x = 0.12;
    this.rig.add(hood);

    // Glossy painted widebody fender shoulders flanking the carbon hood
    for (const sx of [-0.84, 0.84]) {
      const fender = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 1.56), fenderPaintMat);
      fender.position.set(sx, 0.67, -1.5);
      fender.rotation.x = 0.11;
      this.rig.add(fender);
    }

    // Hood heat-extractor louver vents
    for (let i = 0; i < 3; i++) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.02, 0.09), ventMat);
      louver.position.set(0, 0.73 - i * 0.025, -1.16 - i * 0.22);
      louver.rotation.x = 0.24;
      this.rig.add(louver);
    }
  }

  _buildRollCageAndWindshield() {
    const cageMat = new THREE.MeshStandardMaterial({
      color: '#dc2626',
      roughness: 0.35,
      metalness: 0.5
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#121419',
      roughness: 0.65,
      metalness: 0.3
    });
    this.phaseMaterials.push(cageMat, trimMat);

    // Tubular roll-cage A-pillars & exterior A-pillars
    const pillarGeo = new THREE.BoxGeometry(0.06, 0.96, 0.075);
    const tubeGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.92, 10);
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(pillarGeo, trimMat);
      pillar.position.set(side * 0.85, 1.28, -0.38);
      pillar.rotation.x = -0.58;
      pillar.rotation.z = side * 0.14;
      this.rig.add(pillar);

      const cageTube = new THREE.Mesh(tubeGeo, cageMat);
      cageTube.position.set(side * 0.78, 1.28, -0.32);
      cageTube.rotation.x = -0.58;
      cageTube.rotation.z = side * 0.14;
      this.rig.add(cageTube);
    }

    // Upper roll-cage header crossbar & visor strip
    const header = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.08, 0.14), trimMat);
    header.position.set(0, 1.68, -0.14);
    this.rig.add(header);

    const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.5, 10), cageMat);
    topTube.rotation.z = Math.PI / 2;
    topTube.position.set(0, 1.62, -0.11);
    this.rig.add(topTube);

    const glassMat = new THREE.MeshBasicMaterial({
      color: '#b8cde0',
      transparent: true,
      opacity: 0.04,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.glassMat = glassMat;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.68, 0.86), glassMat);
    glass.position.set(0, 1.23, -0.39);
    glass.rotation.x = -0.58;
    this.rig.add(glass);
  }

  _buildDashboardAndHUD() {
    const alcantaraMat = new THREE.MeshStandardMaterial({
      color: '#17191f',
      roughness: 0.9,
      metalness: 0.05
    });
    const carbonMat = new THREE.MeshPhysicalMaterial({
      map: this.carbonTex,
      color: '#22262e',
      roughness: 0.45,
      metalness: 0.25
    });
    this.phaseMaterials.push(alcantaraMat, carbonMat);

    // Flocked Alcantara dash cowl + carbon center trim
    const dashBase = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.24, 0.52), alcantaraMat);
    dashBase.position.set(0, 0.68, -0.58);
    this.rig.add(dashBase);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.032, 0.22), carbonMat);
    visor.position.set(0, 0.985, -0.58);
    visor.rotation.x = 0.12;
    this.rig.add(visor);

    const dashAccent = new THREE.Mesh(
      new THREE.BoxGeometry(1.66, 0.012, 0.02),
      new THREE.MeshBasicMaterial({ color: '#f59e0b' })
    );
    dashAccent.position.set(0, 0.80, -0.33);
    this.rig.add(dashAccent);

    // Digital motorsport dash screen
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    this.hudCanvas = canvas;
    this.hudCtx = canvas.getContext('2d');

    this.hudTexture = new THREE.CanvasTexture(canvas);
    this.hudTexture.colorSpace = THREE.SRGBColorSpace;
    this.hudTexture.minFilter = THREE.LinearFilter;

    const screenMat = new THREE.MeshBasicMaterial({
      map: this.hudTexture,
      transparent: true,
      opacity: 0.97
    });
    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.21), screenMat);
    screenMesh.position.set(0, 0.885, -0.55);
    screenMesh.rotation.x = -0.24;
    this.rig.add(screenMesh);
  }

  _buildRacingWheel() {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(0, 0.695, -0.35);
    wheelGroup.rotation.x = -0.34;

    const alcantaraRimMat = new THREE.MeshStandardMaterial({
      color: '#1a1c22',
      roughness: 0.92,
      metalness: 0.04
    });
    const carbonSpokeMat = new THREE.MeshStandardMaterial({
      map: this.carbonTex,
      color: '#262a33',
      roughness: 0.4,
      metalness: 0.45
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: '#e11d48',
      roughness: 0.5
    });
    this.phaseMaterials.push(alcantaraRimMat, carbonSpokeMat);

    // Alcantara racing rim
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.02, 12, 36), alcantaraRimMat);
    wheelGroup.add(rim);

    // Red 12-o'clock motorsport centering stripe
    const topMarker = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.044, 0.044), stripeMat);
    topMarker.position.set(0, 0.155, 0);
    wheelGroup.add(topMarker);

    // Brushed carbon 3-spoke layout
    const leftSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.024, 0.018), carbonSpokeMat);
    leftSpoke.position.set(-0.075, -0.015, 0);
    leftSpoke.rotation.z = 0.16;
    wheelGroup.add(leftSpoke);

    const rightSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.024, 0.018), carbonSpokeMat);
    rightSpoke.position.set(0.075, -0.015, 0);
    rightSpoke.rotation.z = -0.16;
    wheelGroup.add(rightSpoke);

    const bottomSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.13, 0.018), carbonSpokeMat);
    bottomSpoke.position.set(0, -0.075, 0);
    wheelGroup.add(bottomSpoke);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 0.032, 18), carbonSpokeMat);
    hub.rotation.x = Math.PI / 2;
    wheelGroup.add(hub);

    const hornRing = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.004, 8, 24), stripeMat);
    hornRing.position.z = 0.018;
    wheelGroup.add(hornRing);

    this.steeringWheel = wheelGroup;
    this.rig.add(wheelGroup);
  }

  _buildHoloShield() {
    this.holoShieldTex = createHexShieldTexture();
    this.holoShieldMat = new THREE.MeshBasicMaterial({
      map: this.holoShieldTex,
      color: '#00ff88',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    const shieldGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.84, 24, 1, true, -Math.PI * 0.34, Math.PI * 0.68);
    this.holoShieldMesh = new THREE.Mesh(shieldGeo, this.holoShieldMat);
    this.holoShieldMesh.position.set(0, 1.22, 0.28);
    this.holoShieldMesh.rotation.y = Math.PI;
    this.holoShieldMesh.rotation.x = -0.45;
    this.holoShieldMesh.visible = false;
    this.rig.add(this.holoShieldMesh);
  }

  _buildSpeedLines() {
    this.speedLinesGroup = new THREE.Group();
    this.speedLinesGroup.visible = false;
    this.rig.add(this.speedLinesGroup);

    this.boostLineMat = new THREE.MeshBasicMaterial({
      color: '#ffd280',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.warpLineMat = new THREE.MeshBasicMaterial({
      color: '#00f0ff',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const lineGeo = new THREE.BoxGeometry(0.011, 0.011, 0.9);
    const count = 34;

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.04;
      const radialSpread = 0.04 + (i % 4) * 0.045;
      const rx = 0.66 + radialSpread;
      const ry = 0.34 + radialSpread * 0.65;

      const x = Math.cos(angle) * rx;
      const y = 1.22 + Math.sin(angle) * ry;
      const z = -3.6 + ((i * 0.53) % 3.8);

      const isAlt = i % 3 === 0;
      const mesh = new THREE.Mesh(lineGeo, isAlt ? this.warpLineMat : this.boostLineMat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = -x * 0.14;
      mesh.rotation.x = (y - 1.22) * 0.14;

      this.speedLinesGroup.add(mesh);
      this.speedLines.push({
        mesh,
        speed: 14 + (i % 5) * 3.2
      });
    }
  }

  _updateSpeedLines(dt, isBoosting, isWarping) {
    const targetAlpha = isWarping ? 0.9 : isBoosting ? 0.62 : 0;
    this.speedLineAlpha += (targetAlpha - this.speedLineAlpha) * Math.min(1, dt * 10);

    if (this.speedLineAlpha < 0.015) {
      this.speedLinesGroup.visible = false;
      return;
    }

    this.speedLinesGroup.visible = true;
    const speedMult = isWarping ? 1.85 : 1.15;
    const zScale = isWarping ? 1.65 : 1.0;

    this.boostLineMat.color.set(isWarping ? '#88ffff' : '#ffd280');
    this.warpLineMat.color.set(isWarping ? '#00f0ff' : '#ff6b2b');
    this.boostLineMat.opacity = this.speedLineAlpha;
    this.warpLineMat.opacity = this.speedLineAlpha * 0.85;

    for (const line of this.speedLines) {
      line.mesh.scale.z = zScale;
      line.mesh.position.z += line.speed * speedMult * dt;
      if (line.mesh.position.z > 0.35) {
        line.mesh.position.z = -3.7;
      }
    }
  }

  applyCustomization(rawConfig) {
    if (!this.fenderPaintMat) return;
    const config = sanitizeCustomization(rawConfig);
    const finish = getFinishParams(config.finish);
    this.fenderPaintMat.color.set(config.paintColor);
    this.fenderPaintMat.metalness = finish.metalness;
    this.fenderPaintMat.roughness = finish.roughness;
    this.fenderPaintMat.clearcoat = finish.clearcoat;
    this.fenderPaintMat.clearcoatRoughness = finish.clearcoatRoughness;
  }

  setVisible(visible) {
    this.rig.visible = visible;
  }

  triggerShieldFlash() {
    this.shieldFlashTimer = 0.45;
  }

  /**
   * Positions the shared scene camera at the cockpit driver's eye point.
   */
  applyCamera(camera) {
    this.rig.updateMatrixWorld(true);
    this._worldEye.copy(this._localEye).applyMatrix4(this.rig.matrixWorld);
    camera.position.copy(this._worldEye);
    camera.quaternion.copy(this.rig.quaternion).multiply(this._pitchQuat);
  }

  _drawDiegeticHUD(physics) {
    const ctx = this.hudCtx;
    const w = this.hudCanvas.width;
    const h = this.hudCanvas.height;

    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(12, 14, 18, 0.94)';
    ctx.fillRect(0, 0, w, h);

    const accent = physics.phaseTimer > 0
      ? '#b44cff'
      : physics.magnetTimer > 0
        ? '#ff7b00'
        : physics.warpTimer > 0
          ? '#00f0ff'
          : physics.chronoTimer > 0
            ? '#ffd000'
            : physics.isBoosting
              ? '#ff4d2e'
              : '#f59e0b';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(3, 3, w - 6, h - 6);

    // Top RPM shift-light bar
    const segments = 16;
    const segW = (w - 40) / segments;
    const lit = Math.round(physics.rpmNorm * segments);
    for (let i = 0; i < segments; i++) {
      ctx.fillStyle =
        i < lit
          ? i >= 13
            ? '#ef4444'
            : i >= 9
              ? '#f59e0b'
              : '#22c55e'
          : 'rgba(255,255,255,0.08)';
      ctx.fillRect(20 + i * segW, 10, segW - 3, 8);
    }

    // Left: Nitro & Shield & Status
    ctx.fillStyle = '#9ca3af';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('NITRO BOOST', 18, 36);

    const barX = 18;
    const barY = 44;
    const barW = 144;
    const barH = 14;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(barX, barY, barW, barH);
    const fillW = (Math.max(0, Math.min(100, physics.nitro)) / 100) * barW;
    ctx.fillStyle = physics.isBoosting ? '#ff4d2e' : '#f59e0b';
    ctx.fillRect(barX, barY, fillW, barH);

    ctx.fillStyle = physics.hasShield ? 'rgba(0, 255, 136, 0.22)' : 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(18, 72, 144, 28);
    ctx.strokeStyle = physics.hasShield ? '#00ff88' : 'rgba(156, 163, 175, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(18, 72, 144, 28);
    ctx.fillStyle = physics.hasShield ? '#00ff88' : '#6b7280';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(physics.hasShield ? 'SHIELD: ACTIVE' : 'SHIELD: OFFLINE', 28, 90);

    let effectLabel = 'TOUGE NOMINAL';
    let effectColor = '#9ca3af';
    if (physics.warpTimer > 0) {
      effectLabel = `WARP ${physics.warpTimer.toFixed(1)}s`;
      effectColor = '#00f0ff';
    } else if (physics.phaseTimer > 0) {
      effectLabel = `PHASE ${physics.phaseTimer.toFixed(1)}s`;
      effectColor = '#b44cff';
    } else if (physics.magnetTimer > 0) {
      effectLabel = `MAGNET ${physics.magnetTimer.toFixed(1)}s`;
      effectColor = '#ff7b00';
    } else if (physics.chronoTimer > 0) {
      effectLabel = `CHRONO ${physics.chronoTimer.toFixed(1)}s`;
      effectColor = '#ffd000';
    } else if (physics.isAirborne) {
      effectLabel = 'ANTI-GRAV AIR';
      effectColor = '#ff00aa';
    } else if (physics.graceTimer > 0) {
      effectLabel = `GRACE ${physics.graceTimer.toFixed(1)}s`;
      effectColor = '#00ff88';
    }
    ctx.fillStyle = effectColor;
    ctx.font = 'bold 12px monospace';
    ctx.fillText(effectLabel, 18, 128);

    // Center: Speedometer, Gear, & Drift Angle
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px monospace';
    ctx.fillText(`${physics.getSpeedKmh()}`, w / 2 - 22, 80);

    ctx.fillStyle = accent;
    ctx.font = 'bold 13px monospace';
    ctx.fillText('KM/H', w / 2 - 22, 100);

    // Gear Box
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(w / 2 + 34, 40, 44, 54);
    ctx.strokeStyle = accent;
    ctx.strokeRect(w / 2 + 34, 40, 44, 54);
    ctx.fillStyle = '#9ca3af';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('GEAR', w / 2 + 56, 54);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(`${physics.gear}`, w / 2 + 56, 84);

    const driftDeg = Math.abs(Math.round((physics.driftAngle * 180) / Math.PI));
    ctx.fillStyle = driftDeg >= 5 ? '#f59e0b' : '#6b7280';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`DRIFT ${driftDeg}°`, w / 2, 130);

    // Right: Distance, Score & Gadget Slot
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9ca3af';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('DIST', w - 102, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(`${Math.floor(physics.distance)}m`, w - 18, 36);

    ctx.fillStyle = '#9ca3af';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('SCORE', w - 102, 58);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(`${Math.floor(physics.score)}`, w - 18, 58);

    const hasEMP = physics.storedGadget === 'emp';
    ctx.fillStyle = hasEMP ? 'rgba(59, 130, 255, 0.25)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(w - 162, 72, 144, 56);
    ctx.strokeStyle = hasEMP ? '#3b82ff' : 'rgba(156, 163, 175, 0.3)';
    ctx.strokeRect(w - 162, 72, 144, 56);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#9ca3af';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('GADGET SLOT', w - 90, 90);
    ctx.fillStyle = hasEMP ? '#70b5ff' : '#6b7280';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(hasEMP ? 'EMP [SPACE]' : 'EMPTY', w - 90, 114);

    ctx.textAlign = 'left';
    this.hudTexture.needsUpdate = true;
  }

  _updatePhaseCloak(phaseTimer) {
    const isPhased = phaseTimer > 0;
    if (isPhased !== this._isPhased) {
      this._isPhased = isPhased;
      for (const mat of this.phaseMaterials) {
        mat.wireframe = isPhased;
        mat.transparent = isPhased;
        mat.opacity = isPhased ? 0.42 : 1.0;
        mat.emissive.set(isPhased ? '#a855f7' : '#000000');
        mat.emissiveIntensity = isPhased ? 0.78 : 0;
        mat.needsUpdate = true;
      }
      if (this.glassMat) {
        this.glassMat.color.set(isPhased ? '#c084fc' : '#b8cde0');
        this.glassMat.opacity = isPhased ? 0.14 : 0.04;
      }
    }

    if (isPhased) {
      const pulseFreq = phaseTimer < 0.85 ? 0.024 : 0.009;
      const pulse = 0.36 + Math.sin(performance.now() * pulseFreq) * 0.12;
      for (const mat of this.phaseMaterials) {
        mat.opacity = pulse;
      }
    }
  }

  update(dt, physics) {
    this.rig.position.set(
      physics.x + physics.shakeX,
      physics.y + physics.bobOffset + physics.shakeY,
      0
    );
    this.rig.rotation.set(physics.pitch * 0.65, physics.driftAngle * 0.55, physics.roll);

    if (this.steeringWheel) {
      this.steeringWheel.rotation.z = -physics.steerVisual * 0.85;
    }

    if (this.shieldFlashTimer > 0) {
      this.shieldFlashTimer = Math.max(0, this.shieldFlashTimer - dt);
      this.holoShieldMesh.visible = true;
      this.holoShieldMat.color.set('#ffffff');
      this.holoShieldMat.opacity = (this.shieldFlashTimer / 0.45) * 0.85;
    } else if (physics.hasShield) {
      this.holoShieldMesh.visible = true;
      this.holoShieldMat.color.set('#00ff88');
      this.holoShieldMat.opacity = 0.24 + Math.sin(performance.now() * 0.006) * 0.08;
      this.holoShieldTex.offset.y = (this.holoShieldTex.offset.y + dt * 0.18) % 1;
    } else {
      this.holoShieldMesh.visible = false;
    }

    this._updateSpeedLines(dt, physics.isBoosting, physics.warpTimer > 0);
    this._updatePhaseCloak(physics.phaseTimer);

    if (this.rig.visible) {
      this._hudFrameCounter++;
      if (this._hudFrameCounter % 2 === 0) {
        this._drawDiegeticHUD(physics);
      }
    }
  }
}
