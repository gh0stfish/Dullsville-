// CHAPTER 1, SEQUENCE 1: THE TRAIN. Scene 5: the dream.
//
// Warm, hazy light; everything soft, blurred and a little bent (camera
// filters, see Cinematic.dreamLook). A woman stands against the light. She
// is only ever a silhouette: her face is never drawn and a glare sits over
// it, and she has no name, not even in the dialogue box.
//
//   She:   "promise me, promise me you will always love me and nothing bad will happen to us"
//   Todd:  "I won't let anything go wrong I will protect us D-"
//
// His answer is cut off on the "D": the dream snaps to black and silence,
// and he's back on the train (TrainInteriorScene 'arriving').

import * as Phaser from 'phaser';
import { PALETTE } from '../../data/palette.js';
import { gameState } from '../../systems/GameState.js';
import { Audio } from '../../systems/Audio.js';
import { Cinematic } from '../../systems/Cinematic.js';

const SILHOUETTE = PALETTE.plumDark;
const FLOOR_Y = 112;
const HER = { x: 146, y: FLOOR_Y };
const HIM = { x: 178, y: FLOOR_Y };

export class DreamScene extends Phaser.Scene {
  constructor() {
    super('DreamScene');
  }

  create() {
    gameState.currentScene = 'DreamScene';
    gameState.timeline = 'past';
    this.isTransitioning = false;
    this.cine = new Cinematic(this);

    this.drawHaze();
    this.woman = this.add.sprite(HER.x, HER.y, 'dream_woman', 12).setOrigin(0.5, 1).setDepth(10)
      .setTint(SILHOUETTE).setTintMode(Phaser.TintModes.FILL).setAlpha(0);
    this.todd = this.add.sprite(HIM.x, HIM.y, 'player_coat', 6).setOrigin(0.5, 1).setDepth(10)
      .setTint(SILHOUETTE).setTintMode(Phaser.TintModes.FILL).setAlpha(0.9);
    // The light behind her: bright enough that her face is lost in it.
    this.glare = this.add.ellipse(HER.x - 1, HER.y - 24, 26, 22, PALETTE.cream, 0.55).setDepth(11)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: this.glare, alpha: 0.85, scale: 1.15, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // They sway, very slightly, like something half-remembered.
    for (const [who, delay] of [[this.woman, 0], [this.todd, 900]]) {
      this.tweens.add({ targets: who, y: who.y - 1, duration: 2200, delay, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    const cam = this.cameras.main;
    cam.setZoom(2);
    cam.centerOn((HER.x + HIM.x) / 2, FLOOR_Y - 20);
    this.dream = this.cine.dreamLook(cam);
    this.play();
  }

  // A glow of warm light with dust drifting through it, and a hint of floor.
  drawHaze() {
    const w = 360, h = 200;
    this.add.rectangle(0, 0, w, h, PALETTE.blush).setOrigin(0);
    const glow = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    for (let i = 0; i < 8; i++) {
      glow.fillStyle(PALETTE.cream, 0.08);
      glow.fillEllipse(HER.x - 8, HER.y - 30, 40 + i * 26, 30 + i * 18);
    }
    const floor = this.add.graphics();
    for (let i = 0; i < 6; i++) floor.fillStyle(PALETTE.mauve, 0.05).fillRect(0, FLOOR_Y - 2 + i * 3, w, 40);
    this.motes = [];
    for (let i = 0; i < 36; i++) {
      const mote = this.add.circle(Phaser.Math.Between(40, 290), Phaser.Math.Between(40, 140), 1, PALETTE.cream, 0.7)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(12);
      mote.drift = Phaser.Math.FloatBetween(2, 6);
      mote.phase = Phaser.Math.FloatBetween(0, Math.PI * 2);
      this.motes.push(mote);
    }
  }

  async play() {
    const cine = this.cine;
    Audio.music('mus_dream', { fade: 3500 });
    Audio.ambience(null, { fade: 500 });
    const cam = this.cameras.main;
    cam.fadeIn(2600, 0, 0, 0);
    // Drifting in, slowly.
    this.tweens.add({ targets: cam, scrollX: cam.scrollX + 4, duration: 14000, ease: 'Sine.easeInOut' });
    await cine.wait(1600);
    // She appears out of the light.
    await cine.tween({ targets: this.woman, alpha: 0.92, duration: 2200, ease: 'Sine.easeInOut' });
    await cine.wait(900);
    await cine.say('ch1_dream_woman');
    await cine.wait(800);
    await cine.say('ch1_dream_reply');

    // Cut. Black and silence: he's awake.
    Audio.cut();
    cam.resetFX();
    cam.fadeOut(0, 0, 0, 0);
    gameState.timeline = 'present';
    await cine.wait(700);
    cine.next('TrainInteriorScene', { spawn: 'arriving' });
  }

  update(time, delta) {
    const dt = delta / 1000;
    for (const mote of this.motes ?? []) {
      mote.y -= mote.drift * dt;
      mote.x += Math.sin(time / 1400 + mote.phase) * 0.05;
      mote.alpha = 0.35 + 0.35 * Math.sin(time / 700 + mote.phase);
      if (mote.y < 30) mote.y = 150;
    }
    // The blur and the bend breathe, so nothing ever quite comes into focus.
    if (this.dream) {
      this.dream.blur.strength = 0.7 + 0.25 * Math.sin(time / 1300);
      this.dream.barrel.amount = 1.04 + 0.02 * Math.sin(time / 1900);
    }
  }
}
