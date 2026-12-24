import { CAR_X_LIMIT, HIGHWAY_LANES } from './CarPhysics.js';
import { DriftCarModel } from './DriftCarModel.js';
import { GRID_SLOTS, RACE_TOTAL_DISTANCE } from './RaceManager.js';

export const RIVAL_PROFILES = Object.freeze([
  {
    id: 'kai',
    name: 'KAI',
    baseSpeed: 64.5,
    color: '#1a53c8',
    customization: {
      paintColor: '#1a53c8',
      finish: 'metallic',
      rimStyle: '6-spoke',
      rimColor: 'motorsport_gold',
      spoiler: 'gt_swan'
    }
  },
  {
    id: 'ren',
    name: 'REN',
    baseSpeed: 63.0,
    color: '#a855f7',
    customization: {
      paintColor: '#4a1c74',
      finish: 'gloss',
      rimStyle: 'multi-spoke',
      rimColor: 'alloy_silver',
      spoiler: 'street'
    }
  },
  {
    id: 'sora',
    name: 'SORA',
    baseSpeed: 61.5,
    color: '#f2f0e6',
    customization: {
      paintColor: '#f2f0e6',
      finish: 'gloss',
      rimStyle: '5-spoke',
      rimColor: 'satin_bronze',
      spoiler: 'ducktail'
    }
  },
  {
    id: 'taku',
    name: 'TAKU',
    baseSpeed: 60.0,
    color: '#ea580c',
    customization: {
      paintColor: '#ea580c',
      finish: 'satin_matte',
      rimStyle: 'turbofan',
      rimColor: 'gloss_black',
      spoiler: 'gt_swan'
    }
  },
  {
    id: 'yuki',
    name: 'YUKI',
    baseSpeed: 58.5,
    color: '#94a3b8',
    customization: {
      paintColor: '#4b5563',
      finish: 'chrome',
      rimStyle: 'multi-spoke',
      rimColor: 'alloy_silver',
      spoiler: 'none'
    }
  }
]);

/**
 * Manages 5 AI rival cars using shared DriftCarModel instances, lane-weaving
 * traffic avoidance, fair clamped rubber-banding, slipstream drafting, and race bumps.
 */
export class RivalManager {
  constructor(scene) {
    this.scene = scene;
    this.rivals = RIVAL_PROFILES.map((profile, idx) => {
      const carModel = new DriftCarModel(scene, { isRival: true });
      carModel.applyCustomization(profile.customization);
      carModel.setVisible(false);

      return {
        id: profile.id,
        name: profile.name,
        color: profile.color,
        baseSpeed: profile.baseSpeed,
        phaseSeed: idx * 1.37,
        carModel,
        x: 0,
        vx: 0,
        speed: 0,
        targetSpeed: profile.baseSpeed,
        distance: 0,
        targetLaneX: HIGHWAY_LANES[0],
        laneTimer: 0,
        steerAngle: 0,
        driftAngle: 0,
        roll: 0,
        pitch: 0,
        empSlowTimer: 0,
        bumpCooldown: 0,
        finished: false,
        finishTime: null
      };
    });
  }

  setVisible(visible) {
    for (const r of this.rivals) {
      r.carModel.setVisible(visible);
    }
  }

  resetForRace() {
    this.rivals.forEach((r, idx) => {
      const slot = GRID_SLOTS[idx];
      r.x = slot.x;
      r.vx = 0;
      r.speed = 0;
      r.targetSpeed = r.baseSpeed;
      r.distance = slot.distance;
      r.targetLaneX = slot.x;
      r.laneTimer = 0.4 + idx * 0.25;
      r.steerAngle = 0;
      r.driftAngle = 0;
      r.roll = 0;
      r.pitch = 0;
      r.empSlowTimer = 0;
      r.bumpCooldown = 0;
      r.finished = false;
      r.finishTime = null;

      r.carModel.setVisible(true);
      r.carModel.update({
        dt: 0.016,
        x: r.x,
        y: 0,
        z: -r.distance,
        bobOffset: 0,
        speed: 0,
        steerAngle: 0,
        pitch: 0,
        roll: 0,
        yawAngle: 0,
        isBraking: false,
        isBoosting: false,
        gearShiftFlash: 0,
        phaseTimer: 0,
        hasShield: false
      });
    });
  }

  launchFromGrid() {
    this.rivals.forEach((r, idx) => {
      r.speed = 28 - idx * 1.1;
    });
  }

  _pickBestLane(rival, playerDistance, trafficPool) {
    const rivalWorldZ = -(rival.distance - playerDistance);
    let bestLane = rival.targetLaneX;
    let bestScore = -Infinity;

    for (const laneX of HIGHWAY_LANES) {
      let minClearance = 140;

      for (const obs of trafficPool) {
        if (!obs.active || obs.blasted) continue;
        if (Math.abs(obs.x - laneX) < 1.4 && obs.z < rivalWorldZ + 5 && obs.z > rivalWorldZ - 95) {
          const distAhead = Math.max(0, rivalWorldZ - obs.z);
          if (distAhead < minClearance) minClearance = distAhead;
        }
      }

      for (const other of this.rivals) {
        if (other === rival) continue;
        const dz = other.distance - rival.distance;
        if (Math.abs(other.x - laneX) < 1.5 && dz > -4 && dz < 28) {
          minClearance = Math.min(minClearance, Math.max(0, dz));
        }
      }

      const laneBias = Math.abs(laneX - rival.x) * 0.35;
      const score = minClearance - laneBias;
      if (score > bestScore) {
        bestScore = score;
        bestLane = laneX;
      }
    }

    return bestLane;
  }

  update(worldDt, rawDt, playerDistance, trafficPool, raceTime, nowSec = 0) {
    for (const r of this.rivals) {
      if (r.empSlowTimer > 0) r.empSlowTimer = Math.max(0, r.empSlowTimer - rawDt);
      if (r.bumpCooldown > 0) r.bumpCooldown = Math.max(0, r.bumpCooldown - rawDt);

      r.laneTimer -= worldDt;
      if (r.laneTimer <= 0) {
        r.targetLaneX = this._pickBestLane(r, playerDistance, trafficPool);
        r.laneTimer = 0.35 + (r.phaseSeed % 0.3);
      }

      // Lateral steering toward target lane
      const dx = r.targetLaneX - r.x;
      const desiredVx = Math.max(-13.5, Math.min(13.5, dx * 4.5));
      r.vx += (desiredVx - r.vx) * Math.min(1, worldDt * 7.0);
      r.x = Math.max(-CAR_X_LIMIT, Math.min(CAR_X_LIMIT, r.x + r.vx * worldDt));

      // Fair clamped rubber-banding relative to player
      const gap = r.distance - playerDistance;
      let rubberAdjust = 0;
      if (gap > 140) {
        rubberAdjust = -Math.min(10.5, (gap - 140) * 0.075);
      } else if (gap < -120) {
        rubberAdjust = Math.min(11.5, (-120 - gap) * 0.085);
      }

      const wave = Math.sin(nowSec * 0.65 + r.phaseSeed) * 2.2;
      let targetSpd = Math.max(46, Math.min(82, r.baseSpeed + rubberAdjust + wave));
      if (r.empSlowTimer > 0) {
        targetSpd = Math.max(26, targetSpd - 26);
      }

      const prevSpeed = r.speed;
      const rate = targetSpd > r.speed ? 18 : 26;
      r.speed += Math.sign(targetSpd - r.speed) * Math.min(Math.abs(targetSpd - r.speed), rate * worldDt);
      const isBraking = r.speed < prevSpeed - 0.15 || r.empSlowTimer > 0;

      r.distance += r.speed * worldDt;
      if (!r.finished && r.distance >= RACE_TOTAL_DISTANCE) {
        r.finished = true;
        r.finishTime = raceTime;
      }

      const empWobble = r.empSlowTimer > 0 ? Math.sin(nowSec * 18 + r.phaseSeed) * 0.14 : 0;
      const targetDrift = Math.max(-0.32, Math.min(0.32, -r.vx * 0.022 + empWobble));
      r.driftAngle += (targetDrift - r.driftAngle) * Math.min(1, worldDt * 9);
      r.steerAngle += (r.vx * 0.024 - r.steerAngle) * Math.min(1, worldDt * 12);
      r.roll += (-r.vx * 0.005 - r.roll) * Math.min(1, worldDt * 10);
      r.pitch += ((r.speed > prevSpeed + 0.05 ? 0.014 : isBraking ? -0.024 : 0) - r.pitch) * Math.min(1, worldDt * 8);

      const relZ = -(r.distance - playerDistance);
      const inRange = Math.abs(relZ) < 280;
      r.carModel.setVisible(inRange);
      if (inRange) {
        r.carModel.update({
          dt: worldDt,
          x: r.x,
          y: 0,
          z: relZ,
          bobOffset: Math.sin(r.distance * 0.38) * 0.012,
          speed: r.speed,
          steerAngle: r.steerAngle,
          pitch: r.pitch,
          roll: r.roll,
          yawAngle: r.driftAngle,
          isBraking,
          isBoosting: r.speed > 71 && r.empSlowTimer <= 0,
          gearShiftFlash: 0,
          phaseTimer: 0,
          hasShield: false
        });
      }
    }
  }

  computeSlipstream(playerX, playerY, playerDistance) {
    if (playerY > 0.55) return { active: false, strength: 0, targetName: null };

    let bestStrength = 0;
    let targetName = null;

    for (const r of this.rivals) {
      const dz = r.distance - playerDistance;
      if (dz >= 4 && dz <= 25 && Math.abs(r.x - playerX) < 1.38) {
        const strength = Math.max(0.25, 1 - Math.abs(dz - 12) / 16);
        if (strength > bestStrength) {
          bestStrength = strength;
          targetName = r.name;
        }
      }
    }

    return {
      active: bestStrength > 0,
      strength: bestStrength,
      targetName
    };
  }

  resolvePlayerCollision(playerPhysics, playerDistance) {
    if (playerPhysics.y >= 1.25) return null;

    for (const r of this.rivals) {
      if (r.bumpCooldown > 0) continue;
      const relZ = -(r.distance - playerDistance);
      if (Math.abs(relZ) < 3.65 && Math.abs(playerPhysics.x - r.x) < 1.66) {
        const pushDir = playerPhysics.x >= r.x ? 1 : -1;
        return {
          rival: r,
          pushDir,
          contactX: (playerPhysics.x + r.x) * 0.5,
          contactZ: relZ * 0.5
        };
      }
    }
    return null;
  }

  applyBumpToRival(rival, pushDir) {
    rival.vx -= pushDir * 13;
    rival.speed = Math.max(28, rival.speed * 0.86);
    rival.bumpCooldown = 0.45;
  }

  applyEMPBlast(playerDistance, radius = 110) {
    let hitCount = 0;
    for (const r of this.rivals) {
      const dz = r.distance - playerDistance;
      if (dz >= -8 && dz <= radius) {
        r.empSlowTimer = 2.4;
        r.speed = Math.max(26, r.speed * 0.58);
        r.vx += (r.x >= 0 ? -1 : 1) * 7.5;
        hitCount++;
      }
    }
    return hitCount;
  }
}
