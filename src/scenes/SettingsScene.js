// Settings (brief section 15): music and sound volume (separate, as section 12
// asks), text speed, the objective text, the navigation marker, and fullscreen.
//
// Opened over the main menu or the pause menu; that scene waits underneath.
// Every change is saved straight away (Settings.js), separately from the
// story save, so it's kept even after starting a new game.

import * as Phaser from 'phaser';
import { PALETTE } from '../data/palette.js';
import { addText } from '../ui/text.js';
import { MenuList } from '../ui/MenuList.js';
import { settings, saveSettings } from '../systems/Settings.js';
import { touchControls } from '../systems/TouchControls.js';
import { Sfx } from '../systems/Sfx.js';

const PANEL = { width: 210, height: 164 };
const SPEEDS = ['slow', 'normal', 'instant'];
const percent = (v) => `${Math.round(v * 100)}%`;

export class SettingsScene extends Phaser.Scene {
  constructor() {
    super('SettingsScene');
  }

  create(data = {}) {
    this.from = data.from;
    this.leaving = false;
    touchControls.setMode('menu');
    this.scene.bringToTop();

    const w = this.scale.width, h = this.scale.height;
    const cx = Math.round(w / 2), top = Math.round((h - PANEL.height) / 2);
    const left = cx - PANEL.width / 2;
    this.add.rectangle(0, 0, w, h, PALETTE.black, 0.65).setOrigin(0);
    this.add.rectangle(cx, top, PANEL.width, PANEL.height, PALETTE.plumDark).setOrigin(0.5, 0).setStrokeStyle(1, PALETTE.slate);
    addText(this, cx, top + 8, 'SETTINGS', { origin: [0.5, 0], colour: PALETTE.amber });

    // "Label      < value >" rows. Left/right (or tapping either half) changes the value.
    const row = (name, value) => ({ label: name, value });
    const volume = (key, preview) => ({
      ...row(key === 'musicVolume' ? 'Music' : 'Sounds', () => percent(settings[key])),
      onLeft: () => this.change(key, Math.max(0, Math.round((settings[key] - 0.1) * 10) / 10), preview),
      onRight: () => this.change(key, Math.min(1, Math.round((settings[key] + 0.1) * 10) / 10), preview),
    });
    const cycle = (list, key) => (step) => this.change(key, list[(list.indexOf(settings[key]) + step + list.length) % list.length]);
    const speed = cycle(SPEEDS, 'textSpeed');
    const items = [
      volume('musicVolume'),
      volume('sfxVolume', () => Sfx.interact()),
      { ...row('Text speed', () => settings.textSpeed), onLeft: () => speed(-1), onRight: () => speed(1) },
      { ...row('Objective', () => (settings.showObjective ? 'on' : 'off')), onLeft: () => this.change('showObjective', !settings.showObjective), onRight: () => this.change('showObjective', !settings.showObjective) },
      { ...row('Marker', () => (settings.showMarker ? 'on' : 'off')), onLeft: () => this.change('showMarker', !settings.showMarker), onRight: () => this.change('showMarker', !settings.showMarker) },
    ];
    // Fullscreen, where the browser allows it (iPhones don't, for web pages).
    if (this.scale.fullscreen.available && !touchControls.isTouchDevice) {   // phones go fullscreen on the first tap anyway
      const toggle = () => { this.scale.isFullscreen ? this.scale.stopFullscreen() : this.scale.startFullscreen(); this.time.delayedCall(250, () => this.menu.refresh()); };
      items.push({ ...row('Fullscreen', () => (this.scale.isFullscreen ? 'on' : 'off')), onLeft: toggle, onRight: toggle });
    }
    items.push({ label: 'Back', onChoose: () => this.back() });

    this.menu = new MenuList(this, { x: left + 10, y: top + 32, spacing: 15, items, align: 'left', width: PANEL.width - 20 });
    const hint = touchControls.isTouchDevice ? 'Tap the left or right of a setting' : 'Left / Right to change, Esc: back';
    addText(this, cx, top + PANEL.height - 13, hint, { origin: [0.5, 0], colour: PALETTE.grey });

    this.input.keyboard.on('keydown-ESC', () => this.back());
    const onTouchPause = () => this.back();
    touchControls.on('pause', onTouchPause);
    this.events.once('shutdown', () => touchControls.off('pause', onTouchPause));
  }

  change(key, value, preview) {
    settings[key] = value;
    saveSettings();
    preview?.();
  }

  back() {
    if (this.leaving) return;
    this.leaving = true;
    Sfx.uiBack();
    this.scene.stop();
    if (this.from) this.scene.resume(this.from);
  }
}
