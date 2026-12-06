// A vertical list of menu items, used by the main menu, pause menu and
// settings so they all look and behave the same.
//
//   Keyboard: Up/Down (or W/S) to move, Enter/E/Space to choose,
//             Left/Right (or A/D) to change a setting.
//   Mouse:    hover to select, click to choose. Touch: tap.
//
// Each item: { label, value, onChoose, onLeft, onRight, colour }
// `value` (a function) is shown at the right end of the row as "< value >".
// `label` can be a function, for things that change (e.g. "Music  < 70% >").

import * as Phaser from 'phaser';
import { PALETTE } from '../data/palette.js';
import { addText } from './text.js';
import { Sfx } from '../systems/Sfx.js';

export class MenuList {
  constructor(scene, { x, y, spacing = 14, items, depth = 10, align = 'center', width = 0 }) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.spacing = spacing;
    this.depth = depth;
    this.align = align;          // 'center', or 'left' (cursor at x, text after it)
    this.width = width;          // for left-aligned lists: clicking anywhere on the row picks it
    this.selected = 0;
    this.enabled = true;
    this.texts = [];
    this.cursor = addText(scene, 0, 0, '>', { origin: 0.5, colour: PALETTE.amber }).setDepth(depth);
    this.setItems(items);

    const keyboard = scene.input.keyboard;
    this.keyHandlers = [];   // (kept, so destroy() can take them off again)
    const on = (keys, fn) => keys.forEach((k) => {
      const handler = () => { if (this.enabled && !this.destroyed) fn(); };
      keyboard.on(`keydown-${k}`, handler);
      this.keyHandlers.push([`keydown-${k}`, handler]);
    });
    on(['UP', 'W'], () => this.move(-1));
    on(['DOWN', 'S'], () => this.move(1));
    on(['ENTER', 'E', 'SPACE'], () => this.choose());
    on(['LEFT', 'A'], () => this.side('onLeft'));
    on(['RIGHT', 'D'], () => this.side('onRight'));
  }

  setItems(items) {
    this.texts.forEach((t) => { t.hit.destroy(); t.valueText?.destroy(); t.destroy(); });
    this.items = items;
    this.texts = items.map((item, i) => {
      const y = this.y + i * this.spacing;
      const text = this.align === 'left'
        ? addText(this.scene, this.x + 10, y, '', { origin: [0, 0.5] })
        : addText(this.scene, this.x, y, '', { origin: 0.5 });
      text.setDepth(this.depth);
      if (item.value) text.valueText = addText(this.scene, this.x + this.width - 4, y, '', { origin: [1, 0.5] }).setDepth(this.depth);
      // A generous invisible hit area, so the item is easy to tap.
      const hitWidth = this.width || 140;
      const hit = this.scene.add.rectangle(this.align === 'left' ? this.x : this.x - hitWidth / 2, y - 6, hitWidth, 12, 0x000000, 0.001)
        .setOrigin(0).setDepth(this.depth).setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => { if (this.enabled && this.selected !== i) this.select(i, true); });
      hit.on('pointerup', (pointer) => {
        if (!this.enabled) return;
        this.select(i);
        // On a setting, tapping its left or right half turns it down or up.
        if (item.onLeft && item.onRight) this.side(pointer.worldX < hit.x + hitWidth * 0.55 ? 'onLeft' : 'onRight');
        else this.choose();
      });
      text.hit = hit;
      return text;
    });
    this.select(Math.min(this.selected, items.length - 1));
  }

  refresh() {
    this.items.forEach((item, i) => {
      const label = typeof item.label === 'function' ? item.label() : item.label;
      this.texts[i].setText(label);
      this.texts[i].setTint(i === this.selected ? (item.colour ?? PALETTE.cream) : PALETTE.grey);
      const valueText = this.texts[i].valueText;
      if (valueText) valueText.setText(`<  ${item.value()}  >`).setTint(i === this.selected ? PALETTE.butter : PALETTE.grey);
    });
    const current = this.texts[this.selected];
    if (!current) return;
    const left = this.align === 'left' ? this.x + 4 : current.x - current.width / 2 - 8;
    this.cursor.setPosition(left, current.y);
  }

  select(index, playSound = false) {
    if (!this.items.length) return;
    const next = Phaser.Math.Wrap(index, 0, this.items.length);
    if (playSound && next !== this.selected) Sfx.uiMove();
    this.selected = next;
    this.refresh();
  }

  move(step) { this.select(this.selected + step, true); }

  choose() {
    const item = this.items[this.selected];
    if (!item) return;
    if (item.onChoose) { Sfx.uiSelect(); item.onChoose(); }
    else if (item.onRight) this.side('onRight');
    if (!this.destroyed) this.refresh();   // (choosing may have replaced this menu)
  }

  side(which) {
    const item = this.items[this.selected];
    if (!item?.[which]) return;
    item[which]();
    Sfx.uiToggle();
    if (!this.destroyed) this.refresh();
  }

  setVisible(visible) {
    this.texts.forEach((t) => { t.setVisible(visible); t.hit.setVisible(visible); t.valueText?.setVisible(visible); });
    this.cursor.setVisible(visible);
  }

  // Removes the menu (and its keys), e.g. to put a different one in its place.
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.keyHandlers.forEach(([event, handler]) => this.scene.input.keyboard?.off(event, handler));
    this.texts.forEach((t) => { t.hit.destroy(); t.valueText?.destroy(); t.destroy(); });
    this.cursor.destroy();
  }
}
