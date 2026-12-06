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
// Whenever Todd has to walk somewhere, the PLAYER walks him (this is a game):
//
//   cine.playable(todd);                          // once: he can be controlled
//   cine.interactions.add({ ...the bed... });     // the usual E prompts
//   cine.giveControl('ch1_go_to_bed');            // joystick back, objective shown
//   // ...the scene's update() calls cine.update(time)...
//   cine.takeControl();                           // cutscene again
//
// If the scene is stopped part-way (e.g. "Quit to Main Menu"), its timers
// and tweens are thrown away, so a waiting cutscene simply never carries on.

import { Controls } from './Controls.js';
import { InteractionSystem } from './InteractionSystem.js';
import { touchControls } from './TouchControls.js';
import { openPause } from './Pause.js';
import { openNotebook } from './Notebook.js';
import { openTownMap } from './TownMap.js';
import { gameState } from './GameState.js';

const LETTERBOX = 18;   // the bars' height during cutscenes (they go while you play)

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
    this.controls.on('notebook', () => { if (this.inControl) openNotebook(scene, this.controls); });
    // In town, once he has the paper map. (The scene says where he is on it.)
    this.controls.on('map', () => {
      if (this.inControl && gameState.getFlag('hasTownMap')) openTownMap(scene, this.controls, { you: scene.whereOnTownMap?.() ?? null, markers: scene.townMapMarkers?.() ?? [] });
    });
    this.player = null;
    this.inControl = false;
    this.directions = null;   // e.g. ['left', 'right'] in the train's narrow aisle

    // The letterbox stays up from one cutscene scene to the next. When a
    // cutscene ends and no other one has started a moment later (e.g. Quit
    // to Main Menu), the bars go away.
    // (Raised here too, because the end of a playable bit clears the bars.)
    this.letterbox(LETTERBOX, 800);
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
    if (this.scene.scene.isPaused()) this.scene.events.once('resume', () => { if (!this.inControl) touchControls.setMode('cinematic'); });
  }

  // --- Letting the player walk him -------------------------------------------

  // Makes `player` (a Player) controllable, with E prompts (cine.interactions).
  playable(player) {
    this.player = player;
    this.interactions = new InteractionSystem(this.scene, player, this.controls);
    return this.interactions;
  }

  // Hands over control: the bars go, the joystick comes back, and the
  // objective (an id from objectives.json) shows in the corner.
  giveControl(objectiveId = null) {
    this.inControl = true;
    this.controls.setEnabled(true);
    touchControls.setMode('gameplay');
    this.letterbox(0, 600);
    gameState.setObjective(objectiveId);
  }

  // Takes control back for the next bit of cutscene.
  takeControl({ bars = true } = {}) {
    this.inControl = false;
    this.controls.setEnabled(false);
    this.player?.stop();
    touchControls.setMode('cinematic');
    if (bars) this.letterbox(LETTERBOX, 600);
    gameState.setObjective(null);
  }

  // Call from the scene's update(): walks him with the controls (while the
  // player has control) and shows the E prompts.
  update(time) {
    if (!this.player) return;
    if (this.inControl) {
      let direction = this.controls.getDirection();
      if (direction && this.directions && !this.directions.includes(direction)) direction = null;
      this.player.move(direction);
    }
    this.interactions?.update(time);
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
