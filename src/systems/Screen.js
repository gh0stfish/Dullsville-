// Fits the game to the screen: as big as possible, perfectly sharp, and with
// as little empty black border as possible.
//
// The game is always 180 pixels tall. How big each game pixel is drawn is
// picked so that it covers a WHOLE number of the screen's real pixels (phones
// have 2-4 real pixels per CSS pixel), which keeps pixel art crisp.
//
// Wide screens (most phones held sideways are wider than 16:9) get a wider
// view of the world, up to MAX_WIDTH game pixels, instead of black bars at
// the sides. Normal 16:9 screens see the standard 320x180.

import { GAME_HEIGHT, GAME_WIDTH, MAX_GAME_WIDTH } from '../config.js';
import { offerInstall } from './Install.js';

// Works out the game size and zoom for the current window.
export function computeFit() {
  const viewport = window.visualViewport;
  const cssWidth = viewport ? viewport.width : window.innerWidth;
  const cssHeight = viewport ? viewport.height : window.innerHeight;
  const dpr = window.devicePixelRatio || 1;
  const deviceWidth = cssWidth * dpr;
  const deviceHeight = cssHeight * dpr;

  // Real screen pixels per game pixel: the biggest whole number that fits.
  const pixelsPerGamePixel = Math.max(1, Math.floor(Math.min(deviceWidth / GAME_WIDTH, deviceHeight / GAME_HEIGHT)));
  // Use any spare width to show more of the world (rounded to an even number
  // so the picture stays centred on whole pixels).
  const spare = Math.floor(deviceWidth / pixelsPerGamePixel);
  const width = Math.min(MAX_GAME_WIDTH, Math.max(GAME_WIDTH, spare - (spare % 2)));
  return { width, height: GAME_HEIGHT, zoom: pixelsPerGamePixel / dpr };
}

// Applies computeFit() to the running game. Scenes hear about size changes
// through Phaser's normal 'resize' event (this.scale.on('resize', ...)).
export function fitGame(game) {
  const { width, height, zoom } = computeFit();
  if (game.scale.width !== width || game.scale.height !== height) game.scale.resize(width, height);
  if (game.scale.zoom !== zoom) game.scale.setZoom(zoom);
}

// On phones and tablets, go fullscreen (and lock to landscape where the
// browser allows it) on the first tap, so the browser's address bar doesn't
// shrink the game. iPhones don't allow this for web pages; there the player
// can use "Add to Home Screen" instead.
export function enableFullscreenOnFirstTap(isTouchDevice) {
  const goFullscreen = () => {
    // The first tap may show Chrome's install popup instead (see Install.js);
    // fullscreen then waits for the next tap.
    if (isTouchDevice() && offerInstall()) return;
    if (!isTouchDevice() || document.fullscreenElement || !document.fullscreenEnabled) return;
    // The whole page, so the on-screen buttons (outside the game canvas) come too.
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })
      .then(() => screen.orientation?.lock?.('landscape').catch(() => {}))
      .catch(() => {});   // refused (e.g. iPhone): just carry on in the browser
  };
  window.addEventListener('touchend', goFullscreen, { passive: true });
}

// For screens laid out at the standard 320x180 (menus, loading screen): keeps
// that layout centred when the screen is wider, by moving the camera.
export function centreStandardLayout(scene) {
  const centre = () => scene.cameras.main.centerOn(GAME_WIDTH / 2, GAME_HEIGHT / 2);
  centre();
  scene.scale.on('resize', centre);
  scene.events.once('shutdown', () => scene.scale.off('resize', centre));
}
