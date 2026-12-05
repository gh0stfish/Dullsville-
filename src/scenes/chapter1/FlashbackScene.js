// CHAPTER 1, SEQUENCE 1: THE TRAIN. Scenes 3 and 4: the night before.
//
// A memory, so it looks like one: faded colours and soft dark edges. The
// apartment is the real apartment map from the prologue, lit the same way,
// with the cereal box still on the table where he opened it.
//
//   He stands at the table:  "was that man in the store JC"
//   (the man from the store flickers at the edge of the memory, unseen face)
//   "Can't be JC has been missing for 5 years, ... I should get some sleep"
//   He crosses the flat to the bedroom, switches off the bedside lamp and
//   goes to sleep. Then the dream (DreamScene).

import * as Phaser from 'phaser';
import { DEPTH } from '../../config.js';
import { PALETTE } from '../../data/palette.js';
import { propTextureKey } from '../../data/assets.js';
import { addText } from '../../ui/text.js';
import { buildTiledMap } from '../../systems/TiledMap.js';
import { gameState } from '../../systems/GameState.js';
import { Audio } from '../../systems/Audio.js';
import { Sfx } from '../../systems/Sfx.js';
import { Cinematic } from '../../systems/Cinematic.js';
import { Player } from '../../objects/Player.js';
import { addApartmentLighting } from '../ApartmentScene.js';

// His way to bed: along the front of the living room, through the doorway in
// the dividing wall, then up beside the bed (map pixels).
const ROUTE_Y = 125;
const BEDSIDE = { x: 336, y: 92 };

export class FlashbackScene extends Phaser.Scene {
  constructor() {
    super('FlashbackScene');
  }

  create() {
    gameState.currentScene = 'FlashbackScene';
    gameState.timeline = 'past';
    this.isTransitioning = false;
    this.cine = new Cinematic(this);
    this.footstepSurface = 'wood';

    this.room = buildTiledMap(this, 'apartment');
    this.lights = addApartmentLighting(this, this.room);
    const { widthInPixels: w, heightInPixels: h } = this.room.map;
    this.physics.world.setBounds(0, 0, w, h);
    this.cameras.main.setBounds(0, 0, w, h);

    // The box, still on the table.
    const spot = this.room.getSpawnPoint('box_spot');
    this.add.image(spot.x, spot.y + 11, propTextureKey('cereal_on_table')).setOrigin(0, 1).setDepth(7 * 16 + 1);

    // Him, as he was that night (the same clothes as in the prologue).
    const start = this.room.getSpawnPoint('stand_at_table');
    this.todd = new Player(this, start.x, start.y, 'player');
    this.todd.faceDirection('up');
    this.cameras.main.startFollow(this.todd, true, 0.06, 0.06);
    this.cameras.main.setFollowOffset(0, 16);

    this.cine.memoryLook(this.cameras.main);
    this.play();
  }

  async play() {
    const cine = this.cine;
    Audio.music('mus_apartment', { fade: 3000 });
    Audio.ambience('amb_apartment', { fade: 2500 });
    await cine.fadeIn(1800, [242, 240, 229]);

    // A small caption, so it's clear when this is.
    const label = addText(this, 10, 25, 'The night before', { colour: PALETTE.cream });
    const backing = this.add.rectangle(6, 23, Math.ceil(label.width) + 8, 12, PALETTE.black, 0.6).setOrigin(0);
    const caption = this.add.container(0, 0, [backing, label]).setScrollFactor(0).setDepth(DEPTH.overlay + 5).setAlpha(0);
    this.tweens.chain({ targets: caption, tweens: [{ alpha: 1, duration: 900 }, { alpha: 1, duration: 2400 }, { alpha: 0, duration: 900 }] });

    await cine.wait(2000);
    await cine.say('ch1_flashback_jc');

    // The man from the store, at the edge of the memory, then gone.
    await cine.wait(400);
    await this.rememberStranger();
    await cine.wait(700);
    await cine.say('ch1_flashback_sleep');

    // To bed.
    await cine.wait(600);
    await this.walk('down', ROUTE_Y);
    await this.walk('right', BEDSIDE.x);
    await this.walk('up', BEDSIDE.y);
    this.todd.faceDirection('right');
    await cine.wait(500);
    await this.lampOff();
    await cine.wait(600);
    await this.getIntoBed();

    // Sleep.
    Audio.music(null, { fade: 4000 });
    Audio.ambience(null, { fade: 4500 });
    await cine.wait(1500);
    const cam = this.cameras.main;
    cam.stopFollow();
    this.tweens.add({ targets: cam, zoom: 2, duration: 3500, ease: 'Sine.easeInOut' });
    cam.pan(this.bed.x + 19, this.bed.y - 26, 3500, 'Sine.easeInOut');
    await cine.wait(1600);
    await cine.fadeOut(2200);
    await cine.wait(600);
    cine.next('DreamScene');
  }

  // The stranger from the store appears for a moment by the window, faint
  // and greyed like old footage, face hidden under his cap as it always was.
  async rememberStranger() {
    const ghost = this.add.sprite(this.todd.x + 52, this.todd.y - 6, 'stranger', 0).setOrigin(0.5, 1)
      .setDepth(DEPTH.overlay - 1).setAlpha(0).setTint(PALETTE.silver).setTintMode(Phaser.TintModes.FILL);
    ghost.play('stranger-idle-left');
    Sfx.lowTone();
    await this.cine.tween({ targets: ghost, alpha: 0.35, duration: 900, ease: 'Sine.easeOut' });
    this.todd.faceDirection('right');
    await this.cine.wait(900);
    await this.cine.tween({ targets: ghost, alpha: 0, duration: 120, yoyo: true, repeat: 1 });
    ghost.destroy();
    await this.cine.wait(500);
    this.todd.faceDirection('up');
  }

  // Walks in a straight line (no diagonals) until x or y reaches `to`.
  walk(direction, to) {
    return new Promise((resolve) => {
      const axis = direction === 'left' || direction === 'right' ? 'x' : 'y';
      const sign = direction === 'right' || direction === 'down' ? 1 : -1;
      const step = () => {
        if ((this.todd[axis] - to) * sign >= 0) {
          this.events.off('update', step);
          this.todd.stop();
          this.todd[axis] = to;
          resolve();
          return;
        }
        this.todd.move(direction);
      };
      this.events.on('update', step);
      this.events.once('shutdown', () => this.events.off('update', step));
    });
  }

  // The little bedside lamp goes out.
  async lampOff() {
    await this.todd.playInteract(350);
    Sfx.lightSwitch();
    const nightstand = this.room.props.find((p) => p.propName === 'nightstand');
    if (nightstand?.glow) nightstand.glow.setAlpha(0);
    // Darkness over the warm pool the lamp made.
    const lamp = this.room.getSpawnPoint('light_nightstand');
    const shade = this.add.ellipse(lamp.x, lamp.y, 64, 38, 0x0d0d26, 0.5).setDepth(DEPTH.overlay - 1);
    this.lights.night.setAlpha(1);
    this.tweens.add({ targets: this.lights.night, fillAlpha: 0.62, duration: 500 });
    shade.setAlpha(1);
  }

  // He lies down: the made bed becomes the bed with him asleep in it.
  async getIntoBed() {
    this.bed = this.room.props.find((p) => p.propName === 'bed');
    const asleep = this.add.image(this.bed.x, this.bed.y, propTextureKey('bed_sleeping'))
      .setOrigin(this.bed.originX, this.bed.originY).setDepth(this.bed.depth + 0.5).setAlpha(0);
    Sfx.paper();
    this.tweens.add({ targets: this.todd, alpha: 0, duration: 500 });
    await this.cine.tween({ targets: asleep, alpha: 1, duration: 700 });
  }
}
