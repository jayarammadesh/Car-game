import * as THREE from 'three';
import { createRadialGlowTexture } from './ProceduralTextures.js';

const SMOKE_POOL_SIZE = 72;
const SKID_POOL_SIZE = 140;
const SPARK_POOL_SIZE = 32;
const SLIP_POOL_SIZE = 20;

/**
 * Pooled procedural Tire Smoke particles and fading asphalt Skidmarks
 * emitted behind the rear wheels during drifts, braking slides, and boost launches.
 */
export class DriftVFX {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.smokePool = [];
    this.skidPool = [];
    this.sparkPool = [];
    this.slipPool = [];
    this.smokeCursor = 0;
    this.skidCursor = 0;
    this.sparkCursor = 0;
    this.slipCursor = 0;
    this.emitAccum = 0;
    this.skidAccum = 0;
    this.slipAccum = 0;

    this._initSmokePool();
    this._initSkidPool();
    this._initSparkPool();
    this._initSlipPool();
  }

  _initSmokePool() {
    const smokeTex = createRadialGlowTexture('rgba(235, 232, 228, 0.72)', 'rgba(220, 215, 210, 0)');
    const geo = new THREE.PlaneGeometry(1, 1);

    for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: smokeTex,
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.group.add(mesh);

      this.smokePool.push({
        active: false,
        mesh,
        mat,
        age: 0,
        life: 0.65,
        vx: 0,
        vy: 0,
        vz: 0,
        startScale: 0.55,
        endScale: 2.3
      });
    }
  }

  _initSkidPool() {
    const geo = new THREE.PlaneGeometry(0.24, 1.45);
    const baseMat = new THREE.MeshBasicMaterial({
      color: '#0e1014',
      transparent: true,
      opacity: 0.52,
      depthWrite: false
    });

    for (let i = 0; i < SKID_POOL_SIZE; i++) {
      const mat = baseMat.clone();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.group.add(mesh);

      this.skidPool.push({
        active: false,
        mesh,
        mat,
        z: 0,
        age: 0,
        life: 2.8
      });
    }
  }

  _initSparkPool() {
    const geo = new THREE.BoxGeometry(0.06, 0.06, 0.28);
    const baseMat = new THREE.MeshBasicMaterial({
      color: '#ffbe3d',
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    for (let i = 0; i < SPARK_POOL_SIZE; i++) {
      const mat = baseMat.clone();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.group.add(mesh);

      this.sparkPool.push({
        active: false,
        mesh,
        mat,
        age: 0,
        life: 0.38,
        vx: 0,
        vy: 0,
        vz: 0
      });
    }
  }

  _initSlipPool() {
    const geo = new THREE.BoxGeometry(0.035, 0.035, 2.2);
    const baseMat = new THREE.MeshBasicMaterial({
      color: '#bfe8ff',
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    for (let i = 0; i < SLIP_POOL_SIZE; i++) {
      const mat = baseMat.clone();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.group.add(mesh);

      this.slipPool.push({
        active: false,
        mesh,
        mat,
        age: 0,
        life: 0.34,
        speed: 38
      });
    }
  }

  reset() {
    this.emitAccum = 0;
    this.skidAccum = 0;
    this.slipAccum = 0;
    for (const p of this.smokePool) {
      p.active = false;
      p.mesh.visible = false;
    }
    for (const s of this.skidPool) {
      s.active = false;
      s.mesh.visible = false;
    }
    for (const sp of this.sparkPool) {
      sp.active = false;
      sp.mesh.visible = false;
    }
    for (const sl of this.slipPool) {
      sl.active = false;
      sl.mesh.visible = false;
    }
  }

  emitSparks(x, y, z, count = 14, color = '#ffbe3d') {
    for (let i = 0; i < count; i++) {
      const sp = this.sparkPool[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % SPARK_POOL_SIZE;
      sp.active = true;
      sp.age = 0;
      sp.life = 0.25 + Math.random() * 0.22;
      sp.vx = (Math.random() - 0.5) * 16;
      sp.vy = 2.5 + Math.random() * 7;
      sp.vz = (Math.random() - 0.5) * 12;
      sp.mat.color.set(color);
      sp.mesh.position.set(x, Math.max(0.25, y), z);
      sp.mesh.rotation.set(Math.random() * 2, Math.random() * 2, 0);
      sp.mat.opacity = 1;
      sp.mesh.visible = true;
    }
  }

  _spawnSmokePuff(x, z, carVx, intensity) {
    const p = this.smokePool[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % SMOKE_POOL_SIZE;

    p.active = true;
    p.age = 0;
    p.life = 0.55 + Math.random() * 0.25;
    p.startScale = 0.45 + intensity * 0.25;
    p.endScale = 1.9 + intensity * 1.1;
    p.vx = carVx * 0.22 + (Math.random() - 0.5) * 1.4;
    p.vy = 1.1 + Math.random() * 0.9;
    p.vz = 4.0 + Math.random() * 2.5;

    p.mesh.position.set(x + (Math.random() - 0.5) * 0.14, 0.22, z);
    p.mesh.scale.setScalar(p.startScale);
    p.mesh.rotation.z = Math.random() * Math.PI * 2;
    p.mat.opacity = 0.45 * Math.min(1, intensity);
    p.mesh.visible = true;
  }

  _spawnSkidMark(x, z, yawAngle) {
    const s = this.skidPool[this.skidCursor];
    this.skidCursor = (this.skidCursor + 1) % SKID_POOL_SIZE;

    s.active = true;
    s.age = 0;
    s.z = z;
    s.mesh.position.set(x, 0.025, z);
    s.mesh.rotation.set(-Math.PI / 2, 0, yawAngle);
    s.mat.opacity = 0.52;
    s.mesh.visible = true;
  }

  update(rawDt, worldDt, physics, camera, slipstreamActive = false) {
    const onGround = physics.y < 0.12;
    const slipMag = Math.abs(physics.driftAngle);
    const isDrifting = onGround && slipMag > 0.085;
    const isBoostLaunch = onGround && (physics.isBoosting || physics.warpTimer > 0);

    // Emit rear-tire smoke & skidmarks behind rotated rear axle
    if (isDrifting || isBoostLaunch) {
      const intensity = isDrifting ? Math.min(1.2, slipMag * 3.4) : 0.7;
      this.emitAccum += rawDt * (isDrifting ? 38 : 24);

      const cosY = Math.cos(physics.driftAngle);
      const sinY = Math.sin(physics.driftAngle);
      const rearZ = 1.32;

      while (this.emitAccum >= 1) {
        this.emitAccum -= 1;
        for (const sideX of [-0.90, 0.90]) {
          const wx = physics.x + sideX * cosY + rearZ * sinY;
          const wz = -sideX * sinY + rearZ * cosY;
          this._spawnSmokePuff(wx, wz, physics.vx, intensity);
        }
      }

      if (isDrifting || physics.isBraking) {
        this.skidAccum += physics.speed * worldDt;
        if (this.skidAccum >= 0.85) {
          this.skidAccum = 0;
          for (const sideX of [-0.90, 0.90]) {
            const wx = physics.x + sideX * cosY + rearZ * sinY;
            const wz = -sideX * sinY + rearZ * cosY;
            this._spawnSkidMark(wx, wz, physics.driftAngle);
          }
        }
      }
    }

    // Update smoke billboards (facing camera)
    for (const p of this.smokePool) {
      if (!p.active) continue;
      p.age += rawDt;
      const t = p.age / p.life;
      if (t >= 1) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      p.mesh.position.x += p.vx * rawDt;
      p.mesh.position.y += p.vy * rawDt;
      p.mesh.position.z += (physics.speed * 0.45 + p.vz) * worldDt;
      const scale = p.startScale + (p.endScale - p.startScale) * t;
      p.mesh.scale.setScalar(scale);
      p.mesh.quaternion.copy(camera.quaternion);
      p.mat.opacity = (1 - t) * (1 - t) * 0.42;
    }

    // Scroll & fade skidmarks on asphalt
    for (const s of this.skidPool) {
      if (!s.active) continue;
      s.age += rawDt;
      s.z += physics.speed * worldDt;
      s.mesh.position.z = s.z;
      const t = s.age / s.life;
      if (t >= 1 || s.z > 18) {
        s.active = false;
        s.mesh.visible = false;
      } else {
        s.mat.opacity = (1 - t) * 0.5;
      }
    }

    // Update metallic collision sparks
    for (const sp of this.sparkPool) {
      if (!sp.active) continue;
      sp.age += rawDt;
      const t = sp.age / sp.life;
      if (t >= 1) {
        sp.active = false;
        sp.mesh.visible = false;
        continue;
      }
      sp.vy -= 22 * rawDt;
      sp.mesh.position.x += sp.vx * rawDt;
      sp.mesh.position.y = Math.max(0.08, sp.mesh.position.y + sp.vy * rawDt);
      sp.mesh.position.z += (physics.speed * 0.35 + sp.vz) * rawDt;
      sp.mat.opacity = 1 - t;
    }

    // Emit & update slipstream / high-speed air-wake streaks when drafting, boosting, or exceeding 220 km/h
    const highSpeedActive = physics.isBoosting || physics.warpTimer > 0 || physics.speed > 62;
    if (slipstreamActive || highSpeedActive) {
      const rate = slipstreamActive ? 28 : physics.warpTimer > 0 ? 44 : physics.isBoosting ? 32 : 16;
      this.slipAccum += rawDt * rate;
      while (this.slipAccum >= 1) {
        this.slipAccum -= 1;
        const sl = this.slipPool[this.slipCursor];
        this.slipCursor = (this.slipCursor + 1) % SLIP_POOL_SIZE;
        sl.active = true;
        sl.age = 0;
        sl.life = 0.26 + Math.random() * 0.12;
        sl.speed = 38 + Math.random() * 18;
        const side = Math.random() < 0.5 ? -1 : 1;
        const lateralSpread = slipstreamActive ? 0.75 + Math.random() * 0.45 : 1.55 + Math.random() * 2.2;
        sl.mesh.position.set(
          physics.x + side * lateralSpread,
          0.42 + Math.random() * 1.1,
          -14 - Math.random() * 8
        );
        sl.mat.color.set(physics.warpTimer > 0 ? '#00f0ff' : physics.isBoosting ? '#ffd088' : '#bfe8ff');
        sl.mat.opacity = slipstreamActive ? 0.36 : 0.28;
        sl.mesh.visible = true;
      }
    }

    for (const sl of this.slipPool) {
      if (!sl.active) continue;
      sl.age += rawDt;
      const t = sl.age / sl.life;
      if (t >= 1) {
        sl.active = false;
        sl.mesh.visible = false;
        continue;
      }
      sl.mesh.position.z += sl.speed * rawDt;
      sl.mat.opacity = (1 - t) * 0.38;
    }
  }
}
