// PLACEHOLDER — the real scene is built later (see the note on screen).

import * as Phaser from 'phaser';
import { showPlaceholderScreen } from '../ui/placeholderScreen.js';

export class SettingsScene extends Phaser.Scene {
  constructor() {
    super('SettingsScene');
  }

  create() {
    showPlaceholderScreen(this, 'Settings', 'Built in milestone 11');
  }
}
