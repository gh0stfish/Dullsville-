// The studio splash: the logo and studio name, for a couple of seconds,
// before the main menu. Any key, click or tap skips it.
//
// Change the name in src/config.js (STUDIO_NAME) and the picture in
// assets/ui/studio_logo.png.

import * as Phaser from 'phaser';
import { GAME_WIDTH, STUDIO_NAME } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { addText } from '../ui/text.js';
import { centreStandardLayout } from '../systems/Screen.js';
import { touchControls } from '../systems/TouchControls.js';
import { Sfx } from '../systems/Sfx.js';

const HOLD_MS = 1800;

export class SplashScene extends Phaser.Scene {
  constructor() {
    super('SplashScene');
  }

  create() {
    this.leaving = false;
    centreStandardLayout(this);
    touchControls.setMode('menu');
    const centreX = GAME_WIDTH / 2;

    // A soft glow behind the logo, then the logo (3x, still crisp pixels).
    const glow = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    for (let i = 0; i < 5; i++) {                // soft edge: several faint layers
      glow.fillStyle(PALETTE.teal, 0.035);
      glow.fillEllipse(centreX, 72, 40 + i * 14, 26 + i * 9);
    }
    const logo = this.add.image(centreX, 74, 'studio_logo').setScale(3).setAlpha(0);
    const name = addText(this, centreX, 112, STUDIO_NAME, { origin: 0.5, colour: PALETTE.cream }).setAlpha(0);
    const presents = addText(this, centreX, 126, 'presents', { origin: 0.5, colour: PALETTE.grey }).setAlpha(0);

    // The ghost fish drifts gently up and down.
    this.tweens.add({ targets: logo, y: 70, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: [logo, glow], alpha: 1, duration: 600 });
    Sfx.splash();   // (silent if the browser hasn't allowed sound yet)
    this.tweens.add({ targets: name, alpha: 1, duration: 500, delay: 350 });
    this.tweens.add({ targets: presents, alpha: 1, duration: 500, delay: 700 });
    this.time.delayedCall(700 + HOLD_MS, () => this.finish());

    this.input.keyboard.on('keydown', () => this.finish());
    this.input.on('pointerdown', () => this.finish());
  }

  finish() {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(400, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('MainMenuScene'));
  }
}
