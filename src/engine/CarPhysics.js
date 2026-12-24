export const HIGHWAY_LANES = [-5.25, -1.75, 1.75, 5.25];
export const ROAD_WIDTH = 14.0;
export const CAR_X_LIMIT = 5.75;

/**
 * Pure simulation of player car dynamics, gadget timers, and dynamic camera feel.
 * Decoupled from Three.js for deterministic unit testing and 60 FPS stability.
 */
export class CarPhysics {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = 1.75;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;

    this.speed = 34;
    this.topSpeedReached = 34;
    this.distance = 0;
    this.score = 0;

    this.nitro = 100;
    this.isBoosting = false;

    this.steerVisual = 0;
    this.steerAngle = 0;
    this.driftAngle = 0;
    this.pitch = 0;
    this.roll = 0;
    this.fovOffset = 0;
    this.bobPhase = 0;
    this.bobOffset = 0;
    this.landingBounce = 0;
    this.landingBounceVel = 0;

    this.gear = 2;
    this.rpmNorm = 0.5;
    this.gearShiftFlash = 0;
    this.isBraking = false;

    this.nearMissCount = 0;
    this.comboMultiplier = 1;
    this.comboTimer = 0;
    this.bestCombo = 1;
    this.driftComboScore = 0;
    this.driftChainTimer = 0;
    this.totalDriftScore = 0;
    this.maxDriftAngleDeg = 0;

    this.shakeTrauma = 0;
    this.shakeX = 0;
    this.shakeY = 0;

    this.hasShield = false;
    this.storedGadget = null;
    this.warpTimer = 0;
    this.chronoTimer = 0;
    this.graceTimer = 0;
    this.phaseTimer = 0;
    this.magnetTimer = 0;
    this.magnetTargetX = null;
    this.isAirborne = false;
  }

  getMinCruiseSpeed() {
    return Math.min(48, 22 + this.distance * 0.004);
  }

  getMaxNormalSpeed() {
    return Math.min(86, 68 + this.distance * 0.003);
  }

  getTimeScale() {
    return this.chronoTimer > 0 ? 0.38 : 1.0;
  }

  getSpeedKmh() {
    return Math.round(this.speed * 3.6);
  }

  addShake(amount) {
    this.shakeTrauma = Math.min(1, this.shakeTrauma + amount);
  }

  launchAntiGrav() {
    this.vy = 14.5;
    this.isAirborne = true;
    this.addShake(0.22);
  }

  activateWarp() {
    this.warpTimer = 1.25;
    this.distance += 120;
    this.score += 350;
    this.addShake(0.3);
  }

  activateChronoSlow() {
    this.chronoTimer = 3.0;
    this.score += 150;
  }

  activateShield() {
    this.hasShield = true;
    this.score += 120;
  }

  storeEMP() {
    this.storedGadget = 'emp';
    this.score += 100;
  }

  consumeEMP() {
    if (this.storedGadget !== 'emp') return false;
    this.storedGadget = null;
    this.addShake(0.45);
    return true;
  }

  activatePhaseShift() {
    this.phaseTimer = 4.0;
    this.score += 180;
    this.addShake(0.2);
  }

  activateMagnetRail(targetLaneX) {
    this.magnetTimer = 2.8;
    this.magnetTargetX = targetLaneX;
    this.score += 140;
    this.addShake(0.18);
  }

  registerNearMiss(count = 1) {
    if (count <= 0) return { points: 0, combo: this.comboMultiplier };
    let totalPoints = 0;
    for (let i = 0; i < count; i++) {
      this.nearMissCount += 1;
      this.comboMultiplier = Math.min(5, this.comboMultiplier + 1);
      if (this.comboMultiplier > this.bestCombo) {
        this.bestCombo = this.comboMultiplier;
      }
      this.comboTimer = 4.2;
      const pts = 160 * this.comboMultiplier;
      totalPoints += pts;
      this.score += pts;
      this.nitro = Math.min(100, this.nitro + 12);
    }
    return { points: totalPoints, combo: this.comboMultiplier };
  }

  resetDriftChain() {
    this.driftComboScore = 0;
    this.driftChainTimer = 0;
    this.comboMultiplier = 1;
    this.comboTimer = 0;
  }

  update(dt, input, magnetLaneX = null) {
    const safeDt = Math.min(dt, 0.05);

    if (this.warpTimer > 0) this.warpTimer = Math.max(0, this.warpTimer - safeDt);
    if (this.chronoTimer > 0) this.chronoTimer = Math.max(0, this.chronoTimer - safeDt);
    if (this.graceTimer > 0) this.graceTimer = Math.max(0, this.graceTimer - safeDt);
    if (this.phaseTimer > 0) this.phaseTimer = Math.max(0, this.phaseTimer - safeDt);
    if (this.gearShiftFlash > 0) this.gearShiftFlash = Math.max(0, this.gearShiftFlash - safeDt);
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - safeDt);
      if (this.comboTimer === 0) {
        this.comboMultiplier = 1;
      }
    }
    if (this.magnetTimer > 0) {
      this.magnetTimer = Math.max(0, this.magnetTimer - safeDt);
      if (magnetLaneX !== null) {
        this.magnetTargetX = magnetLaneX;
      }
      // Rapidly refill nitro while riding the Magnet Rail
      this.nitro = Math.min(100, this.nitro + 55 * safeDt);
    } else {
      this.magnetTargetX = null;
    }

    const timeScale = this.getTimeScale();
    const worldDt = safeDt * timeScale;

    const minSpeed = this.getMinCruiseSpeed();
    const maxNormal = this.getMaxNormalSpeed();

    const wantsBoost = Boolean(input.boost) && this.nitro > (this.isBoosting ? 1 : 12);
    this.isBoosting = wantsBoost && this.warpTimer <= 0;
    this.isBraking = Boolean(input.brake) && !this.isBoosting && this.warpTimer <= 0;

    if (this.warpTimer > 0) {
      this.speed += (135 - this.speed) * Math.min(1, safeDt * 10);
    } else if (this.isBoosting) {
      const boostTarget = maxNormal * 1.38;
      this.speed += (boostTarget - this.speed) * Math.min(1, safeDt * 4.5);
      this.nitro = Math.max(0, this.nitro - 28 * safeDt);
    } else {
      this.nitro = Math.min(100, this.nitro + 9.5 * safeDt);

      if (input.accel) {
        this.speed = Math.min(maxNormal, this.speed + 28 * safeDt);
      } else if (input.brake) {
        this.speed = Math.max(minSpeed, this.speed - 42 * safeDt);
      } else {
        const cruiseTarget = Math.max(minSpeed + 10, Math.min(maxNormal * 0.72, this.speed));
        this.speed += (cruiseTarget - this.speed) * Math.min(1, safeDt * 0.9);
      }
    }

    if (this.speed > this.topSpeedReached) {
      this.topSpeedReached = this.speed;
    }

    const steerDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const steerAccel = 88.0;
    const lateralDrag = 7.5;
    const maxLateralSpeed = 16.5;

    this.vx += steerDir * steerAccel * safeDt;
    if (this.magnetTimer > 0 && this.magnetTargetX !== null && steerDir === 0) {
      // Smooth magnetic snap toward the cleanest open lane
      this.vx += (this.magnetTargetX - this.x) * 72.0 * safeDt;
      this.vx -= this.vx * Math.min(1, 3.5 * safeDt);
    }
    this.vx -= this.vx * Math.min(1, lateralDrag * safeDt);
    const lateralLimit = this.magnetTimer > 0 ? 22.0 : maxLateralSpeed;
    this.vx = Math.max(-lateralLimit, Math.min(lateralLimit, this.vx));

    this.x += this.vx * safeDt;
    if (this.x < -CAR_X_LIMIT) {
      this.x = -CAR_X_LIMIT;
      this.vx = Math.max(0, this.vx * -0.2);
    } else if (this.x > CAR_X_LIMIT) {
      this.x = CAR_X_LIMIT;
      this.vx = Math.min(0, this.vx * -0.2);
    }

    const targetSteer = steerDir !== 0 ? steerDir : this.vx / maxLateralSpeed;
    this.steerVisual += (targetSteer - this.steerVisual) * Math.min(1, safeDt * 12);

    // Drift slip-angle yaw builds with lateral slide + trail braking; auto counter-steer front wheels
    const speedFactor = Math.min(1.25, this.speed / 48);
    const trailBrakeBoost = this.isBraking && steerDir !== 0 ? 1.45 : 1.0;
    const targetDrift = Math.max(
      -0.44,
      Math.min(0.44, -(this.vx / maxLateralSpeed) * 0.32 * speedFactor * trailBrakeBoost)
    );
    this.driftAngle += (targetDrift - this.driftAngle) * Math.min(1, safeDt * 9.5);

    const targetWheelSteer =
      Math.abs(this.driftAngle) > 0.08
        ? steerDir * 0.28 + this.driftAngle * 1.25
        : steerDir * 0.36;
    this.steerAngle += (targetWheelSteer - this.steerAngle) * Math.min(1, safeDt * 14);

    // Suspension pitch (squat under accel/boost, dive under braking) & body roll
    let targetPitch = 0;
    if (this.isBoosting || this.warpTimer > 0) targetPitch = 0.036;
    else if (input.accel) targetPitch = 0.018;
    else if (this.isBraking) targetPitch = -0.035;
    this.pitch += (targetPitch - this.pitch) * Math.min(1, safeDt * 8);

    const targetRoll = -this.vx * 0.0055;
    this.roll += (targetRoll - this.roll) * Math.min(1, safeDt * 10);

    // Simulated 6-speed gearbox & RPM tracking
    const gearNorm = Math.max(0, Math.min(0.999, (this.speed - 16) / 96));
    const scaledGear = gearNorm * 6;
    const nextGear = Math.min(6, Math.max(1, 1 + Math.floor(scaledGear)));
    const upshifted = nextGear > this.gear;
    if (upshifted) {
      this.gearShiftFlash = 0.22;
    }
    this.gear = nextGear;
    this.rpmNorm = Math.min(1, 0.32 + (scaledGear - Math.floor(scaledGear)) * 0.68 + (this.isBoosting ? 0.14 : 0));

    // Active drift scoring, nitro trickle & clean bank-on-exit
    let bankedDrift = 0;
    const absDrift = Math.abs(this.driftAngle);
    if (!this.isAirborne && absDrift >= 0.095) {
      this.driftComboScore += this.speed * absDrift * 4.2 * safeDt;
      this.driftChainTimer = 1.15;
      this.nitro = Math.min(100, this.nitro + 12 * safeDt);
      const deg = Math.round((absDrift * 180) / Math.PI);
      if (deg > this.maxDriftAngleDeg) {
        this.maxDriftAngleDeg = deg;
      }
    } else if (this.driftChainTimer > 0) {
      this.driftChainTimer = Math.max(0, this.driftChainTimer - safeDt);
      if (this.driftChainTimer === 0 && this.driftComboScore > 0) {
        bankedDrift = Math.round(this.driftComboScore * this.comboMultiplier);
        if (bankedDrift >= 20) {
          this.score += bankedDrift;
          this.totalDriftScore += bankedDrift;
        } else {
          bankedDrift = 0;
        }
        this.driftComboScore = 0;
      }
    }

    let landed = false;
    if (this.isAirborne || this.y > 0 || this.vy > 0) {
      const lowGravity = 13.5;
      this.y += this.vy * safeDt;
      this.vy -= lowGravity * safeDt;

      if (this.y <= 0) {
        this.y = 0;
        const impactVel = Math.abs(this.vy);
        this.vy = 0;
        this.isAirborne = false;
        landed = true;
        // Brief post-landing grace invulnerability so touching down near traffic is forgiving
        this.graceTimer = Math.max(this.graceTimer, 0.75);
        this.landingBounceVel = -Math.min(2.4, impactVel * 0.16);
        this.addShake(0.24);
      }
    }

    const springK = 140;
    const springDamp = 14;
    const springAcc = -springK * this.landingBounce - springDamp * this.landingBounceVel;
    this.landingBounceVel += springAcc * safeDt;
    this.landingBounce += this.landingBounceVel * safeDt;

    this.bobPhase += this.speed * 0.42 * worldDt;
    const bobAmp = this.isAirborne ? 0 : Math.min(0.022, this.speed * 0.00028);
    this.bobOffset = Math.sin(this.bobPhase) * bobAmp + this.landingBounce * 0.12;

    const speedRatio = Math.max(0, (this.speed - 25) / 70);
    let targetFovOffset = speedRatio * 11;
    if (this.isBoosting) targetFovOffset += 12;
    if (this.warpTimer > 0) targetFovOffset += 26;
    if (this.chronoTimer > 0) targetFovOffset -= 4;
    this.fovOffset += (targetFovOffset - this.fovOffset) * Math.min(1, safeDt * 7.5);

    if (this.shakeTrauma > 0) {
      this.shakeTrauma = Math.max(0, this.shakeTrauma - safeDt * 2.2);
      const mag = this.shakeTrauma * this.shakeTrauma * 0.18;
      this.shakeX = (Math.random() * 2 - 1) * mag;
      this.shakeY = (Math.random() * 2 - 1) * mag;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }

    const distDelta = this.speed * worldDt;
    this.distance += distDelta;
    this.score += distDelta * (this.isBoosting ? 2.5 : 1.2) * this.comboMultiplier;

    return { landed, worldDt, upshifted, bankedDrift };
  }
}
