// The security footage viewer (brief section 10): the prologue's first
// "detective" moment.
//
// It replays the recording made in the store while the mysterious man was
// there (src/systems/Footage.js), on a copy of the store map, through a
// grey-green camera filter with scan lines, flicker and a timestamp.
//
// The player can play/pause, rewind, fast-forward, scrub the timeline and
// switch between three cameras. When the footage shows the swap, MARK it:
//   right moment, right camera  -> "A box swap..." + notebook entry -> footageMarked
//   right moment, wrong camera  -> "I can't see it from this angle."
//   wrong moment                -> "No... something else. Keep watching."
// Nothing is lost by guessing wrong. If the player is stuck, hints come.
//
// Launched by CCTVScene, which waits (paused) underneath.

import * as Phaser from 'phaser';
import { DEPTH } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { buildTiledMap } from '../systems/TiledMap.js';
import { getRecording, buildScriptedRecording } from '../systems/Footage.js';
import { gameState } from '../systems/GameState.js';
import { addNotebookEntry } from '../systems/Notebook.js';
import { touchControls } from '../systems/TouchControls.js';
import { Sfx } from '../systems/Sfx.js';
import { saveGame } from '../systems/SaveGame.js';
import { addText } from '../ui/text.js';

const FEED_HEIGHT = 154;               // the picture; the control bar sits below it
const BAR_Y = 156;
const FAST = 4;                        // fast-forward / rewind speed
const MARK_WINDOW_MS = 1800;           // how close to the swap a mark must be
const HINT_TIMES_MS = [70000, 140000]; // hints if the player is stuck this long
const CLOCK_START = { h: 16, m: 41, s: 12 };   // the footage clock: late afternoon

// The three cameras: where each one looks (centre of view, in store pixels).
// Each sees only part of the store, close up (zoom 2 keeps pixels square), so
// the player has to follow the man from camera to camera. Only CAM 2 can see
// the cereal shelf where the swap happens.
const CAMERA_ZOOM = 2;
const CAMERAS = [
  { label: 'CAM 1  ENTRANCE', x: 100, y: 196 },
  { label: 'CAM 2  AISLE 2', x: 180, y: 122 },
  { label: 'CAM 3  FRIDGES', x: 330, y: 58 },
];

// Grey-green: every colour becomes its brightness, tinted towards green.
const GREY_GREEN = [
  0.3 * 0.62, 0.59 * 0.62, 0.11 * 0.62, 0, 0,
  0.3 * 0.92, 0.59 * 0.92, 0.11 * 0.92, 0, 0,
  0.3 * 0.70, 0.59 * 0.70, 0.11 * 0.70, 0, 0,
  0, 0, 0, 1, 0,
];

export class FootageScene extends Phaser.Scene {
  constructor() {
    super('FootageScene');
  }

  create() {
    this.ui = this.scene.get('UIScene');
    touchControls.setMode('menu');      // no joystick here: tap the buttons

    // --- The recorded store ------------------------------------------------
    const room = buildTiledMap(this, 'store');
    this.recording = getRecording() ?? buildScriptedRecording(room);
    this.swapSpot = room.getSpawnPoint('swap_box');
    this.worldObjects = [...this.children.list];
    this.actors = new Map();             // recorded id -> sprite

    this.t = 0;                          // playback position, ms
    this.speed = 1;                      // 0 = paused, 1 = play, 4 = fast-forward, -4 = rewind
    this.cameraIndex = 0;                // start on CAM 1: finding the right camera is part of the puzzle
    this.viewingMs = 0;
    this.hintsGiven = 0;
    this.wrongMarks = 0;
    this.done = false;
    this.closing = false;                // (Phaser reuses this scene object: reset every time)

    // The feed camera shows the store through the CCTV filter.
    this.feed = this.cameras.main;
    this.feed.setBounds(0, 0, room.map.widthInPixels, room.map.heightInPixels);
    this.feed.setZoom(CAMERA_ZOOM);
    this.feed.filters.internal.addColorMatrix().colorMatrix.set(GREY_GREEN);
    // A second camera draws the controls and overlays, unfiltered and sharp.
    this.overlayCam = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    this.overlayCam.ignore(this.worldObjects);

    this.uiObjects = this.add.container(0, 0);
    this.buildOverlay();
    this.buildControls();
    this.feed.ignore(this.uiObjects);
    this.layout(this.scale.width);
    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.onResize, this));

    this.setCamera(0, { quiet: true });
    this.setupKeys();
    this.cameras.main.fadeIn(200, 0, 0, 0);
    this.showHelpOnce();
  }

  // --- Overlay: scan lines, flicker, labels --------------------------------
  buildOverlay() {
    const add = (obj) => { this.uiObjects.add(obj); return obj; };
    this.scanlines = add(this.add.graphics());
    this.rollBar = add(this.add.rectangle(0, 0, 10, 6, PALETTE.mint, 0.06).setOrigin(0));
    this.flicker = add(this.add.rectangle(0, 0, 10, FEED_HEIGHT, PALETTE.cream, 0).setOrigin(0));
    this.static = add(this.add.graphics());   // noise when switching cameras
    this.vignette = add(this.add.graphics());
    this.camLabel = add(addText(this, 6, 5, '', { colour: PALETTE.cream }));
    this.recDot = add(this.add.circle(0, 9, 2, PALETTE.red));
    this.recLabel = add(addText(this, 0, 5, 'REC', { colour: PALETTE.cream }));
    this.clock = add(addText(this, 6, FEED_HEIGHT - 12, '', { colour: PALETTE.cream }));
    this.speedLabel = add(addText(this, 0, FEED_HEIGHT - 12, '', { colour: PALETTE.cream }));
    this.highlight = add(this.add.rectangle(0, 0, 9 * CAMERA_ZOOM, 9 * CAMERA_ZOOM).setStrokeStyle(1, PALETTE.butter).setVisible(false));
  }

  // --- Control bar ---------------------------------------------------------
  buildControls() {
    const add = (obj) => { this.uiObjects.add(obj); return obj; };
    this.barBackground = add(this.add.rectangle(0, FEED_HEIGHT, 10, 180 - FEED_HEIGHT, PALETTE.black).setOrigin(0));
    // Timeline: tap or drag to jump to a moment.
    this.timelineBack = add(this.add.rectangle(4, BAR_Y, 10, 3, PALETTE.slate).setOrigin(0));
    this.timelineFill = add(this.add.rectangle(4, BAR_Y, 0, 3, PALETTE.mint).setOrigin(0));
    this.timelineHit = add(this.add.rectangle(4, BAR_Y - 3, 10, 9, 0x000000, 0.001).setOrigin(0).setInteractive({ useHandCursor: true }));
    const scrub = (pointer) => {
      if (this.ui.isBusy() || !pointer.isDown) return;
      const fraction = Phaser.Math.Clamp((pointer.x - this.timelineBack.x) / this.timelineBack.width, 0, 1);
      this.t = fraction * this.recording.duration;
      if (this.speed !== 0) this.speed = 1;
      Sfx.advance();
    };
    this.timelineHit.on('pointerdown', scrub);
    this.timelineHit.on('pointermove', scrub);

    this.buttons = {
      rewind: this.makeButton('<<', () => this.toggleSpeed(-FAST)),
      play: this.makeButton('PAUSE', () => this.togglePlay()),
      forward: this.makeButton('>>', () => this.toggleSpeed(FAST)),
      camera: this.makeButton('CAM 1', () => this.setCamera((this.cameraIndex + 1) % CAMERAS.length)),
      mark: this.makeButton('MARK', () => this.mark(), PALETTE.amber),
      exit: this.makeButton('EXIT', () => this.close()),
    };
  }

  makeButton(label, onPress, colour = PALETTE.cream) {
    const box = this.add.rectangle(0, 0, 10, 15, PALETTE.plumDark).setOrigin(0).setStrokeStyle(1, PALETTE.greyDark)
      .setInteractive({ useHandCursor: true });
    const text = addText(this, 0, 0, label, { origin: 0.5, colour });
    box.on('pointerdown', () => {
      if (this.ui.isBusy() || this.ui.justClosedDialogue() || this.done) return;
      box.setFillStyle(PALETTE.slate);
      this.time.delayedCall(120, () => box.setFillStyle(PALETTE.plumDark));
      onPress();
    });
    this.uiObjects.add([box, text]);
    return { box, text, setLabel: (value) => text.setText(value) };
  }

  // Positions everything for the current screen width.
  layout(width) {
    this.overlayCam.setSize(width, this.scale.height);
    this.feed.setViewport(0, 0, width, FEED_HEIGHT);
    this.scanlines.clear().fillStyle(PALETTE.black, 0.22);
    for (let y = 0; y < FEED_HEIGHT; y += 2) this.scanlines.fillRect(0, y, width, 1);
    this.rollBar.width = width;
    this.flicker.width = width;
    this.drawVignette(width);
    this.recLabel.setX(width - 22);
    this.recDot.setX(width - 27);
    this.speedLabel.setX(width - 6).setOrigin(1, 0);
    this.barBackground.width = width;
    this.timelineBack.width = width - 8;
    this.timelineHit.width = width - 8;

    // Buttons: spread evenly across the bar.
    const order = ['rewind', 'play', 'forward', 'camera', 'mark', 'exit'];
    const widths = { rewind: 26, play: 42, forward: 26, camera: 46, mark: 42, exit: 36 };
    const total = order.reduce((sum, key) => sum + widths[key], 0);
    const gap = Math.floor((width - 8 - total) / (order.length - 1));
    let x = 4;
    for (const key of order) {
      const { box, text } = this.buttons[key];
      box.setPosition(x, BAR_Y + 5).setSize(widths[key], 15);
      box.input.hitArea.setSize(widths[key], 15);
      text.setPosition(x + widths[key] / 2, BAR_Y + 13);
      x += widths[key] + gap;
    }
  }

  drawVignette(width) {
    const g = this.vignette.clear();
    // Darker towards the edges, in a few soft steps.
    for (let i = 0; i < 6; i++) {
      g.lineStyle(2, PALETTE.black, 0.22 - i * 0.035);
      g.strokeRect(i * 2 + 1, i * 2 + 1, width - i * 4 - 2, FEED_HEIGHT - i * 4 - 2);
    }
  }

  onResize(gameSize) {
    this.layout(gameSize.width);
    this.setCamera(this.cameraIndex, { quiet: true });
  }

  // --- Input ---------------------------------------------------------------
  setupKeys() {
    const keyboard = this.input.keyboard;
    const on = (keys, action) => keys.forEach((key) => keyboard.on(`keydown-${key}`, () => {
      // Ignore keys while a thought is on screen, and the key press that closed it.
      if (this.ui.isBusy() || this.ui.justClosedDialogue() || this.done) return;
      action();
    }));
    on(['SPACE', 'K', 'E'], () => this.togglePlay());
    on(['LEFT', 'J', 'A'], () => this.toggleSpeed(-FAST));
    on(['RIGHT', 'L', 'D'], () => this.toggleSpeed(FAST));
    on(['C', 'TAB'], () => this.setCamera((this.cameraIndex + 1) % CAMERAS.length));
    on(['ONE'], () => this.setCamera(0));
    on(['TWO'], () => this.setCamera(1));
    on(['THREE'], () => this.setCamera(2));
    on(['M'], () => this.mark());   // not Enter: that closes dialogue
    on(['ESC', 'Q'], () => this.close());
  }

  togglePlay() {
    this.speed = this.speed === 0 ? 1 : 0;
    if (this.speed === 1 && this.t >= this.recording.duration) this.t = 0;   // replay from the start
    Sfx.cctvClick();
  }

  toggleSpeed(speed) {
    this.speed = this.speed === speed ? 1 : speed;
    Sfx.cctvClick();
    if (this.speed !== 1) Sfx.cctvRewind();   // the tape motor whirring
  }

  setCamera(index, { quiet = false } = {}) {
    this.cameraIndex = index;
    const cam = CAMERAS[index];
    this.feed.centerOn(cam.x, cam.y);
    this.camLabel.setText(cam.label);
    this.buttons.camera.setLabel(`CAM ${index + 1}`);
    if (!quiet) { this.staticUntil = this.time.now + 220; Sfx.cctvClick(); Sfx.cctvStatic(); }
  }

  // --- Marking the swap ----------------------------------------------------
  async mark() {
    if (this.done) return;
    const nearSwap = this.recording.swapAt !== null && Math.abs(this.t - this.recording.swapAt) <= MARK_WINDOW_MS;
    const visible = this.feed.worldView.contains(this.swapSpot.x + 3, this.swapSpot.y - 3);
    this.speed = 0;
    Sfx.cctvMark();

    if (nearSwap && visible) {
      this.done = true;
      // Freeze on the moment and draw a box round his hands.
      const screen = this.worldToScreen(this.swapSpot.x + 3, this.swapSpot.y + 4);
      this.highlight.setPosition(screen.x, screen.y).setVisible(true);
      this.tweens.add({ targets: this.highlight, alpha: 0.3, yoyo: true, repeat: 5, duration: 220 });
      await this.say('thought_box_swap');
      addNotebookEntry(this, 'box_swap');
      gameState.setFlag('footageMarked');
      await this.say('thought_taking_box');
      gameState.setObjective('take_box');
      // Checkpoint: the footage is marked. (Continue starts in the back room.)
      saveGame({ scene: 'CCTVScene', spawn: 'from_store' });
      this.ui.showSaving();
      this.close();
      return;
    }
    this.wrongMarks += 1;
    if (nearSwap) await this.say('footage_mark_wrong_angle');
    else await this.say(this.wrongMarks >= 3 && this.hintsGiven < 2 ? this.nextHint() : 'footage_mark_wrong');
  }

  nextHint() {
    this.hintsGiven += 1;
    return `footage_hint_${this.hintsGiven}`;
  }

  async say(id) {
    await this.ui.playDialogue(id);
  }

  async showHelpOnce() {
    if (gameState.hasExamined('footage_help')) return;
    gameState.markExamined('footage_help');
    this.speed = 0;
    await this.say(touchControls.isTouchDevice ? 'footage_help_touch' : 'footage_help');
    this.speed = 1;
  }

  worldToScreen(x, y) {
    return { x: (x - this.feed.worldView.x) * CAMERA_ZOOM, y: (y - this.feed.worldView.y) * CAMERA_ZOOM };
  }

  close() {
    if (this.closing) return;
    this.closing = true;
    this.cameras.main.fadeOut(200, 0, 0, 0);
    this.time.delayedCall(220, () => {
      const cctv = this.scene.get('CCTVScene');
      this.scene.stop();
      cctv.scene.resume();
    });
  }

  // --- Playback ------------------------------------------------------------
  update(time, delta) {
    if (!this.ui.isBusy()) {
      this.t = Phaser.Math.Clamp(this.t + delta * this.speed, 0, this.recording.duration);
      if ((this.t === this.recording.duration && this.speed > 0) || (this.t === 0 && this.speed < 0)) this.speed = 0;
      // Stuck for a long time? A gentle nudge.
      this.viewingMs += delta;
      if (!this.done && this.hintsGiven < HINT_TIMES_MS.length && this.viewingMs > HINT_TIMES_MS[this.hintsGiven]) {
        this.speed = 0;
        this.say(this.nextHint());
      }
    }
    this.showFrameAt(this.t);
    this.updateOverlay(time);
  }

  // Puts every recorded person where they were at time t.
  showFrameAt(t) {
    const frames = this.recording.frames;
    // Find the last sample at or before t (samples are every 100 ms).
    let i = Math.min(frames.length - 1, Math.max(0, Math.floor(t / 100)));
    while (i > 0 && frames[i].t > t) i -= 1;
    while (i < frames.length - 1 && frames[i + 1].t <= t) i += 1;
    const a = frames[i];
    const b = frames[Math.min(i + 1, frames.length - 1)];
    const k = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;

    const seen = new Set();
    for (const actor of a.actors) {
      seen.add(actor.id);
      const sprite = this.getActorSprite(actor);
      const next = b.actors.find((other) => other.id === actor.id) ?? actor;
      sprite.setPosition(Math.round(actor.x + (next.x - actor.x) * k), Math.round(actor.y + (next.y - actor.y) * k));
      if (actor.frame !== undefined && sprite.frame.name !== actor.frame) sprite.setFrame(actor.frame);
      sprite.setDepth(actor.depth ?? sprite.y).setVisible(true);
    }
    for (const [id, sprite] of this.actors) if (!seen.has(id)) sprite.setVisible(false);
  }

  getActorSprite(actor) {
    let sprite = this.actors.get(actor.id);
    if (!sprite) {
      sprite = this.add.sprite(actor.x, actor.y, actor.sheet, actor.frame).setOrigin(actor.originX ?? 0.5, actor.originY ?? 1);
      this.overlayCam.ignore(sprite);
      this.actors.set(actor.id, sprite);
    }
    return sprite;
  }

  updateOverlay(time) {
    // Timestamp: the footage clock plus the playback position.
    const total = CLOCK_START.h * 3600 + CLOCK_START.m * 60 + CLOCK_START.s + Math.floor(this.t / 1000);
    const pad = (n) => String(n).padStart(2, '0');
    this.clock.setText(`TUE  ${pad(Math.floor(total / 3600) % 24)}:${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`);
    const speedText = { 0: 'PAUSED', 1: 'PLAY', [FAST]: '>> x4', [-FAST]: '<< x4' }[this.speed] ?? '';
    this.speedLabel.setText(speedText);
    this.buttons.play.setLabel(this.speed === 0 ? 'PLAY' : 'PAUSE');
    this.timelineFill.width = this.timelineBack.width * (this.t / this.recording.duration);

    // The REC light blinks; the picture flickers and a faint bar rolls down it.
    this.recDot.setVisible(Math.floor(time / 500) % 2 === 0);
    this.flicker.setAlpha(Math.random() < 0.08 ? Math.random() * 0.06 : 0);
    this.rollBar.y = (time / 30) % (FEED_HEIGHT + 20) - 10;

    // Static noise for a moment after switching cameras.
    this.static.clear();
    if (this.time.now < (this.staticUntil ?? 0)) {
      this.static.fillStyle(PALETTE.black, 0.85).fillRect(0, 0, this.scale.width, FEED_HEIGHT);
      for (let n = 0; n < 500; n++) {
        this.static.fillStyle(Math.random() < 0.5 ? PALETTE.grey : PALETTE.silver, 1);
        this.static.fillRect(Math.floor(Math.random() * this.scale.width), Math.floor(Math.random() * FEED_HEIGHT), 2, 1);
      }
    }
    this.uiObjects.setDepth(DEPTH.overlay);
  }
}
