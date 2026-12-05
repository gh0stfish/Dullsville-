// Loads the bare minimum needed to draw the loading screen (just the font),
// then hands over to PreloadScene.

import * as Phaser from 'phaser';
import { FONT_KEY } from '../config.js';
import { PROPS_MANIFEST } from '../data/assets.js';
import { AUDIO_MANIFEST } from '../systems/Audio.js';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    this.load.bitmapFont(FONT_KEY, 'assets/fonts/pixelfont.png', 'assets/fonts/pixelfont.xml');
    this.load.json('props', PROPS_MANIFEST);
    this.load.json('audio', AUDIO_MANIFEST);
  }

  create() {
    this.scene.start('PreloadScene');
  }
}
