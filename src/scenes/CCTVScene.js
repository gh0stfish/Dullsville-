// PLACEHOLDER — the real scene is built later (see the note on screen).

import * as Phaser from 'phaser';
import { showPlaceholderScreen } from '../ui/placeholderScreen.js';

export class CCTVScene extends Phaser.Scene {
  constructor() {
    super('CCTVScene');
  }

  create() {
    showPlaceholderScreen(this, 'CCTV Back Room', 'Built in milestone 7');
  }
}
