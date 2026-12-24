import * as THREE from 'three';
import { HIGHWAY_LANES } from './CarPhysics.js';
import { createBarrierTexture } from './ProceduralTextures.js';

const POOL_SIZE = 22;

export const OBSTACLE_SPECS = {
  sedan: { width: 1.85, height: 1.35, length: 4.1, minSpeed: 18, maxSpeed: 34 },
  hauler: { width: 2.15, height: 2.45, length: 6.2, minSpeed: 14, maxSpeed: 24 },
  barrier: { width: 2.6, height: 1.15, length: 1.0, minSpeed: 0, maxSpeed: 0 }
};

/**
 * Pure AABB collision check accounting for car altitude (Anti-Gravity Ramp clearance).
 */
export function checkObstacleHit(carX, carY, obs) {
  const carHalfW = 0.82;
  const carHalfL = 1.85;
  const obsHalfW = obs.width * 0.46;
  const obsHalfL = obs.length * 0.46;

  const overlapX = Math.abs(carX - obs.x) < carHalfW + obsHalfW;
  const overlapZ = Math.abs(obs.z) < carHalfL + obsHalfL;
  const overlapY = carY < obs.height - 0.15;

  return overlapX && overlapZ && overlapY;
}

/**
 * Pure near-miss check: detects non-colliding obstacles skimmed closely alongside the car.
 * Mutates `obs.nearMissed = true` so each obstacle awards a near-miss at most once per pass.
 */
export function detectNearMisses(carX, carY, obstacles) {
  const passes = [];
  for (const obs of obstacles) {
    if (!obs.active || obs.blasted || obs.nearMissed) continue;
    if (Math.abs(obs.z) > 2.2) continue;
    if (carY >= obs.height + 0.9) continue;
    if (checkObstacleHit(carX, carY, obs)) continue;

    const lateralClearance = obs.width * 0.5 + 1.85;
    if (Math.abs(carX - obs.x) < lateralClearance) {
      obs.nearMissed = true;
      passes.push(obs);
    }
  }
  return passes;
}

/**
 * Selects the highway lane with the greatest obstacle clearance ahead,
 * breaking ties in favor of the lane closest to currentX.
 */
export function selectCleanestLane(currentX, obstacles) {
  let bestLane = HIGHWAY_LANES[0];
  let bestScore = -Infinity;

  for (const laneX of HIGHWAY_LANES) {
    let minClearance = 260;
    for (const obs of obstacles) {
      if (!obs.active || obs.blasted) continue;
      if (obs.z < 5 && obs.z > -240 && Math.abs(obs.x - laneX) < 1.35) {
        const distAhead = Math.max(0, -obs.z);
        if (distAhead < minClearance) {
          minClearance = distAhead;
        }
      }
    }

    const score = minClearance - Math.abs(laneX - currentX) * 0.5;
    if (score > bestScore) {
      bestScore = score;
      bestLane = laneX;
    }
  }

  return bestLane;
}

/**
 * Pooled realistic matte/metallic street sedans, logistics box trucks,
 * and motorsport track barriers with progressive difficulty & EMP blast physics.
 */
export class TrafficManager {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.barrierTexture = createBarrierTexture();
    this.pool = [];
    this.spawnTimer = 0;

    this._initPool();
  }

  _buildSedanMesh(paintColor) {
    const root = new THREE.Group();

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: paintColor,
      roughness: 0.28,
      metalness: 0.55,
      clearcoat: 0.85,
      clearcoatRoughness: 0.15
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#121821',
      roughness: 0.12,
      metalness: 0.5
    });
    const wheelMat = new THREE.MeshStandardMaterial({ color: '#17191e', roughness: 0.8 });
    const tailMat = new THREE.MeshStandardMaterial({
      color: '#ff2222',
      emissive: new THREE.Color('#ff1a1a'),
      emissiveIntensity: 1.5
    });
    const bumperMat = new THREE.MeshStandardMaterial({ color: '#1c2026', roughness: 0.6 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.58, 4.05), bodyMat);
    chassis.position.y = 0.56;
    chassis.castShadow = true;
    root.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.52, 1.95), glassMat);
    cabin.position.set(0, 1.06, -0.1);
    cabin.castShadow = true;
    root.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 1.55), bodyMat);
    roof.position.set(0, 1.32, -0.05);
    root.add(roof);

    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.2, 0.16), bumperMat);
    rearBumper.position.set(0, 0.34, 2.02);
    root.add(rearBumper);

    for (const sx of [-0.66, 0.66]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.06), tailMat);
      tail.position.set(sx, 0.68, 2.04);
      root.add(tail);
    }

    const wheelGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.22, 14);
    for (const wx of [-0.84, 0.84]) {
      for (const wz of [-1.25, 1.25]) {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.31, wz);
        root.add(w);
      }
    }

    return root;
  }

  _buildHaulerMesh() {
    const root = new THREE.Group();
    const cargoMat = new THREE.MeshStandardMaterial({
      color: '#dfe3e8',
      roughness: 0.65,
      metalness: 0.15
    });
    const cabMat = new THREE.MeshStandardMaterial({
      color: '#344054',
      roughness: 0.35,
      metalness: 0.5
    });
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.5 });
    const tailMat = new THREE.MeshStandardMaterial({
      color: '#ff2222',
      emissive: new THREE.Color('#ff1a1a'),
      emissiveIntensity: 1.4
    });

    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.0, 4.9), cargoMat);
    cargo.position.set(0, 1.42, 0.55);
    cargo.castShadow = true;
    root.add(cargo);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.02, 1.45, 1.3), cabMat);
    cab.position.set(0, 1.05, -2.55);
    cab.castShadow = true;
    root.add(cab);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.17, 0.18, 4.92), stripeMat);
    stripe.position.set(0, 1.42, 0.55);
    root.add(stripe);

    for (const sx of [-0.75, 0.75]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.08), tailMat);
      tail.position.set(sx, 0.62, 3.02);
      root.add(tail);
    }

    return root;
  }

  _buildBarrierMesh() {
    const root = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({
      map: this.barrierTexture,
      roughness: 0.55,
      metalness: 0.15
    });
    const postMat = new THREE.MeshStandardMaterial({ color: '#2b313a', metalness: 0.7, roughness: 0.4 });

    const board = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.78, 0.42), wallMat);
    board.position.y = 0.7;
    board.castShadow = true;
    root.add(board);

    for (const sx of [-1.05, 1.05]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.9, 0.75), postMat);
      leg.position.set(sx, 0.45, 0);
      root.add(leg);
    }

    return root;
  }

  _initPool() {
    const types = ['sedan', 'sedan', 'hauler', 'barrier'];
    const streetColors = ['#e5e7eb', '#3b4454', '#1e3a5f', '#7c4a2d', '#94a3b8'];

    for (let i = 0; i < POOL_SIZE; i++) {
      const type = types[i % types.length];
      let mesh;
      if (type === 'sedan') {
        mesh = this._buildSedanMesh(streetColors[i % streetColors.length]);
      } else if (type === 'hauler') {
        mesh = this._buildHaulerMesh();
      } else {
        mesh = this._buildBarrierMesh();
      }

      mesh.visible = false;
      this.group.add(mesh);

      const spec = OBSTACLE_SPECS[type];
      this.pool.push({
        active: false,
        blasted: false,
        nearMissed: false,
        type,
        mesh,
        x: 0,
        y: 0,
        z: -300,
        vx: 0,
        vy: 0,
        vz: 0,
        spinX: 0,
        spinZ: 0,
        speed: 0,
        width: spec.width,
        height: spec.height,
        length: spec.length
      });
    }
  }

  reset() {
    this.spawnTimer = 0.5;
    for (const item of this.pool) {
      item.active = false;
      item.blasted = false;
      item.nearMissed = false;
      item.mesh.visible = false;
      item.mesh.rotation.set(0, 0, 0);
    }
  }

  getDifficulty(distance) {
    return Math.min(1, distance / 3500);
  }

  _acquireSlot(preferredType = null) {
    if (preferredType) {
      const match = this.pool.find((o) => !o.active && o.type === preferredType);
      if (match) return match;
    }
    return this.pool.find((o) => !o.active) || null;
  }

  _spawnWave(distance) {
    const diff = this.getDifficulty(distance);
    const maxBlock = diff > 0.55 ? 3 : diff > 0.2 ? 2 : 1;
    const count = 1 + Math.floor(Math.random() * maxBlock);

    const laneIndices = [0, 1, 2, 3];
    for (let i = laneIndices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [laneIndices[i], laneIndices[j]] = [laneIndices[j], laneIndices[i]];
    }

    const chosenLanes = laneIndices.slice(0, count);
    const spawnZ = -245;

    for (const laneIdx of chosenLanes) {
      const laneX = HIGHWAY_LANES[laneIdx];
      const tooClose = this.pool.some(
        (o) => o.active && Math.abs(o.x - laneX) < 1.2 && o.z < -215
      );
      if (tooClose) continue;

      const roll = Math.random();
      const desiredType = roll < 0.24 ? 'barrier' : roll < 0.5 ? 'hauler' : 'sedan';
      const slot = this._acquireSlot(desiredType);
      if (!slot) continue;

      const spec = OBSTACLE_SPECS[slot.type];
      slot.active = true;
      slot.blasted = false;
      slot.nearMissed = false;
      slot.x = laneX;
      slot.y = 0;
      slot.z = spawnZ - Math.random() * 14;
      slot.vx = 0;
      slot.vy = 0;
      slot.vz = 0;
      slot.spinX = 0;
      slot.spinZ = 0;
      slot.speed =
        spec.maxSpeed === 0
          ? 0
          : spec.minSpeed + Math.random() * (spec.maxSpeed - spec.minSpeed) * (1 + diff * 0.35);

      slot.mesh.position.set(slot.x, 0, slot.z);
      slot.mesh.rotation.set(0, 0, 0);
      slot.mesh.visible = true;
    }
  }

  blastRadius(originX, radius = 95) {
    let blastedCount = 0;
    for (const obs of this.pool) {
      if (!obs.active || obs.blasted) continue;
      if (obs.z < 12 && obs.z > -radius) {
        obs.blasted = true;
        const side = obs.x >= originX ? 1 : -1;
        obs.vx = side * (18 + Math.random() * 16);
        obs.vy = 14 + Math.random() * 10;
        obs.vz = -18;
        obs.spinX = (Math.random() - 0.5) * 8;
        obs.spinZ = -side * (4 + Math.random() * 5);
        blastedCount++;
      }
    }
    return blastedCount;
  }

  blastSingle(obs, carX) {
    obs.blasted = true;
    const side = obs.x >= carX ? 1 : -1;
    obs.vx = side * 22;
    obs.vy = 13;
    obs.vz = -12;
    obs.spinX = 5;
    obs.spinZ = -side * 6;
  }

  update(worldDt, playerSpeed, distance) {
    const diff = this.getDifficulty(distance);
    this.spawnTimer -= worldDt;

    if (this.spawnTimer <= 0) {
      this._spawnWave(distance);
      const baseInterval = 1.35 - diff * 0.72;
      this.spawnTimer = Math.max(0.46, baseInterval + (Math.random() - 0.5) * 0.25);
    }

    for (const obs of this.pool) {
      if (!obs.active) continue;

      if (obs.blasted) {
        obs.x += obs.vx * worldDt;
        obs.y += obs.vy * worldDt;
        obs.z += (playerSpeed + obs.vz) * worldDt;
        obs.vy -= 26 * worldDt;
        obs.mesh.rotation.x += obs.spinX * worldDt;
        obs.mesh.rotation.z += obs.spinZ * worldDt;
        obs.mesh.position.set(obs.x, obs.y, obs.z);

        if (obs.y < -12 || obs.z > 25 || Math.abs(obs.x) > 40) {
          obs.active = false;
          obs.mesh.visible = false;
        }
      } else {
        obs.z += (playerSpeed - obs.speed) * worldDt;
        obs.mesh.position.set(obs.x, 0, obs.z);

        if (obs.z > 20 || obs.z < -310) {
          obs.active = false;
          obs.mesh.visible = false;
        }
      }
    }
  }

  findCollision(carX, carY) {
    for (const obs of this.pool) {
      if (!obs.active || obs.blasted) continue;
      if (checkObstacleHit(carX, carY, obs)) {
        return obs;
      }
    }
    return null;
  }

  findCleanestLane(carX) {
    return selectCleanestLane(carX, this.pool);
  }

  findNearMisses(carX, carY) {
    return detectNearMisses(carX, carY, this.pool);
  }
}
