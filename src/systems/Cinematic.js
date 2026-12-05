// Small helpers for cutscenes (chapter 1 onwards), so every cinematic scene
// waits, moves and talks the same way:
//
//   const cine = new Cinematic(this);
//   await cine.wait(800);                         // scene time: stops while paused
//   await cine.tween({ targets: cam, zoom: 2, duration: 1500 });
//   await cine.say('ch1_train_thoughts');         // the normal dialogue box (UIScene)
//   cine.letterbox(18);                           // black bars in (0 = out)
//
// It also gives the scene a pause key (Esc / P, or the II button on phones),
// with the on-screen joystick hidden ("cinematic" touch mode).
//
// If the scene is stopped part-way (e.g. "Quit to Main Menu"), its timers
// and tweens are thrown away, so a waiting cutscene simply never carries on.

import { Controls } from './Controls.js';
import { touchControls } from './TouchControls.js';
import { openPause } from './Pause.js';
import { gameState } from './GameState.js';

export class Cinematic {
  constructor(scene) {
    this.scene = scene;
    this.ui = scene.scene.get('UIScene');
    gameState.setObjective(null);              // no goal on screen during a cutscene

    // Controls only for the pause key: nothing moves the player in a cutscene.
    this.controls = new Controls(scene);
    this.controls.setEnabled(false);
    touchControls.setMode('cinematic');
    this.controls.on('pause', () => this.pause());

    // The letterbox stays up from one cutscene scene to the next. When a
    // cutscene ends and no other one has started a moment later (e.g. Quit
    // to Main Menu), the bars go away.
    this.ui.cutscenesRunning = (this.ui.cutscenesRunning ?? 0) + 1;
    scene.events.once('shutdown', () => {
      this.ui.cutscenesRunning -= 1;
      this.ui.time.delayedCall(250, () => { if (!this.ui.cutscenesRunning) this.ui.setLetterbox(0, 300); });
    });
  }

  pause() {
    if (this.scene.scene.isPaused()) return;
    openPause(this.scene, this.controls);
    // openPause hands the screen back in "gameplay" mode; a cutscene has no joystick.
    if (this.scene.scene.isPaused()) this.scene.events.once('resume', () => touchControls.setMode('cinematic'));
  }

  wait(ms) {
    return new Promise((resolve) => this.scene.time.delayedCall(ms, resolve));
  }

  tween(config) {
    return new Promise((resolve) => this.scene.tweens.add({ ...config, onComplete: (...args) => { config.onComplete?.(...args); resolve(); } }));
  }

  say(dialogueId) {
    return this.ui.playDialogue(dialogueId);
  }

  letterbox(size, duration = 1200) {
    this.ui.setLetterbox(size, duration);
  }

  // Fades the camera to black (ms) and resolves when it's dark.
  fadeOut(ms, colour = [0, 0, 0]) {
    return new Promise((resolve) => {
      this.scene.cameras.main.fadeOut(ms, ...colour);
      this.scene.cameras.main.once('camerafadeoutcomplete', resolve);
    });
  }

  fadeIn(ms, colour = [0, 0, 0]) {
    return new Promise((resolve) => {
      this.scene.cameras.main.fadeIn(ms, ...colour);
      this.scene.cameras.main.once('camerafadeincomplete', resolve);
    });
  }

  // A memory: warm, faded colours and softly darkened corners (Phaser 4
  // camera filters). The room stays as bright as it really is.
  memoryLook(camera) {
    const filters = camera.filters?.external;
    if (!filters) return;   // (WebGL only; without it the scene just plays in normal colour)
    const grade = filters.addColorMatrix();
    grade.colorMatrix.sepia();
    grade.colorMatrix.alpha = 0.55;   // only partly sepia
    filters.addVignette(0.5, 0.5, 0.95, 0.3);
  }

  // A dream: soft focus, slightly bent, the edges melting into warm light
  // rather than darkness. Returns the filters so the scene can make them breathe.
  dreamLook(camera) {
    const filters = camera.filters?.external;
    if (!filters) return null;
    const blur = filters.addBlur(1, 0.8, 0.8, 0.7, 0xffffff, 4);
    const barrel = filters.addBarrel(1.04);
    const vignette = filters.addVignette(0.5, 0.5, 0.7, 0.75, 0xf2f0e5);
    return { blur, barrel, vignette };
  }

  // Goes on to the next scene of the sequence (the camera should already be dark).
  next(sceneKey, data = {}) {
    this.scene.scene.start(sceneKey, data);
  }
}
