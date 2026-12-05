// TEMPORARY main menu for the early milestones: lets you reach the test room
// and every scene stub. The real menu (New Game / Continue / Settings, browser
// audio unlock) is built in milestone 11.

import * as Phaser from 'phaser';
import { BUILD_LABEL, GAME_WIDTH } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { addText } from '../ui/text.js';
import { fadeIn, fadeToScene } from '../systems/SceneTransition.js';
import { gameState } from '../systems/GameState.js';
import { touchControls } from '../systems/TouchControls.js';
import { centreStandardLayout } from '../systems/Screen.js';

const MENU_ITEMS = [
  { label: 'Test room (movement)', scene: 'TestRoomScene' },
  { label: 'New game (store)', scene: 'StoreScene', newGame: true },
  { label: 'Settings', scene: 'SettingsScene' },
];
const FIRST_ITEM_Y = 92;
const ITEM_SPACING = 14;

export class MainMenuScene extends Phaser.Scene {
  constructor() {
    super('MainMenuScene');
  }

  create() {
    centreStandardLayout(this);   // laid out for 320 wide; stays centred on wider screens
    fadeIn(this);
    this.selected = 0;

    addText(this, GAME_WIDTH / 2, 44, 'DULLSVILLE', { origin: 0.5, colour: PALETTE.amber }).setScale(2);
    addText(this, GAME_WIDTH / 2, 64, 'a town where nothing happens', { origin: 0.5, colour: PALETTE.grey });

    this.items = MENU_ITEMS.map((item, i) => {
      const text = addText(this, GAME_WIDTH / 2, FIRST_ITEM_Y + i * ITEM_SPACING, item.label, { origin: 0.5 });
      // Mouse: hover to select, click to choose.
      text.setInteractive({ useHandCursor: true });
      text.on('pointerover', () => this.select(i));
      text.on('pointerup', () => this.choose());
      return text;
    });
    this.cursor = addText(this, 0, 0, '>', { origin: 0.5, colour: PALETTE.amber });

    const help = touchControls.isTouchDevice ? 'Tap to choose' : 'Arrows/WASD + Enter/E, or click';
    addText(this, GAME_WIDTH / 2, 166, help, { origin: 0.5, colour: PALETTE.grey });
    addText(this, GAME_WIDTH - 3, 3, BUILD_LABEL, { origin: [1, 0], colour: PALETTE.greyDark });   // top-right corner
    touchControls.setMode('menu');

    const keyboard = this.input.keyboard;
    keyboard.on('keydown-UP', () => this.select(this.selected - 1));
    keyboard.on('keydown-W', () => this.select(this.selected - 1));
    keyboard.on('keydown-DOWN', () => this.select(this.selected + 1));
    keyboard.on('keydown-S', () => this.select(this.selected + 1));
    keyboard.on('keydown-ENTER', () => this.choose());
    keyboard.on('keydown-E', () => this.choose());
    keyboard.on('keydown-SPACE', () => this.choose());

    this.select(0);
  }

  select(index) {
    // Wrap around at both ends of the list.
    this.selected = Phaser.Math.Wrap(index, 0, this.items.length);
    this.items.forEach((text, i) => text.setTint(i === this.selected ? PALETTE.cream : PALETTE.grey));
    const current = this.items[this.selected];
    this.cursor.setPosition(current.x - current.width / 2 - 8, current.y);
  }

  choose() {
    const item = MENU_ITEMS[this.selected];
    if (item.newGame) gameState.reset();
    fadeToScene(this, item.scene);
  }
}
