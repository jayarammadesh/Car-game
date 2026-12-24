import {
  FINISH_PRESETS,
  PAINT_PRESETS,
  RIM_COLOR_PRESETS,
  RIM_STYLE_PRESETS,
  SPOILER_PRESETS
} from '../engine/CarCustomization.js';
import {
  RACE_TOTAL_DISTANCE,
  formatOrdinalRank,
  formatRaceTime,
  loadRaceRecords
} from '../engine/RaceManager.js';
import {
  TRACK_THEMES,
  UNDERGLOW_PRESETS,
  getTrackTheme,
  getUnderglowPreset
} from '../engine/AtmosphereConfig.js';

const STORAGE_SCORE_KEY = 'neon_cockpit_highscore';
const STORAGE_DIST_KEY = 'neon_cockpit_best_distance';

/**
 * Manages motorsport overlays (Start showroom, Pause, Game Over),
 * on-screen telemetry HUD, camera toggle, mute/pause buttons, and localStorage records.
 */
export class UIManager {
  constructor(handlers) {
    this.handlers = handlers;

    this.startOverlay = document.getElementById('start-overlay');
    this.garageOverlay = document.getElementById('garage-overlay');
    this.pauseOverlay = document.getElementById('pause-overlay');
    this.gameoverOverlay = document.getElementById('gameover-overlay');
    this.raceResultsOverlay = document.getElementById('race-results-overlay');
    this.countdownOverlay = document.getElementById('countdown-overlay');
    this.raceHud = document.getElementById('race-hud');
    this.utilityBar = document.getElementById('utility-bar');
    this.telemetryHud = document.getElementById('telemetry-hud');
    this.statusToast = document.getElementById('status-toast');

    this.btnStart = document.getElementById('btn-start');
    this.btnCamera = document.getElementById('btn-camera');
    this.btnPause = document.getElementById('btn-pause');
    this.muteLabel = document.getElementById('mute-label');
    this.cameraLabel = document.getElementById('camera-label');
    this.startBestPill = document.getElementById('start-best-pill');
    this.startRaceRecords = document.getElementById('start-race-records');
    this.startBestDist = document.getElementById('start-best-distance');
    this.startHighScore = document.getElementById('start-high-score');
    this.modeButtons = Array.from(document.querySelectorAll('[data-game-mode]'));
    this.themeButtons = Array.from(document.querySelectorAll('[data-track-theme]'));
    this.touchControls = document.getElementById('touch-controls');
    this.touchEmpBtn = document.getElementById('touch-emp-btn');

    this.countdownNumber = document.getElementById('countdown-number');
    this.countdownRevFill = document.getElementById('countdown-rev-fill');
    this.countdownLights = Array.from(document.querySelectorAll('[data-cd-light]'));

    this.racePosVal = document.getElementById('race-pos-val');
    this.raceLapVal = document.getElementById('race-lap-val');
    this.raceTimer = document.getElementById('race-timer');
    this.raceBestLap = document.getElementById('race-best-lap');
    this.raceSlipstreamBadge = document.getElementById('race-slipstream-badge');
    this.raceProgressDots = document.getElementById('race-progress-dots');

    this.raceTrophyBadge = document.getElementById('race-trophy-badge');
    this.raceFinalRankHeading = document.getElementById('race-final-rank-heading');
    this.raceRecordBadge = document.getElementById('race-record-badge');
    this.raceFinalTime = document.getElementById('race-final-time');
    this.raceFinalBestLap = document.getElementById('race-final-bestlap');
    this.raceTrophyTotals = document.getElementById('race-trophy-totals');
    this.raceLeaderboardBody = document.getElementById('race-leaderboard-body');

    this.currentGameMode = 'ENDLESS';

    this.garagePaintSwatches = document.getElementById('garage-paint-swatches');
    this.garageCustomColor = document.getElementById('garage-custom-color');
    this.garageHexReadout = document.getElementById('garage-hex-readout');
    this.garageFinishOptions = document.getElementById('garage-finish-options');
    this.garageRimStyles = document.getElementById('garage-rim-styles');
    this.garageRimColors = document.getElementById('garage-rim-colors');
    this.garageSpoilerOptions = document.getElementById('garage-spoiler-options');
    this.garageUnderglowOptions = document.getElementById('garage-underglow-options');
    this.garageSpecSummary = document.getElementById('garage-spec-summary');
    this.garageTabButtons = Array.from(document.querySelectorAll('[data-garage-tab]'));
    this.garagePanels = Array.from(document.querySelectorAll('[data-garage-panel]'));

    this.hudSpeed = document.getElementById('hud-speed');
    this.hudGear = document.getElementById('hud-gear');
    this.hudRpmFill = document.getElementById('hud-rpm-fill');
    this.hudNitroFill = document.getElementById('hud-nitro-fill');
    this.hudDistance = document.getElementById('hud-distance');
    this.hudScore = document.getElementById('hud-score');
    this.hudComboRow = document.getElementById('hud-combo-row');
    this.hudComboBadge = document.getElementById('hud-combo-badge');
    this.hudDriftBank = document.getElementById('hud-drift-bank');
    this.hudComboFill = document.getElementById('hud-combo-fill');
    this.hudDriftBadge = document.getElementById('hud-drift-badge');
    this.hudDriftDeg = document.getElementById('hud-drift-deg');
    this.hudShieldBadge = document.getElementById('hud-shield-badge');
    this.hudEmpBadge = document.getElementById('hud-emp-badge');
    this.hudEffectBadge = document.getElementById('hud-effect-badge');

    this.finalDistance = document.getElementById('final-distance');
    this.finalScore = document.getElementById('final-score');
    this.finalHighScore = document.getElementById('final-highscore');
    this.finalTopSpeed = document.getElementById('final-topspeed');
    this.finalNearMiss = document.getElementById('final-nearmiss');
    this.finalCombo = document.getElementById('final-combo');
    this.newRecordBadge = document.getElementById('new-record-badge');

    this.toastTimer = null;

    this._buildGarageControls();
    this._bindButtons();
    this.refreshSavedRecords();
  }

  _buildGarageControls() {
    this.paintSwatchButtons = PAINT_PRESETS.map((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn';
      btn.style.backgroundColor = preset.hex;
      btn.title = preset.name;
      btn.setAttribute('aria-label', preset.name);
      btn.dataset.hex = preset.hex.toLowerCase();
      btn.addEventListener('click', () => {
        this.handlers.onUpdateCustomization?.({ paintColor: preset.hex }, 'click');
      });
      this.garagePaintSwatches.appendChild(btn);
      return btn;
    });

    this.finishButtons = FINISH_PRESETS.map((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'garage-opt-btn';
      btn.dataset.id = preset.id;
      btn.innerHTML = `<span class="garage-opt-title">${preset.name}</span><span class="garage-opt-desc">${preset.desc}</span>`;
      btn.addEventListener('click', () => {
        this.handlers.onUpdateCustomization?.({ finish: preset.id }, 'whoosh');
      });
      this.garageFinishOptions.appendChild(btn);
      return btn;
    });

    this.rimStyleButtons = RIM_STYLE_PRESETS.map((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'garage-opt-btn';
      btn.dataset.id = preset.id;
      btn.innerHTML = `<span class="garage-opt-title">${preset.name}</span>`;
      btn.addEventListener('click', () => {
        this.handlers.onUpdateCustomization?.({ rimStyle: preset.id }, 'click');
      });
      this.garageRimStyles.appendChild(btn);
      return btn;
    });

    this.rimColorButtons = RIM_COLOR_PRESETS.map((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-pill';
      btn.dataset.id = preset.id;
      btn.innerHTML = `<span class="swatch-chip" style="background:${preset.hex}"></span><span>${preset.name}</span>`;
      btn.addEventListener('click', () => {
        this.handlers.onUpdateCustomization?.({ rimColor: preset.id }, 'click');
      });
      this.garageRimColors.appendChild(btn);
      return btn;
    });

    this.spoilerButtons = SPOILER_PRESETS.map((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'garage-opt-btn';
      btn.dataset.id = preset.id;
      btn.innerHTML = `<span class="garage-opt-title">${preset.name}</span>`;
      btn.addEventListener('click', () => {
        this.handlers.onUpdateCustomization?.({ spoiler: preset.id }, 'whoosh');
      });
      this.garageSpoilerOptions.appendChild(btn);
      return btn;
    });

    this.underglowButtons = UNDERGLOW_PRESETS.map((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-pill';
      btn.dataset.id = preset.id;
      const chipColor = preset.id === 'none' ? '#2d333f' : preset.hex;
      btn.innerHTML = `<span class="swatch-chip" style="background:${chipColor}"></span><span>${preset.name}</span>`;
      btn.addEventListener('click', () => {
        this.handlers.onUpdateExtras?.({ underglow: preset.id }, 'click');
      });
      this.garageUnderglowOptions?.appendChild(btn);
      return btn;
    });
  }

  _bindButtons() {
    document.getElementById('btn-start').addEventListener('click', () => this.handlers.onStart());
    document.getElementById('btn-open-garage').addEventListener('click', () => this.handlers.onOpenGarage?.());
    document.getElementById('btn-garage-back').addEventListener('click', () => this.handlers.onCloseGarage?.());
    document.getElementById('btn-garage-drive').addEventListener('click', () => this.handlers.onDriveFromGarage?.());
    document.getElementById('btn-garage-random').addEventListener('click', () => this.handlers.onRandomizeGarage?.());
    document.getElementById('btn-garage-reset').addEventListener('click', () => this.handlers.onResetGarage?.());

    for (const modeBtn of this.modeButtons) {
      modeBtn.addEventListener('click', () => {
        this.handlers.onSelectGameMode?.(modeBtn.dataset.gameMode);
      });
    }

    for (const themeBtn of this.themeButtons) {
      themeBtn.addEventListener('click', () => {
        this.handlers.onSelectTrackTheme?.(themeBtn.dataset.trackTheme);
      });
    }

    if (this.touchControls) {
      const touchKeyBtns = this.touchControls.querySelectorAll('[data-touch-key]');
      for (const btn of touchKeyBtns) {
        const keyCode = btn.dataset.touchKey;
        const release = () => this.handlers.onTouchKey?.(keyCode, false);
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.handlers.onTouchKey?.(keyCode, true);
        });
        btn.addEventListener('pointerup', release);
        btn.addEventListener('pointercancel', release);
        btn.addEventListener('pointerleave', release);
      }
      this.touchEmpBtn?.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.handlers.onFireEMP?.();
      });
    }

    document.getElementById('btn-pause-menu').addEventListener('click', () => this.handlers.onMainMenu?.());
    document.getElementById('btn-race-rematch').addEventListener('click', () => this.handlers.onRestart());
    document.getElementById('btn-race-garage').addEventListener('click', () => this.handlers.onOpenGarage?.());
    document.getElementById('btn-race-menu').addEventListener('click', () => this.handlers.onMainMenu?.());

    for (const tabBtn of this.garageTabButtons) {
      tabBtn.addEventListener('click', () => {
        this.handlers.onSelectGarageTab?.(tabBtn.dataset.garageTab);
      });
    }

    this.garageCustomColor.addEventListener('input', (e) => {
      this.handlers.onUpdateCustomization?.({ paintColor: e.target.value }, 'silent');
    });
    this.garageCustomColor.addEventListener('change', (e) => {
      this.handlers.onUpdateCustomization?.({ paintColor: e.target.value }, 'click');
    });

    document.getElementById('btn-resume').addEventListener('click', () => this.handlers.onTogglePause());
    document.getElementById('btn-pause').addEventListener('click', () => this.handlers.onTogglePause());
    document.getElementById('btn-pause-restart').addEventListener('click', () => this.handlers.onRestart());
    document.getElementById('btn-restart').addEventListener('click', () => this.handlers.onRestart());
    document.getElementById('btn-mute').addEventListener('click', () => this.handlers.onToggleMute());
    document.getElementById('btn-pause-mute').addEventListener('click', () => this.handlers.onToggleMute());
    document.getElementById('btn-camera').addEventListener('click', () => this.handlers.onCycleCamera());
    document.getElementById('btn-pause-camera').addEventListener('click', () => this.handlers.onCycleCamera());
  }

  getSavedRecords() {
    try {
      const highScore = Number(localStorage.getItem(STORAGE_SCORE_KEY)) || 0;
      const bestDistance = Number(localStorage.getItem(STORAGE_DIST_KEY)) || 0;
      return { highScore, bestDistance };
    } catch {
      return { highScore: 0, bestDistance: 0 };
    }
  }

  saveRecords(score, distance) {
    const prev = this.getSavedRecords();
    const roundedScore = Math.floor(score);
    const roundedDist = Math.floor(distance);
    const isNewRecord = roundedScore > prev.highScore;

    const nextHighScore = Math.max(prev.highScore, roundedScore);
    const nextBestDist = Math.max(prev.bestDistance, roundedDist);

    try {
      localStorage.setItem(STORAGE_SCORE_KEY, String(nextHighScore));
      localStorage.setItem(STORAGE_DIST_KEY, String(nextBestDist));
    } catch {
      // Ignore storage quota / privacy mode restrictions
    }

    return {
      isNewRecord,
      highScore: nextHighScore,
      bestDistance: nextBestDist
    };
  }

  refreshSavedRecords() {
    const { highScore, bestDistance } = this.getSavedRecords();
    this.startHighScore.textContent = String(highScore);
    this.startBestDist.textContent = String(bestDistance);

    const raceRec = loadRaceRecords();
    const t = raceRec.trophies;
    this.startRaceRecords.textContent =
      `BEST RACE: ${formatRaceTime(raceRec.bestRaceTime)} | BEST LAP: ${formatRaceTime(raceRec.bestLapTime)} | TROPHIES: ${t.gold}G ${t.silver}S ${t.bronze}B`;
  }

  setGameMode(mode) {
    this.currentGameMode = mode;
    for (const btn of this.modeButtons) {
      btn.classList.toggle('active', btn.dataset.gameMode === mode);
    }
    const isRace = mode === 'RACE';
    this.btnStart.textContent = isRace ? 'START 3-LAP RACE [ENTER]' : 'START TOUGE RUN [ENTER]';
    this.startBestPill.classList.toggle('hidden', isRace);
    this.startRaceRecords.classList.toggle('hidden', !isRace);
  }

  setTrackTheme(themeId) {
    for (const btn of this.themeButtons) {
      btn.classList.toggle('active', btn.dataset.trackTheme === themeId);
    }
  }

  updateCountdown(stage, revLevel) {
    this.countdownNumber.textContent = stage > 0 ? String(stage) : 'GO!';
    this.countdownRevFill.style.width = `${Math.round(Math.max(0, Math.min(1, revLevel)) * 100)}%`;

    this.countdownLights.forEach((el, idx) => {
      el.classList.remove('red', 'green');
      if (stage === 0) {
        el.classList.add('green');
      } else if (stage === 3 && idx === 0) {
        el.classList.add('red');
      } else if (stage === 2 && idx <= 1) {
        el.classList.add('red');
      } else if (stage === 1) {
        el.classList.add('red');
      }
    });
  }

  updateRaceHUD(race, playerDistance, rivals, slipstreamActive) {
    this.racePosVal.textContent = formatOrdinalRank(race.playerRank);
    this.raceLapVal.textContent = `${race.currentLap} / 3`;
    this.raceTimer.textContent = formatRaceTime(race.raceTime);
    this.raceBestLap.textContent = formatRaceTime(race.bestLapTime);
    this.raceSlipstreamBadge.classList.toggle('hidden', !slipstreamActive);

    const clampPct = (dist) => `${Math.max(0, Math.min(100, (dist / RACE_TOTAL_DISTANCE) * 100)).toFixed(2)}%`;
    let html = '';
    for (const r of rivals) {
      html += `<span class="race-dot" title="${r.name}" style="left:${clampPct(r.distance)};background:${r.color}"></span>`;
    }
    html += `<span class="race-dot player" title="YOU" style="left:${clampPct(playerDistance)}"></span>`;
    this.raceProgressDots.innerHTML = html;
  }

  _renderRaceResults(summary) {
    const { raceResults, saveInfo } = summary;
    const rank = raceResults.rank;
    this.raceFinalRankHeading.textContent = `${formatOrdinalRank(rank)} PLACE`;

    if (rank === 1) {
      this.raceTrophyBadge.textContent = 'GOLD TROPHY — CHAMPION';
    } else if (rank === 2) {
      this.raceTrophyBadge.textContent = 'SILVER TROPHY — PODIUM';
    } else if (rank === 3) {
      this.raceTrophyBadge.textContent = 'BRONZE TROPHY — PODIUM';
    } else {
      this.raceTrophyBadge.textContent = 'CHAMPIONSHIP FINISHER';
    }

    this.raceRecordBadge.classList.toggle('hidden', !(saveInfo?.isNewBestRace || saveInfo?.isNewBestLap));
    this.raceFinalTime.textContent = formatRaceTime(raceResults.finishTime);
    this.raceFinalBestLap.textContent = formatRaceTime(raceResults.bestLap);

    const t = saveInfo?.records?.trophies ?? { gold: 0, silver: 0, bronze: 0 };
    this.raceTrophyTotals.textContent = `${t.gold} / ${t.silver} / ${t.bronze}`;

    this.raceLeaderboardBody.innerHTML = raceResults.standings
      .map((entry) => {
        const gapStr = entry.rank === 1 ? 'LEADER' : `+${entry.gap.toFixed(2)}s`;
        return `<tr class="${entry.isPlayer ? 'is-player' : ''}">
          <td>${formatOrdinalRank(entry.rank)}</td>
          <td>${entry.name}</td>
          <td>${formatRaceTime(entry.finishTime)}</td>
          <td>${gapStr}</td>
        </tr>`;
      })
      .join('');
  }

  setMuteLabel(muted) {
    this.muteLabel.textContent = muted ? 'AUDIO: OFF' : 'AUDIO: ON';
  }

  setCameraLabel(mode) {
    this.cameraLabel.textContent = `CAM: ${mode} [C]`;
  }

  syncGarageUI(config, activeTab = 'paint', extras = null) {
    for (const btn of this.garageTabButtons) {
      btn.classList.toggle('active', btn.dataset.garageTab === activeTab);
    }
    for (const panel of this.garagePanels) {
      panel.classList.toggle('hidden', panel.dataset.garagePanel !== activeTab);
    }

    const activeHex = config.paintColor.toLowerCase();
    let matchedPreset = null;
    for (const btn of this.paintSwatchButtons) {
      const match = btn.dataset.hex === activeHex;
      btn.classList.toggle('active', match);
      if (match) matchedPreset = btn.title;
    }

    this.garageCustomColor.value = activeHex;
    this.garageHexReadout.textContent = activeHex;
    this.garageCustomColor.closest('.custom-color-picker')?.classList.toggle('active', !matchedPreset);

    for (const btn of this.finishButtons) {
      btn.classList.toggle('active', btn.dataset.id === config.finish);
    }
    for (const btn of this.rimStyleButtons) {
      btn.classList.toggle('active', btn.dataset.id === config.rimStyle);
    }
    for (const btn of this.rimColorButtons) {
      btn.classList.toggle('active', btn.dataset.id === config.rimColor);
    }
    for (const btn of this.spoilerButtons) {
      btn.classList.toggle('active', btn.dataset.id === config.spoiler);
    }
    if (extras && this.underglowButtons) {
      for (const btn of this.underglowButtons) {
        btn.classList.toggle('active', btn.dataset.id === extras.underglow);
      }
    }

    const paintName = matchedPreset ?? activeHex.toUpperCase();
    const finishName = FINISH_PRESETS.find((p) => p.id === config.finish)?.name ?? config.finish;
    const rimName = RIM_STYLE_PRESETS.find((p) => p.id === config.rimStyle)?.name ?? config.rimStyle;
    const spoilerName = SPOILER_PRESETS.find((p) => p.id === config.spoiler)?.name ?? config.spoiler;
    const glowName = extras ? getUnderglowPreset(extras.underglow).name : '';
    const themeName = extras ? getTrackTheme(extras.trackTheme).name : '';
    const extraParts = [glowName && `Glow: ${glowName}`, themeName].filter(Boolean);
    this.garageSpecSummary.textContent = [paintName, finishName, rimName, spoilerName, ...extraParts]
      .join(' • ')
      .toUpperCase();
  }

  showState(state, summary = null, cameraMode = 'CHASE') {
    const mode = summary?.mode ?? this.currentGameMode;
    this.startOverlay.classList.toggle('hidden', state !== 'MENU');
    this.garageOverlay.classList.toggle('hidden', state !== 'GARAGE');
    this.pauseOverlay.classList.toggle('hidden', state !== 'PAUSED');
    this.gameoverOverlay.classList.toggle('hidden', state !== 'GAME_OVER');
    this.raceResultsOverlay.classList.toggle('hidden', state !== 'RACE_RESULTS');
    this.countdownOverlay.classList.toggle('hidden', state !== 'COUNTDOWN');
    this.raceHud.classList.toggle('hidden', state !== 'PLAYING' || mode !== 'RACE');

    this.utilityBar.classList.toggle('hidden', state === 'MENU' || state === 'RACE_FINISH' || state === 'RACE_RESULTS');
    const hideRunButtons = state === 'GARAGE';
    const hidePauseBtn = state === 'GARAGE' || state === 'COUNTDOWN';
    this.btnCamera.classList.toggle('hidden', hideRunButtons);
    this.btnPause.classList.toggle('hidden', hidePauseBtn);
    this.telemetryHud.classList.toggle('hidden', state !== 'PLAYING' || cameraMode === 'COCKPIT');
    this.touchControls?.classList.toggle('hidden', state !== 'PLAYING');

    if (state === 'MENU') {
      this.refreshSavedRecords();
    } else if (state === 'GAME_OVER' && summary) {
      const { isNewRecord, highScore } = this.saveRecords(summary.score, summary.distance);
      this.finalDistance.textContent = `${Math.floor(summary.distance)} m`;
      this.finalScore.textContent = String(Math.floor(summary.score));
      this.finalHighScore.textContent = String(highScore);
      this.finalTopSpeed.textContent = `${Math.round(summary.topSpeed * 3.6)} km/h`;
      if (this.finalNearMiss) this.finalNearMiss.textContent = String(summary.nearMisses ?? 0);
      if (this.finalCombo) this.finalCombo.textContent = `x${summary.bestCombo ?? 1}`;
      this.newRecordBadge.classList.toggle('hidden', !isNewRecord);
    } else if (state === 'RACE_RESULTS' && summary?.raceResults) {
      this._renderRaceResults(summary);
    }
  }

  updateTelemetry(physics, cameraMode) {
    // Keep external telemetry HUD hidden in COCKPIT mode since Cockpit has its own diegetic cluster
    const showExternalHud = cameraMode !== 'COCKPIT';
    this.telemetryHud.classList.toggle('hidden', !showExternalHud);
    if (!showExternalHud) return;

    this.hudSpeed.textContent = String(physics.getSpeedKmh());
    this.hudGear.textContent = String(physics.gear);
    this.hudRpmFill.style.width = `${Math.round(physics.rpmNorm * 100)}%`;
    this.hudNitroFill.style.width = `${Math.round(Math.max(0, Math.min(100, physics.nitro)))}%`;
    this.hudDistance.textContent = `${Math.floor(physics.distance)} m`;
    this.hudScore.textContent = String(Math.floor(physics.score));

    if (this.hudComboRow) {
      const showCombo = physics.comboMultiplier > 1 || physics.driftComboScore >= 15;
      this.hudComboRow.classList.toggle('hidden', !showCombo);
      if (showCombo) {
        this.hudComboBadge.textContent = `x${physics.comboMultiplier} COMBO`;
        this.hudDriftBank.textContent =
          physics.driftComboScore >= 10 ? `+${Math.round(physics.driftComboScore)} DRIFT` : 'NEAR MISS CHAIN';
        const timerPct = physics.comboMultiplier > 1 ? Math.min(100, (physics.comboTimer / 4.2) * 100) : 100;
        this.hudComboFill.style.width = `${Math.round(timerPct)}%`;
      }
    }

    const driftDeg = Math.abs(Math.round((physics.driftAngle * 180) / Math.PI));
    const isDrifting = driftDeg >= 5;
    this.hudDriftBadge.classList.toggle('hidden', !isDrifting);
    if (isDrifting) {
      this.hudDriftDeg.textContent = `${driftDeg}°`;
    }

    this.hudShieldBadge.textContent = physics.hasShield ? 'SHIELD ON' : 'SHIELD OFF';
    this.hudShieldBadge.classList.toggle('active-shield', physics.hasShield);

    const hasEMP = physics.storedGadget === 'emp';
    this.hudEmpBadge.textContent = hasEMP ? 'EMP [SPACE]' : 'EMP EMPTY';
    this.hudEmpBadge.classList.toggle('active-emp', hasEMP);

    let activeText = '';
    if (physics.warpTimer > 0) activeText = `WARP ${physics.warpTimer.toFixed(1)}s`;
    else if (physics.phaseTimer > 0) activeText = `PHASE ${physics.phaseTimer.toFixed(1)}s`;
    else if (physics.magnetTimer > 0) activeText = `MAGNET ${physics.magnetTimer.toFixed(1)}s`;
    else if (physics.chronoTimer > 0) activeText = `CHRONO ${physics.chronoTimer.toFixed(1)}s`;
    else if (physics.isAirborne) activeText = 'AIRBORNE';
    else if (physics.graceTimer > 0) activeText = `GRACE ${physics.graceTimer.toFixed(1)}s`;

    this.hudEffectBadge.classList.toggle('hidden', !activeText);
    if (activeText) this.hudEffectBadge.textContent = activeText;
  }

  showToast(message, color = '#f59e0b') {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.statusToast.textContent = message;
    this.statusToast.style.color = color;
    this.statusToast.style.borderColor = color;
    this.statusToast.classList.remove('hidden');

    this.statusToast.style.animation = 'none';
    void this.statusToast.offsetWidth;
    this.statusToast.style.animation = '';

    this.toastTimer = setTimeout(() => {
      this.statusToast.classList.add('hidden');
    }, 1800);
  }
}
