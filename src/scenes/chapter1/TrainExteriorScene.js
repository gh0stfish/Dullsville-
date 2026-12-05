// CHAPTER 1, SEQUENCE 1: THE TRAIN. The outside shots, on the Dullsville
// town map (the same map, train and station as the intro).
//
//   spawn 'opening'  SCENE 1: the train rattling through the fields towards
//                    Dullsville, the camera travelling with it. Then inside
//                    (TrainInteriorScene).
//   spawn 'arrival'  SCENE 6 (end): the train standing at Dullsville station.
//                    Todd steps off onto the platform: "What am I doing here?"
//                    The train pulls away. Then the player has him: there's a
//                    town map left on a bench. Picking it up opens the paper
//                    map (TownMapScene): "I need to go to a motel", and the
//                    motel gets circled. Folding it away ends sequence 1.
//   spawn 'platform' Continue: Todd on the platform, the map still on the bench.
//   spawn 'arrived'  Continue after the end: Todd on the empty platform,
//                    then the end card. (Sequence 2 starts from this save.)

import * as Phaser from 'phaser';
import { GAME_HEIGHT, DEPTH } from '../../config.js';
import { PALETTE } from '../../data/palette.js';
import { propTextureKey } from '../../data/assets.js';
import { addText } from '../../ui/text.js';
import { buildTiledMap } from '../../systems/TiledMap.js';
import { gameState } from '../../systems/GameState.js';
import { saveGame } from '../../systems/SaveGame.js';
import { Audio } from '../../systems/Audio.js';
import { Sfx } from '../../systems/Sfx.js';
import { Cinematic } from '../../systems/Cinematic.js';
import { touchControls } from '../../systems/TouchControls.js';
import { openTownMap } from '../../systems/TownMap.js';
import { Player } from '../../objects/Player.js';

const LETTERBOX = 18;
const CAR_COUNT = 3;
const CAR_SPACING = 62;            // carriage length + coupling
const OPENING_SPEED = 72;          // pixels per second through the fields
const TODDS_CAR = 0;               // he gets off from the carriage nearest the station
const PLATFORM_STEP = 24;          // how far below the track he stands: on the platform paving
const MORNING = { colour: PALETTE.amber, alpha: 0.12 };   // low sun, early in the day
// The platform (map pixels): where the player can walk him.
const PLATFORM = { x: 42 * 16, y: 13 * 16, width: 19 * 16, height: 2 * 16 };

export class TrainExteriorScene extends Phaser.Scene {
  constructor() {
    super('TrainExteriorScene');
  }

  create(data = {}) {
    this.part = data.spawn ?? 'opening';
    gameState.currentScene = 'TrainExteriorScene';
    gameState.timeline = 'present';
    // (Phaser reuses this scene object for each part: reset everything.)
    this.isTransitioning = false;
    this.ending = false;
    this.followTrain = false;
    this.trainAccel = 0;
    this.todd = null;
    this.cine = new Cinematic(this);

    this.room = buildTiledMap(this, 'town');
    const { widthInPixels: w, heightInPixels: h } = this.room.map;
    this.points = Object.fromEntries(this.room.getObjects('spawn_points').map((p) => [p.name, { x: p.x, y: p.y }]));
    this.trackY = this.points.train_track?.y ?? 196;
    this.stopX = this.points.train_stop?.x ?? 848;
    this.physics.world.setBounds(0, 0, w, h);
    this.cameras.main.setBounds(0, 0, w, h);
    // Morning light over everything.
    this.add.rectangle(0, 0, w, h, MORNING.colour, MORNING.alpha).setOrigin(0).setDepth(DEPTH.overlay - 3).setBlendMode(Phaser.BlendModes.ADD);
    this.makeTrain();
    this.cameras.main.fadeIn(1500, 0, 0, 0);
    this.cine.letterbox(LETTERBOX, 1500);

    if (this.part === 'opening') this.playOpening();
    else if (this.part === 'arrival') this.playArrival();
    else if (this.part === 'platform') this.playPlatform();
    else this.playArrived();
  }

  // ---------------------------------------------------------------------------
  // The train: a locomotive and three carriages, side-on (props from the intro).
  // ---------------------------------------------------------------------------

  makeTrain() {
    this.trainParts = [];
    const add = (key, offset) => {
      const image = this.add.image(0, this.trackY, propTextureKey(key)).setOrigin(1, 1).setDepth(this.trackY);
      this.trainParts.push({ image, offset });
    };
    add('train_loco', 0);
    for (let i = 0; i < CAR_COUNT; i++) add('train_car', 64 + 2 + i * CAR_SPACING);
    this.trainFront = -100;
    this.trainSpeed = 0;
    this.puffTimer = 0;
    this.placeTrain();
  }

  placeTrain() {
    for (const part of this.trainParts) part.image.x = Math.round(this.trainFront - part.offset);
  }

  // The middle of carriage `index` (0 = the first behind the locomotive).
  carCentreX(index) {
    return this.trainFront - (64 + 2 + index * CAR_SPACING) - 30;
  }

  // ---------------------------------------------------------------------------
  // SCENE 1: through the fields.
  // ---------------------------------------------------------------------------

  async playOpening() {
    const cine = this.cine;
    // Checkpoint: the start of chapter 1.
    gameState.setFlag('chapter1Started');
    saveGame({ scene: 'TrainExteriorScene', spawn: 'opening' });
    this.time.delayedCall(1600, () => this.cine.ui.showSaving());

    Audio.music('mus_train', { fade: 3000 });
    Audio.ambience('amb_train', { fade: 2500 });
    Audio.fadeChannel('ambience', 0.45, 0);   // heard from outside: further away

    const cam = this.cameras.main;
    const fields = this.points.shot_fields_a ?? { x: 288, y: 160 };
    this.camX = fields.x - 60;
    this.camY = this.trackY - 14;
    cam.centerOn(this.camX, this.camY);
    this.trainFront = this.camX - 230;
    this.trainSpeed = OPENING_SPEED;
    this.followTrain = true;

    await cine.wait(2600);
    Sfx.trainHorn();
    await cine.wait(6200);
    // Into the carriage.
    await cine.fadeOut(1400);
    Audio.fadeChannel('ambience', 1, 800);
    cine.next('TrainInteriorScene', { spawn: 'ride' });
  }

  // ---------------------------------------------------------------------------
  // SCENE 6 (end): getting off at Dullsville.
  // ---------------------------------------------------------------------------

  async playArrival() {
    const cine = this.cine;
    Audio.ambience(null, { fade: 1500 });
    Audio.music('mus_train', { fade: 2000 });
    // The train has stopped at the platform.
    this.trainFront = this.stopX;
    this.placeTrain();
    const cam = this.cameras.main;
    const doorX = Math.round(this.carCentreX(TODDS_CAR));
    // Framed on the station: the stopped train above, the building and its
    // DULLSVILLE sign below the platform.
    cam.centerOn(this.stopX - 30, this.trackY + 40);

    await cine.wait(1600);
    Sfx.trainDoor();
    await cine.wait(500);
    // He steps down from the carriage door onto the platform.
    this.footstepSurface = 'pavement';
    this.todd = new Player(this, doorX, this.trackY + 6, 'player_coat');
    this.todd.setAlpha(0).setDepth(this.trackY + 6);
    this.todd.play('player_coat-walk-down');
    await cine.tween({ targets: this.todd, alpha: 1, y: this.trackY + PLATFORM_STEP, duration: 700, onUpdate: () => this.todd.setDepth(this.todd.y) });
    this.todd.faceDirection('down');
    // The camera settles on him and the station.
    cam.pan(this.todd.x + 24, this.trackY + 46, 2200, 'Sine.easeInOut');
    await cine.wait(2600);
    await cine.say('ch1_arrival_thought');

    // The train pulls out behind him; he stays.
    await cine.wait(800);
    Sfx.trainDoor();
    await cine.wait(900);
    Sfx.trainHorn();
    this.trainSpeed = 0;
    this.trainAccel = 26;
    await cine.wait(3800);
    this.startPlatform();
  }

  // Continue from the platform checkpoint: the train has gone.
  async playPlatform() {
    Audio.ambience(null, { fade: 500 });
    Audio.music('mus_train', { fade: 2000 });
    this.trainFront = -400;
    this.placeTrain();
    this.footstepSurface = 'pavement';
    this.todd = new Player(this, Math.round(this.carCentreXAtStop()), this.trackY + PLATFORM_STEP, 'player_coat');
    this.todd.faceDirection('down');
    this.cameras.main.centerOn(this.todd.x + 24, this.trackY + 46);
    await this.cine.wait(1200);
    this.startPlatform();
  }

  // Where he steps off: the middle of his carriage while the train is at the platform.
  carCentreXAtStop() {
    return this.stopX - (64 + 2 + TODDS_CAR * CAR_SPACING) - 30;
  }

  // The playable bit: the platform, and the town map someone left on a bench.
  startPlatform() {
    const cine = this.cine;
    // Checkpoint: arrived in Dullsville.
    gameState.setFlag('arrivedDullsville');
    saveGame({ scene: 'TrainExteriorScene', spawn: 'platform' });
    cine.ui.showSaving();

    // The two platform benches: solid, and the map lies on the nearer one.
    const benches = this.room.props.filter((p) => p.propName === 'town_bench' && p.getBounds().bottom < PLATFORM.y + PLATFORM.height + 8)
      .sort((a, b) => Math.abs(a.x - this.todd.x) - Math.abs(b.x - this.todd.x));
    for (const bench of benches) {
      const b = bench.getBounds();
      const block = this.add.zone(b.x, b.y + 5, b.width, b.height - 5).setOrigin(0);
      this.physics.add.existing(block, true);
      this.physics.add.collider(this.todd, block);
    }
    const bench = benches[0].getBounds();
    this.mapOnBench = this.add.image(bench.x + 5, bench.y + 10, propTextureKey('town_map_folded'))
      .setOrigin(0, 1).setDepth(benches[0].depth + 1);

    // He can walk the platform; the camera follows him.
    this.physics.world.setBounds(PLATFORM.x, PLATFORM.y + 2, PLATFORM.width, PLATFORM.height - 4);
    this.cameras.main.startFollow(this.todd, true, 0.1, 0.1, -24, -26);   // (a little below and right of him: the station in view)
    cine.playable(this.todd);
    cine.interactions.add({
      // (The E shows under the bench: he stands right above it.)
      x: bench.x, y: bench.y, width: bench.width, height: bench.height, promptY: bench.bottom + 10,
      isAvailable: () => this.mapOnBench.visible,
      onInteract: () => this.pickUpMap(),
    });
    this.todd.faceTowards(bench.centerX, bench.centerY);   // he's noticed it
    cine.giveControl('ch1_check_map');
  }

  // For the town map's "you are here" (this scene is on the town map).
  whereOnTownMap() {
    return this.todd ? { x: this.todd.x, y: this.todd.y } : null;
  }

  // He picks up the map and opens it. Folding it away ends the sequence.
  async pickUpMap() {
    const cine = this.cine;
    cine.takeControl({ bars: false });
    await this.todd.playInteract(400);
    this.mapOnBench.setVisible(false);
    gameState.setFlag('hasTownMap');
    await openTownMap(this, cine.controls, { you: { x: this.todd.x, y: this.todd.y }, firstLook: true });
    touchControls.setMode('cinematic');
    this.endSequence();
  }

  // The end of sequence 1. Checkpoint: Todd at the station with the map and
  // somewhere to go (sequence 2 starts from here).
  async endSequence() {
    saveGame({ scene: 'TrainExteriorScene', spawn: 'arrived' });
    this.cine.ui.showSaving();
    gameState.setObjective(null);    // (saved; just not shown over the end card)
    await this.cine.wait(1400);
    this.showEndCard();
  }

  // Continue after the end: Todd alone on the platform, then the card.
  async playArrived() {
    Audio.ambience(null, { fade: 500 });
    Audio.music('mus_train', { fade: 2000 });
    this.trainFront = -400;
    this.placeTrain();
    this.footstepSurface = 'pavement';
    this.todd = new Player(this, Math.round(this.carCentreXAtStop()), this.trackY + PLATFORM_STEP, 'player_coat');
    this.todd.faceDirection('down');
    this.cameras.main.centerOn(this.todd.x + 24, this.trackY + 46);
    await this.cine.wait(2500);
    this.showEndCard();
  }

  // The letterbox closes like a curtain and the end card comes up (like the
  // intro's). A key press or tap goes back to the main menu.
  async showEndCard() {
    if (this.ending) return;
    this.ending = true;
    const cine = this.cine;
    cine.letterbox(GAME_HEIGHT / 2 + 1, 1600);
    await cine.wait(1700);
    Audio.music(null, { fade: 3000 });
    // The card is drawn in screen space by a second, still camera.
    const cardCam = this.cameras.add(0, 0, this.scale.width, GAME_HEIGHT);
    const cx = Math.round(this.scale.width / 2);
    const card = this.add.container(0, 0).setDepth(DEPTH.overlay + 10);
    this.cameras.main.ignore(card);
    for (const child of this.children.list) if (child !== card) cardCam.ignore(child);
    card.add(this.add.rectangle(0, 0, this.scale.width, GAME_HEIGHT, PALETTE.black).setOrigin(0));
    const lines = [
      [72, 'C H A P T E R   O N E', PALETTE.amber],
      [86, 'The Train', PALETTE.silver],
      [118, 'To be continued...', PALETTE.grey],
      [160, touchControls.isTouchDevice ? 'Tap to return to the menu' : 'Press any key for the menu', PALETTE.greyDark],
    ];
    cine.ui.setLetterbox(0, 0);
    lines.forEach(([y, text, colour], i) => {
      const t = addText(this, cx, y, text, { origin: 0.5, colour }).setAlpha(0);
      card.add(t);
      this.tweens.add({ targets: t, alpha: 1, duration: 800, delay: i * 500 });
      if (i === lines.length - 1) this.tweens.add({ targets: t, alpha: 0.3, duration: 800, yoyo: true, repeat: -1, delay: 2400 });
    });
    await cine.wait(1800);
    const leave = () => {
      if (this.isTransitioning) return;
      this.isTransitioning = true;
      Sfx.uiSelect();
      for (const cam of this.cameras.cameras) cam.fadeOut(600, 0, 0, 0);
      this.time.delayedCall(650, () => this.scene.start('MainMenuScene'));
    };
    this.input.keyboard.on('keydown', leave);
    this.input.on('pointerdown', leave);
    touchControls.setMode('menu');
  }

  update(time, delta) {
    this.cine.update(time);
    const dt = delta / 1000;
    if (this.trainAccel) this.trainSpeed = Math.min(160, this.trainSpeed + this.trainAccel * dt);
    if (this.trainSpeed) {
      this.trainFront += this.trainSpeed * dt;
      this.placeTrain();
      // Puffs from the locomotive's exhaust while it works.
      this.puffTimer -= delta;
      if (this.puffTimer <= 0) {
        this.puffTimer = 300;
        const puff = this.add.circle(this.trainFront - 54, this.trackY - 30, 3, PALETTE.silver, 0.8).setDepth(this.trackY + 1);
        this.tweens.add({ targets: puff, y: puff.y - 14, x: puff.x - 10, scale: 2.2, alpha: 0, duration: 1100, onComplete: () => puff.destroy() });
      }
    }
    if (this.followTrain) {
      // The camera travels with the train, a little behind its front, and
      // stops before the station comes into view (that's for the arrival).
      const cam = this.cameras.main;
      const target = Phaser.Math.Clamp(this.trainFront - 110, this.camX, this.stopX - 300);
      this.camX += (target - this.camX) * Math.min(1, dt * 1.2);
      cam.centerOn(Math.round(this.camX), this.camY);
    }
  }
}
