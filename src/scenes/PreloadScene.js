// Loads every prologue asset while showing a progress bar, then creates the
// animations everything else relies on.

import * as Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config.js';
import { centreStandardLayout } from '../systems/Screen.js';
import { PALETTE } from '../data/palette.js';
import { CHARACTER_SHEETS, SEATED_SHEETS, MAPS, PORTRAITS, UI_IMAGES, DIALOGUE_FILE, OBJECTIVES_FILE, NOTEBOOK_FILE, INTRO_FILE, propTextureKey, propGlowKey } from '../data/assets.js';
import { createCharacterAnimations } from '../systems/CharacterAnimations.js';
import { addText } from '../ui/text.js';
import { Audio, audioUrls } from '../systems/Audio.js';

const BAR_WIDTH = 160;
const BAR_HEIGHT = 6;

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('PreloadScene');
  }

  preload() {
    centreStandardLayout(this);
    this.drawLoadingBar();

    for (const key of CHARACTER_SHEETS) {
      this.load.spritesheet(key, `assets/sprites/${key}.png`, { frameWidth: 16, frameHeight: 32 });
    }
    for (const key of SEATED_SHEETS) this.load.spritesheet(key, `assets/sprites/${key}.png`, { frameWidth: 16, frameHeight: 32 });
    this.load.image('tiles', 'assets/tilesets/placeholder-tiles.png');
    for (const prop of this.cache.json.get('props')) {
      this.load.image(propTextureKey(prop.name), `assets/props/${prop.name}.png`);
      if (prop.glow) this.load.image(propGlowKey(prop.name), `assets/props/${prop.name}_glow.png`);
    }
    for (const [key, path] of Object.entries(MAPS)) this.load.tilemapTiledJSON(key, path);
    for (const key of PORTRAITS) this.load.image(key, `assets/portraits/${key}.png`);
    for (const key of UI_IMAGES) this.load.image(key, `assets/ui/${key}.png`);
    this.load.json('dialogue', DIALOGUE_FILE);
    this.load.json('objectives', OBJECTIVES_FILE);
    this.load.json('notebook', NOTEBOOK_FILE);
    this.load.json('intro', INTRO_FILE);
    // Sound effects are small, so they all load now. Music and ambience load
    // when first needed (see src/systems/Audio.js), except the menu music.
    for (const [key, info] of Object.entries(this.cache.json.get('audio') ?? {})) {
      if (info.kind === 'sfx' || key === 'mus_menu') this.load.audio(key, audioUrls(key));
    }
  }

  drawLoadingBar() {
    const x = (GAME_WIDTH - BAR_WIDTH) / 2;
    const y = GAME_HEIGHT / 2;
    addText(this, GAME_WIDTH / 2, y - 14, 'Loading...', { origin: 0.5, colour: PALETTE.silver });
    this.add.rectangle(x - 1, y - 1, BAR_WIDTH + 2, BAR_HEIGHT + 2).setOrigin(0).setStrokeStyle(1, PALETTE.slate);
    const fill = this.add.rectangle(x, y, 0, BAR_HEIGHT, PALETTE.amber).setOrigin(0);
    // `progress` goes from 0 to 1 as files finish loading.
    this.load.on('progress', (progress) => { fill.width = BAR_WIDTH * progress; });
  }

  create() {
    for (const key of CHARACTER_SHEETS) createCharacterAnimations(this, key);
    // The UI scene (dialogue box, prompts...) runs for the whole game, drawn
    // on top of whichever scene is playing.
    this.scene.launch('UIScene');
    Audio.init(this.game);
    this.scene.start('SplashScene');   // studio logo, then the main menu
  }
}
