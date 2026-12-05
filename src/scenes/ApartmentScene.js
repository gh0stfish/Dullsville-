// PLACEHOLDER — the real scene is built later (see the note on screen).

import * as Phaser from 'phaser';
import { showPlaceholderScreen } from '../ui/placeholderScreen.js';

export class ApartmentScene extends Phaser.Scene {
  constructor() {
    super('ApartmentScene');
  }

  create() {
    showPlaceholderScreen(this, 'Apartment', 'Built in milestone 9');
  }
}
