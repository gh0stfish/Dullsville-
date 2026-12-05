// SCENE 4, the end: what's in the box (brief section 14, scene 4, and the
// "object examination view" from section 15). Milestone 10.
//
//   1. Close-up of the cereal box on the table. The player opens it.
//   2. No cereal: a train ticket slides out. One way, to Dullsville.
//   3. Behind it, a card with the trainee's initials. The music fades away;
//      a single low tone, a heartbeat.
//   4. A flash, under two seconds: a figure, back-lit, rain. Gone.
//   5. "...No. It can't be."  -> openedBox, notebook entry, Continue button.
//   6. Continue -> fade to black -> the title (TitleRevealScene).
//
// The city's name on the ticket and the initials on the card come from
// src/data/storyConfig.js, so they're written here on top of the pictures.

import * as Phaser from 'phaser';
import { GAME_WIDTH } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { STORY } from '../data/storyConfig.js';
import { addText } from '../ui/text.js';
import { centreStandardLayout } from '../systems/Screen.js';
import { fadeIn } from '../systems/SceneTransition.js';
import { gameState } from '../systems/GameState.js';
import { addNotebookEntry } from '../systems/Notebook.js';
import { touchControls } from '../systems/TouchControls.js';
import { Audio } from '../systems/Audio.js';
import { Sfx } from '../systems/Sfx.js';

// Sizes of the pictures (tools/art/closeup.mjs).
const TICKET = { w: 180, h: 78, fromX: 46, fromY: 34 };
const CARD = { w: 100, h: 62 };
const CENTRE_X = GAME_WIDTH / 2;
const VIEW_Y = 62;   // middle of the space above the dialogue box

export class TicketScene extends Phaser.Scene {
  constructor() {
    super('TicketScene');
  }

  create() {
    centreStandardLayout(this);
    fadeIn(this);
    gameState.currentScene = 'TicketScene';
    gameState.setObjective(null);
    touchControls.setMode('menu');
    this.ui = this.scene.get('UIScene');
    this.step = 'box';        // box -> reading -> continue
    this.busy = false;
    this.leaving = false;
    Audio.preload(['mus_title']);   // so the title's music is ready on time

    this.drawTable();
    this.box = this.add.image(CENTRE_X, VIEW_Y + 6, 'closeup_box').setDepth(5);
    this.tweens.add({ targets: this.box, y: this.box.y - 1, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.ticket = this.makeTicket().setVisible(false).setDepth(4);
    this.card = this.makeCard().setVisible(false).setDepth(3);
    this.vignette = this.makeVignette();

    this.hint = addText(this, CENTRE_X, 160, touchControls.isTouchDevice ? 'Tap to open the box' : 'E / click: open the box', { origin: 0.5, colour: PALETTE.silver }).setDepth(20);
    this.tweens.add({ targets: this.hint, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });

    const advance = () => this.advance();
    for (const key of ['E', 'SPACE', 'ENTER']) this.input.keyboard.on(`keydown-${key}`, advance);
    this.input.on('pointerdown', advance);
  }

  // ---------------------------------------------------------------------------
  // Pictures
  // ---------------------------------------------------------------------------

  // Dark wood, lit by the one lamp in the corner of the room.
  drawTable() {
    const g = this.add.graphics();
    const left = -80, right = GAME_WIDTH + 80;
    const planks = [PALETTE.brown, 0x744236, PALETTE.brown, 0x6e3f33];
    for (let y = 0, i = 0; y < 180; y += 15, i++) {
      g.fillStyle(planks[i % planks.length]).fillRect(left, y, right - left, 15);
      g.fillStyle(PALETTE.plumDark).fillRect(left, y + 14, right - left, 1);
      // Grain.
      g.fillStyle(PALETTE.tan, 0.25);
      for (let x = left + ((i * 37) % 23); x < right; x += 29) g.fillRect(x, y + 4 + (x % 7), 12, 1);
    }
    // Night: the whole table dim, then a warm pool of lamp light.
    g.fillStyle(0x0d0d26, 0.55).fillRect(left, 0, right - left, 180);
    const light = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    for (let i = 0; i < 6; i++) {
      light.fillStyle(PALETTE.amber, 0.035);
      light.fillEllipse(CENTRE_X - 10, VIEW_Y, 120 + i * 40, 90 + i * 26);
    }
  }

  makeVignette() {
    const g = this.add.graphics().setDepth(15);
    for (let i = 0; i < 8; i++) {
      g.fillStyle(PALETTE.black, 0.08);
      g.fillRect(-80, 0, 80 + i * 6, 180).fillRect(GAME_WIDTH - i * 6, 0, 80 + i * 6, 180);
      g.fillRect(-80, 0, GAME_WIDTH + 160, i * 3).fillRect(-80, 180 - i * 3, GAME_WIDTH + 160, i * 3);
    }
    g.setAlpha(0.5);
    return g;
  }

  // The ticket, with the city's name written on it.
  makeTicket() {
    const image = this.add.image(0, 0, 'ticket');
    const from = addText(this, -TICKET.w / 2 + TICKET.fromX, -TICKET.h / 2 + TICKET.fromY + 5, STORY.cityName.toUpperCase(), { colour: PALETTE.black });
    const shadow = this.add.rectangle(3, 3, TICKET.w, TICKET.h, PALETTE.black, 0.45);
    return this.add.container(CENTRE_X, VIEW_Y, [shadow, image, from]);
  }

  // The card, with the initials in ink, a little uneven (written by hand).
  makeCard() {
    const image = this.add.image(0, 0, 'initials_card');
    const shadow = this.add.rectangle(3, 3, CARD.w, CARD.h, PALETTE.black, 0.45);
    const initials = addText(this, 0, 2, STORY.traineeInitials, { origin: 0.5, colour: PALETTE.navy }).setScale(3).setAngle(-6);
    const underline = this.add.graphics();
    underline.fillStyle(PALETTE.navy);
    const half = Math.min(40, initials.width * 1.6);
    for (let x = -half; x < half; x++) underline.fillRect(x, 16 + Math.round(-x * 0.1 + Math.sin(x / 6)), 1, 1);
    return this.add.container(CENTRE_X, VIEW_Y, [shadow, image, initials, underline]);
  }

  // ---------------------------------------------------------------------------
  // What happens, step by step
  // ---------------------------------------------------------------------------

  advance() {
    if (this.busy || this.leaving || this.ui.isBusy() || this.ui.justClosedDialogue()) return;
    if (this.step === 'box') this.openBox();
    else if (this.step === 'continue') this.continueToTitle();
  }

  async openBox() {
    this.busy = true;
    this.step = 'reading';
    this.hint.setVisible(false);
    this.tweens.killTweensOf(this.box);
    Sfx.boxOpen();
    // A couple of tugs at the flaps, then it's open.
    await this.tween({ targets: this.box, x: CENTRE_X - 2, duration: 60, yoyo: true, repeat: 2 });
    this.box.setTexture('closeup_box_open');
    await this.wait(500);
    await this.ui.playDialogue('thought_box_open');

    // The ticket comes up out of the box, then the box goes.
    Sfx.ticket();
    const boxTop = this.box.y - this.box.height / 2 + 18;
    this.ticket.setVisible(true).setPosition(CENTRE_X, boxTop).setScale(0.3).setAngle(-12).setAlpha(0);
    this.tween({ targets: this.box, y: 250, alpha: 0.6, duration: 700, delay: 250, ease: 'Cubic.easeIn' });
    await this.tween({ targets: this.ticket, y: VIEW_Y, scale: 1, angle: -2, alpha: 1, duration: 900, ease: 'Cubic.easeOut' });
    this.tween({ targets: this.ticket, angle: 0, duration: 800, ease: 'Sine.easeOut' });
    await this.wait(700);
    await this.ui.playDialogue('thought_ticket');
    await this.ui.playDialogue('thought_card');

    // The card: out from behind the ticket. The music drains away.
    Audio.fadeChannel('music', 0, 3000);
    Audio.fadeChannel('ambience', 0.25, 3000);
    Sfx.paper();
    this.card.setVisible(true).setPosition(CENTRE_X + 10, VIEW_Y + 4).setAngle(4);
    this.tween({ targets: this.ticket, x: CENTRE_X - 70, y: VIEW_Y - 22, angle: -8, scale: 0.8, alpha: 0.55, duration: 900, ease: 'Cubic.easeInOut' });
    await this.tween({ targets: this.card, x: CENTRE_X + 70, y: VIEW_Y + 14, duration: 600, ease: 'Cubic.easeOut' });
    this.card.setDepth(6);
    await this.tween({ targets: this.card, x: CENTRE_X, y: VIEW_Y, angle: -1, scale: 1.25, duration: 900, ease: 'Cubic.easeInOut' });

    // The initials. A single low tone; a heartbeat. The room closes in.
    await this.wait(500);
    Sfx.lowTone();
    this.time.delayedCall(700, () => Sfx.heartbeat());
    this.tween({ targets: this.vignette, alpha: 1, duration: 2500 });
    this.tween({ targets: this.ticket, alpha: 0.2, duration: 2000 });
    this.cameras.main.zoomTo(1.12, 3000, 'Sine.easeInOut');
    await this.wait(2300);
    await this.flashback();
    await this.wait(600);
    await this.ui.playDialogue('thought_initials');

    gameState.setFlag('openedBox');
    addNotebookEntry(this, 'ticket');
    await this.wait(900);
    this.showContinue();
    this.busy = false;
  }

  // Under two seconds: a white flash, a figure in the rain, back-lit. Gone.
  async flashback() {
    Sfx.flash();
    const cam = this.cameras.main;
    const layer = this.add.container(0, 0).setDepth(30);
    const left = -80, width = GAME_WIDTH + 160;
    const white = this.add.rectangle(left, 0, width, 180, PALETTE.cream).setOrigin(0);
    const glow = this.add.graphics();
    for (let i = 0; i < 6; i++) { glow.fillStyle(PALETTE.blush, 0.12); glow.fillEllipse(CENTRE_X, 70, 70 + i * 40, 120 + i * 20); }
    const figure = this.add.image(CENTRE_X + 6, 150, 'flash_silhouette').setOrigin(0.5, 1).setScale(2);
    const rain = this.add.graphics();
    rain.fillStyle(PALETTE.silver, 0.6);
    for (let i = 0; i < 90; i++) rain.fillRect(left + ((i * 53) % width), (i * 37) % 180, 1, 5);
    layer.add([white, glow, figure, rain]);
    layer.setAlpha(0);
    await this.wait(1100);   // the flash sound sucks in first...
    layer.setAlpha(1);
    cam.shake(120, 0.004);
    this.tweens.add({ targets: white, fillAlpha: 0.75, duration: 300 });
    this.tweens.add({ targets: rain, y: 18, duration: 900 });
    this.tweens.add({ targets: figure, x: CENTRE_X + 9, duration: 900 });
    await this.wait(900);
    layer.destroy();
    cam.flash(250, 242, 240, 229);
  }

  showContinue() {
    this.step = 'continue';
    const label = touchControls.isTouchDevice ? 'Continue  >' : 'Continue  >   (E)';
    const button = addText(this, CENTRE_X, 162, label, { origin: 0.5, colour: PALETTE.amber }).setDepth(20).setAlpha(0);
    const backing = this.add.rectangle(CENTRE_X, 162, Math.ceil(button.width) + 16, 14, PALETTE.plumDark, 0.9).setDepth(19)
      .setStrokeStyle(1, PALETTE.amber).setAlpha(0).setInteractive({ useHandCursor: true });
    backing.on('pointerdown', () => this.advance());
    this.tween({ targets: [button, backing], alpha: 1, duration: 600 });
    this.tweens.add({ targets: button, alpha: 0.55, duration: 900, yoyo: true, repeat: -1, delay: 700 });
  }

  continueToTitle() {
    if (this.leaving) return;
    this.leaving = true;
    Sfx.uiSelect();
    Audio.ambience(null, { fade: 1500 });
    // A slow fade to black (brief: "The screen fades to black").
    this.cameras.main.fadeOut(1500, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('TitleRevealScene'));
  }

  // ---------------------------------------------------------------------------

  tween(config) {
    return new Promise((resolve) => this.tweens.add({ ...config, onComplete: resolve }));
  }

  wait(ms) {
    return new Promise((resolve) => this.time.delayedCall(ms, resolve));
  }
}
