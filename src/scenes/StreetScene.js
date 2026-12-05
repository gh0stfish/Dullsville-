// SCENE 3: THE CITY STREET AT NIGHT (brief sections 7 and 14).
//
// He walks home along one long street (four screens wide). Pedestrians pass
// in both directions, the odd car goes by, shop fronts and windows glow.
// About halfway he feels watched: a figure in a coat at the far end of the
// street... then it's gone. It stays ambiguous on purpose.
// His building is at the far right; its door leads into the apartment.

import * as Phaser from 'phaser';
import { CAMERA_LERP, DEPTH } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { propTextureKey, propGlowKey } from '../data/assets.js';
import { Player } from '../objects/Player.js';
import { NPC } from '../objects/NPC.js';
import { Controls } from '../systems/Controls.js';
import { InteractionSystem } from '../systems/InteractionSystem.js';
import { gameState } from '../systems/GameState.js';
import { buildTiledMap } from '../systems/TiledMap.js';
import { openNotebook } from '../systems/Notebook.js';
import { fadeIn, fadeToScene } from '../systems/SceneTransition.js';
import { Audio } from '../systems/Audio.js';
import { Sfx } from '../systems/Sfx.js';
import { openPause } from '../systems/Pause.js';

// Pedestrians: who can appear, how many at once, and how often.
const PEDESTRIAN_SHEETS = [
  'civ_office', 'civ_shopper', 'civ_headphones', 'civ_elderly', 'civ_delivery', 'civ_pedestrian',
  'civ_night_scarf', 'civ_night_music', 'civ_night_bags', 'civ_night_reader', 'civ_jogger',
];
const PEDESTRIAN_LANES = [114, 124, 134];            // feet y on the pavement
const MAX_PEDESTRIANS = 4;
const PEDESTRIAN_EVERY_MS = [2500, 6000];
const PEDESTRIAN_LINES = {
  civ_headphones: ['passerby_headphones'],
  civ_night_music: ['passerby_headphones'],
  civ_jogger: ['passerby_jogger'],
  civ_delivery: ['passerby_delivery'],
  civ_elderly: ['passerby_cold', 'passerby_evening'],
  default: ['passerby_evening', 'passerby_busy', 'passerby_cold'],
};

// Cars: one now and then, in either lane.
const CAR_SHEETS = ['car_blue', 'car_red', 'car_cream'];
const CAR_EVERY_MS = [5000, 12000];
const CAR_LANES = [{ y: 166, direction: -1 }, { y: 189, direction: 1 }];   // upper lane drives left
const CAR_SPEED = [120, 170];

// The night: everything is darkened, then lights are added back on top.
const NIGHT_COLOUR = 0x0d0d26;
const NIGHT_ALPHA = 0.52;

export class StreetScene extends Phaser.Scene {
  constructor() {
    super('StreetScene');
  }

  create(data = {}) {
    gameState.currentScene = 'StreetScene';
    gameState.setObjective('go_home');
    fadeIn(this);
    Audio.music('mus_street', { fade: 2500 });
    Audio.ambience('amb_street', { fade: 2500 });
    this.footstepSurface = 'pavement';
    this.ui = this.scene.get('UIScene');

    this.room = buildTiledMap(this, 'street');
    this.addNight();

    const start = this.room.getSpawnPoint(data.spawn ?? 'from_store');
    this.player = new Player(this, start.x, start.y);
    this.player.faceDirection(data.spawn === 'from_apartment' ? 'down' : 'right');
    this.room.addColliders(this.player);

    this.controls = new Controls(this);
    this.controls.on('pause', () => openPause(this, this.controls));
    this.controls.on('notebook', () => openNotebook(this, this.controls));
    this.interactions = new InteractionSystem(this, this.player, this.controls);
    this.interactions.addFromMap(this.room);
    this.addHomeDoor();

    this.cameras.main.startFollow(this.player, true, CAMERA_LERP, CAMERA_LERP);
    this.cameras.main.setFollowOffset(0, 16);

    this.pedestrians = [];
    this.startPedestrians();
    this.startCars();

    this.glanceX = this.room.getSpawnPoint('glance_trigger').x;
    this.intro(data.spawn);
  }

  async intro(spawn) {
    if (spawn && spawn !== 'from_store') return;
    if (gameState.hasExamined('street_entered')) return;
    gameState.markExamined('street_entered');
    this.controls.setEnabled(false);
    await this.wait(700);
    await this.ui.playDialogue('thought_street_enter');
    this.controls.setEnabled(true);
  }

  // ---------------------------------------------------------------------------
  // Lighting
  // ---------------------------------------------------------------------------

  addNight() {
    const { widthInPixels: w, heightInPixels: h } = this.room.map;
    this.add.rectangle(0, 0, w, h, NIGHT_COLOUR, NIGHT_ALPHA).setOrigin(0).setDepth(DEPTH.overlay - 3);

    // Pools of light under the streetlights, and light spilling from shop fronts.
    this.lampPools = new Map();
    const light = (x, y, colour, width, height, alpha) => {
      const g = this.add.graphics().setDepth(DEPTH.overlay - 2).setBlendMode(Phaser.BlendModes.ADD);
      g.fillStyle(colour, alpha * 0.5); g.fillEllipse(x, y, width, height);
      g.fillStyle(colour, alpha * 0.5); g.fillEllipse(x, y, width * 0.6, height * 0.6);
      return g;
    };
    for (const point of this.room.getObjects('spawn_points')) {
      if (point.name.startsWith('lamp_')) {
        const halo = light(point.x, point.y - 40, PALETTE.butter, 22, 14, 0.25);   // soft glow round the lamp head
        const pool = light(point.x, point.y, PALETTE.butter, 84, 26, 0.22);         // the pool of light on the pavement
        this.lampPools.set(point.name, [pool, halo]);
      } else if (point.name.startsWith('glow_')) {
        light(point.x, point.y, PALETTE.amber, 110, 26, 0.22);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // His front door
  // ---------------------------------------------------------------------------

  addHomeDoor() {
    const obj = this.room.getObjects('interactables').find((o) => o.type === 'home_door');
    const promptY = obj.properties?.find((p) => p.name === 'promptY')?.value ?? obj.y;
    this.interactions.add({
      x: obj.x, y: obj.y, width: obj.width, height: obj.height, promptY, priority: 1,
      onInteract: () => {
        this.controls.setEnabled(false);
        this.player.stop();
        fadeToScene(this, 'ApartmentScene', { spawn: 'from_street' });
      },
    });
  }

  // ---------------------------------------------------------------------------
  // Pedestrians
  // ---------------------------------------------------------------------------

  startPedestrians() {
    // A couple already out when he steps outside, so the street isn't empty.
    this.spawnPedestrian({ x: 260, direction: 1 });
    this.spawnPedestrian({ x: 420, direction: -1 });
    const next = () => this.time.delayedCall(Phaser.Math.Between(...PEDESTRIAN_EVERY_MS), () => {
      if (this.pedestrians.length < MAX_PEDESTRIANS) this.spawnPedestrian();
      next();
    });
    next();
  }

  // Someone walks along the pavement from one end of the view to the other.
  spawnPedestrian({ x, direction = Phaser.Math.RND.pick([-1, 1]) } = {}) {
    const view = this.cameras.main.worldView;
    const mapWidth = this.room.map.widthInPixels;
    const startX = x ?? (direction > 0 ? view.left - 20 : view.right + 20);
    const endX = direction > 0 ? Math.min(mapWidth + 30, startX + 700) : Math.max(-30, startX - 700);
    const lane = Phaser.Math.RND.pick(PEDESTRIAN_LANES);
    const sheet = Phaser.Math.RND.pick(PEDESTRIAN_SHEETS);
    const speed = { civ_elderly: 18, civ_jogger: 70 }[sheet] ?? Phaser.Math.Between(26, 38);

    const npc = new NPC(this, startX, lane, sheet, { facing: direction > 0 ? 'right' : 'left', speed });
    npc.blocker = this.player;
    this.physics.add.collider(this.player, npc);
    this.pedestrians.push(npc);
    npc.talkItem = this.addPedestrianTalk(npc);

    npc.walkTo(endX, lane).then(() => this.removePedestrian(npc));
    return npc;
  }

  removePedestrian(npc) {
    this.pedestrians = this.pedestrians.filter((p) => p !== npc);
    this.interactions.items = this.interactions.items.filter((item) => item !== npc.talkItem);
    npc.destroy();
  }

  addPedestrianTalk(npc) {
    const lines = PEDESTRIAN_LINES[npc.sheetKey] ?? PEDESTRIAN_LINES.default;
    const line = Phaser.Math.RND.pick(lines);
    return this.interactions.add({
      getRect: () => npc.getInteractRect(),
      getPromptY: () => npc.y - 34,
      isAvailable: () => npc.active,
      onInteract: async () => {
        npc.paused = true;
        npc.faceTowards(this.player);
        await this.interactions.say(line);
        if (npc.active) npc.paused = false;
      },
    });
  }

  // ---------------------------------------------------------------------------
  // Cars
  // ---------------------------------------------------------------------------

  startCars() {
    const next = () => this.time.delayedCall(Phaser.Math.Between(...CAR_EVERY_MS), () => { this.sendCar(); next(); });
    this.time.delayedCall(2500, () => this.sendCar());
    next();
  }

  sendCar() {
    const lane = Phaser.Math.RND.pick(CAR_LANES);
    const sheet = Phaser.Math.RND.pick(CAR_SHEETS);
    const view = this.cameras.main.worldView;
    const fromX = lane.direction > 0 ? view.left - 60 : view.right + 60;
    const toX = lane.direction > 0 ? view.right + 60 : view.left - 60;
    const flip = lane.direction < 0;                     // the pictures face right

    const car = this.add.image(fromX, lane.y, propTextureKey(sheet)).setOrigin(0.5, 1).setDepth(lane.y).setFlipX(flip);
    const lights = this.add.image(fromX, lane.y, propGlowKey(sheet)).setOrigin(0.5, 1).setDepth(DEPTH.overlay - 1).setFlipX(flip);
    // Headlight beam on the road ahead.
    const beam = this.add.graphics().setDepth(DEPTH.overlay - 2).setBlendMode(Phaser.BlendModes.ADD);
    beam.fillStyle(PALETTE.butter, 0.07);
    beam.fillTriangle(0, -7, 60 * lane.direction, -16, 60 * lane.direction, 4);
    beam.fillStyle(PALETTE.butter, 0.05);
    beam.fillEllipse(48 * lane.direction, -6, 40, 14);

    const speed = Phaser.Math.Between(...CAR_SPEED);
    const duration = (Math.abs(toX - fromX) / speed) * 1000;
    // The sound is loudest 1.5 s in: start it so that's when the car is level with us.
    const msToMiddle = ((view.width / 2 + 60) / speed) * 1000;
    this.time.delayedCall(Math.max(0, msToMiddle - 1500), () => {
      const sound = Audio.sfxSound('car_pass', { volume: 0.45, pan: -lane.direction * 0.8 });
      if (sound) this.tweens.add({ targets: sound, pan: lane.direction * 0.8, duration: 3000 });
    });
    this.tweens.add({
      targets: [car, lights], x: toX, duration,
      onUpdate: () => beam.setPosition(car.x + 24 * lane.direction, car.y),
      onComplete: () => { car.destroy(); lights.destroy(); beam.destroy(); },
    });
  }

  // ---------------------------------------------------------------------------
  // "Is someone following me?"
  // ---------------------------------------------------------------------------

  async glanceBack() {
    gameState.markExamined('street_glance');
    this.controls.setEnabled(false);
    this.player.stop();
    const cam = this.cameras.main;

    // The figure: the same coat and cap, darker, too far away to be sure.
    const spot = this.room.getSpawnPoint('figure_spot');
    const figure = this.add.sprite(spot.x, spot.y, 'stranger', 0).setOrigin(0.5, 1).setDepth(spot.y).setTint(0x8a8aa0);
    figure.play('stranger-idle-right');

    await this.wait(300);
    await this.ui.playDialogue('thought_glance_1');
    this.player.faceDirection('left');
    await this.wait(400);

    cam.stopFollow();
    Audio.fadeChannel('music', 0.25, 1200);    // the music drops away while he looks
    Sfx.lowTone();
    cam.pan(spot.x + 40, cam.midPoint.y, 1500, 'Sine.easeInOut');
    await this.wait(1900);
    await this.ui.playDialogue('thought_glance_2');

    // The streetlight above him flickers... and when it comes back, he's gone.
    const lamp = this.findNearestLamp(spot.x);
    Sfx.lampFlicker();
    for (const ms of [120, 90, 160, 70]) {
      this.setLampOn(lamp, false); await this.wait(ms);
      this.setLampOn(lamp, true); await this.wait(ms);
    }
    this.setLampOn(lamp, false);
    figure.setVisible(false);
    await this.wait(380);
    this.setLampOn(lamp, true);
    figure.destroy();
    await this.wait(900);

    cam.pan(this.player.x, cam.midPoint.y, 1100, 'Sine.easeInOut');
    await this.wait(1150);
    cam.startFollow(this.player, true, CAMERA_LERP, CAMERA_LERP);
    Audio.fadeChannel('music', 1, 2500);
    this.player.faceDirection('right');
    await this.ui.playDialogue('thought_glance_3');
    this.controls.setEnabled(true);
  }

  findNearestLamp(x) {
    const lamps = this.room.props.filter((p) => p.propName === 'streetlight');
    return lamps.reduce((best, lamp) => (Math.abs(lamp.x + 16 - x) < Math.abs(best.x + 16 - x) ? lamp : best));
  }

  setLampOn(lamp, on) {
    lamp.glow?.setVisible(on);
    for (const [name, objects] of this.lampPools) {
      if (name === `lamp_${lamp.x}`) objects.forEach((o) => o.setVisible(on));
    }
  }

  wait(ms) {
    return new Promise((resolve) => this.time.delayedCall(ms, resolve));
  }

  update(time) {
    this.player.move(this.controls.getDirection());
    this.interactions.update(time);
    if (!gameState.hasExamined('street_glance') && this.player.x > this.glanceX && !this.ui.isBusy()) this.glanceBack();
  }
}
