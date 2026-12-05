// A temporary screen for scenes that are not built yet, so every scene in the
// list exists and can be reached (milestone 1). Each one gets replaced in the
// milestone named on screen.

import * as Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config.js';
import { centreStandardLayout } from '../systems/Screen.js';
import { PALETTE } from '../data/palette.js';
import { addText } from './text.js';
import { fadeIn, fadeToScene } from '../systems/SceneTransition.js';

export function showPlaceholderScreen(scene, title, note) {
  centreStandardLayout(scene);
  fadeIn(scene);
  scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, PALETTE.plumDark).setOrigin(0);
  addText(scene, GAME_WIDTH / 2, 70, title, { origin: 0.5, colour: PALETTE.amber });
  addText(scene, GAME_WIDTH / 2, 88, note, { origin: 0.5, colour: PALETTE.silver });
  addText(scene, GAME_WIDTH / 2, 150, 'Esc or tap: back to main menu', { origin: 0.5, colour: PALETTE.grey });

  const back = () => fadeToScene(scene, 'MainMenuScene');
  scene.input.keyboard.once('keydown-ESC', back);
  scene.input.once('pointerup', back);
}
