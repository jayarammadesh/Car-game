export const RACE_TOTAL_LAPS = 3;
export const RACE_LAP_DISTANCE = 2000;
export const RACE_TOTAL_DISTANCE = RACE_TOTAL_LAPS * RACE_LAP_DISTANCE;
export const RACE_STORAGE_KEY = 'drift_legends_race_records_v1';

/**
 * Staggered 2x3 starting grid: P1-P5 ahead of Player (P6).
 */
export const GRID_SLOTS = Object.freeze([
  { rank: 1, distance: 35, x: -1.75 },
  { rank: 2, distance: 28, x: 1.75 },
  { rank: 3, distance: 21, x: -1.75 },
  { rank: 4, distance: 14, x: 1.75 },
  { rank: 5, distance: 7, x: -1.75 },
  { rank: 6, distance: 0, x: 1.75 }
]);

export const DEFAULT_RACE_RECORDS = Object.freeze({
  bestRaceTime: null,
  bestLapTime: null,
  trophies: Object.freeze({ gold: 0, silver: 0, bronze: 0 })
});

export function formatRaceTime(seconds) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
    return '--:--.--';
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const centis = Math.floor((seconds - Math.floor(seconds)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

export function formatOrdinalRank(rank) {
  if (rank === 1) return '1ST';
  if (rank === 2) return '2ND';
  if (rank === 3) return '3RD';
  return `${rank}TH`;
}

/**
 * Evaluates whether the player's countdown revving earned a Perfect Launch burst.
 */
export function evaluatePerfectLaunch(revLevel, isThrottlePressed) {
  const success = Boolean(isThrottlePressed) && Number(revLevel) >= 0.65;
  return {
    success,
    speedBonus: success ? 18 : 0,
    boostDuration: success ? 0.9 : 0
  };
}

function resolveStorage(explicitStorage) {
  if (explicitStorage !== undefined) return explicitStorage;
  try {
    return typeof globalThis !== 'undefined' && globalThis.localStorage ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

export function sanitizeRaceRecords(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const bestRaceTime =
    typeof src.bestRaceTime === 'number' && Number.isFinite(src.bestRaceTime) && src.bestRaceTime > 0
      ? src.bestRaceTime
      : null;
  const bestLapTime =
    typeof src.bestLapTime === 'number' && Number.isFinite(src.bestLapTime) && src.bestLapTime > 0
      ? src.bestLapTime
      : null;

  const t = src.trophies && typeof src.trophies === 'object' ? src.trophies : {};
  const toNonNegInt = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

  return {
    bestRaceTime,
    bestLapTime,
    trophies: {
      gold: toNonNegInt(t.gold),
      silver: toNonNegInt(t.silver),
      bronze: toNonNegInt(t.bronze)
    }
  };
}

export function loadRaceRecords(storage) {
  const target = resolveStorage(storage);
  if (!target) return sanitizeRaceRecords(null);
  try {
    const raw = target.getItem(RACE_STORAGE_KEY);
    if (!raw) return sanitizeRaceRecords(null);
    return sanitizeRaceRecords(JSON.parse(raw));
  } catch {
    return sanitizeRaceRecords(null);
  }
}

export function saveRaceResult({ finishTime, bestLap, rank }, storage) {
  const prev = loadRaceRecords(storage);
  const isValidFinish = typeof finishTime === 'number' && Number.isFinite(finishTime) && finishTime > 0;
  const isValidLap = typeof bestLap === 'number' && Number.isFinite(bestLap) && bestLap > 0;

  const isNewBestRace = isValidFinish && (prev.bestRaceTime === null || finishTime < prev.bestRaceTime);
  const isNewBestLap = isValidLap && (prev.bestLapTime === null || bestLap < prev.bestLapTime);

  const trophyEarned = rank === 1 ? 'gold' : rank === 2 ? 'silver' : rank === 3 ? 'bronze' : null;
  const next = {
    bestRaceTime: isNewBestRace ? finishTime : prev.bestRaceTime,
    bestLapTime: isNewBestLap ? bestLap : prev.bestLapTime,
    trophies: {
      gold: prev.trophies.gold + (trophyEarned === 'gold' ? 1 : 0),
      silver: prev.trophies.silver + (trophyEarned === 'silver' ? 1 : 0),
      bronze: prev.trophies.bronze + (trophyEarned === 'bronze' ? 1 : 0)
    }
  };

  const target = resolveStorage(storage);
  if (target) {
    try {
      target.setItem(RACE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota / privacy mode errors
    }
  }

  return {
    records: next,
    isNewBestRace,
    isNewBestLap,
    trophyEarned
  };
}

/**
 * Pure simulation of 3-lap championship race state, live 6-car ranking,
 * lap splits, countdown launch revving, and finish-line leaderboard gaps.
 */
export class RaceManager {
  constructor() {
    this.reset();
  }

  reset() {
    this.countdownTimer = 3.0;
    this.countdownStage = 3;
    this.revLevel = 0;
    this.perfectLaunch = false;

    this.raceTime = 0;
    this.currentLap = 1;
    this.currentLapStartTime = 0;
    this.lapTimes = [];
    this.bestLapTime = null;
    this.finished = false;
    this.playerFinishTime = null;
    this.playerRank = 6;
    this.standings = [];
    this.results = null;
  }

  updateCountdown(dt, throttleHeld) {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    const prevStage = this.countdownStage;
    this.countdownTimer = Math.max(0, this.countdownTimer - safeDt);

    if (throttleHeld) {
      this.revLevel = Math.min(1, this.revLevel + safeDt * 2.4);
    } else {
      this.revLevel = Math.max(0, this.revLevel - safeDt * 1.4);
    }

    let nextStage = 0;
    if (this.countdownTimer > 2.0) nextStage = 3;
    else if (this.countdownTimer > 1.0) nextStage = 2;
    else if (this.countdownTimer > 0) nextStage = 1;

    this.countdownStage = nextStage;
    const stageChanged = nextStage !== prevStage;

    return {
      stageChanged,
      stage: nextStage,
      go: nextStage === 0,
      revLevel: this.revLevel
    };
  }

  computeStandings(playerDistance, rivals = []) {
    const entries = [
      {
        id: 'player',
        name: 'YOU',
        isPlayer: true,
        color: '#f59e0b',
        distance: playerDistance,
        finished: this.finished,
        finishTime: this.playerFinishTime,
        speed: 0
      },
      ...rivals.map((r) => ({
        id: r.id,
        name: r.name,
        isPlayer: false,
        color: r.color || '#94a3b8',
        distance: r.distance,
        finished: Boolean(r.finished),
        finishTime: r.finishTime ?? null,
        speed: r.speed ?? 56
      }))
    ];

    entries.sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      return b.distance - a.distance;
    });

    entries.forEach((entry, idx) => {
      entry.rank = idx + 1;
    });

    this.standings = entries;
    const playerEntry = entries.find((e) => e.isPlayer);
    this.playerRank = playerEntry ? playerEntry.rank : 6;
    return this.standings;
  }

  _buildFinalResults() {
    const finalEntries = this.standings.map((entry) => {
      if (entry.finished && entry.finishTime !== null) {
        return { ...entry };
      }
      const remaining = Math.max(1, RACE_TOTAL_DISTANCE - entry.distance);
      const projectedSpeed = Math.max(28, entry.speed || 56);
      const projectedTime = this.raceTime + remaining / projectedSpeed;
      return {
        ...entry,
        finished: true,
        finishTime: projectedTime
      };
    });

    finalEntries.sort((a, b) => a.finishTime - b.finishTime);
    const leaderTime = finalEntries[0]?.finishTime ?? this.raceTime;

    finalEntries.forEach((entry, idx) => {
      entry.rank = idx + 1;
      entry.gap = Math.max(0, entry.finishTime - leaderTime);
    });

    const playerFinal = finalEntries.find((e) => e.isPlayer);
    this.playerRank = playerFinal ? playerFinal.rank : 6;
    this.standings = finalEntries;

    this.results = {
      rank: this.playerRank,
      finishTime: playerFinal?.finishTime ?? this.raceTime,
      bestLap: this.bestLapTime,
      lapTimes: [...this.lapTimes],
      standings: finalEntries
    };
    return this.results;
  }

  update(dt, playerDistance, rivals = []) {
    if (this.finished) {
      return {
        lapCompleted: null,
        isFinalLap: false,
        raceFinished: false,
        standings: this.standings,
        playerRank: this.playerRank
      };
    }

    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    this.raceTime += safeDt;

    let lapCompleted = null;
    let isFinalLap = false;
    let raceFinished = false;

    while (!this.finished && playerDistance >= this.currentLap * RACE_LAP_DISTANCE) {
      const lapDuration = Math.max(0.01, this.raceTime - this.currentLapStartTime);
      this.lapTimes.push(lapDuration);
      this.bestLapTime = this.bestLapTime === null ? lapDuration : Math.min(this.bestLapTime, lapDuration);
      this.currentLapStartTime = this.raceTime;
      lapCompleted = this.currentLap;

      if (this.currentLap >= RACE_TOTAL_LAPS) {
        this.finished = true;
        this.playerFinishTime = this.raceTime;
        raceFinished = true;
      } else {
        this.currentLap += 1;
        if (this.currentLap === RACE_TOTAL_LAPS) {
          isFinalLap = true;
        }
      }
    }

    this.computeStandings(playerDistance, rivals);
    if (raceFinished) {
      this._buildFinalResults();
    }

    return {
      lapCompleted,
      isFinalLap,
      raceFinished,
      standings: this.standings,
      playerRank: this.playerRank
    };
  }
}
