// PLACEHOLDER — the real scene is built later (see the note on screen).

import * as Phaser from 'phaser';
import { showPlaceholderScreen } from '../ui/placeholderScreen.js';

export class StoreScene extends Phaser.Scene {
  constructor() {
    super('StoreScene');
  }

  create() {
    showPlaceholderScreen(this, 'The Store', 'Built in milestone 5');
  }
}
