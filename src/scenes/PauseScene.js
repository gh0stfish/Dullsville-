// Pause menu (brief section 15): Resume, Settings, Quit to Main Menu, and
// (once it's been introduced, chapter 1 sequence 3) Detective Standing.
// Opened over a gameplay scene by openPause() in src/systems/Pause.js; the
// game waits, frozen, underneath.

import * as Phaser from 'phaser';
import { PALETTE } from '../data/palette.js';
import { addText } from '../ui/text.js';
import { MenuList } from '../ui/MenuList.js';
import { touchControls } from '../systems/TouchControls.js';
import { Sfx } from '../systems/Sfx.js';
import { describeSave, hasSave } from '../systems/SaveGame.js';
import { gameState } from '../systems/GameState.js';
import { openPulseInspector } from './PulseInspectorScene.js';

const PANEL = { width: 150, height: 92 };

export class PauseScene extends Phaser.Scene {
  constructor() {
    super('PauseScene');
  }

  create(data = {}) {
    this.from = data.from;
    this.leaving = false;                // (Phaser reuses this scene object: reset every time)
    touchControls.setMode('menu');
    this.scene.bringToTop();

    const items = [
      { label: 'Resume', onChoose: () => this.resume() },
      { label: 'Settings', onChoose: () => this.openSettings() },
      { label: 'Quit to Main Menu', onChoose: () => this.quit() },
    ];
    if (gameState.getFlag('standingIntroduced')) items.splice(1, 0, { label: 'Detective Standing', onChoose: () => this.openStanding() });
    // The PULSE testing tools (see README, "PULSE testing ground").
    items.splice(items.length - 1, 0, { label: 'PULSE inspector', onChoose: () => { this.menu.enabled = false; openPulseInspector(this); } });
    const panelHeight = PANEL.height + (items.length - 3) * 15;   // taller for the extra item

    const w = this.scale.width, h = this.scale.height;
    const cx = Math.round(w / 2), top = Math.round((h - panelHeight) / 2);
    this.add.rectangle(0, 0, w, h, PALETTE.black, 0.6).setOrigin(0);
    this.add.rectangle(cx, top, PANEL.width, panelHeight, PALETTE.plumDark).setOrigin(0.5, 0).setStrokeStyle(1, PALETTE.slate);
    addText(this, cx, top + 8, 'PAUSED', { origin: [0.5, 0], colour: PALETTE.amber });

    this.menu = new MenuList(this, { x: cx, y: top + 32, spacing: 15, items });
    // Remind the player what's kept: progress saves at checkpoints.
    const note = hasSave() ? `Last saved: ${describeSave()}` : 'Not saved yet';
    addText(this, cx, top + panelHeight - 14, note, { origin: [0.5, 0], colour: PALETTE.grey });

    this.input.keyboard.on('keydown-ESC', () => this.resume());
    this.input.keyboard.on('keydown-P', () => this.resume());
    const onTouchPause = () => this.resume();
    touchControls.on('pause', onTouchPause);
    this.events.once('shutdown', () => touchControls.off('pause', onTouchPause));
    // Back from the settings screen.
    this.events.on('resume', () => { touchControls.setMode('menu'); this.menu.enabled = true; });
    Sfx.uiSelect();
  }

  resume() {
    if (this.leaving || !this.menu.enabled) return;
    this.leaving = true;
    Sfx.uiBack();
    this.scene.stop();
    this.scene.resume(this.from);
  }

  openSettings() {
    this.menu.enabled = false;
    this.scene.launch('SettingsScene', { from: 'PauseScene' });
    this.scene.pause();
  }

  // The profile, over the pause menu (it comes back here when closed).
  openStanding() {
    this.menu.enabled = false;
    this.scene.launch('StandingScene', { from: 'PauseScene' });
    this.scene.pause();
  }

  quit() {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.get('UIScene').reset();
      this.scene.stop(this.from);
      this.scene.start('MainMenuScene');
    });
  }
}
