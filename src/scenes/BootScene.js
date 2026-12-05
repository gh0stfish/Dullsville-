// Loads the bare minimum needed to draw the loading screen (just the font),
// then hands over to PreloadScene.

import * as Phaser from 'phaser';
import { FONT_KEY } from '../config.js';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    this.load.bitmapFont(FONT_KEY, 'assets/fonts/pixelfont.png', 'assets/fonts/pixelfont.xml');
  }

  create() {
    this.scene.start('PreloadScene');
  }
}
