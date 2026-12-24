import * as THREE from 'three';
import { HIGHWAY_LANES } from '../engine/CarPhysics.js';
import { createGadgetMesh, GADGET_DEFS } from './GadgetTypes.js';

const TYPES = ['warp', 'ramp', 'chrono', 'shield', 'emp', 'phase', 'magnet'];
const POOL_PER_TYPE = 2;

/**
 * Spawns, animates, and resolves all 5 special 3D road gadgets plus the
 * expanding 3D EMP shockwave ring.
 */
export class GadgetManager {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.pool = [];
    this.spawnTimer = 2.6;
    this.empShockwave = null;

    this._initPool();
    this._initEMPShockwave();
  }

  _initPool() {
    for (const type of TYPES) {
      for (let i = 0; i < POOL_PER_TYPE; i++) {
        const mesh = createGadgetMesh(type);
        mesh.visible = false;
        this.group.add(mesh);

        this.pool.push({
          active: false,
          type,
          mesh,
          x: 0,
          z: -300,
          halfW: type === 'ramp' || type === 'shield' || type === 'magnet' ? 1.75 : 1.55,
          halfL: type === 'ramp' || type === 'magnet' ? 3.0 : 2.1
        });
      }
    }
  }

  _initEMPShockwave() {
    const geo = new THREE.RingGeometry(0.8, 1.45, 48);
    const mat = new THREE.MeshBasicMaterial({
      color: '#5ca4ff',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    this.group.add(mesh);

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.09, 8, 40),
      new THREE.MeshBasicMaterial({
        color: '#99ccff',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending
      })
    );
    ring2.rotation.x = Math.PI / 2;
    mesh.add(ring2);

    this.empShockwave = {
      active: false,
      timer: 0,
      duration: 0.72,
      mesh,
      mat,
      ring2
    };
  }

  reset() {
    this.spawnTimer = 2.4;
    for (const g of this.pool) {
      g.active = false;
      g.mesh.visible = false;
    }
    this.empShockwave.active = false;
    this.empShockwave.mesh.visible = false;
  }

  triggerEMPShockwave(originX) {
    const sw = this.empShockwave;
    sw.active = true;
    sw.timer = 0;
    sw.mesh.visible = true;
    sw.mesh.position.set(originX, 0.45, -1);
    sw.mesh.scale.set(1, 1, 1);
    sw.mat.opacity = 0.95;
    sw.ring2.material.opacity = 0.95;
  }

  _spawnRandomGadget() {
    const type = TYPES[Math.floor(Math.random() * TYPES.length)];
    const slot = this.pool.find((g) => !g.active && g.type === type);
    if (!slot) return;

    const laneX = HIGHWAY_LANES[Math.floor(Math.random() * HIGHWAY_LANES.length)];
    slot.active = true;
    slot.x = laneX;
    slot.z = -245;
    slot.mesh.position.set(slot.x, 0, slot.z);
    slot.mesh.visible = true;
  }

  _animateGadget(g, dt) {
    const parts = g.mesh.userData.parts;
    if (!parts) return;

    if (g.type === 'warp') {
      parts.ring1.rotation.z += dt * 2.8;
      parts.ring2.rotation.z -= dt * 4.2;
    } else if (g.type === 'chrono') {
      parts.orb.rotation.y += dt * 1.8;
      parts.orbit1.rotation.z += dt * 2.4;
      parts.orbit2.rotation.x += dt * 2.1;
    } else if (g.type === 'emp') {
      parts.core.rotation.y += dt * 2.4;
      parts.cage.rotation.x -= dt * 1.9;
      parts.cage.rotation.y -= dt * 2.2;
    } else if (g.type === 'phase') {
      parts.ring.rotation.z += dt * 2.5;
      parts.ghostRing.rotation.y += dt * 2.2;
      parts.ghostRing.rotation.x += dt * 1.6;
    } else if (g.type === 'magnet') {
      const t = performance.now() * 0.008;
      parts.bars.forEach((bar, idx) => {
        bar.position.y = 0.32 + Math.sin(t + idx * 1.2) * 0.08;
      });
    }
  }

  update(rawDt, worldDt, playerSpeed, physics) {
    this.spawnTimer -= worldDt;
    if (this.spawnTimer <= 0) {
      this._spawnRandomGadget();
      this.spawnTimer = 3.2 + Math.random() * 2.4;
    }

    let pickedUp = null;

    for (const g of this.pool) {
      if (!g.active) continue;

      const prevZ = g.z;
      g.z += playerSpeed * worldDt;
      g.mesh.position.set(g.x, 0, g.z);
      this._animateGadget(g, rawDt);

      // Enlarged + swept Z hitbox prevents missed pickups at boost/warp speeds
      const zMin = -2.2 - g.halfL;
      const zMax = 2.2 + g.halfL;
      const zOverlap = g.z >= zMin && prevZ <= zMax;

      if (
        !pickedUp &&
        physics.y < 2.2 &&
        Math.abs(physics.x - g.x) < 1.05 + g.halfW &&
        zOverlap
      ) {
        g.active = false;
        g.mesh.visible = false;
        pickedUp = GADGET_DEFS[g.type];
      } else if (g.z > 18) {
        g.active = false;
        g.mesh.visible = false;
      }
    }

    const sw = this.empShockwave;
    if (sw.active) {
      sw.timer += rawDt;
      const p = Math.min(1, sw.timer / sw.duration);
      const scale = 1 + p * 68;
      sw.mesh.scale.set(scale, scale, 1);
      const alpha = (1 - p) * 0.9;
      sw.mat.opacity = alpha;
      sw.ring2.material.opacity = alpha;
      if (p >= 1) {
        sw.active = false;
        sw.mesh.visible = false;
      }
    }

    return pickedUp;
  }
}
