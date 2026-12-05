// PLACEHOLDER — the real scene is built later (see the note on screen).

import * as Phaser from 'phaser';
import { showPlaceholderScreen } from '../ui/placeholderScreen.js';

export class TitleRevealScene extends Phaser.Scene {
  constructor() {
    super('TitleRevealScene');
  }

  create() {
    showPlaceholderScreen(this, 'Title Reveal', 'Built in milestone 10');
  }
}
