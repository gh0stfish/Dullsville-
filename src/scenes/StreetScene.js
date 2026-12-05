// PLACEHOLDER — the real scene is built later (see the note on screen).

import * as Phaser from 'phaser';
import { showPlaceholderScreen } from '../ui/placeholderScreen.js';

export class StreetScene extends Phaser.Scene {
  constructor() {
    super('StreetScene');
  }

  create() {
    showPlaceholderScreen(this, 'City Street', 'Built in milestone 8');
  }
}
