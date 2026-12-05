// SCENE 5: THE TITLE (brief section 14, scene 5). Milestone 10.
//
// Black. A swell... and DULLSVILLE slides in, landing on the hit of the
// musical sting. "Prologue complete", "To be continued...". The game saves,
// then waits for the player: it never moves on by itself (brief section 14).
// A key press goes on to the Dullsville intro (IntroScene).

import * as Phaser from 'phaser';
import { GAME_WIDTH } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { addText } from '../ui/text.js';
import { centreStandardLayout } from '../systems/Screen.js';
import { fadeIn, fadeToScene } from '../systems/SceneTransition.js';
import { gameState } from '../systems/GameState.js';
import { saveGame } from '../systems/SaveGame.js';
import { touchControls } from '../systems/TouchControls.js';
import { Audio } from '../systems/Audio.js';

const STING_HIT_MS = 1600;   // when the sting's big hit lands (tools/audio/music.mjs, STING_HIT)
const SLIDE_MS = 520;
const CENTRE_X = GAME_WIDTH / 2;
const TITLE_Y = 70;

export class TitleRevealScene extends Phaser.Scene {
  constructor() {
    super('TitleRevealScene');
  }

  async create() {
    centreStandardLayout(this);
    fadeIn(this);
    gameState.currentScene = 'TitleRevealScene';
    touchControls.setMode('menu');
    this.ready = false;
    this.leaving = false;
    this.add.rectangle(-80, 0, GAME_WIDTH + 160, 180, PALETTE.black).setOrigin(0);
    this.makeRain();

    const advance = () => { if (this.ready) this.goOn(); };
    this.input.keyboard.on('keydown', advance);
    this.input.on('pointerdown', advance);

    // Wait (briefly) for the sting to be loaded so the title lands on the beat.
    await Promise.race([Audio.load('mus_title'), this.wait(2500)]);
    if (!this.scene.isActive()) return;
    Audio.ambience(null, { fade: 300 });
    Audio.music('mus_title', { fade: 0 });
    Audio.load('mus_intro');   // get the intro's music ready while the title plays
    this.reveal();
  }

  async reveal() {
    // The title slides in from the left and lands on the hit.
    const title = this.add.image(-160, TITLE_Y, 'title_logo').setScale(3).setDepth(5);
    const glow = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDepth(4);
    for (let i = 0; i < 6; i++) { glow.fillStyle(PALETTE.amber, 0.05); glow.fillEllipse(CENTRE_X, TITLE_Y, 200 + i * 30, 30 + i * 12); }
    await this.wait(STING_HIT_MS - SLIDE_MS);
    await this.tween({ targets: title, x: CENTRE_X, duration: SLIDE_MS, ease: 'Cubic.easeOut' });

    // The hit.
    this.cameras.main.shake(180, 0.006);
    this.cameras.main.flash(180, 211, 160, 104);
    this.tween({ targets: glow, alpha: 1, duration: 300 });
    this.tweens.add({ targets: glow, alpha: 0.6, duration: 2200, yoyo: true, repeat: -1, delay: 400, ease: 'Sine.easeInOut' });
    gameState.setFlag('prologueComplete');
    saveGame({ scene: 'IntroScene' });

    await this.wait(1400);
    this.fadeInText(CENTRE_X, TITLE_Y + 30, 'a town where nothing happens', PALETTE.grey);
    await this.wait(1300);
    this.fadeInText(CENTRE_X, 128, 'PROLOGUE COMPLETE', PALETTE.amber);
    await this.wait(1000);
    this.fadeInText(CENTRE_X, 142, 'To be continued...', PALETTE.silver);
    await this.wait(1400);
    const prompt = this.fadeInText(CENTRE_X, 166, touchControls.isTouchDevice ? 'Tap to continue' : 'Press any key', PALETTE.greyDark);
    this.tweens.add({ targets: prompt, alpha: 0.3, duration: 800, yoyo: true, repeat: -1, delay: 600 });
    this.ui = this.scene.get('UIScene');
    this.scene.get('UIScene').showSaving();
    this.ready = true;
  }

  fadeInText(x, y, text, colour) {
    const t = addText(this, x, y, text, { origin: 0.5, colour }).setAlpha(0).setDepth(6);
    this.tweens.add({ targets: t, alpha: 1, duration: 700 });
    return t;
  }

  // Thin rain falling past the title, like the street outside.
  makeRain() {
    this.drops = [];
    for (let i = 0; i < 60; i++) {
      const drop = this.add.rectangle(Phaser.Math.Between(-80, GAME_WIDTH + 80), Phaser.Math.Between(0, 180), 1, Phaser.Math.Between(3, 6), PALETTE.navy, 0.7).setDepth(1);
      drop.speed = Phaser.Math.Between(90, 160);
      this.drops.push(drop);
    }
  }

  goOn() {
    if (this.leaving) return;
    this.leaving = true;
    Audio.music(null, { fade: 1200 });
    fadeToScene(this, 'IntroScene');
  }

  update(time, delta) {
    for (const drop of this.drops ?? []) {
      drop.y += drop.speed * delta / 1000;
      drop.x -= drop.speed * 0.15 * delta / 1000;
      if (drop.y > 185) { drop.y = -6; drop.x = Phaser.Math.Between(-80, GAME_WIDTH + 100); }
    }
  }

  tween(config) {
    return new Promise((resolve) => this.tweens.add({ ...config, onComplete: resolve }));
  }

  wait(ms) {
    return new Promise((resolve) => this.time.delayedCall(ms, resolve));
  }
}
