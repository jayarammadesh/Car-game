import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CarPhysics } from './CarPhysics.js';
import { DriftCarModel } from './DriftCarModel.js';
import { Cockpit } from './Cockpit.js';
import { DriftVFX } from './DriftVFX.js';
import { Highway } from './Highway.js';
import { TrafficManager } from './TrafficManager.js';
import { GadgetManager } from '../gadgets/GadgetManager.js';
import { RivalManager } from './RivalManager.js';
import {
  GRID_SLOTS,
  RaceManager,
  evaluatePerfectLaunch,
  saveRaceResult
} from './RaceManager.js';
import {
  loadCustomization,
  randomizeCustomization,
  resetCustomization,
  saveCustomization
} from './CarCustomization.js';
import { getTrackTheme, loadExtras, saveExtras } from './AtmosphereConfig.js';

export const CAMERA_MODES = ['CHASE', 'HOOD', 'COCKPIT'];

const GARAGE_CAMERA_PRESETS = {
  paint: { angle: 2.52, radius: 5.05, height: 1.46, lookY: 0.44, lookZ: -0.05, fov: 50 },
  finish: { angle: 2.35, radius: 4.85, height: 1.42, lookY: 0.44, lookZ: -0.05, fov: 50 },
  rims: { angle: 1.74, radius: 3.85, height: 0.88, lookY: 0.34, lookZ: 0.15, fov: 46 },
  spoiler: { angle: 0.52, radius: 4.25, height: 1.36, lookY: 0.66, lookZ: 0.85, fov: 48 },
  underglow: { angle: 2.25, radius: 4.85, height: 1.05, lookY: 0.25, lookZ: 0.0, fov: 50 }
};

function shortestAngleDelta(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/**
 * Main 3D game orchestrator coordinating golden-hour rendering, RoomEnvironment
 * reflections, 3-mode Drift Legends 2 camera system, physics, drift VFX, traffic,
 * and spatial road gadgets.
 */
export class GameEngine {
  constructor(container, sound, ui) {
    this.container = container;
    this.sound = sound;
    this.ui = ui;

    this.state = 'MENU';
    this.gameMode = 'ENDLESS';
    this.cameraModeIndex = 0; // Default: CHASE
    this.showroomAngle = 0.55;
    this.chaseCamX = 1.75;
    this.raceFinishTimer = 0;
    this.raceFinishAngle = 0.45;
    this.raceLaunchBoostTimer = 0;
    this.lastRaceSaveInfo = null;

    this.garageTab = 'paint';
    this.garageOrbit = { ...GARAGE_CAMERA_PRESETS.paint };
    this.garageAngle = GARAGE_CAMERA_PRESETS.paint.angle;
    this.garageTargetAngle = this.garageAngle;
    this.garageIdleTimer = 0;
    this.garageDragging = false;
    this.garageLastPointerX = 0;

    this.keys = new Set();
    this.touchKeys = new Set();
    this.touchActive = false;
    this.baseBloom = 0.32;
    this.lastTime = 0;
    this.rafId = null;

    this._tmpVec = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._hoodPitch = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.04, 0, 0));

    this._initRendererAndScene();

    this.physics = new CarPhysics();
    this.highway = new Highway(this.scene);
    this.carModel = new DriftCarModel(this.scene);
    this.cockpit = new Cockpit(this.scene);
    this.driftVFX = new DriftVFX(this.scene);
    this.traffic = new TrafficManager(this.scene);
    this.gadgets = new GadgetManager(this.scene);
    this.rivals = new RivalManager(this.scene);
    this.race = new RaceManager();

    this.customization = loadCustomization();
    this.extras = loadExtras();
    this._applyCustomizationToModels();
    this._applyExtrasToScene();

    this._bindEvents();
    this._syncCameraVisibility();
    this.ui.setCameraLabel(this.getCameraMode());
    this.ui.setGameMode(this.gameMode);
    this.ui.setTrackTheme(this.extras.trackTheme);
    this.ui.syncGarageUI(this.customization, this.garageTab, this.extras);
    this.ui.showState('MENU');
    this._startLoop();
  }

  getCameraMode() {
    return CAMERA_MODES[this.cameraModeIndex];
  }

  _initRendererAndScene() {
    this.scene = new THREE.Scene();

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(64, w / h, 0.1, 360);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.container.appendChild(this.renderer.domElement);

    // Procedural studio/environment reflections for clearcoat paint & chrome rims
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmrem.dispose();

    // Golden-hour hemisphere sky/ground bounce + low-angle directional sun
    this.hemiLight = new THREE.HemisphereLight('#9ac4f0', '#4a3525', 1.15);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#ffbe78', 2.6);
    this.sunLight.position.set(-22, 16, -24);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 90;
    this.sunLight.shadow.camera.left = -24;
    this.sunLight.shadow.camera.right = 24;
    this.sunLight.shadow.camera.top = 24;
    this.sunLight.shadow.camera.bottom = -24;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight('#ffe4c4', 0.65);
    this.fillLight.position.set(16, 10, 20);
    this.scene.add(this.fillLight);

    // Calibrated bloom for golden-hour highlights (lights, backfire, gadget cores)
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(w, h);

    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.32, 0.35, 0.82);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._onResize());

    window.addEventListener('keydown', (e) => {
      const code = e.code;

      if (code === 'Space' || code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight') {
        e.preventDefault();
      }

      if (e.repeat) return;
      this.keys.add(code);

      if (code === 'KeyM') {
        const muted = this.sound.toggleMute();
        this.ui.setMuteLabel(muted);
        return;
      }

      if (code === 'KeyC' && (this.state === 'PLAYING' || this.state === 'PAUSED' || this.state === 'COUNTDOWN')) {
        this.cycleCameraMode();
        return;
      }

      if (this.state === 'MENU' && (code === 'Enter' || code === 'Space')) {
        this.startNewRun();
        return;
      }

      if (this.state === 'MENU' && code === 'KeyG') {
        this.enterGarage();
        return;
      }

      if (this.state === 'GARAGE' && code === 'Escape') {
        this.exitGarageToMenu();
        return;
      }

      if ((this.state === 'GAME_OVER' || this.state === 'RACE_RESULTS') && (code === 'Enter' || code === 'KeyR')) {
        this.startNewRun();
        return;
      }

      if (code === 'KeyP') {
        if (this.state === 'PLAYING' || this.state === 'PAUSED') {
          this.togglePause();
        }
        return;
      }

      if (this.state === 'PAUSED' && code === 'KeyR') {
        this.startNewRun();
        return;
      }

      if (this.state === 'PLAYING' && code === 'Space') {
        this._fireEMP();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.touchKeys.clear();
      this.garageDragging = false;
      if (this.state === 'PLAYING') {
        this.togglePause();
      }
    });

    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'GARAGE') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.garageDragging = true;
      this.garageLastPointerX = e.clientX;
      this.garageIdleTimer = 0;
      canvas.setPointerCapture?.(e.pointerId);
      canvas.style.cursor = 'grabbing';
    });

    canvas.addEventListener('pointermove', (e) => {
      if (this.state !== 'GARAGE' || !this.garageDragging) return;
      const dx = e.clientX - this.garageLastPointerX;
      this.garageLastPointerX = e.clientX;
      this.garageTargetAngle -= dx * 0.0085;
      this.garageIdleTimer = 0;
    });

    const stopOrbitDrag = (e) => {
      if (!this.garageDragging) return;
      this.garageDragging = false;
      if (e?.pointerId !== undefined) {
        canvas.releasePointerCapture?.(e.pointerId);
      }
      canvas.style.cursor = this.state === 'GARAGE' ? 'grab' : '';
    };

    canvas.addEventListener('pointerup', stopOrbitDrag);
    canvas.addEventListener('pointercancel', stopOrbitDrag);
  }

  _onResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }

  _syncCameraVisibility() {
    if (this.state === 'MENU' || this.state === 'GARAGE' || this.state === 'RACE_FINISH' || this.state === 'RACE_RESULTS') {
      this.carModel.setVisible(true);
      this.cockpit.setVisible(false);
      return;
    }

    const mode = this.getCameraMode();
    this.carModel.setVisible(mode !== 'COCKPIT');
    this.cockpit.setVisible(mode === 'COCKPIT');
  }

  setGameMode(mode) {
    if (mode !== 'ENDLESS' && mode !== 'RACE') return;
    this.gameMode = mode;
    this.sound.init();
    this.sound.playGarageClick();
    this.ui.setGameMode(mode);
  }

  setTrackTheme(themeId) {
    this.sound.init();
    this.extras = saveExtras({ ...this.extras, trackTheme: themeId });
    this._applyExtrasToScene();
    this.sound.playGarageWhoosh();
    this.ui.setTrackTheme(this.extras.trackTheme);
    this.ui.syncGarageUI(this.customization, this.garageTab, this.extras);
    this.ui.showToast(`ATMOSPHERE: ${getTrackTheme(this.extras.trackTheme).name}`, '#00f0ff');
  }

  setTouchKey(code, down) {
    this.touchActive = true;
    if (down) {
      this.touchKeys.add(code);
    } else {
      this.touchKeys.delete(code);
    }
  }

  exitToMenu() {
    this.sound.setEngineActive(false);
    this.sound.updateSlipstream(false, 0);
    this.rivals.setVisible(false);
    this.highway.setRaceMode(false);
    this.traffic.reset();
    this.gadgets.reset();
    this.driftVFX.reset();
    this.physics.reset();
    this.state = 'MENU';
    this._syncCameraVisibility();
    this.ui.showState('MENU');
  }

  _applyCustomizationToModels() {
    this.carModel.applyCustomization(this.customization);
    this.cockpit.applyCustomization(this.customization);
  }

  _applyExtrasToScene() {
    const theme = this.highway.applyTheme(this.extras.trackTheme);
    this.hemiLight.color.set(theme.hemiSky);
    this.hemiLight.groundColor.set(theme.hemiGround);
    this.hemiLight.intensity = theme.hemiIntensity;
    this.sunLight.color.set(theme.dirColor);
    this.sunLight.intensity = theme.dirIntensity;
    this.fillLight.color.set(theme.fillColor);
    this.fillLight.intensity = theme.fillIntensity;
    this.baseBloom = theme.bloomBase;
    this.bloomPass.strength = theme.bloomBase;
    this.carModel.setHeadlightOpacity(theme.headlightOpacity);
    this.carModel.applyUnderglow(this.extras.underglow);
  }

  enterGarage() {
    this.sound.init();
    this.sound.setEngineActive(false);
    this.sound.updateSlipstream(false, 0);
    this.rivals.setVisible(false);
    this.highway.setRaceMode(false);
    this.sound.playGarageClick();
    this.state = 'GARAGE';
    this.garageDragging = false;
    this.garageIdleTimer = 0;
    const preset = GARAGE_CAMERA_PRESETS[this.garageTab] ?? GARAGE_CAMERA_PRESETS.paint;
    this.garageOrbit = { ...preset };
    this.garageAngle = this.showroomAngle;
    this.garageTargetAngle = this.garageAngle + shortestAngleDelta(this.garageAngle, preset.angle);
    this.renderer.domElement.style.cursor = 'grab';
    this._syncCameraVisibility();
    this.ui.setGameMode(this.gameMode);
    this.ui.syncGarageUI(this.customization, this.garageTab, this.extras);
    this.ui.showState('GARAGE');
  }

  exitGarageToMenu() {
    this.sound.init();
    this.sound.playGarageClick();
    this.state = 'MENU';
    this.garageDragging = false;
    this.showroomAngle = this.garageAngle;
    this.renderer.domElement.style.cursor = '';
    this._syncCameraVisibility();
    this.ui.showState('MENU');
  }

  setGarageTab(tab) {
    const preset = GARAGE_CAMERA_PRESETS[tab];
    if (!preset) return;
    this.sound.init();
    this.sound.playGarageClick();
    this.garageTab = tab;
    this.garageIdleTimer = 0;
    this.garageTargetAngle = this.garageAngle + shortestAngleDelta(this.garageAngle, preset.angle);
    this.ui.syncGarageUI(this.customization, this.garageTab, this.extras);
  }

  updateCustomization(partial, feedback = 'click') {
    this.sound.init();
    this.customization = saveCustomization({ ...this.customization, ...partial });
    this._applyCustomizationToModels();
    this.ui.syncGarageUI(this.customization, this.garageTab, this.extras);
    if (feedback === 'whoosh') {
      this.sound.playGarageWhoosh();
    } else if (feedback === 'click') {
      this.sound.playGarageClick();
    }
  }

  updateExtras(partial, feedback = 'click') {
    this.sound.init();
    this.extras = saveExtras({ ...this.extras, ...partial });
    this._applyExtrasToScene();
    this.ui.setTrackTheme(this.extras.trackTheme);
    this.ui.syncGarageUI(this.customization, this.garageTab, this.extras);
    if (feedback === 'whoosh') {
      this.sound.playGarageWhoosh();
    } else if (feedback === 'click') {
      this.sound.playGarageClick();
    }
  }

  randomizeGarage() {
    this.sound.init();
    this.customization = saveCustomization(randomizeCustomization());
    this._applyCustomizationToModels();
    this.ui.syncGarageUI(this.customization, this.garageTab, this.extras);
    this.sound.playGarageWhoosh();
    this.ui.showToast('RANDOMIZED SPEC APPLIED', '#f59e0b');
  }

  resetGarage() {
    this.sound.init();
    this.customization = resetCustomization();
    this.extras = saveExtras({ ...this.extras, underglow: 'cyan' });
    this._applyCustomizationToModels();
    this._applyExtrasToScene();
    this.ui.syncGarageUI(this.customization, this.garageTab, this.extras);
    this.sound.playGarageWhoosh();
    this.ui.showToast('FACTORY SPEC RESTORED', '#f59e0b');
  }

  cycleCameraMode() {
    this.cameraModeIndex = (this.cameraModeIndex + 1) % CAMERA_MODES.length;
    const mode = this.getCameraMode();
    this._syncCameraVisibility();
    this.ui.setCameraLabel(mode);
    this.ui.showToast(`CAMERA: ${mode}`, '#f59e0b');
  }

  startNewRun() {
    this.sound.init();
    this.physics.reset();
    this.traffic.reset();
    this.gadgets.reset();
    this.driftVFX.reset();
    this.keys.clear();
    this.touchKeys.clear();
    this.garageDragging = false;
    this.renderer.domElement.style.cursor = '';
    this.raceLaunchBoostTimer = 0;
    this.lastRaceSaveInfo = null;
    this.sound.updateSlipstream(false, 0);

    if (this.gameMode === 'RACE') {
      this.race.reset();
      this.physics.x = GRID_SLOTS[5].x;
      this.physics.speed = 0;
      this.physics.gear = 1;
      this.physics.rpmNorm = 0.18;
      this.chaseCamX = this.physics.x;

      this.rivals.resetForRace();
      this.highway.setRaceMode(true);
      this.highway.setStartLights(3);
      this.highway.updateRaceLandmarks(0);

      this.state = 'COUNTDOWN';
      this._syncCameraVisibility();
      this._updateCarVisuals(0.016);
      this._updateActiveCamera(0.016);
      this.sound.setEngineActive(true);
      this.sound.playCountdownBeep(false);
      this.ui.showState('COUNTDOWN', null, this.getCameraMode());
      this.ui.updateCountdown(3, 0);
      return;
    }

    this.rivals.setVisible(false);
    this.highway.setRaceMode(false);
    this.chaseCamX = this.physics.x;

    this.state = 'PLAYING';
    this._syncCameraVisibility();
    this._updateCarVisuals(0.016);
    this.sound.setEngineActive(true);
    this.ui.showState('PLAYING', { mode: 'ENDLESS' }, this.getCameraMode());
    this.ui.showToast('TOUGE RUN — FULL THROTTLE', '#f59e0b');
  }

  togglePause() {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      this.sound.setEngineActive(false);
      this.sound.updateSlipstream(false, 0);
      this.ui.showState('PAUSED');
    } else if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.sound.init();
      this.sound.setEngineActive(true);
      this.ui.showState('PLAYING', { mode: this.gameMode }, this.getCameraMode());
    }
  }

  _fireEMP() {
    if (!this.physics.consumeEMP()) return;
    this.gadgets.triggerEMPShockwave(this.physics.x);
    const cleared = this.traffic.blastRadius(this.physics.x, 110);
    const rivalsHit = this.gameMode === 'RACE' ? this.rivals.applyEMPBlast(this.physics.distance, 110) : 0;
    this.sound.playEMPBlast();

    const parts = [];
    if (cleared > 0) parts.push(`${cleared} TRAFFIC CLEARED`);
    if (rivalsHit > 0) parts.push(`${rivalsHit} RIVAL${rivalsHit > 1 ? 'S' : ''} SHOCKED`);
    this.ui.showToast(parts.length > 0 ? `EMP BLAST — ${parts.join(' · ')}` : 'EMP SHOCKWAVE DEPLOYED', '#3b82ff');
  }

  _applyGadgetPickup(gadget) {
    this.ui.showToast(gadget.toast, gadget.color);

    switch (gadget.id) {
      case 'warp':
        this.physics.activateWarp();
        this.traffic.blastRadius(this.physics.x, 65);
        this.sound.playWarpChime();
        break;
      case 'ramp':
        this.physics.launchAntiGrav();
        this.sound.playRampLaunch();
        break;
      case 'chrono':
        this.physics.activateChronoSlow();
        this.sound.playChronoSlow();
        break;
      case 'shield':
        this.physics.activateShield();
        this.sound.playShieldEngage();
        break;
      case 'emp':
        this.physics.storeEMP();
        this.sound.playWarpChime();
        break;
      case 'phase':
        this.physics.activatePhaseShift();
        this.sound.playPhaseShift();
        break;
      case 'magnet':
        this.physics.activateMagnetRail(this.traffic.findCleanestLane(this.physics.x));
        this.sound.playMagnetSnap();
        break;
    }
  }

  _readInput() {
    const has = (c) => this.keys.has(c) || this.touchKeys.has(c);
    const brake = has('KeyS') || has('ArrowDown');
    const accel = has('KeyW') || has('ArrowUp') || (this.touchActive && !brake);
    return {
      accel,
      brake,
      left: has('KeyA') || has('ArrowLeft'),
      right: has('KeyD') || has('ArrowRight'),
      boost: has('ShiftLeft') || has('ShiftRight')
    };
  }

  _triggerCrash() {
    this.state = 'GAME_OVER';
    this.physics.addShake(1.0);
    this.sound.playCrashThud();
    this.sound.setEngineActive(false);
    this.sound.updateSlipstream(false, 0);

    this.ui.showState('GAME_OVER', {
      distance: this.physics.distance,
      score: this.physics.score,
      topSpeed: this.physics.topSpeedReached,
      nearMisses: this.physics.nearMissCount,
      bestCombo: this.physics.bestCombo
    });
  }

  _triggerRaceFinish() {
    this.state = 'RACE_FINISH';
    this.raceFinishTimer = 1.85;
    this.raceFinishAngle = 0.55;
    this.sound.updateSlipstream(false, 0);

    const results = this.race.results;
    this.lastRaceSaveInfo = saveRaceResult({
      finishTime: results.finishTime,
      bestLap: results.bestLap,
      rank: results.rank
    });

    this.sound.playFinishFanfare(results.rank <= 3);
    this._syncCameraVisibility();
    this.ui.showState('RACE_FINISH', null, this.getCameraMode());
    this.ui.showToast('CHECKERED FLAG!', '#ffd000');
  }

  _updateCarVisuals(dt) {
    this.carModel.update({
      dt,
      x: this.physics.x,
      y: this.physics.y,
      bobOffset: this.physics.bobOffset,
      speed: this.physics.speed,
      steerAngle: this.physics.steerAngle,
      pitch: this.physics.pitch,
      roll: this.physics.roll,
      yawAngle: this.physics.driftAngle,
      isBraking: this.physics.isBraking,
      isBoosting: this.physics.isBoosting,
      gearShiftFlash: this.physics.gearShiftFlash,
      phaseTimer: this.physics.phaseTimer,
      hasShield: this.physics.hasShield
    });

    this.cockpit.update(dt, this.physics);
  }

  _updateActiveCamera(dt) {
    const mode = this.getCameraMode();
    const baseFov = mode === 'COCKPIT' ? 74 : mode === 'HOOD' ? 72 : 64;
    const targetFov = baseFov + this.physics.fovOffset * (mode === 'CHASE' ? 0.72 : 1.0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    if (mode === 'CHASE') {
      // Dynamic drift chase camera swings laterally to showcase rear-quarter slide
      const desiredX = this.physics.x - this.physics.driftAngle * 3.1;
      this.chaseCamX += (desiredX - this.chaseCamX) * Math.min(1, dt * 7.5);
      const boostPullback = this.physics.isBoosting ? 0.55 : this.physics.warpTimer > 0 ? 0.9 : 0;

      this.camera.position.set(
        this.chaseCamX + this.physics.shakeX * 1.3,
        this.physics.y + 2.08 + this.physics.shakeY * 1.3,
        5.55 + boostPullback
      );
      this.camera.lookAt(
        this.physics.x - this.physics.driftAngle * 1.4,
        this.physics.y + 0.92,
        -11.0
      );
      this.camera.rotateZ(this.physics.roll * 0.45);
    } else if (mode === 'HOOD') {
      // Low bonnet view right above the windshield cowl looking over vented carbon hood
      this.carModel.root.updateMatrixWorld(true);
      this._tmpVec.set(this.physics.shakeX * 0.6, 1.18 + this.physics.bobOffset + this.physics.shakeY * 0.6, -0.34);
      this._tmpVec.applyMatrix4(this.carModel.root.matrixWorld);
      this.camera.position.copy(this._tmpVec);
      this._tmpQuat.copy(this.carModel.root.quaternion).multiply(this._hoodPitch);
      this.camera.quaternion.copy(this._tmpQuat);
    } else {
      this.cockpit.applyCamera(this.camera);
    }
  }

  _updateCountdown(dt) {
    const input = this._readInput();
    const throttleHeld = input.accel || input.boost;
    const { stageChanged, stage, go, revLevel } = this.race.updateCountdown(dt, throttleHeld);

    this.physics.rpmNorm = 0.16 + revLevel * 0.84;
    this.physics.bobOffset = throttleHeld ? Math.sin(performance.now() * 0.055) * 0.006 * revLevel : 0;
    this.sound.updateEngine(18 + revLevel * 58, false, 1.0);

    if (stageChanged) {
      this.highway.setStartLights(stage);
      this.sound.playCountdownBeep(go);
    }

    this.ui.updateCountdown(stage, revLevel);
    this._updateCarVisuals(dt);
    this._updateActiveCamera(dt);

    if (go) {
      const launch = evaluatePerfectLaunch(revLevel, throttleHeld);
      this.physics.speed = 26 + launch.speedBonus;
      this.raceLaunchBoostTimer = launch.boostDuration;
      if (launch.success) {
        this.physics.gearShiftFlash = 0.35;
        this.sound.playPerfectLaunch();
        this.ui.showToast('PERFECT LAUNCH! +NITRO BURST', '#00ff88');
      } else {
        this.ui.showToast('LIGHTS OUT — GO!', '#f59e0b');
      }

      this.rivals.launchFromGrid();
      this.state = 'PLAYING';
      this._syncCameraVisibility();
      this.ui.showState('PLAYING', { mode: 'RACE' }, this.getCameraMode());
    }
  }

  _updatePlaying(dt) {
    const input = this._readInput();
    const magnetLaneX = this.physics.magnetTimer > 0
      ? this.traffic.findCleanestLane(this.physics.x)
      : null;

    if (this.raceLaunchBoostTimer > 0) {
      this.raceLaunchBoostTimer = Math.max(0, this.raceLaunchBoostTimer - dt);
      this.physics.speed = Math.min(82, this.physics.speed + 24 * dt);
    }

    const { landed, worldDt, upshifted, bankedDrift } = this.physics.update(dt, input, magnetLaneX);

    if (landed) {
      this.sound.playLandingThump();
    }
    if (upshifted) {
      this.sound.playShiftPop();
    }
    if (bankedDrift >= 60) {
      this.sound.playDriftBank();
      this.ui.showToast(`CLEAN DRIFT +${bankedDrift}`, '#ffd000');
    }

    const driftAudio = !this.physics.isAirborne
      ? Math.max(0, (Math.abs(this.physics.driftAngle) - 0.11) * 3.0)
      : 0;
    this.sound.updateDrift(driftAudio);

    const isRace = this.gameMode === 'RACE';
    const slipstream = isRace
      ? this.rivals.computeSlipstream(this.physics.x, this.physics.y, this.physics.distance)
      : { active: false, strength: 0, targetName: null };

    if (slipstream.active) {
      this.physics.speed = Math.min(96, this.physics.speed + 15 * slipstream.strength * dt);
      this.physics.nitro = Math.min(100, this.physics.nitro + 14 * slipstream.strength * dt);
    }
    this.sound.updateSlipstream(slipstream.active, slipstream.strength);

    this.sound.updateEngine(
      this.physics.speed,
      this.physics.isBoosting || this.raceLaunchBoostTimer > 0,
      this.physics.getTimeScale()
    );

    this.highway.update(this.physics.speed * worldDt, this.physics.chronoTimer > 0);
    if (isRace) {
      this.highway.updateRaceLandmarks(this.physics.distance);
    }
    this.traffic.update(worldDt, this.physics.speed, this.physics.distance);
    if (isRace) {
      this.rivals.update(
        worldDt,
        dt,
        this.physics.distance,
        this.traffic.pool,
        this.race.raceTime,
        performance.now() * 0.001
      );
    }
    this.driftVFX.update(dt, worldDt, this.physics, this.camera, slipstream.active);

    const pickedGadget = this.gadgets.update(dt, worldDt, this.physics.speed, this.physics);
    if (pickedGadget) {
      this._applyGadgetPickup(pickedGadget);
    }

    const nearMisses = this.traffic.findNearMisses(this.physics.x, this.physics.y);
    if (nearMisses.length > 0) {
      const nm = this.physics.registerNearMiss(nearMisses.length);
      this.sound.playNearMiss(nm.combo);
      this.driftVFX.emitSparks((this.physics.x + nearMisses[0].x) * 0.5, 0.55, 0, 10, '#00f0ff');
      this.ui.showToast(`NEAR MISS x${nm.combo} +${nm.points}`, '#00f0ff');
    }

    if (this.physics.warpTimer <= 0 && this.physics.graceTimer <= 0 && this.physics.phaseTimer <= 0) {
      if (isRace) {
        const hitRival = this.rivals.resolvePlayerCollision(this.physics, this.physics.distance);
        if (hitRival) {
          if (this.physics.hasShield) {
            this.physics.hasShield = false;
            this.physics.graceTimer = 0.65;
            this.physics.addShake(0.45);
            this.carModel.triggerShieldFlash();
            this.cockpit.triggerShieldFlash();
            this.rivals.applyBumpToRival(hitRival.rival, hitRival.pushDir);
            this.sound.playShieldBreak();
            this.ui.showToast('HOLO-SHIELD ABSORBED BUMP!', '#00ff88');
          } else {
            this.physics.vx += hitRival.pushDir * 14;
            this.physics.speed = Math.max(24, this.physics.speed * 0.78);
            this.physics.graceTimer = 0.55;
            this.physics.resetDriftChain();
            this.physics.addShake(0.45);
            this.rivals.applyBumpToRival(hitRival.rival, hitRival.pushDir);
            this.driftVFX.emitSparks(hitRival.contactX, 0.55, hitRival.contactZ, 16);
            this.sound.playCarBump();
          }
        }
      }

      const hitObstacle = this.traffic.findCollision(this.physics.x, this.physics.y);
      if (hitObstacle) {
        if (this.physics.hasShield) {
          this.physics.hasShield = false;
          this.physics.graceTimer = 0.65;
          this.physics.addShake(0.55);
          this.carModel.triggerShieldFlash();
          this.cockpit.triggerShieldFlash();
          this.traffic.blastSingle(hitObstacle, this.physics.x);
          this.sound.playShieldBreak();
          this.ui.showToast('HOLO-SHIELD ABSORBED IMPACT!', '#00ff88');
        } else if (isRace) {
          this.traffic.blastSingle(hitObstacle, this.physics.x);
          const pushDir = this.physics.x >= hitObstacle.x ? 1 : -1;
          this.physics.vx += pushDir * 12;
          this.physics.speed = Math.max(22, this.physics.speed * 0.68);
          this.physics.graceTimer = 0.85;
          this.physics.resetDriftChain();
          this.physics.addShake(0.6);
          this.driftVFX.emitSparks((this.physics.x + hitObstacle.x) * 0.5, 0.65, hitObstacle.z * 0.5, 20);
          this.sound.playCarBump();
          this.ui.showToast('TRAFFIC IMPACT — RECOVERING!', '#ff7b00');
        } else {
          this._triggerCrash();
        }
      }
    }

    if (isRace && this.state === 'PLAYING') {
      const prevRank = this.race.playerRank;
      const raceEvt = this.race.update(dt, this.physics.distance, this.rivals.rivals);
      this.ui.updateRaceHUD(this.race, this.physics.distance, this.rivals.rivals, slipstream.active);

      if (this.race.playerRank < prevRank && !raceEvt.raceFinished) {
        this.sound.playOvertake();
        this.ui.showToast(`OVERTAKE! P${this.race.playerRank}`, '#00ff88');
      }

      if (raceEvt.lapCompleted && !raceEvt.raceFinished) {
        this.sound.playLapChime(raceEvt.isFinalLap);
        this.ui.showToast(
          raceEvt.isFinalLap ? 'FINAL LAP — 3 / 3!' : `LAP ${this.race.currentLap} / 3`,
          raceEvt.isFinalLap ? '#e11d48' : '#00f0ff'
        );
      }

      if (raceEvt.raceFinished) {
        this._triggerRaceFinish();
      }
    }

    this._updateCarVisuals(dt);
    if (this.state === 'PLAYING') {
      this._updateActiveCamera(dt);
      this.ui.updateTelemetry(this.physics, this.getCameraMode());
    }

    const targetBloom = this.physics.warpTimer > 0 ? this.baseBloom + 0.26 : this.physics.isBoosting ? this.baseBloom + 0.14 : this.baseBloom;
    this.bloomPass.strength += (targetBloom - this.bloomPass.strength) * Math.min(1, dt * 8);
  }

  _updateRaceFinish(dt) {
    const slowDt = dt * 0.35;
    this.raceFinishTimer -= dt;
    this.raceFinishAngle += dt * 0.55;

    this.physics.distance += this.physics.speed * slowDt;
    this.highway.update(this.physics.speed * slowDt, false);
    this.highway.updateRaceLandmarks(this.physics.distance);
    this.traffic.update(slowDt, this.physics.speed, this.physics.distance);
    this.rivals.update(slowDt, dt, this.physics.distance, this.traffic.pool, this.race.raceTime, performance.now() * 0.001);
    this.driftVFX.update(slowDt, slowDt, this.physics, this.camera, false);

    this.carModel.update({
      dt: slowDt,
      x: this.physics.x,
      y: 0,
      bobOffset: Math.sin(performance.now() * 0.01) * 0.004,
      speed: this.physics.speed,
      steerAngle: 0,
      pitch: 0,
      roll: 0,
      yawAngle: this.physics.driftAngle * 0.5,
      isBraking: false,
      isBoosting: false,
      gearShiftFlash: 0,
      phaseTimer: 0,
      hasShield: false
    });

    this.camera.fov = 52;
    this.camera.updateProjectionMatrix();
    const radius = 5.4;
    this.camera.position.set(
      this.physics.x + Math.sin(this.raceFinishAngle) * radius,
      1.7,
      Math.cos(this.raceFinishAngle) * radius
    );
    this.camera.lookAt(this.physics.x, 0.72, 0);

    if (this.raceFinishTimer <= 0) {
      this.state = 'RACE_RESULTS';
      this.sound.setEngineActive(false);
      this.ui.showState('RACE_RESULTS', {
        raceResults: this.race.results,
        saveInfo: this.lastRaceSaveInfo
      });
    }
  }

  _updateMenuShowroom(dt) {
    // 360-degree sunset showroom orbit around the JDM drift coupe
    this.showroomAngle += dt * 0.34;
    this.highway.update(12 * dt, false);
    this.carModel.update({
      dt,
      x: this.physics.x,
      y: 0,
      bobOffset: Math.sin(this.showroomAngle * 4) * 0.006,
      speed: 12,
      steerAngle: -0.22,
      pitch: 0,
      roll: 0,
      yawAngle: 0,
      isBraking: false,
      isBoosting: false,
      gearShiftFlash: 0,
      phaseTimer: 0,
      hasShield: false
    });

    const radius = 5.35;
    this.camera.fov = 52;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(
      this.physics.x + Math.sin(this.showroomAngle) * radius,
      1.62,
      Math.cos(this.showroomAngle) * radius
    );
    this.camera.lookAt(this.physics.x, 0.72, 0);
  }

  _updateGarageShowroom(dt) {
    if (!this.garageDragging) {
      this.garageIdleTimer += dt;
      if (this.garageIdleTimer >= 3.0) {
        this.garageTargetAngle += dt * 0.22;
      }
    }

    const angleLerp = Math.min(1, dt * 8.0);
    this.garageAngle += (this.garageTargetAngle - this.garageAngle) * angleLerp;

    const target = GARAGE_CAMERA_PRESETS[this.garageTab] ?? GARAGE_CAMERA_PRESETS.paint;
    const camLerp = Math.min(1, dt * 6.0);
    this.garageOrbit.radius += (target.radius - this.garageOrbit.radius) * camLerp;
    this.garageOrbit.height += (target.height - this.garageOrbit.height) * camLerp;
    this.garageOrbit.lookY += (target.lookY - this.garageOrbit.lookY) * camLerp;
    this.garageOrbit.lookZ += (target.lookZ - this.garageOrbit.lookZ) * camLerp;
    this.garageOrbit.fov += (target.fov - this.garageOrbit.fov) * camLerp;

    this.highway.update(0, false);
    this.carModel.update({
      dt,
      x: this.physics.x,
      y: 0,
      bobOffset: Math.sin(performance.now() * 0.002) * 0.002,
      speed: 0,
      steerAngle: -0.28,
      pitch: 0,
      roll: 0,
      yawAngle: 0,
      isBraking: false,
      isBoosting: false,
      gearShiftFlash: 0,
      phaseTimer: 0,
      hasShield: false
    });

    if (Math.abs(this.camera.fov - this.garageOrbit.fov) > 0.05) {
      this.camera.fov = this.garageOrbit.fov;
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.set(
      this.physics.x + Math.sin(this.garageAngle) * this.garageOrbit.radius,
      this.garageOrbit.height,
      Math.cos(this.garageAngle) * this.garageOrbit.radius
    );
    this.camera.lookAt(this.physics.x, this.garageOrbit.lookY, this.garageOrbit.lookZ);
  }

  _startLoop() {
    const tick = (now) => {
      this.rafId = requestAnimationFrame(tick);
      if (!this.lastTime) this.lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      if (this.state === 'COUNTDOWN') {
        this._updateCountdown(dt);
      } else if (this.state === 'PLAYING') {
        this._updatePlaying(dt);
      } else if (this.state === 'RACE_FINISH') {
        this._updateRaceFinish(dt);
      } else if (this.state === 'MENU') {
        this._updateMenuShowroom(dt);
      } else if (this.state === 'GARAGE') {
        this._updateGarageShowroom(dt);
      }

      this.composer.render();
    };

    this.rafId = requestAnimationFrame(tick);
  }
}
