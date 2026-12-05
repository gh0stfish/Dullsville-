// Runs on top of every gameplay scene for the whole game (started once by
// PreloadScene). It draws screen-fixed interface: the dialogue box now, and
// later the objective text, navigation marker and notebook.
//
// Gameplay scenes talk to it like this:
//   const ui = this.scene.get('UIScene');
//   await ui.playDialogue('manager_back_to_work');

import * as Phaser from 'phaser';
import { GAME_WIDTH } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { DialogueBox } from '../ui/DialogueBox.js';
import { addText } from '../ui/text.js';
import { touchControls } from '../systems/TouchControls.js';

export class UIScene extends Phaser.Scene {
  constructor() {
    super('UIScene');
  }

  create() {
    this.dialogueBox = new DialogueBox(this);
    this.createPrompt();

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
    return this.dialogueBox.play(entry);
  }

  // Tutorial prompt: one short line at the top of the screen, e.g.
  // "WASD / Arrow keys to move." (brief section 9). It fades in and out.
  createPrompt() {
    this.promptText = addText(this, GAME_WIDTH / 2, 7, '', { origin: [0.5, 0], colour: PALETTE.cream });
    this.promptBacking = this.add.rectangle(GAME_WIDTH / 2, 4, 10, 14, PALETTE.plumDark, 0.85).setOrigin(0.5, 0);
    this.promptBorder = this.add.rectangle(GAME_WIDTH / 2, 4, 10, 14).setOrigin(0.5, 0).setStrokeStyle(1, PALETTE.slate);
    this.prompt = this.add.container(0, 0, [this.promptBacking, this.promptBorder, this.promptText]).setAlpha(0);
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

  // Closes everything; called when a gameplay scene ends.
  reset() {
    if (this.dialogueBox.isOpen) this.dialogueBox.close();
    this.tweens.killTweensOf(this.prompt);
    this.prompt.setAlpha(0);
  }

  update(time, delta) {
    this.dialogueBox.update(time, delta);
  }
}
