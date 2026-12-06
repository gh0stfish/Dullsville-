// The paper map of Dullsville, unfolded over the game (chapter 1 onwards).
//
// The picture is drawn from the town map itself (tools/art/townPaperMap.mjs);
// this scene writes the place names on it (src/data/townMap.js), marks where
// Todd is standing ("you are here", a blinking red dot) and circles where the
// current objective sends him, like a pencil ring. Other people the game
// wants him to find (the officer on his tour) get a marker of their own
// (`markers`), with a line in the key.
//
// Opened through openTownMap() in src/systems/TownMap.js; the game waits
// underneath. The first time (firstLook), Todd works out where to go first.

import * as Phaser from 'phaser';
import { GAME_HEIGHT } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { TOWN_LANDMARKS, OBJECTIVE_DESTINATIONS, toPaper } from '../data/townMap.js';
import { gameState } from '../systems/GameState.js';
import { touchControls } from '../systems/TouchControls.js';
import { Sfx } from '../systems/Sfx.js';
import { addText } from '../ui/text.js';

const PAPER_TOP = 4;
const PAPER_COLOUR = 0xf1ebd0;     // the paper's own colour (behind the place names)
const INK = PALETTE.slate;
const PENCIL = PALETTE.red;

export class TownMapScene extends Phaser.Scene {
  constructor() {
    super('TownMapScene');
  }

  create(data = {}) {
    this.from = data.from;
    this.you = data.you;
    this.markers = data.markers ?? [];   // [{ x, y, label }] in town map pixels
    // (Phaser reuses this scene object: reset everything.)
    this.closing = false;
    this.locked = !!data.firstLook;     // can't fold it away until he's had his thought
    touchControls.setMode('menu');
    this.ui = this.scene.get('UIScene');
    this.places = this.readPlaces();

    this.root = this.add.container(0, 0);
    this.build();
    this.scale.on('resize', this.build, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.build, this));

    for (const key of ['M', 'ESC', 'E', 'SPACE', 'ENTER']) this.input.keyboard.on(`keydown-${key}`, () => this.close());

    // Unfolding: it opens out from the middle.
    Sfx.paper();
    this.root.setAlpha(0).setScale(1, 0.6).setY(GAME_HEIGHT * 0.2);
    this.tweens.add({ targets: this.root, alpha: 1, scaleY: 1, y: 0, duration: 260, ease: 'Back.easeOut' });

    if (data.firstLook) this.firstLook();
  }

  // The named places, from the town map's "place_<id>" points.
  readPlaces() {
    const town = this.cache.tilemap.get('town')?.data;
    const points = town?.layers.find((l) => l.name === 'spawn_points')?.objects ?? [];
    const places = {};
    for (const p of points) if (p.name.startsWith('place_')) places[p.name.slice(6)] = toPaper(p.x, p.y);
    return places;
  }

  // Draws everything for the current screen width.
  build() {
    this.root.removeAll(true);
    const add = (obj) => { this.root.add(obj); return obj; };
    const screenWidth = this.scale.width;
    const paper = this.textures.get('town_map_paper').getSourceImage();
    const x0 = Math.round((screenWidth - paper.width) / 2);
    const y0 = PAPER_TOP;
    this.origin = { x: x0, y: y0 };

    // Dim the game; a tap outside the paper folds it away.
    add(this.add.rectangle(0, 0, screenWidth, GAME_HEIGHT, PALETTE.black, 0.72).setOrigin(0))
      .setInteractive().on('pointerdown', () => this.close());
    // A shadow under the paper, then the paper (taps on it don't close it).
    add(this.add.rectangle(x0 + 3, y0 + 3, paper.width, paper.height, PALETTE.black, 0.45).setOrigin(0));
    add(this.add.image(x0, y0, 'town_map_paper').setOrigin(0).setInteractive());

    // Place names, in ink on a scrap of the paper's colour so they stay readable.
    for (const place of TOWN_LANDMARKS) {
      const at = this.places[place.id];
      if (!at) continue;
      const label = addText(this, 0, 0, place.label, { colour: INK });
      const w = Math.ceil(label.width), h = 7;
      const gap = 5;
      let lx = x0 + at.x - w / 2, ly = y0 + at.y - h / 2;
      if (place.side === 'above') ly = y0 + at.y - gap - h;
      if (place.side === 'below') ly = y0 + at.y + gap;
      if (place.side === 'left') lx = x0 + at.x - gap - w;
      if (place.side === 'right') lx = x0 + at.x + gap;
      lx = Math.round(lx); ly = Math.round(ly);
      add(this.add.rectangle(lx - 1, ly - 1, w + 2, h + 2, PAPER_COLOUR, 0.85).setOrigin(0));
      label.setPosition(lx, ly - 1);
      add(label);
    }

    // Where the current objective sends him: a pencil ring.
    this.ring = add(this.add.graphics());
    this.ringProgress = this.ringProgress ?? 1;
    this.drawRing();

    // You are here: a blinking red dot, and a key for it (bottom left).
    if (this.you) {
      const p = toPaper(this.you.x, this.you.y);
      const pulse = add(this.add.circle(x0 + p.x, y0 + p.y, 3).setStrokeStyle(1, PENCIL).setFillStyle());
      this.tweens.add({ targets: pulse, scale: 2.2, alpha: 0, duration: 1100, repeat: -1 });
      add(this.add.rectangle(Math.round(x0 + p.x) - 1, Math.round(y0 + p.y) - 1, 3, 3, PENCIL).setOrigin(0));
      const key = addText(this, 0, 0, 'You are here', { colour: INK });
      const kx = x0 + 13, ky = y0 + paper.height - 25;
      add(this.add.rectangle(kx, ky, Math.ceil(key.width) + 15, 11, PAPER_COLOUR).setOrigin(0).setStrokeStyle(1, INK));
      add(this.add.rectangle(kx + 4, ky + 4, 3, 3, PENCIL).setOrigin(0));
      add(key.setPosition(kx + 10, ky + 1));
    }

    // Someone to find (e.g. the officer showing him round): a blue pin with a
    // white ring, gently bobbing, and a line in the key above "You are here".
    this.markers.forEach((marker, i) => {
      const p = toPaper(marker.x, marker.y);
      const mx = Math.round(x0 + p.x), my = Math.round(y0 + p.y);
      const pin = add(this.add.container(mx, my));
      pin.add(this.add.rectangle(0, -3, 1, 3, INK).setOrigin(0.5, 0));
      pin.add(this.add.circle(0, -5, 3, PALETTE.blue).setStrokeStyle(1, PALETTE.cream));
      this.tweens.add({ targets: pin, y: my - 2, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const key = addText(this, 0, 0, marker.label, { colour: INK });
      const kx = x0 + 13, ky = y0 + paper.height - 25 - (this.you ? 13 : 0) - i * 13;
      add(this.add.rectangle(kx, ky, Math.ceil(key.width) + 15, 11, PAPER_COLOUR).setOrigin(0).setStrokeStyle(1, INK));
      add(this.add.circle(kx + 5, ky + 5, 2.5, PALETTE.blue).setStrokeStyle(1, PALETTE.cream));
      add(key.setPosition(kx + 10, ky + 1));
    });

    // How to fold it away.
    const hint = touchControls.isTouchDevice ? 'Tap outside the map to close' : 'M / Esc: close';
    add(addText(this, Math.round(screenWidth / 2), y0 + paper.height + 2, hint, { origin: [0.5, 0], colour: PALETTE.grey }));
  }

  // The place the current objective sends him to (an id), if any.
  destination() {
    return OBJECTIVE_DESTINATIONS[gameState.objective] ?? null;
  }

  // The pencil ring round the destination, drawn as far as ringProgress (0-1).
  drawRing() {
    this.ring.clear();
    const id = this.destination();
    const at = id && this.places[id];
    if (!at) return;
    const cx = this.origin.x + at.x, cy = this.origin.y + at.y;
    const end = -Math.PI / 2 + Math.PI * 2 * this.ringProgress * 1.08;   // a little overlap, like a real pencil ring
    this.ring.lineStyle(1, PENCIL, 1);
    this.ring.beginPath();
    for (let a = -Math.PI / 2, first = true; a <= end; a += 0.08, first = false) {
      const x = cx + Math.cos(a) * 11, y = cy + Math.sin(a) * 7.5 + (a > Math.PI ? 1 : 0);
      if (first) this.ring.moveTo(x, y); else this.ring.lineTo(x, y);
    }
    this.ring.strokePath();
  }

  // The first look at the map: he finds where he is, and where to go first.
  async firstLook() {
    await this.wait(900);
    await this.ui.playDialogue('ch1_map_motel');
    // He decides: the motel. A pencil ring goes round it on the map.
    gameState.setObjective('ch1_go_to_motel');
    this.ringProgress = 0;
    this.build();
    Sfx.pageTurn();
    await new Promise((resolve) => this.tweens.add({
      targets: this, ringProgress: 1, duration: 700, ease: 'Sine.easeInOut',
      onUpdate: () => this.drawRing(), onComplete: resolve,
    }));
    await this.wait(300);
    this.locked = false;
  }

  wait(ms) {
    return new Promise((resolve) => this.time.delayedCall(ms, resolve));
  }

  close() {
    // Not while Todd is still thinking (the same key moves his thought on).
    if (this.closing || this.locked || this.ui.isBusy() || this.ui.justClosedDialogue(300)) return;
    this.closing = true;
    Sfx.paper();
    this.tweens.add({
      targets: this.root, alpha: 0, scaleY: 0.6, y: GAME_HEIGHT * 0.2, duration: 160,
      onComplete: () => {
        this.scene.stop();
        if (this.from) this.scene.resume(this.from);
      },
    });
  }
}
