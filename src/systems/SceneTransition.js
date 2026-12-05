// Fade-to-black scene changes (brief section 9: about 0.5 seconds in total).

import { FADE_OUT_MS, FADE_IN_MS } from '../config.js';
import { Sfx } from './Sfx.js';

// Fades the current scene out, then starts `targetKey`, which fades itself in
// (see fadeIn below). `data` is passed to the new scene's init/create.
export function fadeToScene(scene, targetKey, data = {}, { quiet = false } = {}) {
  // Ignore extra calls while a fade is already running (e.g. key held down).
  if (scene.isTransitioning) return;
  scene.isTransitioning = true;
  if (!quiet) Sfx.transition();

  scene.cameras.main.fadeOut(FADE_OUT_MS, 0, 0, 0);
  scene.cameras.main.once('camerafadeoutcomplete', () => {
    scene.scene.start(targetKey, data);
  });
}

// Call at the start of a scene's create() to fade in from black.
export function fadeIn(scene) {
  scene.isTransitioning = false;
  scene.cameras.main.fadeIn(FADE_IN_MS, 0, 0, 0);
}
