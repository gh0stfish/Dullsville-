// The main menu (brief section 15): Continue (only when there's a save),
// New Game, Settings. Also "Install" where the browser offers it, and the
// movement test room in debug mode.
//
// Browsers only allow sound after the first click, tap or key press, so the
// menu music starts then (Phaser unlocks the audio on that first input).
//
// Behind the menu: the city at night, two streetlights... and sometimes a
// figure in a coat under one of them. Move the mouse (or tap) near him and
// the light flickers; when it comes back, he's gone. He turns up again later.

import * as Phaser from 'phaser';
import { BUILD_LABEL, GAME_WIDTH, DEPTH, DEBUG_ALLOWED } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { propTextureKey, propGlowKey } from '../data/assets.js';
import { addText } from '../ui/text.js';
import { MenuList } from '../ui/MenuList.js';
import { fadeIn, fadeToScene } from '../systems/SceneTransition.js';
import { gameState } from '../systems/GameState.js';
import { hasSave, loadGame, deleteSave, describeSave } from '../systems/SaveGame.js';
import { touchControls } from '../systems/TouchControls.js';
import { centreStandardLayout } from '../systems/Screen.js';
import { Audio } from '../systems/Audio.js';
import { Sfx } from '../systems/Sfx.js';
import { canInstall, promptInstall, onInstallChange, needsIosInstallHint } from '../systems/Install.js';

const FIRST_ITEM_Y = 94;
const ITEM_SPACING = 14;

// The backdrop. Laid out for 320 wide, with extra on both sides for wide screens.
const GROUND_Y = 170;
const LAMPS = [{ x: 2, figureX: 26, facing: 'right' }, { x: 266, figureX: 290, facing: 'left' }];
const FIGURE_TINT = 0x8a8aa0;
const FIGURE_NOTICE_DISTANCE = 30;      // how close the pointer gets before he's "seen"
const FIGURE_STAYS_MS = [9000, 16000];  // how long he waits before vanishing by himself
const FIGURE_AWAY_MS = [5000, 9000];    // how long until he's back

export class MainMenuScene extends Phaser.Scene {
  constructor() {
    super('MainMenuScene');
  }

  create() {
    centreStandardLayout(this);   // laid out for 320 wide; stays centred on wider screens
    fadeIn(this);
    this.vanishing = false;       // (Phaser reuses this scene object: reset every time)
    this.confirmingNewGame = false;
    gameState.currentScene = null;
    Audio.music('mus_menu', { fade: 2500 });
    Audio.ambience(null);

    this.drawBackdrop();
    this.createFigure();

    // The logo (drawn in tools/art/closeup.mjs), at twice its size so each of its pixels is a 2x2 block.
    this.add.image(GAME_WIDTH / 2, 42, 'title_logo').setScale(2).setDepth(10);
    addText(this, GAME_WIDTH / 2, 64, 'a town where nothing happens', { origin: 0.5, colour: PALETTE.grey }).setDepth(10);

    this.menu = new MenuList(this, { x: GAME_WIDTH / 2, y: FIRST_ITEM_Y, spacing: ITEM_SPACING, items: [] });
    this.buildItems();
    // Chrome/Edge/Android may offer installation a moment after the page loads.
    const stopListening = onInstallChange(() => this.buildItems());
    this.events.once('shutdown', stopListening);
    // Back from the settings screen.
    const onResume = () => { touchControls.setMode('menu'); this.menu.enabled = true; };
    this.events.on('resume', onResume);
    this.events.once('shutdown', () => this.events.off('resume', onResume));

    let help = touchControls.isTouchDevice ? 'Tap to choose' : 'Arrows/WASD + Enter, or click';
    if (needsIosInstallHint()) help = 'Fullscreen: Share, then Add to Home Screen';
    this.helpText = addText(this, GAME_WIDTH / 2, 160, help, { origin: 0.5, colour: PALETTE.silver }).setDepth(10);
    this.helpBacking = this.add.rectangle(GAME_WIDTH / 2, 160, Math.ceil(this.helpText.width) + 10, 11, PALETTE.black, 0.75).setDepth(9);
    addText(this, GAME_WIDTH - 3, 3, BUILD_LABEL, { origin: [1, 0], colour: PALETTE.greyDark }).setDepth(10);   // top-right corner
    touchControls.setMode('menu');
  }

  // (Re)creates the menu items: Continue only with a save, Install only when
  // the browser allows it, the test room only in debug mode.
  buildItems() {
    const items = [];
    if (hasSave()) items.push({ label: 'Continue', onChoose: () => this.continueGame() });
    items.push({ label: 'New Game', onChoose: () => this.newGame() });
    items.push({ label: 'Settings', onChoose: () => this.openSettings() });
    if (canInstall()) items.push({ label: 'Install (play fullscreen)', onChoose: () => promptInstall() });
    if (DEBUG_ALLOWED) items.push({ label: 'Test room (debug)', colour: PALETTE.mint, onChoose: () => fadeToScene(this, 'TestRoomScene') });
    this.menu.setItems(items);
    this.saveNote?.destroy();
    if (hasSave()) {
      this.saveNote = addText(this, GAME_WIDTH / 2 + 34, FIRST_ITEM_Y, describeSave(), { origin: [0, 0.5], colour: PALETTE.greyDark }).setDepth(10);
    }
  }

  continueGame() {
    const resume = loadGame();
    if (!resume) { this.buildItems(); return; }
    this.menu.enabled = false;
    fadeToScene(this, resume.scene, { spawn: resume.spawn, continued: true });
  }

  newGame() {
    // Starting over replaces the save: ask once.
    if (hasSave() && !this.confirmingNewGame) {
      this.confirmingNewGame = true;
      this.menu.items.find((i) => i.label === 'New Game').label = 'Start over? Choose again';
      this.menu.refresh();
      this.time.delayedCall(3000, () => { this.confirmingNewGame = false; this.buildItems(); });
      return;
    }
    deleteSave();
    gameState.reset();
    this.menu.enabled = false;
    fadeToScene(this, 'StoreScene');
  }

  openSettings() {
    this.menu.enabled = false;
    this.scene.launch('SettingsScene', { from: 'MainMenuScene' });
    this.scene.pause();
  }

  // ---------------------------------------------------------------------------
  // The night-time backdrop
  // ---------------------------------------------------------------------------

  drawBackdrop() {
    const left = -80, right = GAME_WIDTH + 80;
    const g = this.add.graphics();
    g.fillStyle(PALETTE.plumDark).fillRect(left, 0, right - left, 180);
    const rng = new Phaser.Math.RandomDataGenerator(['dullsville']);   // same skyline every time
    for (let i = 0; i < 40; i++) {                                     // stars
      g.fillStyle(rng.pick([PALETTE.grey, PALETTE.slate, PALETTE.silver])).fillRect(rng.between(left, right), rng.between(2, 90), 1, 1);
    }
    // Two rows of buildings: far (darker) and near, with the odd lit window.
    for (const [colour, minTop, maxTop, litChance] of [[PALETTE.indigo, 96, 122, 0.08], [PALETTE.black, 118, 146, 0.12]]) {
      for (let x = left; x < right;) {
        const width = rng.between(18, 40);
        const top = rng.between(minTop, maxTop);
        g.fillStyle(colour).fillRect(x, top, width, GROUND_Y - top);
        for (let wy = top + 4; wy < GROUND_Y - 6; wy += 6) {
          for (let wx = x + 3; wx < x + width - 3; wx += 5) {
            if (rng.frac() < litChance) g.fillStyle(rng.pick([PALETTE.amber, PALETTE.butter, PALETTE.navy])).fillRect(wx, wy, 2, 3);
          }
        }
        x += width;
      }
    }
    g.fillStyle(PALETTE.slate).fillRect(left, GROUND_Y, right - left, 180 - GROUND_Y);    // pavement
    g.fillStyle(PALETTE.greyDark).fillRect(left, GROUND_Y, right - left, 1);

    // Streetlights, each with its own pool of light (so they can flicker).
    this.lamps = LAMPS.map((lamp) => {
      this.add.image(lamp.x, GROUND_Y + 2, propTextureKey('streetlight')).setOrigin(0, 1).setDepth(1);
      const glow = this.add.image(lamp.x, GROUND_Y + 2, propGlowKey('streetlight')).setOrigin(0, 1).setDepth(DEPTH.overlay);
      const pool = this.add.graphics().setDepth(2).setBlendMode(Phaser.BlendModes.ADD);
      pool.fillStyle(PALETTE.butter, 0.06).fillTriangle(lamp.x + 16, GROUND_Y - 58, lamp.x - 6, GROUND_Y + 2, lamp.x + 38, GROUND_Y + 2);
      pool.fillStyle(PALETTE.butter, 0.12).fillEllipse(lamp.x + 16, GROUND_Y + 2, 60, 14);
      return { ...lamp, parts: [glow, pool] };
    });
  }

  // ---------------------------------------------------------------------------
  // The figure under the streetlight
  // ---------------------------------------------------------------------------

  createFigure() {
    this.figure = this.add.sprite(0, GROUND_Y + 1, 'stranger', 0).setOrigin(0.5, 1).setDepth(3)
      .setTint(FIGURE_TINT).setVisible(false);
    this.figureLamp = null;
    this.time.delayedCall(2500, () => this.figureAppears());

    // Looking at him (bringing the pointer near) makes him go.
    const check = (pointer) => {
      if (!this.figure.visible || this.figure.alpha < 0.5) return;
      const distance = Phaser.Math.Distance.Between(pointer.worldX, pointer.worldY, this.figure.x, this.figure.y - 16);
      if (distance < FIGURE_NOTICE_DISTANCE) this.figureVanishes();
    };
    this.input.on('pointermove', check);
    this.input.on('pointerdown', check);
  }

  figureAppears() {
    if (this.figure.visible) return;
    const lamp = Phaser.Math.RND.pick(this.lamps);
    const pointer = this.input.activePointer;
    // Never right where the player is looking.
    if (Phaser.Math.Distance.Between(pointer.worldX, pointer.worldY, lamp.figureX, GROUND_Y - 16) < FIGURE_NOTICE_DISTANCE * 2) {
      this.time.delayedCall(2000, () => this.figureAppears());
      return;
    }
    this.figureLamp = lamp;
    this.figure.setPosition(lamp.figureX, GROUND_Y + 1).setAlpha(0).setVisible(true);
    this.figure.play(`stranger-idle-${lamp.facing}`);
    this.tweens.add({ targets: this.figure, alpha: 1, duration: 1500 });
    this.leaveTimer = this.time.delayedCall(Phaser.Math.Between(...FIGURE_STAYS_MS), () => this.figureVanishes());
  }

  // The light above him flickers; when it steadies, he's gone.
  figureVanishes() {
    if (this.vanishing || !this.figure.visible) return;
    this.vanishing = true;
    this.leaveTimer?.remove();
    Sfx.lampFlicker();
    const parts = this.figureLamp.parts;
    const steps = [80, 60, 120, 50, 200];
    let delay = 0;
    steps.forEach((ms, i) => {
      delay += ms;
      this.time.delayedCall(delay, () => {
        const on = i % 2 === 1;
        parts.forEach((p) => p.setVisible(on));
        if (i === steps.length - 1) this.figure.setVisible(false);
      });
    });
    this.time.delayedCall(delay + 260, () => {
      parts.forEach((p) => p.setVisible(true));
      this.vanishing = false;
      this.time.delayedCall(Phaser.Math.Between(...FIGURE_AWAY_MS), () => this.figureAppears());
    });
  }
}
