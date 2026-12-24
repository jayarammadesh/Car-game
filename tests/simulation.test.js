import test from 'node:test';
import assert from 'node:assert/strict';
import { CarPhysics, CAR_X_LIMIT, HIGHWAY_LANES } from '../src/engine/CarPhysics.js';
import { checkObstacleHit, detectNearMisses, selectCleanestLane } from '../src/engine/TrafficManager.js';
import {
  DEFAULT_EXTRAS,
  EXTRAS_STORAGE_KEY,
  TRACK_THEMES,
  UNDERGLOW_PRESETS,
  loadExtras,
  sanitizeExtras,
  saveExtras
} from '../src/engine/AtmosphereConfig.js';
import {
  DEFAULT_CUSTOMIZATION,
  FINISH_PRESETS,
  GARAGE_STORAGE_KEY,
  PAINT_PRESETS,
  RIM_COLOR_PRESETS,
  RIM_STYLE_PRESETS,
  SPOILER_PRESETS,
  deserializeCustomization,
  getFinishParams,
  getRimColorParams,
  loadCustomization,
  randomizeCustomization,
  resetCustomization,
  sanitizeCustomization,
  saveCustomization,
  serializeCustomization
} from '../src/engine/CarCustomization.js';
import {
  RACE_LAP_DISTANCE,
  RACE_STORAGE_KEY,
  RACE_TOTAL_DISTANCE,
  RaceManager,
  evaluatePerfectLaunch,
  formatOrdinalRank,
  formatRaceTime,
  loadRaceRecords,
  saveRaceResult
} from '../src/engine/RaceManager.js';

const NO_INPUT = { accel: false, brake: false, left: false, right: false, boost: false };

test('CarPhysics accelerates, brakes, and boosts with nitro drain & recharge', () => {
  const car = new CarPhysics();
  const initialSpeed = car.speed;

  for (let i = 0; i < 30; i++) {
    car.update(0.016, { ...NO_INPUT, accel: true });
  }
  assert.ok(car.speed > initialSpeed, 'Speed should increase when accelerating');

  const preBoostNitro = car.nitro;
  for (let i = 0; i < 20; i++) {
    car.update(0.016, { ...NO_INPUT, boost: true });
  }
  assert.ok(car.isBoosting, 'Car should enter boosting state');
  assert.ok(car.nitro < preBoostNitro, 'Boost should drain nitro');

  const drainedNitro = car.nitro;
  for (let i = 0; i < 30; i++) {
    car.update(0.016, NO_INPUT);
  }
  assert.ok(!car.isBoosting, 'Car should stop boosting');
  assert.ok(car.nitro > drainedNitro, 'Nitro should passively recharge');

  const beforeBrake = car.speed;
  for (let i = 0; i < 30; i++) {
    car.update(0.016, { ...NO_INPUT, brake: true });
  }
  assert.ok(car.speed < beforeBrake, 'Braking should reduce speed');
});

test('CarPhysics clamps steering within highway guardrails and updates steering wheel smoothly', () => {
  const car = new CarPhysics();
  for (let i = 0; i < 120; i++) {
    car.update(0.016, { ...NO_INPUT, right: true });
  }
  assert.ok(car.x <= CAR_X_LIMIT, 'Car X must stay within right guardrail');
  assert.ok(car.steerVisual > 0.5, 'Steering visual should track right turn');

  for (let i = 0; i < 240; i++) {
    car.update(0.016, { ...NO_INPUT, left: true });
  }
  assert.ok(car.x >= -CAR_X_LIMIT, 'Car X must stay within left guardrail');
  assert.ok(car.steerVisual < -0.5, 'Steering visual should track left turn');
});

test('Anti-Gravity Ramp launches car airborne and triggers landing bounce on touchdown', () => {
  const car = new CarPhysics();
  car.launchAntiGrav();
  assert.equal(car.isAirborne, true);

  let maxY = 0;
  let landedSeen = false;
  for (let i = 0; i < 200; i++) {
    const res = car.update(0.016, NO_INPUT);
    if (car.y > maxY) maxY = car.y;
    if (res.landed) {
      landedSeen = true;
      break;
    }
  }

  assert.ok(maxY > 4.0, `Expected significant low-gravity arc height, got ${maxY}`);
  assert.equal(landedSeen, true, 'Car should eventually land cleanly');
  assert.equal(car.isAirborne, false);
  assert.equal(car.y, 0);
  assert.ok(car.graceTimer >= 0.7, 'Landing from ramp should grant brief grace invulnerability');
});

test('Chrono-Slow scales worldDt while keeping player steering responsive', () => {
  const normalCar = new CarPhysics();
  const chronoCar = new CarPhysics();
  chronoCar.activateChronoSlow();

  const resNormal = normalCar.update(0.016, { ...NO_INPUT, right: true });
  const resChrono = chronoCar.update(0.016, { ...NO_INPUT, right: true });

  assert.ok(resChrono.worldDt < resNormal.worldDt, 'Chrono-Slow must slow down worldDt');
  assert.ok(
    Math.abs(chronoCar.x - normalCar.x) < 0.001,
    'Lateral steering displacement must stay full-speed during Chrono-Slow'
  );
});

test('Warp Portal and EMP gadget state transitions work correctly', () => {
  const car = new CarPhysics();
  const distBefore = car.distance;
  car.activateWarp();
  assert.ok(car.warpTimer > 1.0);
  assert.ok(car.distance > distBefore + 100);

  assert.equal(car.consumeEMP(), false, 'Cannot fire EMP when slot is empty');
  car.storeEMP();
  assert.equal(car.storedGadget, 'emp');
  assert.equal(car.consumeEMP(), true, 'Should consume stored EMP on activation');
  assert.equal(car.storedGadget, null);
});

test('checkObstacleHit respects car altitude for jumping over traffic', () => {
  const sedan = { x: 1.75, z: 0, width: 1.85, height: 1.35, length: 4.1 };
  assert.equal(checkObstacleHit(1.75, 0, sedan), true, 'Ground collision should register');
  assert.equal(checkObstacleHit(1.75, 2.2, sedan), false, 'Airborne car should fly cleanly over sedan');
  assert.equal(checkObstacleHit(-1.75, 0, sedan), false, 'Adjacent lane should not collide');
});

test('Phase-Shift Cloak activates 4-second ghost timer and decays cleanly', () => {
  const car = new CarPhysics();
  const scoreBefore = car.score;
  car.activatePhaseShift();

  assert.equal(car.phaseTimer, 4.0);
  assert.ok(car.score > scoreBefore);

  // Advance 2.0 seconds
  for (let i = 0; i < 40; i++) {
    car.update(0.05, NO_INPUT);
  }
  assert.ok(car.phaseTimer > 1.9 && car.phaseTimer < 2.1, `Expected ~2.0s left, got ${car.phaseTimer}`);

  // Advance another 2.2 seconds until expired
  for (let i = 0; i < 45; i++) {
    car.update(0.05, NO_INPUT);
  }
  assert.equal(car.phaseTimer, 0);
});

test('Lane-Snap Magnet Rail pulls car into cleanest open lane and rapidly refills nitro', () => {
  const car = new CarPhysics();
  car.x = -5.25;
  car.nitro = 15;

  const targetLane = HIGHWAY_LANES[2]; // +1.75
  car.activateMagnetRail(targetLane);

  for (let i = 0; i < 60; i++) {
    car.update(0.016, NO_INPUT, targetLane);
  }

  assert.ok(Math.abs(car.x - targetLane) < 0.15, `Car should snap near ${targetLane}, got ${car.x}`);
  assert.ok(car.nitro > 65, `Magnet rail should rapidly refill nitro, got ${car.nitro}`);
});

test('selectCleanestLane picks lane with maximum obstacle clearance ahead', () => {
  const obstacles = [
    { active: true, blasted: false, x: HIGHWAY_LANES[0], z: -30 },
    { active: true, blasted: false, x: HIGHWAY_LANES[1], z: -45 },
    { active: true, blasted: false, x: HIGHWAY_LANES[3], z: -20 }
  ];

  // Lane index 2 (+1.75) is completely unobstructed
  const chosen = selectCleanestLane(HIGHWAY_LANES[0], obstacles);
  assert.equal(chosen, HIGHWAY_LANES[2]);
});

test('Drift physics builds slip-angle yaw and counter-steers front wheels during sharp slides', () => {
  const car = new CarPhysics();
  car.x = -3.5;
  car.speed = 65;

  // Hard right carve + trail brake initiates deeper drift angle
  for (let i = 0; i < 24; i++) {
    car.update(0.016, { ...NO_INPUT, right: true, brake: true });
  }
  assert.ok(car.driftAngle < -0.15, `Expected negative right-drift yaw, got ${car.driftAngle}`);

  // Release steer while sliding: front wheels should counter-steer opposite to slide
  car.update(0.016, NO_INPUT);
  assert.ok(car.steerAngle < -0.1, `Front wheels should counter-steer into slide, got ${car.steerAngle}`);
});

test('Simulated 6-speed gearbox upshifts and triggers exhaust backfire flash', () => {
  const car = new CarPhysics();
  const initialGear = car.gear;
  let upshiftFlashSeen = false;

  for (let i = 0; i < 80; i++) {
    car.update(0.016, { ...NO_INPUT, boost: true });
    if (car.gearShiftFlash > 0) upshiftFlashSeen = true;
  }

  assert.ok(car.gear > initialGear, `Gear should upshift under boost (${initialGear} -> ${car.gear})`);
  assert.equal(upshiftFlashSeen, true, 'Upshift should trigger gearShiftFlash backfire');
  assert.ok(car.pitch > 0.01, 'Boost acceleration should pitch chassis nose upward');
});

test('CarCustomization exposes complete preset catalogs and falls back to defaults safely', () => {
  assert.equal(GARAGE_STORAGE_KEY, 'drift_car_garage_v1');
  assert.equal(PAINT_PRESETS.length, 8);
  assert.equal(FINISH_PRESETS.length, 4);
  assert.equal(RIM_STYLE_PRESETS.length, 4);
  assert.equal(RIM_COLOR_PRESETS.length, 4);
  assert.equal(SPOILER_PRESETS.length, 4);

  assert.deepEqual(loadCustomization(null), DEFAULT_CUSTOMIZATION);
  assert.deepEqual(deserializeCustomization('not-json{'), DEFAULT_CUSTOMIZATION);

  const throwingStorage = {
    getItem() {
      throw new Error('Storage disabled');
    },
    setItem() {
      throw new Error('Quota exceeded');
    }
  };
  assert.deepEqual(loadCustomization(throwingStorage), DEFAULT_CUSTOMIZATION);
  assert.deepEqual(saveCustomization({ paintColor: '#1a53c8' }, throwingStorage), {
    ...DEFAULT_CUSTOMIZATION,
    paintColor: '#1a53c8'
  });
});

test('CarCustomization sanitizes invalid keys, normalizes hex colors, and strips unknown properties', () => {
  const sanitized = sanitizeCustomization({
    paintColor: '  #F0A  ',
    finish: 'chrome',
    rimStyle: 'invalid_rim',
    rimColor: 'satin_bronze',
    spoiler: 42,
    extraHackerKey: 'should_not_persist'
  });

  assert.deepEqual(sanitized, {
    paintColor: '#ff00aa',
    finish: 'chrome',
    rimStyle: DEFAULT_CUSTOMIZATION.rimStyle,
    rimColor: 'satin_bronze',
    spoiler: DEFAULT_CUSTOMIZATION.spoiler
  });
  assert.equal('extraHackerKey' in sanitized, false);

  const invalidHex = sanitizeCustomization({ paintColor: 'red' });
  assert.equal(invalidHex.paintColor, DEFAULT_CUSTOMIZATION.paintColor);
});

test('CarCustomization serializes, persists to drift_car_garage_v1, randomizes, and resets cleanly', () => {
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v))
  };

  const customSpec = {
    paintColor: '#1A53C8',
    finish: 'satin_matte',
    rimStyle: 'turbofan',
    rimColor: 'motorsport_gold',
    spoiler: 'ducktail'
  };

  const saved = saveCustomization(customSpec, mockStorage);
  assert.equal(store.has(GARAGE_STORAGE_KEY), true);
  assert.deepEqual(loadCustomization(mockStorage), saved);
  assert.deepEqual(deserializeCustomization(serializeCustomization(saved)), saved);

  const finishParams = getFinishParams('chrome');
  assert.equal(finishParams.metalness, 1.0);
  assert.equal(getRimColorParams('unknown_color').id, DEFAULT_CUSTOMIZATION.rimColor);

  const randomSpec = randomizeCustomization(() => 0.5);
  assert.deepEqual(sanitizeCustomization(randomSpec), randomSpec);

  const resetSpec = resetCustomization(mockStorage);
  assert.deepEqual(resetSpec, DEFAULT_CUSTOMIZATION);
  assert.deepEqual(loadCustomization(mockStorage), DEFAULT_CUSTOMIZATION);
});

test('RaceManager ranks 6 cars accurately across overtakes and finished racers', () => {
  const race = new RaceManager();
  const rivals = [
    { id: 'kai', name: 'KAI', distance: 35, finished: false, finishTime: null, speed: 64 },
    { id: 'ren', name: 'REN', distance: 28, finished: false, finishTime: null, speed: 63 },
    { id: 'sora', name: 'SORA', distance: 21, finished: false, finishTime: null, speed: 61 },
    { id: 'taku', name: 'TAKU', distance: 14, finished: false, finishTime: null, speed: 60 },
    { id: 'yuki', name: 'YUKI', distance: 7, finished: false, finishTime: null, speed: 58 }
  ];

  // Player starts P6 at 0m
  race.update(0.5, 0, rivals);
  assert.equal(race.playerRank, 6);

  // Player overtakes 3 rivals to reach P3
  race.update(1.0, 25, rivals);
  assert.equal(race.playerRank, 3);
  assert.equal(race.standings[0].name, 'KAI');
  assert.equal(race.standings[2].isPlayer, true);

  // Already-finished rival with earlier finishTime stays ahead even if player reaches finish later
  rivals[0].finished = true;
  rivals[0].finishTime = 90.0;
  rivals[0].distance = RACE_TOTAL_DISTANCE;
  race.update(1.0, 5990, rivals);
  assert.equal(race.standings[0].id, 'kai');
});

test('RaceManager tracks lap transitions, best lap splits, and 6000m finish gaps', () => {
  const race = new RaceManager();
  const rivals = [
    { id: 'kai', name: 'KAI', distance: 5900, finished: false, finishTime: null, speed: 60 },
    { id: 'ren', name: 'REN', distance: 5800, finished: false, finishTime: null, speed: 60 },
    { id: 'sora', name: 'SORA', distance: 5700, finished: false, finishTime: null, speed: 60 },
    { id: 'taku', name: 'TAKU', distance: 5600, finished: false, finishTime: null, speed: 60 },
    { id: 'yuki', name: 'YUKI', distance: 5500, finished: false, finishTime: null, speed: 60 }
  ];

  // Complete Lap 1 at 30.0s
  for (let i = 0; i < 300; i++) {
    race.update(0.1, i === 299 ? RACE_LAP_DISTANCE : 1000, rivals);
  }
  assert.equal(race.currentLap, 2);
  assert.equal(race.lapTimes.length, 1);

  // Complete Lap 2 faster (25.0s) -> triggers Final Lap flag
  let finalLapEvent = null;
  for (let i = 0; i < 250; i++) {
    finalLapEvent = race.update(0.1, i === 249 ? RACE_LAP_DISTANCE * 2 : 3000, rivals);
  }
  assert.equal(race.currentLap, 3);
  assert.equal(finalLapEvent.isFinalLap, true);
  assert.ok(Math.abs(race.bestLapTime - 25.0) < 0.05);

  // Cross Finish Line at 6000m in 28.0s -> total 83.0s, P1!
  let finishEvent = null;
  for (let i = 0; i < 280; i++) {
    finishEvent = race.update(0.1, i === 279 ? RACE_TOTAL_DISTANCE : 5995, rivals);
  }
  assert.equal(finishEvent.raceFinished, true);
  assert.equal(race.finished, true);
  assert.equal(race.results.rank, 1);
  assert.equal(race.results.standings[0].gap, 0);
  assert.ok(race.results.standings[1].gap > 0, 'Trailing rival should have positive gap delta');
  assert.equal(formatOrdinalRank(1), '1ST');
  assert.equal(formatRaceTime(83.25), '01:23.25');
});

test('RaceManager evaluates countdown Perfect Launch window and persists race records', () => {
  const race = new RaceManager();
  let lastRes = null;
  for (let i = 0; i < 31; i++) {
    lastRes = race.updateCountdown(0.1, true);
  }
  assert.equal(lastRes.go, true);
  assert.ok(lastRes.revLevel >= 0.65);

  const perfect = evaluatePerfectLaunch(lastRes.revLevel, true);
  assert.equal(perfect.success, true);
  assert.ok(perfect.speedBonus > 0 && perfect.boostDuration > 0);

  const missed = evaluatePerfectLaunch(0.4, true);
  assert.equal(missed.success, false);
  const noThrottle = evaluatePerfectLaunch(0.95, false);
  assert.equal(noThrottle.success, false);

  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v))
  };

  const empty = loadRaceRecords(mockStorage);
  assert.equal(empty.bestRaceTime, null);
  assert.deepEqual(empty.trophies, { gold: 0, silver: 0, bronze: 0 });

  const firstSave = saveRaceResult({ finishTime: 92.4, bestLap: 29.8, rank: 2 }, mockStorage);
  assert.equal(store.has(RACE_STORAGE_KEY), true);
  assert.equal(firstSave.isNewBestRace, true);
  assert.equal(firstSave.trophyEarned, 'silver');
  assert.deepEqual(firstSave.records.trophies, { gold: 0, silver: 1, bronze: 0 });

  const secondSave = saveRaceResult({ finishTime: 86.1, bestLap: 27.5, rank: 1 }, mockStorage);
  assert.equal(secondSave.isNewBestRace, true);
  assert.equal(secondSave.isNewBestLap, true);
  assert.equal(secondSave.records.bestRaceTime, 86.1);
  assert.equal(secondSave.records.bestLapTime, 27.5);
  assert.deepEqual(secondSave.records.trophies, { gold: 1, silver: 1, bronze: 0 });
});

test('detectNearMisses triggers once for tight non-colliding passes and ignores collisions or far lanes', () => {
  const obstacles = [
    { active: true, blasted: false, nearMissed: false, x: 1.75, z: 0.4, width: 1.85, height: 1.35, length: 4.1 },
    { active: true, blasted: false, nearMissed: false, x: -5.25, z: 0.4, width: 1.85, height: 1.35, length: 4.1 },
    { active: true, blasted: false, nearMissed: false, x: -1.75, z: 0.0, width: 1.85, height: 1.35, length: 4.1 }
  ];

  // Player at x = -0.35 passes closely by x = 1.75 (diff = 2.1 < 0.925 + 1.85 = 2.775)
  // while colliding with x = -1.75 (not a near miss) and ignoring far lane x = -5.25.
  const firstPass = detectNearMisses(-0.35, 0, obstacles);
  assert.equal(firstPass.length, 1);
  assert.equal(firstPass[0].x, 1.75);
  assert.equal(obstacles[0].nearMissed, true);

  // Subsequent frame should not double-count the same obstacle
  const repeatPass = detectNearMisses(-0.35, 0, obstacles);
  assert.equal(repeatPass.length, 0);
});

test('CarPhysics builds near-miss combo multiplier, refills nitro, and banks drift chains cleanly', () => {
  const car = new CarPhysics();
  car.nitro = 40;
  const scoreBefore = car.score;

  const first = car.registerNearMiss(1);
  assert.equal(first.combo, 2);
  assert.equal(car.nearMissCount, 1);
  assert.equal(car.nitro, 52);
  assert.ok(car.score > scoreBefore);

  car.registerNearMiss(4);
  assert.equal(car.comboMultiplier, 5, 'Combo multiplier caps at x5');
  assert.equal(car.bestCombo, 5);

  // Build a drift and then straighten out for > 1.15s to bank drift score
  car.x = -3.5;
  car.speed = 66;
  for (let i = 0; i < 30; i++) {
    car.update(0.016, { ...NO_INPUT, right: true, brake: true });
  }
  assert.ok(car.driftComboScore > 0, 'Active drift should accumulate driftComboScore');

  let totalBanked = 0;
  for (let i = 0; i < 90; i++) {
    const res = car.update(0.02, NO_INPUT);
    totalBanked += res.bankedDrift;
  }
  assert.ok(totalBanked > 0, `Straightening out after drift should bank score, got ${totalBanked}`);
  assert.equal(car.driftComboScore, 0);
});

test('AtmosphereConfig validates track themes and underglow presets with safe storage fallback', () => {
  assert.equal(TRACK_THEMES.length, 3);
  assert.equal(UNDERGLOW_PRESETS.length, 6);
  assert.deepEqual(loadExtras(null), DEFAULT_EXTRAS);

  const sanitized = sanitizeExtras({ trackTheme: 'midnight', underglow: 'invalid_glow', extra: 123 });
  assert.deepEqual(sanitized, { trackTheme: 'midnight', underglow: DEFAULT_EXTRAS.underglow });

  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v))
  };
  const saved = saveExtras({ trackTheme: 'rain', underglow: 'magenta' }, mockStorage);
  assert.equal(store.has(EXTRAS_STORAGE_KEY), true);
  assert.deepEqual(loadExtras(mockStorage), saved);
});
