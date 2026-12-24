import './style.css';
import { GameEngine } from './engine/GameEngine.js';
import { SoundEngine } from './audio/SoundEngine.js';
import { UIManager } from './ui/UIManager.js';

const container = document.getElementById('game-container');
const sound = new SoundEngine();

let engine = null;

const ui = new UIManager({
  onStart: () => engine?.startNewRun(),
  onRestart: () => engine?.startNewRun(),
  onMainMenu: () => engine?.exitToMenu(),
  onSelectGameMode: (mode) => engine?.setGameMode(mode),
  onSelectTrackTheme: (theme) => engine?.setTrackTheme(theme),
  onOpenGarage: () => engine?.enterGarage(),
  onCloseGarage: () => engine?.exitGarageToMenu(),
  onDriveFromGarage: () => engine?.startNewRun(),
  onSelectGarageTab: (tab) => engine?.setGarageTab(tab),
  onUpdateCustomization: (partial, feedback) => engine?.updateCustomization(partial, feedback),
  onUpdateExtras: (partial, feedback) => engine?.updateExtras(partial, feedback),
  onRandomizeGarage: () => engine?.randomizeGarage(),
  onResetGarage: () => engine?.resetGarage(),
  onTogglePause: () => engine?.togglePause(),
  onCycleCamera: () => engine?.cycleCameraMode(),
  onTouchKey: (code, down) => engine?.setTouchKey(code, down),
  onFireEMP: () => engine?._fireEMP(),
  onToggleMute: () => {
    sound.init();
    const muted = sound.toggleMute();
    ui.setMuteLabel(muted);
  }
});

engine = new GameEngine(container, sound, ui);
