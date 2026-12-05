// THE DULLSVILLE INTRO: after the title, the camera glides around the town
// while short title cards set the scene, all in time with the intro music.
// It ends on the CHAPTER ONE card; a key press starts chapter 1 (the train).
//
// Everything is timed in bars of the music (src/data/intro.json: 86 beats a
// minute, four beats a bar). The intro is 8 "shots" of 4 bars each; the
// camera cuts on the downbeat between them. The wording of the cards lives in
// intro.json so it can be changed without touching code.
//
// Two cameras: the main one flies over the town (and zooms); a second,
// fixed one draws the letterbox, colour grade and cards on top, so they
// stay sharp and still whatever the main camera does.

import * as Phaser from 'phaser';
import { GAME_HEIGHT } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { propTextureKey } from '../data/assets.js';
import { addText } from '../ui/text.js';
import { buildTiledMap } from '../systems/TiledMap.js';
import { gameState } from '../systems/GameState.js';
import { saveGame } from '../systems/SaveGame.js';
import { touchControls } from '../systems/TouchControls.js';
import { Audio } from '../systems/Audio.js';
import { Sfx } from '../systems/Sfx.js';

const BARS_PER_SHOT = 4;
const LETTERBOX = 18;              // height of the black bars, top and bottom
const SKIP_WINDOW_MS = 2500;       // press twice within this to skip

// The shots, in order. Each glides the camera from point a to point b of the
// map (spawn points "shot_<name>_a" / "_b", see tools/art/townMap.mjs),
// zooming from zoom[0] to zoom[1]. grade = the colour of the light.
const SHOTS = [
  { name: 'fields',  zoom: [1, 1],     grade: [PALETTE.amber, 0.18] },   // dawn over the farms; a train goes by
  { name: 'station', zoom: [1.25, 1],  grade: [PALETTE.butter, 0.08], flash: true },   // the drop: DULLSVILLE
  { name: 'houses',  zoom: [1, 1],     grade: [PALETTE.butter, 0.03] },
  { name: 'train',   zoom: [1, 1.1],   grade: [PALETTE.cream, 0.02] },   // the train pulls in; nobody gets off
  { name: 'square',  zoom: [1.15, 1],  grade: [PALETTE.cream, 0.0] },    // the clock, the diner
  { name: 'park',    zoom: [1, 1],     grade: [PALETTE.amber, 0.1] },    // the quiet bit of the music
  { name: 'road',    zoom: [1.1, 1],   grade: [PALETTE.plum, 0.24], flash: true },   // the way in; someone is watching
  { name: 'final',   zoom: [1.5, 0.5], grade: [PALETTE.amber, 0.2] },    // pull back over the whole town
];

const CAR_SHEETS = ['car_blue', 'car_red', 'car_cream'];
const WALKER_SHEETS = ['civ_office', 'civ_shopper', 'civ_headphones', 'civ_elderly', 'civ_delivery', 'civ_pedestrian', 'civ_jogger'];

export class IntroScene extends Phaser.Scene {
  constructor() {
    super('IntroScene');
  }

  async create() {
    gameState.currentScene = 'IntroScene';
    this.isTransitioning = false;
    this.canLeave = false;
    gameState.setObjective(null);
    touchControls.setMode('menu');
    this.intro = this.cache.json.get('intro');
    this.barSeconds = (60 / this.intro.bpm) * 4;
    this.totalSeconds = this.intro.bars * this.barSeconds;
    this.started = false;
    this.finished = false;
    this.leaving = false;
    this.elapsed = 0;
    this.shotIndex = -1;
    this.skipArmedUntil = 0;
    this.cards = [];
    this.shownCards = new Set();
    this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));

    // --- The town, in its own layer, drawn by the main camera --------------
    this.room = buildTiledMap(this, 'town');
    this.world = this.add.layer();
    for (const child of [...this.children.list]) if (child !== this.world) this.world.add(child);
    this.points = Object.fromEntries(this.room.getObjects('spawn_points').map((p) => [p.name, { x: p.x, y: p.y }]));
    this.makeTextures();
    this.makeTrain();
    this.makeTraffic();
    this.makeWalkers();
    this.makeDucks();
    this.makeCloudShadows();
    this.makeStranger();
    this.birds = [];

    // --- The fixed layer on top: grade, vignette, letterbox, cards ---------
    this.ui = this.add.layer().setDepth(10);
    this.grade = this.uiAdd(this.add.rectangle(0, 0, 10, 10, PALETTE.amber, 0).setOrigin(0));
    this.vignette = this.uiAdd(this.add.graphics());
    this.barTop = this.uiAdd(this.add.rectangle(0, 0, 10, 0, PALETTE.black).setOrigin(0));
    this.barBottom = this.uiAdd(this.add.rectangle(0, GAME_HEIGHT, 10, 0, PALETTE.black).setOrigin(0));
    this.letterbox = { size: 0 };   // bar height; tweened, applied in setLetterbox()
    this.skipHint = this.uiAdd(addText(this, 0, GAME_HEIGHT - 5, touchControls.isTouchDevice ? 'Tap again to skip' : 'Press again to skip', { origin: [1, 1], colour: PALETTE.grey }).setAlpha(0));
    this.blackout = this.uiAdd(this.add.rectangle(0, 0, 10, 10, PALETTE.black, 1).setOrigin(0));

    this.cameras.main.ignore(this.ui);
    this.uiCam = this.cameras.add(0, 0, this.scale.width, GAME_HEIGHT);
    this.uiCam.ignore(this.world);
    this.layout();
    this.scale.on('resize', this.layout, this);

    this.input.keyboard.on('keydown', () => this.onInput());
    this.input.on('pointerdown', () => this.onInput());

    this.goToShot(0);
    // Wait (briefly) for the music, so the pictures start with it.
    Audio.ambience(null, { fade: 300 });
    await Promise.race([Audio.load('mus_intro'), this.wait(5000)]);
    if (!this.scene.isActive()) return;
    Audio.music('mus_intro', { fade: 0 });
    this.started = true;
    this.tweens.add({ targets: this.blackout, alpha: 0, duration: 1200 });
    this.tweenLetterbox(LETTERBOX, 1500, 'Cubic.easeOut');
  }

  // Sizes the fixed layer to the screen (phones can be a little wider).
  layout() {
    const w = this.scale.width, h = GAME_HEIGHT;
    this.uiCam?.setSize(w, h);
    this.grade.setSize(w, h);
    this.blackout.setSize(w, h);
    this.barTop.width = w;
    this.barBottom.width = w;
    this.skipHint.x = w - 6;
    const g = this.vignette.clear();
    for (let i = 0; i < 6; i++) {
      g.fillStyle(PALETTE.black, 0.06);
      g.fillRect(0, 0, w, 6 + i * 4); g.fillRect(0, h - 6 - i * 4, w, 6 + i * 4);
      g.fillRect(0, 0, 6 + i * 6, h); g.fillRect(w - 6 - i * 6, 0, 6 + i * 6, h);
    }
  }

  // The black bars grow from the top and bottom edges.
  tweenLetterbox(size, duration, ease) {
    this.tweens.add({ targets: this.letterbox, size, duration, ease, onUpdate: () => this.setLetterbox() });
  }

  setLetterbox() {
    const size = Math.round(this.letterbox.size);
    this.barTop.height = size;
    this.barBottom.height = size;
    this.barBottom.y = GAME_HEIGHT - size;
  }

  // ---------------------------------------------------------------------------
  // Time: the music is the clock
  // ---------------------------------------------------------------------------

  update(time, delta) {
    if (!this.started) return;
    this.elapsed += delta / 1000;
    // Follow the music's own position when it's playing (it can't drift);
    // otherwise (sound off, or failed to load) just count.
    const musicT = Audio.musicTime();
    const t = musicT != null && Math.abs(musicT - this.elapsed) < 1.5 ? musicT : this.elapsed;
    if (musicT != null) this.elapsed = musicT;
    const bar = t / this.barSeconds;

    if (bar >= this.intro.bars) { this.finish(); return; }
    const shot = Math.min(SHOTS.length - 1, Math.floor(bar / BARS_PER_SHOT));
    if (shot !== this.shotIndex) this.goToShot(shot);
    const progress = (bar - shot * BARS_PER_SHOT) / BARS_PER_SHOT;
    this.moveCamera(SHOTS[shot], progress);
    this.updateGrade(shot, progress);
    this.updateCards(bar);
    this.updateTrain(shot, (bar - shot * BARS_PER_SHOT) * this.barSeconds);
    this.updateCloudShadows(delta);
  }

  goToShot(index) {
    this.shotIndex = index;
    const shot = SHOTS[index];
    if (shot.flash && index > 0) this.cameras.main.flash(220, 243, 231, 190);
    this.moveCamera(shot, 0);
    // A few things happen on particular shots.
    if (shot.name === 'fields' || shot.name === 'park') this.sendBirds();
    if (shot.name === 'train') this.time.delayedCall(600, () => Sfx.trainHorn());
    if (shot.name === 'square') this.time.delayedCall(300, () => Sfx.clockBell());
    if (shot.name === 'road') this.showStranger();
  }

  moveCamera(shot, progress) {
    const a = this.points[`shot_${shot.name}_a`], b = this.points[`shot_${shot.name}_b`];
    if (!a || !b) return;
    const e = Phaser.Math.Easing.Sine.InOut(Phaser.Math.Clamp(progress, 0, 1));
    const cam = this.cameras.main;
    cam.setZoom(Phaser.Math.Linear(shot.zoom[0], shot.zoom[1], shot.name === 'final' ? Phaser.Math.Easing.Cubic.InOut(progress) : e));
    cam.centerOn(Phaser.Math.Linear(a.x, b.x, e), Phaser.Math.Linear(a.y, b.y, e));
  }

  // The light changes through the day: blend into the next shot's colour
  // during the last bar of each shot.
  updateGrade(index, progress) {
    const [colourA, alphaA] = SHOTS[index].grade;
    const [colourB, alphaB] = (SHOTS[index + 1] ?? SHOTS[index]).grade;
    const blend = Phaser.Math.Clamp((progress - 0.75) / 0.25, 0, 1);
    const ca = Phaser.Display.Color.IntegerToColor(colourA), cb = Phaser.Display.Color.IntegerToColor(colourB);
    const mixed = Phaser.Display.Color.Interpolate.ColorWithColor(ca, cb, 100, blend * 100);
    this.grade.fillColor = Phaser.Display.Color.GetColor(mixed.r, mixed.g, mixed.b);
    this.grade.fillAlpha = Phaser.Math.Linear(alphaA, alphaB, blend);
  }

  // ---------------------------------------------------------------------------
  // The title cards (src/data/intro.json)
  // ---------------------------------------------------------------------------

  updateCards(bar) {
    this.intro.cards.forEach((card, i) => {
      if (this.shownCards.has(i) || bar < card.bar) return;
      this.shownCards.add(i);
      this.showCard(card);
    });
  }

  showCard(card) {
    const w = this.scale.width, cx = Math.round(w / 2);
    const holdMs = card.length * this.barSeconds * 1000;
    const parts = [];
    if (card.style === 'title') {
      // The logo, big, with a warm glow; any further lines go underneath.
      const glow = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
      for (let i = 0; i < 6; i++) { glow.fillStyle(PALETTE.amber, 0.05); glow.fillEllipse(cx, 78, 150 + i * 24, 22 + i * 9); }
      const logo = this.add.image(cx, 78, 'title_logo').setScale(2);
      parts.push(glow, logo);
      card.lines.slice(1).forEach((line, i) => parts.push(...this.cardLine(cx, 104 + i * 12, spaced(line), PALETTE.amber, true)));
    } else {
      const top = GAME_HEIGHT - LETTERBOX - 14 - (card.lines.length - 1) * 12;
      card.lines.forEach((line, i) => parts.push(...this.cardLine(cx, top + i * 12, line, PALETTE.cream, true)));
    }
    for (const part of parts.flat()) {
      this.ui.add(part);
      part.setAlpha(0);
      part.y += 3;
      this.tweens.add({ targets: part, alpha: 1, y: part.y - 3, duration: 600, ease: 'Sine.easeOut' });
      this.tweens.add({ targets: part, alpha: 0, duration: 700, delay: Math.max(600, holdMs - 700), onComplete: () => part.destroy() });
    }
    // Keep the letterbox and the skip hint above the cards.
    this.ui.bringToTop(this.barTop); this.ui.bringToTop(this.barBottom); this.ui.bringToTop(this.skipHint); this.ui.bringToTop(this.blackout);
  }

  // One line of a card, with a soft dark band behind it so it reads over anything.
  cardLine(cx, y, text, colour, withBand = false) {
    const label = addText(this, cx, y, text, { origin: 0.5, colour });
    if (!withBand) return label;
    const band = this.add.rectangle(cx, y, Math.ceil(label.width) + 14, 12, PALETTE.black, 0.55);
    return [band, label];
  }

  // ---------------------------------------------------------------------------
  // Life in the town
  // ---------------------------------------------------------------------------

  // Little pictures made in code: birds (two wing positions) and a duck.
  makeTextures() {
    if (this.textures.exists('intro_bird_a')) return;
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(PALETTE.black);
    g.fillRect(0, 0, 1, 1); g.fillRect(1, 1, 1, 1); g.fillRect(2, 2, 1, 1); g.fillRect(3, 1, 1, 1); g.fillRect(4, 0, 1, 1);
    g.generateTexture('intro_bird_a', 5, 3);
    g.clear(); g.fillStyle(PALETTE.black);
    g.fillRect(0, 2, 2, 1); g.fillRect(2, 1, 1, 1); g.fillRect(3, 2, 2, 1);
    g.generateTexture('intro_bird_b', 5, 3);
    g.clear();
    g.fillStyle(PALETTE.cream); g.fillRect(0, 1, 4, 2); g.fillRect(3, 0, 2, 2);
    g.fillStyle(PALETTE.amber); g.fillRect(5, 1, 1, 1);
    g.fillStyle(PALETTE.navy); g.fillRect(0, 3, 4, 1);
    g.generateTexture('intro_duck', 6, 4);
    g.destroy();
  }

  addWorld(obj) { this.world.add(obj); return obj; }
  uiAdd(obj) { this.ui.add(obj); return obj; }

  // The one train a day: a locomotive and three carriages, side on.
  makeTrain() {
    const y = (this.points.train_track?.y ?? 196);
    this.trainParts = [];
    const loco = this.addWorld(this.add.image(0, y, propTextureKey('train_loco')).setOrigin(1, 1).setDepth(y));
    this.trainParts.push({ image: loco, offset: 0 });
    for (let i = 0; i < 3; i++) {
      const car = this.addWorld(this.add.image(0, y, propTextureKey('train_car')).setOrigin(1, 1).setDepth(y));
      this.trainParts.push({ image: car, offset: 64 + 2 + i * 62 });
    }
    // A puff of exhaust from the locomotive, now and then.
    this.puffTimer = 0;
    this.trainFront = -400;
  }

  updateTrain(shotIndex, seconds) {
    const name = SHOTS[shotIndex].name;
    const stopX = this.points.train_stop?.x ?? 900;
    let front;
    if (name === 'fields') front = 40 + 95 * seconds;                       // rattling through the fields
    else if (shotIndex < SHOTS.findIndex((s) => s.name === 'train')) front = -500;   // (out of the picture until it comes back)
    else if (name === 'train') {
      const k = Math.min(1, seconds / 8);
      front = stopX - 600 + 600 * (1 - (1 - k) * (1 - k));                  // slowing to a stop at the platform
    } else front = stopX;                                                   // standing at the station
    this.trainFront = front;
    for (const part of this.trainParts) part.image.x = Math.round(front - part.offset);
    // Exhaust puffs while it's moving.
    const moving = name === 'fields' || (name === 'train' && seconds < 8);
    this.puffTimer -= this.game.loop.delta;
    if (moving && this.puffTimer <= 0) {
      this.puffTimer = 260;
      const puff = this.addWorld(this.add.circle(front - 54, (this.points.train_track?.y ?? 196) - 30, 3, PALETTE.silver, 0.8).setDepth(5000));
      this.tweens.add({ targets: puff, y: puff.y - 14, x: puff.x - 10, scale: 2.2, alpha: 0, duration: 1100, onComplete: () => puff.destroy() });
    }
  }

  // Cars along the three east-west roads, both ways, all through the intro.
  makeTraffic() {
    const lanes = [];
    for (const road of ['road_station', 'road_elm', 'road_route9']) {
      for (const dir of ['west', 'east']) {
        const path = this.room.getPath(`${road}_${dir}`);
        if (path) lanes.push({ from: path.points[0], to: path.points[path.points.length - 1], direction: dir === 'east' ? 1 : -1 });
      }
    }
    const send = (lane, startFraction = 0) => {
      const sheet = Phaser.Math.RND.pick(CAR_SHEETS);
      const speed = Phaser.Math.Between(55, 85);
      const fromX = Phaser.Math.Linear(lane.from.x, lane.to.x, startFraction);
      const car = this.addWorld(this.add.image(fromX, lane.from.y, propTextureKey(sheet)).setOrigin(0.5, 1).setDepth(lane.from.y).setFlipX(lane.direction < 0));
      this.tweens.add({ targets: car, x: lane.to.x, duration: (Math.abs(lane.to.x - fromX) / speed) * 1000, onComplete: () => car.destroy() });
    };
    for (const lane of lanes) {
      // Some cars already on the road, then more every few seconds.
      for (let i = 0; i < 3; i++) send(lane, Phaser.Math.FloatBetween(0.05, 0.95));
      this.time.addEvent({ delay: Phaser.Math.Between(5000, 9000), loop: true, callback: () => send(lane) });
    }
  }

  // People walking up and down the pavements, the square and the park.
  makeWalkers() {
    const names = ['walk_station', 'walk_elm', 'walk_square', 'walk_square_b', 'walk_park', 'walk_main'];
    for (const name of names) {
      const path = this.room.getPath(name);
      if (!path) continue;
      const [a, b] = [path.points[0], path.points[path.points.length - 1]];
      const count = name.startsWith('walk_square') ? 4 : 3;
      for (let i = 0; i < count; i++) this.walker(a, b, Phaser.Math.FloatBetween(0, 1), Phaser.Math.RND.pick([1, -1]));
    }
  }

  walker(a, b, start, direction) {
    const sheet = Phaser.Math.RND.pick(WALKER_SHEETS);
    const speed = { civ_elderly: 14, civ_jogger: 55 }[sheet] ?? Phaser.Math.Between(20, 30);
    const at = (k) => ({ x: Phaser.Math.Linear(a.x, b.x, k), y: Phaser.Math.Linear(a.y, b.y, k) });
    const p = at(start);
    const person = this.addWorld(this.add.sprite(p.x, p.y, sheet).setOrigin(0.5, 1).setDepth(p.y));
    const length = Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
    const facing = (dir) => (Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? ((b.x - a.x) * dir > 0 ? 'right' : 'left') : ((b.y - a.y) * dir > 0 ? 'down' : 'up'));
    // Walk to one end, stop for a moment, turn round, and walk back. Forever.
    const leg = (from, dir) => {
      const to = dir > 0 ? 1 : 0;
      person.play(`${sheet}-walk-${facing(dir)}`, true);
      const target = at(to);
      this.tweens.add({
        targets: person, x: target.x, y: target.y, duration: (Math.abs(to - from) * length / speed) * 1000,
        onUpdate: () => person.setDepth(person.y),
        onComplete: () => {
          person.play(`${sheet}-idle-${facing(dir)}`);
          this.time.delayedCall(Phaser.Math.Between(600, 2500), () => leg(to, -dir));
        },
      });
    };
    leg(start, direction);
  }

  // Three ducks paddling about on the pond.
  makeDucks() {
    for (let i = 0; i < 3; i++) {
      const x = 50 * 16 + Phaser.Math.Between(0, 140), y = 63 * 16 + 4 + i * 7;
      const duck = this.addWorld(this.add.image(x, y, 'intro_duck').setOrigin(0.5, 1).setDepth(y));
      const go = () => {
        const tx = Phaser.Math.Clamp(duck.x + Phaser.Math.Between(-50, 50), 49 * 16, 59 * 16);
        duck.setFlipX(tx < duck.x);
        this.tweens.add({ targets: duck, x: tx, duration: Math.abs(tx - duck.x) * 120 + 400, ease: 'Sine.easeInOut', onComplete: () => this.time.delayedCall(Phaser.Math.Between(300, 2000), go) });
      };
      go();
    }
  }

  // Shadows of clouds drifting over the town: the camera feels high up.
  makeCloudShadows() {
    this.cloudShadows = [];
    const mapW = this.room.map.widthInPixels, mapH = this.room.map.heightInPixels;
    for (let i = 0; i < 9; i++) {
      const g = this.addWorld(this.add.graphics().setDepth(50000).setAlpha(0.12));
      g.fillStyle(PALETTE.navy);
      const w = Phaser.Math.Between(90, 170);
      for (let k = 0; k < 5; k++) g.fillEllipse(Phaser.Math.Between(-w / 3, w / 3), Phaser.Math.Between(-12, 12), w * 0.6, Phaser.Math.Between(30, 46));
      g.setPosition(Phaser.Math.Between(0, mapW), Phaser.Math.Between(0, mapH));
      g.speed = Phaser.Math.Between(6, 11);
      this.cloudShadows.push(g);
    }
  }

  updateCloudShadows(delta) {
    const mapW = this.room.map.widthInPixels;
    for (const g of this.cloudShadows) {
      g.x += g.speed * delta / 1000;
      g.y += g.speed * 0.25 * delta / 1000;
      if (g.x > mapW + 150) { g.x = -150; g.y = Phaser.Math.Between(0, this.room.map.heightInPixels); }
    }
  }

  // A flock of birds crossing the picture.
  sendBirds() {
    const view = this.cameras.main.worldView;
    const startX = view.left - 20, y = view.top + Phaser.Math.Between(30, 70);
    for (let i = 0; i < 6; i++) {
      const bird = this.addWorld(this.add.image(startX - i * 9, y + ((i * 7) % 15) - 6, 'intro_bird_a').setDepth(60000));
      bird.flap = this.time.addEvent({ delay: 140 + i * 9, loop: true, callback: () => bird.setTexture(bird.texture.key === 'intro_bird_a' ? 'intro_bird_b' : 'intro_bird_a') });
      this.tweens.add({
        targets: bird, x: bird.x + view.width + 220, y: bird.y - 30, duration: 9000, delay: i * 120,
        onComplete: () => { bird.flap.remove(); bird.destroy(); },
      });
    }
  }

  // The stranger from the city, standing by the road into town. Then not.
  makeStranger() {
    this.stranger = this.addWorld(this.add.sprite(-100, -100, 'stranger').setOrigin(0.5, 1).setVisible(false));
  }

  showStranger() {
    const welcome = this.points.shot_road_a;
    if (!welcome) return;
    const x = welcome.x - 104, y = welcome.y - 40;
    this.stranger.setPosition(x, y).setDepth(y).setVisible(true).setAlpha(1);
    this.stranger.play('stranger-idle-down');
    // Two bars later he flickers out, like the lamp on the street.
    this.time.delayedCall(this.barSeconds * 2000, () => {
      this.tweens.add({ targets: this.stranger, alpha: 0, duration: 70, yoyo: true, repeat: 2, onComplete: () => this.stranger.setVisible(false) });
    });
  }

  // ---------------------------------------------------------------------------
  // The end, and skipping
  // ---------------------------------------------------------------------------

  onInput() {
    if (this.leaving) return;
    if (this.finished) { this.leave(); return; }
    if (!this.started) return;
    // Press once: "Press again to skip". Press again soon after: skip.
    if (this.time.now < this.skipArmedUntil) { this.finish(true); return; }
    this.skipArmedUntil = this.time.now + SKIP_WINDOW_MS;
    this.tweens.killTweensOf(this.skipHint);
    this.skipHint.setAlpha(1);
    this.tweens.add({ targets: this.skipHint, alpha: 0, delay: SKIP_WINDOW_MS - 500, duration: 500 });
  }

  // The letterbox closes like a curtain, and the end card comes up.
  async finish(skipped = false) {
    if (this.finished) return;
    this.finished = true;
    this.started = false;
    this.skipHint.setAlpha(0);
    if (skipped) Audio.music(null, { fade: 1500 });
    saveGame({ scene: 'IntroScene' });
    const half = GAME_HEIGHT / 2 + 1;
    this.tweenLetterbox(half, skipped ? 600 : 1600, 'Cubic.easeInOut');
    await this.wait(skipped ? 700 : 1700);
    if (!this.scene.isActive()) return;
    const cx = Math.round(this.scale.width / 2);
    const lines = [
      [70, 'CHAPTER ONE', PALETTE.amber],
      [84, 'The Train', PALETTE.silver],
      [160, touchControls.isTouchDevice ? 'Tap to begin' : 'Press any key to begin', PALETTE.grey],
    ];
    lines.forEach(([y, text, colour], i) => {
      const t = this.uiAdd(addText(this, cx, y, i === 0 ? spaced(text) : text, { origin: 0.5, colour }).setAlpha(0));
      this.tweens.add({ targets: t, alpha: 1, duration: 800, delay: i * 500 });
      if (i === lines.length - 1) this.tweens.add({ targets: t, alpha: 0.3, duration: 800, yoyo: true, repeat: -1, delay: 2400 });
    });
    this.time.delayedCall(1500, () => { this.canLeave = true; });
  }

  leave() {
    if (!this.canLeave || this.leaving) return;
    this.leaving = true;
    Audio.music(null, { fade: 1000 });
    Sfx.uiSelect();
    for (const cam of [this.cameras.main, this.uiCam]) cam.fadeOut(600, 0, 0, 0);
    // On into chapter 1 (src/scenes/chapter1/).
    this.time.delayedCall(650, () => this.scene.start('TrainExteriorScene', { spawn: 'opening' }));
  }

  wait(ms) {
    return new Promise((resolve) => this.time.delayedCall(ms, resolve));
  }
}

// "CHAPTER ONE" -> "C H A P T E R   O N E", for titles.
function spaced(text) {
  return text.split('').map((c) => (c === ' ' ? '  ' : c)).join(' ');
}
