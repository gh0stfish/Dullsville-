// Runs on top of every gameplay scene for the whole game (started once by
// PreloadScene). It draws screen-fixed interface: the dialogue box now, and
// later the objective text, navigation marker and notebook.
//
// Gameplay scenes talk to it like this:
//   const ui = this.scene.get('UIScene');
//   await ui.playDialogue('manager_back_to_work');

import * as Phaser from 'phaser';
import { DialogueBox } from '../ui/DialogueBox.js';
import { touchControls } from '../systems/TouchControls.js';

export class UIScene extends Phaser.Scene {
  constructor() {
    super('UIScene');
  }

  create() {
    this.dialogueBox = new DialogueBox(this);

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

  // True while something (e.g. dialogue) should stop the player moving.
  isBusy() {
    return this.dialogueBox.isOpen;
  }

  // Closes everything; called when a gameplay scene ends.
  reset() {
    if (this.dialogueBox.isOpen) this.dialogueBox.close();
  }

  update(time, delta) {
    this.dialogueBox.update(time, delta);
  }
}
