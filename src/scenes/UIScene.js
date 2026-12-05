// Runs on top of every gameplay scene for the whole game (started once by
// PreloadScene). It draws screen-fixed interface: the dialogue box now, and
// later the objective text, navigation marker and notebook.
//
// Gameplay scenes talk to it like this:
//   const ui = this.scene.get('UIScene');
//   await ui.playDialogue('manager_back_to_work');

import * as Phaser from 'phaser';
import { PALETTE } from '../data/palette.js';
import { DialogueBox } from '../ui/DialogueBox.js';
import { addText } from '../ui/text.js';
import { touchControls } from '../systems/TouchControls.js';
import { gameState } from '../systems/GameState.js';
import { settings } from '../systems/Settings.js';

export class UIScene extends Phaser.Scene {
  constructor() {
    super('UIScene');
  }

  create() {
    this.dialogueBox = new DialogueBox(this);
    this.createPrompt();
    this.createObjective();

    // Re-arrange when the screen size changes (e.g. a phone is rotated).
    this.scale.on('resize', (gameSize) => {
      this.dialogueBox.layout(gameSize.width);
      this.prompt.x = gameSize.width / 2;
    });

    // E / Space / Enter, a click or tap on the game, or the on-screen E button
    // all move the dialogue on.
    const advance = () => this.dialogueBox.advance();
    for (const key of ['E', 'SPACE', 'ENTER']) this.input.keyboard.addKey(key).on('down', advance);
    this.input.on('pointerdown', advance);
    touchControls.on('interact', advance);
    this.events.once('shutdown', () => touchControls.off('interact', advance));
  }

  // Plays a dialogue by its id in src/data/dialogue.json.
  // Returns a promise that resolves when the player has read it all.
  playDialogue(id) {
    const entry = this.cache.json.get('dialogue')[id];
    if (!entry) {
      console.warn(`No dialogue with id "${id}" in dialogue.json.`);
      return Promise.resolve();
    }
    this.scene.bringToTop();   // always above the gameplay scene
    // On touch screens the joystick and E button would cover the box, and a
    // tap anywhere moves the text on, so they step aside while it's open.
    touchControls.setDialogueOpen(true);
    return this.dialogueBox.play(entry).then(() => touchControls.setDialogueOpen(false));
  }

  // Tutorial prompt: one short line at the top of the screen, e.g.
  // "WASD / Arrow keys to move." (brief section 9). It fades in and out.
  createPrompt() {
    // Built around x = 0; the container is moved to the middle of the screen.
    this.promptText = addText(this, 0, 7, '', { origin: [0.5, 0], colour: PALETTE.cream });
    this.promptBacking = this.add.rectangle(0, 4, 10, 14, PALETTE.plumDark, 0.85).setOrigin(0.5, 0);
    this.promptBorder = this.add.rectangle(0, 4, 10, 14).setOrigin(0.5, 0).setStrokeStyle(1, PALETTE.slate);
    this.prompt = this.add.container(this.scale.width / 2, 0, [this.promptBacking, this.promptBorder, this.promptText]).setAlpha(0);
  }

  // A short message near the top of the screen that fades away, e.g.
  // "Notebook updated". (Below the tutorial prompt, clear of the dialogue box
  // and the corner buttons on phones.)
  showToast(text) {
    const x = this.scale.width / 2;
    const label = addText(this, x, 24, text, { origin: [0.5, 0], colour: PALETTE.butter });
    const backing = this.add.rectangle(x, 22, Math.ceil(label.width) + 8, 12, PALETTE.plumDark, 0.85).setOrigin(0.5, 0);
    const toast = this.add.container(0, 0, [backing, label]).setAlpha(0);
    this.scene.bringToTop();
    this.tweens.chain({
      targets: toast,
      tweens: [
        { alpha: 1, y: -2, duration: 250 },
        { alpha: 1, duration: 1800 },
        { alpha: 0, duration: 400 },
      ],
      onComplete: () => toast.destroy(),
    });
  }

  // A small "Saving..." in the bottom-right corner after a checkpoint save.
  showSaving() {
    const x = this.scale.width - 6, y = 180 - 6;
    const label = addText(this, x, y, 'Saved', { origin: [1, 1], colour: PALETTE.silver });
    const disk = this.add.graphics();
    const dx = x - label.width - 11, dy = y - 8;
    disk.fillStyle(PALETTE.silver).fillRect(dx, dy, 8, 8);
    disk.fillStyle(PALETTE.plumDark).fillRect(dx + 2, dy, 4, 3).fillRect(dx + 1, dy + 5, 6, 3);
    disk.fillStyle(PALETTE.silver).fillRect(dx + 4, dy + 1, 1, 1);
    const saved = this.add.container(0, 0, [disk, label]).setAlpha(0);
    this.scene.bringToTop();
    this.tweens.chain({
      targets: saved,
      tweens: [{ alpha: 1, duration: 200 }, { alpha: 1, duration: 1400 }, { alpha: 0, duration: 500 }],
      onComplete: () => saved.destroy(),
    });
  }

  showPrompt(text) {
    this.promptText.setText(text);
    const width = Math.ceil(this.promptText.width) + 10;
    this.promptBacking.setSize(width, 14);
    this.promptBorder.setSize(width, 14);
    this.scene.bringToTop();
    this.tweens.killTweensOf(this.prompt);
    this.tweens.add({ targets: this.prompt, alpha: 1, duration: 300 });
  }

  hidePrompt() {
    this.tweens.killTweensOf(this.prompt);
    this.tweens.add({ targets: this.prompt, alpha: 0, duration: 500 });
  }

  // True while something (e.g. dialogue) should stop the player moving.
  isBusy() {
    return this.dialogueBox.isOpen;
  }

  // True for a moment after a dialogue closes, so the key press that closed
  // it doesn't also do something else (e.g. press a footage button).
  justClosedDialogue(ms = 250) {
    return performance.now() - (this.dialogueBox.closedAt ?? -Infinity) < ms;
  }

  // Closes everything; called when a gameplay scene ends.
  reset() {
    if (this.dialogueBox.isOpen) this.dialogueBox.close({ notify: false });
    touchControls.setDialogueOpen(false);
    this.tweens.killTweensOf(this.prompt);
    this.prompt.setAlpha(0);
  }

  // The current objective, small and faint in the top-left corner (brief
  // section 9), e.g. "> Check the cameras". It brightens for a moment when it
  // changes. Hidden during dialogue, tutorial prompts, the footage viewer and
  // the notebook, and when there is no objective.
  createObjective() {
    this.objectiveText = addText(this, 7, 5, '', { colour: PALETTE.silver });
    this.objectiveBacking = this.add.rectangle(3, 3, 10, 11, PALETTE.black, 0.55).setOrigin(0);
    this.objective = this.add.container(0, 0, [this.objectiveBacking, this.objectiveText]).setVisible(false);
    this.shownObjective = null;
    gameState.on('changed', () => this.refreshObjective());
  }

  refreshObjective() {
    const id = gameState.objective;
    if (id === this.shownObjective) return;
    this.shownObjective = id;
    const text = id ? this.cache.json.get('objectives')?.[id] : null;
    this.objectiveText.setText(text ? `> ${text}` : '');
    this.objectiveBacking.width = Math.ceil(this.objectiveText.width) + 8;
    if (!text) return;
    // Catch the eye: bright, then back to faint.
    this.objectiveText.setTint(PALETTE.butter);
    this.time.delayedCall(2500, () => this.objectiveText.setTint(PALETTE.silver));
  }

  update(time, delta) {
    this.dialogueBox.update(time, delta);
    const scenes = this.scene.manager;
    const playing = gameState.currentScene && scenes.isActive(gameState.currentScene)
      && !scenes.isActive('FootageScene') && !scenes.isActive('NotebookScene') && !scenes.isActive('PauseScene');
    this.objective.setVisible(settings.showObjective && !!this.shownObjective && playing && !this.dialogueBox.isOpen && this.prompt.alpha < 0.05);
  }
}
