// Entry point: creates the Phaser game with the brief's settings (section 4).

import * as Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, DEBUG_ALLOWED } from './config.js';
import { DebugOverlay } from './systems/DebugOverlay.js';
import { touchControls } from './systems/TouchControls.js';

import { BootScene } from './scenes/BootScene.js';
import { PreloadScene } from './scenes/PreloadScene.js';
import { MainMenuScene } from './scenes/MainMenuScene.js';
import { SettingsScene } from './scenes/SettingsScene.js';
import { TestRoomScene } from './scenes/TestRoomScene.js';
import { StoreScene } from './scenes/StoreScene.js';
import { CCTVScene } from './scenes/CCTVScene.js';
import { StreetScene } from './scenes/StreetScene.js';
import { ApartmentScene } from './scenes/ApartmentScene.js';
import { TitleRevealScene } from './scenes/TitleRevealScene.js';
import { UIScene } from './scenes/UIScene.js';
import { PauseScene } from './scenes/PauseScene.js';

const config = {
  type: Phaser.WEBGL,
  backgroundColor: '#000000',
  pixelArt: true,      // nearest-neighbour scaling: no blurry pixels
  roundPixels: true,   // snap sprites to whole pixels (Phaser 4 defaults this to false)
  scale: {
    parent: 'game-container',
    fullscreenTarget: 'game-container',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    // NONE + MAX_ZOOM = scale up by the largest WHOLE number that fits the window,
    // so every game pixel becomes an exact square of screen pixels.
    mode: Phaser.Scale.NONE,
    zoom: Phaser.Scale.MAX_ZOOM,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 0 }, debug: false },  // top-down game: no gravity
  },
  // The first scene in the list starts automatically. The rest wait to be started.
  scene: [
    BootScene, PreloadScene, MainMenuScene, SettingsScene,
    TestRoomScene, StoreScene, CCTVScene, StreetScene, ApartmentScene, TitleRevealScene,
    UIScene, PauseScene,
  ],
};

const game = new Phaser.Game(config);

// Re-pick the whole-number zoom whenever the window size changes
// (this also covers fullscreen, and turning a phone sideways).
const refit = () => game.scale.setMaxZoom();
window.addEventListener('resize', refit);
window.addEventListener('orientationchange', () => setTimeout(refit, 200));
if (window.visualViewport) window.visualViewport.addEventListener('resize', refit);

// On-screen joystick and buttons (only shown on touch screens).
touchControls.init();

// Install the service worker (sw.js), which makes browsers check for a newer
// version of every file instead of using an old saved copy. See sw.js for why.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((error) => console.warn('Service worker not installed:', error));
}

if (DEBUG_ALLOWED) new DebugOverlay(game);

// Handy for poking at the game from the browser console while developing.
window.game = game;
