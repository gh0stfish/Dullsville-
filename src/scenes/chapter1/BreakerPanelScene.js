// The motel's breaker panel, close up (chapter 1, sequence 2, scene 3).
//
// Eight labelled breakers. Every one is on except ROOM 3. Flipping ROOM 3 on:
//   - while the loose wire in Room 3's junction box isn't fixed, it sparks
//     and trips straight back off ("tripped");
//   - once the wire is fixed, it stays on and the room has power ("restored").
// The others are best left alone.
//
//   const result = await openBreakerPanel(scene, controls);   // 'tripped' | 'restored' | null
//
// Keys: arrows choose, E / Space / Enter flips, Esc closes.
// Touch: tap a breaker to flip it, tap outside the panel to close.

import * as Phaser from 'phaser';
import { GAME_HEIGHT } from '../../config.js';
import { PALETTE } from '../../data/palette.js';
import { gameState } from '../../systems/GameState.js';
import { touchControls } from '../../systems/TouchControls.js';
import { Sfx } from '../../systems/Sfx.js';
import { addText } from '../../ui/text.js';

const BREAKERS = ['LOBBY', 'OFFICE', 'SIGN', 'ICE MACHINE', 'ROOMS 1-2', 'ROOM 3', 'ROOMS 4-5', 'ROOMS 6-7'];
const FAULTY = 'ROOM 3';
const COLUMNS = 2;
const PANEL = { w: 182, h: 136 };
const SLOT = { w: 82, h: 22 };

// Opens the panel over `scene` (which waits, paused) and resolves with what
// happened when it closes.
export function openBreakerPanel(scene, controls) {
  return new Promise((resolve) => {
    const ui = scene.scene.get('UIScene');
    if (ui.isBusy() || scene.isTransitioning || scene.scene.isPaused()) { resolve(null); return; }
    const wasEnabled = controls.enabled;
    controls.setEnabled(false);
    let result = null;
    scene.events.once('resume', () => {
      touchControls.setMode('gameplay');
      controls.setEnabled(wasEnabled);
      resolve(result);
    });
    scene.scene.launch('BreakerPanelScene', { from: scene.sys.settings.key, onResult: (r) => { result = r; } });
    scene.scene.pause();
  });
}

export class BreakerPanelScene extends Phaser.Scene {
  constructor() {
    super('BreakerPanelScene');
  }

  create(data = {}) {
    this.from = data.from;
    this.onResult = data.onResult ?? (() => {});
    // (Phaser reuses this scene object: reset everything.)
    this.closing = false;
    this.busy = false;
    this.selected = BREAKERS.indexOf(FAULTY);
    this.on = Object.fromEntries(BREAKERS.map((name) => [name, name !== FAULTY || gameState.getFlag('powerRestored')]));
    touchControls.setMode('menu');

    this.build();
    const keys = this.input.keyboard;
    keys.on('keydown-ESC', () => this.close());
    keys.on('keydown-M', () => this.close());
    for (const key of ['E', 'SPACE', 'ENTER']) keys.on(`keydown-${key}`, () => this.flip(this.selected));
    keys.on('keydown-LEFT', () => this.move(-1));
    keys.on('keydown-A', () => this.move(-1));
    keys.on('keydown-RIGHT', () => this.move(1));
    keys.on('keydown-D', () => this.move(1));
    keys.on('keydown-UP', () => this.move(-COLUMNS));
    keys.on('keydown-W', () => this.move(-COLUMNS));
    keys.on('keydown-DOWN', () => this.move(COLUMNS));
    keys.on('keydown-S', () => this.move(COLUMNS));

    Sfx.door();
    this.root.setAlpha(0);
    this.tweens.add({ targets: this.root, alpha: 1, duration: 180 });
  }

  build() {
    const sw = this.scale.width;
    const x0 = Math.round((sw - PANEL.w) / 2), y0 = Math.round((GAME_HEIGHT - PANEL.h) / 2) - 6;
    this.root = this.add.container(0, 0);
    this.root.add(this.add.rectangle(0, 0, sw, GAME_HEIGHT, PALETTE.black, 0.7).setOrigin(0)
      .setInteractive().on('pointerdown', () => this.close()));
    // The grey steel box, its door open.
    this.root.add(this.add.rectangle(x0 + 3, y0 + 3, PANEL.w, PANEL.h, PALETTE.black, 0.5).setOrigin(0));
    this.root.add(this.add.rectangle(x0, y0, PANEL.w, PANEL.h, PALETTE.grey).setOrigin(0).setStrokeStyle(1, PALETTE.greyDark).setInteractive());
    this.root.add(this.add.rectangle(x0 + 4, y0 + 4, PANEL.w - 8, PANEL.h - 8, PALETTE.greyDark).setOrigin(0));
    this.root.add(addText(this, x0 + PANEL.w / 2, y0 + 7, 'MAIN PANEL', { origin: [0.5, 0], colour: PALETTE.silver }));

    this.slots = BREAKERS.map((name, i) => {
      const col = i % COLUMNS, row = Math.floor(i / COLUMNS);
      const sx = x0 + 8 + col * (SLOT.w + 2), sy = y0 + 20 + row * (SLOT.h + 3);
      const slot = this.add.container(sx, sy);
      const frame = this.add.rectangle(0, 0, SLOT.w, SLOT.h, PALETTE.slate).setOrigin(0).setStrokeStyle(1, PALETTE.black);
      // The switch: a slot with a lever that sits up (on) or down (off).
      const track = this.add.rectangle(5, 3, 9, 16, PALETTE.black).setOrigin(0);
      const lever = this.add.rectangle(6, 0, 7, 7, PALETTE.cream).setOrigin(0).setStrokeStyle(1, PALETTE.silver);
      const led = this.add.rectangle(16, 4, 3, 3, PALETTE.green).setOrigin(0);
      const label = addText(this, 22, 7, name, { colour: PALETTE.cream });
      slot.add([frame, track, lever, led, label]);
      frame.setInteractive().on('pointerdown', () => { this.select(i); this.flip(i); });
      this.root.add(slot);
      return { slot, frame, lever, led };
    });
    this.selector = this.add.rectangle(0, 0, SLOT.w + 2, SLOT.h + 2).setOrigin(0).setStrokeStyle(1, PALETTE.butter);
    this.root.add(this.selector);
    this.message = addText(this, x0 + PANEL.w / 2, y0 + PANEL.h - 12, '', { origin: [0.5, 0], colour: PALETTE.butter });
    this.root.add(this.message);
    const hint = touchControls.isTouchDevice ? 'Tap a switch to flip it. Tap outside to close.' : 'Arrows: choose   E: flip   Esc: close';
    this.root.add(addText(this, Math.round(sw / 2), y0 + PANEL.h + 4, hint, { origin: [0.5, 0], colour: PALETTE.grey }));
    this.slots.forEach((_, i) => this.drawSwitch(i));
    this.select(this.selected);
  }

  drawSwitch(i) {
    const on = this.on[BREAKERS[i]];
    const { lever, led } = this.slots[i];
    lever.setY(on ? 3 : 12);
    led.setFillStyle(on ? PALETTE.green : PALETTE.red);
  }

  select(i) {
    this.selected = i;
    const { slot } = this.slots[i];
    this.selector.setPosition(slot.x - 1, slot.y - 1);
  }

  move(step) {
    if (this.busy || this.closing) return;
    const next = this.selected + step;
    if (next < 0 || next >= BREAKERS.length) return;
    // (Left/right stays on the same row.)
    if (Math.abs(step) === 1 && Math.floor(next / COLUMNS) !== Math.floor(this.selected / COLUMNS)) return;
    Sfx.uiMove();
    this.select(next);
  }

  async flip(i) {
    if (this.busy || this.closing) return;
    const name = BREAKERS[i];
    if (name !== FAULTY) {
      // Leave the rest alone.
      Sfx.uiToggle();
      this.tweens.add({ targets: this.slots[i].slot, x: this.slots[i].slot.x + 1, duration: 40, yoyo: true, repeat: 2 });
      this.message.setText('Better leave that one on.');
      return;
    }
    if (this.on[name]) { this.message.setText('Room 3 has power.'); return; }
    this.busy = true;
    this.message.setText('');
    this.on[name] = true;
    Sfx.breaker();
    this.drawSwitch(i);
    await this.wait(450);
    if (!gameState.getFlag('wireFixed')) {
      // It sparks and trips straight back off.
      Sfx.spark();
      this.sparkAt(this.slots[i].slot);
      this.cameras.main.shake(180, 0.006);
      await this.wait(120);
      this.on[name] = false;
      this.drawSwitch(i);
      Sfx.breaker();
      this.onResult('tripped');
      await this.wait(800);
    } else {
      this.onResult('restored');
      await this.wait(900);
    }
    this.busy = false;
    this.close();
  }

  // A little burst of sparks off the switch.
  sparkAt(slot) {
    const cx = slot.x + 10, cy = slot.y + 8;
    for (let k = 0; k < 9; k++) {
      const angle = Math.random() * Math.PI * 2, dist = 6 + Math.random() * 12;
      const p = this.add.rectangle(cx, cy, 2, 2, k % 2 ? PALETTE.butter : PALETTE.cream);
      this.root.add(p);
      this.tweens.add({ targets: p, x: cx + Math.cos(angle) * dist, y: cy + Math.sin(angle) * dist, alpha: 0, duration: 260 + Math.random() * 200, onComplete: () => p.destroy() });
    }
    const flash = this.add.rectangle(0, 0, this.scale.width, GAME_HEIGHT, PALETTE.cream, 0.5).setOrigin(0);
    this.root.add(flash);
    this.tweens.add({ targets: flash, alpha: 0, duration: 200, onComplete: () => flash.destroy() });
  }

  wait(ms) {
    return new Promise((resolve) => this.time.delayedCall(ms, resolve));
  }

  close() {
    if (this.closing || this.busy) return;
    this.closing = true;
    Sfx.doorClose();
    this.tweens.add({
      targets: this.root, alpha: 0, duration: 160,
      onComplete: () => {
        this.scene.stop();
        if (this.from) this.scene.resume(this.from);
      },
    });
  }
}
