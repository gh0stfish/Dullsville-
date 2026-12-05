// Opens the pause menu over a gameplay scene (Esc, P, or the II button).
// The scene freezes underneath (its timers and tweens stop too) until the
// player chooses Resume.

import { touchControls } from './TouchControls.js';
import { Audio } from './Audio.js';

export function openPause(scene, controls) {
  const ui = scene.scene.get('UIScene');
  // Not in the middle of a fade or a line of dialogue (the dialogue box
  // listens for the same keys the menu uses).
  if (scene.isTransitioning || ui.isBusy() || scene.scene.isPaused()) return;
  const wasEnabled = controls.enabled;
  controls.setEnabled(false);
  Audio.fadeChannel('music', 0.35, 250);
  Audio.fadeChannel('ambience', 0.35, 250);
  scene.events.once('resume', () => {
    touchControls.setMode('gameplay');
    controls.setEnabled(wasEnabled);
    Audio.fadeChannel('music', 1, 400);
    Audio.fadeChannel('ambience', 1, 400);
  });
  scene.scene.launch('PauseScene', { from: scene.sys.settings.key });
  scene.scene.pause();
}
