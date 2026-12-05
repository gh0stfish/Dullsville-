// CHAPTER 1, SEQUENCE 1: THE TRAIN. Inside the carriage.
//
//   spawn 'ride'      SCENE 2: Todd in a window seat, watching the country go
//                     by. His three thoughts. Then, staring out of the
//                     window, he drifts back to last night (FlashbackScene).
//   spawn 'arriving'  SCENE 6: woken from the dream by the station chime.
//                     "Dullsville station". The train slows and stops at the
//                     platform and he gets up. The player walks him down the
//                     aisle and opens the door at the end of the carriage
//                     (then TrainExteriorScene 'arrival').
//
// The carriage is one picture (tools/art/train.mjs) with holes for windows;
// the countryside scrolls past behind it in two layers, far and near.
// Shown at 2x zoom, so the people are the same size as everywhere else.

import * as Phaser from 'phaser';
import { PALETTE } from '../../data/palette.js';
import { propTextureKey } from '../../data/assets.js';
import { gameState } from '../../systems/GameState.js';
import { saveGame } from '../../systems/SaveGame.js';
import { Audio } from '../../systems/Audio.js';
import { Sfx } from '../../systems/Sfx.js';
import { Cinematic } from '../../systems/Cinematic.js';
import { Player } from '../../objects/Player.js';

// Measurements of the carriage picture (keep in step with tools/art/train.mjs).
const CAR = { width: 360, height: 96, bay: 84, floor: 84 };
const WINDOWS = { x: 11, y: 17, width: 62, height: 35 };   // inside each bay
const DOOR = { x: 340, y: 40, w: 14, h: 44 };
const SEAT_X = (bay) => bay * CAR.bay + 9;        // where someone sits in a bay's right-facing seat
const SEAT_Y = 82;                                 // bottom of a seated sprite
const TODDS_BAY = 1;
const ZOOM = 2;

// How fast the view goes by (pixels per second, before zoom).
const SPEED = { far: 5, near: 74 };
const CLACK_EVERY_MS = 1500;                       // the rail joints (same rhythm as amb_train)
const STATION_SIGN_X = 160;                        // the sign's middle in train_view_platform.png
const PLATFORM_WIDTH = 320;
const BRAKING_MS = 6500;

export class TrainInteriorScene extends Phaser.Scene {
  constructor() {
    super('TrainInteriorScene');
  }

  create(data = {}) {
    this.part = data.spawn ?? 'ride';
    gameState.currentScene = 'TrainInteriorScene';
    gameState.timeline = 'present';
    // (Phaser reuses this scene object for 'ride' and 'arriving': reset everything.)
    this.isTransitioning = false;
    this.cameraFree = false;      // true once a shot moves the camera itself
    this.walker = null;
    this.cine = new Cinematic(this);
    this.moving = true;           // the view scrolls and the carriage rocks
    this.speedScale = 1;          // 1 = full speed, 0 = stopped
    this.footstepSurface = 'tile';

    this.buildCarriage();
    const cam = this.cameras.main;
    cam.setBounds(0, 0, CAR.width, CAR.height);
    cam.setZoom(ZOOM);
    cam.setBackgroundColor(PALETTE.black);
    this.physics.world.setBounds(0, 0, CAR.width, CAR.height + 8);
    this.camBase = { x: SEAT_X(TODDS_BAY) + 30, y: CAR.height / 2 };
    this.camOffset = { y: 0 };

    if (this.part === 'arriving') this.playArriving();
    else this.playRide();
  }

  // ---------------------------------------------------------------------------
  // The carriage and the view
  // ---------------------------------------------------------------------------

  buildCarriage() {
    const W = CAR.width;
    // Sky behind the windows: pale morning blue, lighter towards the horizon.
    const sky = this.add.graphics().setDepth(0);
    const bands = [PALETTE.blue, PALETTE.cyan, PALETTE.cyan, PALETTE.mint, PALETTE.blush];
    bands.forEach((colour, i) => sky.fillStyle(colour, 1).fillRect(0, WINDOWS.y + i * 5, W, 5 + (i === bands.length - 1 ? 20 : 0)));
    // The view: far hills, and the near embankment rushing past.
    this.far = this.add.tileSprite(0, WINDOWS.y, W, 36, propTextureKey('train_view_far')).setOrigin(0).setDepth(1);
    this.near = this.add.tileSprite(0, WINDOWS.y, W, 36, propTextureKey('train_view_near')).setOrigin(0).setDepth(2);
    this.platform = this.add.tileSprite(0, WINDOWS.y, W, 36, propTextureKey('train_view_platform')).setOrigin(0).setDepth(2).setAlpha(0);
    // Daylight beyond the end door, then the door panel itself.
    this.add.rectangle(DOOR.x, DOOR.y, DOOR.w, DOOR.h, PALETTE.cream).setOrigin(0).setDepth(3);
    this.door = this.add.image(DOOR.x, DOOR.y, propTextureKey('train_door')).setOrigin(0).setDepth(3.5);
    // The carriage itself (the windows are holes in this picture).
    this.add.image(0, 0, propTextureKey('train_interior')).setOrigin(0).setDepth(4);
    // Sunlight from each window, falling across the seats.
    const sun = this.add.graphics().setDepth(4.5).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.09);
    sun.fillStyle(PALETTE.butter, 1);
    for (let b = 0; b < 4; b++) {
      const x = b * CAR.bay + WINDOWS.x;
      sun.fillPoints([{ x, y: 52 }, { x: x + WINDOWS.width, y: 52 }, { x: x + WINDOWS.width + 14, y: CAR.floor }, { x: x + 14, y: CAR.floor }], true);
    }
    this.sun = sun;
    // Todd, in his window seat. A dozing passenger further down.
    this.todd = this.add.sprite(SEAT_X(TODDS_BAY), SEAT_Y, 'player_coat_seated', 1).setOrigin(0.5, 1).setDepth(5);
    this.add.sprite(2 * CAR.bay + 75, SEAT_Y, 'civ_elderly_seated', 0).setOrigin(0.5, 1).setDepth(5).setFlipX(true);
  }

  // Scrolls the view and rocks the carriage on the rail joints.
  update(time, delta) {
    const dt = delta / 1000;
    if (this.moving) {
      this.far.tilePositionX += SPEED.far * this.speedScale * dt;
      this.near.tilePositionX += SPEED.near * this.speedScale * dt;
      // A tiny dip each time the wheels cross a rail joint.
      const phase = time % CLACK_EVERY_MS;
      this.camOffset.y = this.speedScale > 0.15 && (phase < 90 || (phase > 170 && phase < 240)) ? 0.5 : 0;
      // Telegraph poles flicking past dim the sunlight now and then.
      this.sun.setAlpha(0.09 - 0.03 * Math.max(0, Math.sin(time / 180)) * this.speedScale);
    }
    if (!this.cameraFree) this.cameras.main.centerOn(this.camBase.x, this.camBase.y + this.camOffset.y);
    this.cine.update(time);
    if (this.cine.inControl) this.walker.setDepth(6);     // in the aisle, in front of the seats
  }

  // ---------------------------------------------------------------------------
  // SCENE 2: the ride, and drifting into the flashback.
  // ---------------------------------------------------------------------------

  async playRide() {
    const cine = this.cine;
    Audio.music('mus_train', { fade: 2000 });
    Audio.ambience('amb_train', { fade: 1200 });
    this.todd.setFrame(1);                      // looking out of the window
    // Open on the window, then ease across to him.
    this.camBase.x = SEAT_X(TODDS_BAY) + 60;
    this.cameras.main.fadeIn(1400, 0, 0, 0);
    await cine.wait(600);
    await cine.tween({ targets: this.camBase, x: SEAT_X(TODDS_BAY) + 28, duration: 3200, ease: 'Sine.easeInOut' });
    await cine.wait(900);
    await cine.say('ch1_train_thoughts');

    // He keeps looking out of the window... and the window becomes last night.
    await cine.wait(1600);
    this.cameraFree = true;
    const cam = this.cameras.main;
    const windowCentre = { x: TODDS_BAY * CAR.bay + WINDOWS.x + WINDOWS.width / 2, y: WINDOWS.y + 17 };
    cam.pan(windowCentre.x, windowCentre.y, 2600, 'Sine.easeIn');
    this.tweens.add({ targets: cam, zoom: 3, duration: 2600, ease: 'Sine.easeIn' });
    Audio.music(null, { fade: 2600 });
    Audio.ambience(null, { fade: 2600 });
    await cine.wait(1100);
    await cine.fadeOut(1500, [242, 240, 229]);   // a soft white dissolve
    cine.next('FlashbackScene');
  }

  // ---------------------------------------------------------------------------
  // SCENE 6: Dullsville station.
  // ---------------------------------------------------------------------------

  async playArriving() {
    const cine = this.cine;
    // Back in the present. Checkpoint: nearly there.
    saveGame({ scene: 'TrainInteriorScene', spawn: 'arriving' });
    this.todd.setFrame(0);                      // he's come to, looking ahead
    this.camBase.x = SEAT_X(TODDS_BAY) + 28;
    Audio.ambience('amb_train', { fade: 0 });
    this.cameras.main.fadeIn(300, 0, 0, 0);
    this.cameras.main.shake(220, 0.006);
    await cine.wait(250);
    Sfx.paChime();
    await cine.wait(1500);
    await cine.say('ch1_announcement');
    cine.ui.showSaving();

    // He looks out: the train is slowing down, the platform slides into view.
    await cine.wait(500);
    this.todd.setFrame(1);
    Audio.music('mus_train', { fade: 4000 });
    await this.brakeToStation();

    // Stopped. He gets up.
    await cine.wait(900);
    this.todd.setFrame(0);
    await cine.wait(700);
    this.todd.setVisible(false);
    this.walker = new Player(this, SEAT_X(TODDS_BAY) + 7, CAR.floor + 6, 'player_coat');
    this.walker.setDepth(6).faceDirection('right');
    await cine.wait(400);
    // The player walks him along the aisle to the door (left and right only:
    // it's a narrow aisle), the camera following.
    this.cameraFree = true;
    this.cameras.main.startFollow(this.walker, true, 0.08, 0.08, 0, 6);
    this.physics.world.setBounds(4, CAR.floor + 1, DOOR.x - 6, 8);
    await this.walkToDoor();
    this.walker.faceDirection('right');
    await cine.wait(300);
    Sfx.trainDoor();
    await cine.tween({ targets: this.door, x: DOOR.x + DOOR.w + 2, duration: 650, ease: 'Cubic.easeInOut' });
    await cine.wait(300);
    // Out into the daylight.
    this.walker.play('player_coat-walk-right', true);
    this.walker.setDepth(3.8);    // in front of the open doorway, behind the carriage wall
    await cine.tween({ targets: this.walker, x: DOOR.x + DOOR.w / 2 + 6, alpha: 0, duration: 900 });
    await cine.fadeOut(900);
    cine.next('TrainExteriorScene', { spawn: 'arrival' });
  }

  // Slows the train to a stop with the station sign framed in Todd's window.
  brakeToStation() {
    return new Promise((resolve) => {
      Sfx.trainBrake();
      // Where the platform view has to end up: sign in the middle of his window.
      const windowMid = TODDS_BAY * CAR.bay + WINDOWS.x + WINDOWS.width / 2;
      const end = STATION_SIGN_X - windowMid + PLATFORM_WIDTH * 2;
      // With a "quad ease out", the starting speed is 2 x distance / time:
      // pick the distance so it starts at the speed the train was going.
      const distance = (SPEED.near * BRAKING_MS) / 2000;
      const start = end - distance;
      this.moving = false;                       // the tweens move the view now
      this.platform.tilePositionX = start;
      const nearStart = this.near.tilePositionX;
      const farStart = this.far.tilePositionX;
      const progress = { t: 0 };
      this.tweens.add({ targets: this.near, alpha: 0, duration: 1600, delay: 500 });
      this.tweens.add({ targets: this.platform, alpha: 1, duration: 1600, delay: 500 });
      this.tweens.add({ targets: this.far, alpha: 0, duration: 1600, delay: 500 });
      Audio.ambience(null, { fade: BRAKING_MS * 0.8 });
      this.tweens.add({
        targets: progress, t: 1, duration: BRAKING_MS, ease: 'Quad.easeOut',
        onUpdate: () => {
          const moved = progress.t * distance;
          this.platform.tilePositionX = start + moved;
          this.near.tilePositionX = nearStart + moved;
          this.far.tilePositionX = farStart + moved * (SPEED.far / SPEED.near);
          // Still rocking a little until it's nearly stopped.
          this.camOffset.y = progress.t < 0.7 && (this.time.now % CLACK_EVERY_MS) < 90 ? 0.5 : 0;
        },
        onComplete: () => {
          this.camOffset.y = 0;
          this.cameras.main.shake(180, 0.004);   // the last little jolt
          resolve();
        },
      });
    });
  }

  // Control goes to the player until he opens the door (E at the door).
  walkToDoor() {
    return new Promise((resolve) => {
      this.cine.playable(this.walker);
      this.cine.directions = ['left', 'right'];
      this.cine.interactions.add({
        x: DOOR.x - 4, y: CAR.floor - 6, width: DOOR.w + 4, height: 14, promptY: DOOR.y - 2,
        onInteract: () => { this.cine.takeControl(); resolve(); },
      });
      this.cine.giveControl('ch1_get_off');
    });
  }
}
