// Game-wide numbers in one place, so tuning never means hunting through scenes.

// Base resolution (brief section 4). Everything is drawn at this size and then
// scaled up by a whole number to fit the browser window.
export const GAME_WIDTH = 320;
export const GAME_HEIGHT = 180;
// Wide screens (e.g. phones held sideways) see up to this many pixels across
// instead of black bars. Scenes read the current width from this.scale.width.
export const MAX_GAME_WIDTH = 400;

export const TILE_SIZE = 16;

// Scene transitions fade out then in; the two halves add up to about 0.5s.
export const FADE_OUT_MS = 250;
export const FADE_IN_MS = 250;

// Player walking speed in pixels per second. 60 crosses one screen in ~5s,
// which suits small indoor rooms.
export const PLAYER_SPEED = 60;

// How quickly the camera catches up with the player (0 = never, 1 = instantly).
// A small value gives the smooth "follow" the brief asks for.
export const CAMERA_LERP = 0.12;

// The single pixel font (see /assets/fonts). Line height is in pixels.
export const FONT_KEY = 'pixelfont';
export const FONT_LINE_HEIGHT = 10;

// Draw order. Characters and props in the world use their y position as depth
// (so whoever is lower on screen is drawn in front); these values sit above that.
export const DEPTH = {
  floor: -1000,      // tile layers: -1000, -999, ...
  wallDecor: -900,   // posters, windows and doors on the back wall: always behind people
  overlay: 100000,   // things drawn above the world, e.g. on-screen hints
};

// Debug mode (brief section 17): shows collision boxes, story flags and a
// scene-jump menu. Toggle it in game with the ` (backquote) key or F2.
//
// It is available automatically when running locally, and on the public site
// only when the address ends in ?debug — so players never stumble into it.
const isLocalhost = ['localhost', '127.0.0.1', ''].includes(window.location.hostname);
const hasDebugParam = new URLSearchParams(window.location.search).has('debug');
export const DEBUG_ALLOWED = isLocalhost || hasDebugParam;

// Shown small in the corner of the main menu, so you can tell which build a
// browser has loaded (GitHub Pages can serve an old copy for a few minutes).
// Update it whenever a milestone is finished.
export const BUILD_LABEL = 'Build: milestone 11.2';

// The studio name on the splash screen before the main menu. [TBD] Change it
// to your studio's real name; the logo is assets/ui/studio_logo.png.
export const STUDIO_NAME = 'GH0STFISH';
