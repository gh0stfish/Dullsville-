// Entry point: creates the Phaser game with the brief's settings (section 4).

import * as Phaser from 'phaser';
import './systems/keyboardFix.js';   // each key press counts once (see the file)
import { DEBUG_ALLOWED } from './config.js';
import { DebugOverlay } from './systems/DebugOverlay.js';
import { touchControls } from './systems/TouchControls.js';
import { computeFit, fitGame, enableFullscreenOnFirstTap } from './systems/Screen.js';
import { listenForInstallPrompt } from './systems/Install.js';

// Must start listening before the browser offers installation (it can be very early).
listenForInstallPrompt();

import { BootScene } from './scenes/BootScene.js';
import { PreloadScene } from './scenes/PreloadScene.js';
import { SplashScene } from './scenes/SplashScene.js';
import { MainMenuScene } from './scenes/MainMenuScene.js';
import { SettingsScene } from './scenes/SettingsScene.js';
import { TestRoomScene } from './scenes/TestRoomScene.js';
import { StoreScene } from './scenes/StoreScene.js';
import { CCTVScene } from './scenes/CCTVScene.js';
import { FootageScene } from './scenes/FootageScene.js';
import { NotebookScene } from './scenes/NotebookScene.js';
import { StreetScene } from './scenes/StreetScene.js';
import { ApartmentScene } from './scenes/ApartmentScene.js';
import { TicketScene } from './scenes/TicketScene.js';
import { TitleRevealScene } from './scenes/TitleRevealScene.js';
import { IntroScene } from './scenes/IntroScene.js';
import { UIScene } from './scenes/UIScene.js';
import { PauseScene } from './scenes/PauseScene.js';
import { PulseTalkScene } from './scenes/PulseTalkScene.js';
import { PulseInspectorScene } from './scenes/PulseInspectorScene.js';
// Chapter 1, sequence 1: the train.
import { TrainExteriorScene } from './scenes/chapter1/TrainExteriorScene.js';
import { TrainInteriorScene } from './scenes/chapter1/TrainInteriorScene.js';
import { FlashbackScene } from './scenes/chapter1/FlashbackScene.js';
import { DreamScene } from './scenes/chapter1/DreamScene.js';
import { TownMapScene } from './scenes/TownMapScene.js';
import { StandingScene } from './scenes/StandingScene.js';
import { PoliceStationScene } from './scenes/chapter1/PoliceStationScene.js';
import { RiddleScene } from './scenes/chapter1/RiddleScene.js';
// Chapter 1, sequence 2: the motel.
import { TownScene } from './scenes/chapter1/TownScene.js';
import { MotelScene } from './scenes/chapter1/MotelScene.js';
import { BreakerPanelScene } from './scenes/chapter1/BreakerPanelScene.js';
import { MotelRoomScene } from './scenes/chapter1/MotelRoomScene.js';

function pickInitialSize() {
  const { width, height, zoom } = computeFit();
  return { width, height, zoom };
}

const config = {
  type: Phaser.WEBGL,
  backgroundColor: '#000000',
  pixelArt: true,      // nearest-neighbour scaling: no blurry pixels
  roundPixels: true,   // snap sprites to whole pixels (Phaser 4 defaults this to false)
  scale: {
    parent: 'game-container',
    fullscreenTarget: 'game-container',
    // Size and zoom come from src/systems/Screen.js: the largest size that keeps
    // every game pixel an exact square of real screen pixels.
    ...pickInitialSize(),
    mode: Phaser.Scale.NONE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 0 }, debug: false },  // top-down game: no gravity
  },
  // The first scene in the list starts automatically. The rest wait to be started.
  scene: [
    BootScene, PreloadScene, SplashScene, MainMenuScene, SettingsScene,
    TestRoomScene, StoreScene, CCTVScene, FootageScene, StreetScene, ApartmentScene, NotebookScene, TicketScene, TitleRevealScene, IntroScene,
    TrainExteriorScene, TrainInteriorScene, FlashbackScene, DreamScene,
    TownScene, MotelScene, MotelRoomScene, PoliceStationScene, BreakerPanelScene, RiddleScene, TownMapScene, StandingScene,
    UIScene, PauseScene, PulseTalkScene, PulseInspectorScene,
  ],
};

const game = new Phaser.Game(config);

// Re-fit whenever the window size changes (this also covers fullscreen,
// and turning a phone sideways).
const refit = () => fitGame(game);
window.addEventListener('resize', refit);
window.addEventListener('orientationchange', () => setTimeout(refit, 200));
if (window.visualViewport) window.visualViewport.addEventListener('resize', refit);

// On-screen joystick and buttons (only shown on touch screens).
touchControls.init();
enableFullscreenOnFirstTap(() => touchControls.isTouchDevice);

// Install the service worker (sw.js), which makes browsers check for a newer
// version of every file instead of using an old saved copy. See sw.js for why.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((error) => console.warn('Service worker not installed:', error));
}

if (DEBUG_ALLOWED) new DebugOverlay(game);

// Handy for poking at the game from the browser console while developing.
window.game = game;
