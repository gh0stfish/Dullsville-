// Debug mode (brief section 17). Toggle with ` (backquote) or F2.
//
// Shows FPS, the running scenes, the player's position and every story flag
// (click a flag to switch it), can draw collision boxes, and has buttons to
// jump straight to any scene.
//
// It is plain HTML laid over the game rather than Phaser text, so it stays
// sharp and readable at any zoom and never mixes with the game's own UI.

import * as Phaser from 'phaser';
import { gameState, STORY_FLAGS } from './GameState.js';
import { DEPTH } from '../config.js';

// Scenes you can jump to. Boot, Preload and the overlay scenes (UI, Pause) are left out.
const JUMP_TARGETS = [
  'MainMenuScene', 'TestRoomScene', 'StoreScene', 'CCTVScene',
  'StreetScene', 'ApartmentScene', 'TicketScene', 'TitleRevealScene', 'IntroScene',
  // Chapter 1
  'TrainExteriorScene', 'TrainInteriorScene', 'FlashbackScene', 'DreamScene', 'TownMapScene',
  'TownScene', 'MotelScene', 'MotelRoomScene', 'PoliceStationScene',
];
const REFRESH_MS = 250;

export class DebugOverlay {
  constructor(game) {
    this.game = game;
    this.visible = false;
    this.showCollisions = false;
    this.buildPanel();

    window.addEventListener('keydown', (event) => {
      if (event.code === 'Backquote' || event.code === 'F2') {
        event.preventDefault();
        this.toggle();
      }
    });
    setInterval(() => this.refresh(), REFRESH_MS);
  }

  buildPanel() {
    const panel = document.createElement('div');
    panel.id = 'debug-overlay';
    Object.assign(panel.style, {
      position: 'fixed', top: '8px', left: '8px', zIndex: 10, display: 'none',
      background: 'rgba(0,0,0,0.8)', color: '#c0cbdc', font: '12px monospace',
      padding: '8px 10px', borderRadius: '4px', maxWidth: '260px', lineHeight: '1.5',
      userSelect: 'none',
    });
    panel.innerHTML = `
      <div style="color:#feae34;font-weight:bold">DEBUG <span style="color:#8b9bb4;font-weight:normal">(\` or F2 to hide)</span></div>
      <div data-info></div>
      <label><input type="checkbox" data-collisions> Show collision boxes</label>
      <div style="margin-top:6px;color:#feae34">Story flags <span style="color:#8b9bb4">(click to toggle)</span></div>
      <div data-flags></div>
      <div style="margin-top:6px;color:#feae34">Jump to scene</div>
      <div data-jumps></div>`;
    document.body.appendChild(panel);

    this.panel = panel;
    this.infoBox = panel.querySelector('[data-info]');
    this.flagsBox = panel.querySelector('[data-flags]');

    panel.querySelector('[data-collisions]').addEventListener('change', (event) => {
      this.showCollisions = event.target.checked;
      event.target.blur();   // so Space/E keep going to the game, not the checkbox
      this.refresh();
    });

    const jumps = panel.querySelector('[data-jumps]');
    for (const key of JUMP_TARGETS) {
      const button = document.createElement('button');
      button.textContent = key.replace('Scene', '');
      Object.assign(button.style, { margin: '2px', font: '11px monospace', cursor: 'pointer' });
      button.addEventListener('click', () => { button.blur(); this.jumpTo(key); });
      jumps.appendChild(button);
    }

    this.flagsBox.addEventListener('click', (event) => {
      const name = event.target.dataset.flag;
      if (name) gameState.setFlag(name, !gameState.getFlag(name));
      this.refresh();
    });
  }

  toggle() {
    this.visible = !this.visible;
    this.panel.style.display = this.visible ? 'block' : 'none';
    this.refresh();
  }

  // Stops every running scene (except the always-on UI scene) and starts the chosen one.
  jumpTo(key) {
    for (const scene of this.game.scene.getScenes(true)) {
      if (scene.scene.key !== 'UIScene') scene.scene.stop();
    }
    this.game.scene.start(key);
  }

  refresh() {
    const activeScenes = this.game.scene.getScenes(true);
    // Collision drawing follows the checkbox even when the panel is hidden.
    activeScenes.forEach((scene) => this.applyCollisionDebug(scene));
    if (!this.visible) return;

    const player = activeScenes.map((s) => s.player).find(Boolean);
    this.infoBox.innerHTML = [
      `FPS: ${Math.round(this.game.loop.actualFps)}`,
      `Scenes: ${activeScenes.map((s) => s.scene.key.replace('Scene', '')).join(', ') || '-'}`,
      `Timeline: ${gameState.timeline}`,
      player ? `Player: ${Math.round(player.x)}, ${Math.round(player.y)} facing ${player.facing}` : 'Player: -',
    ].join('<br>');

    this.flagsBox.innerHTML = STORY_FLAGS.map((name) => {
      const on = gameState.getFlag(name);
      return `<div data-flag="${name}" style="cursor:pointer;color:${on ? '#63c74d' : '#5a6988'}">${on ? '■' : '□'} ${name}</div>`;
    }).join('');
  }

  // Draws (or hides) physics bodies and solid map tiles in one scene.
  applyCollisionDebug(scene) {
    const world = scene.physics && scene.physics.world;
    if (!world) return;

    if (this.showCollisions) {
      if (!world.debugGraphic) world.createDebugGraphic();
      world.drawDebug = true;
    } else if (world.debugGraphic) {
      world.drawDebug = false;
      world.debugGraphic.clear();
    }

    // Solid tiles are not physics bodies, so they are drawn separately.
    const tileGraphicsAlive = scene.tileDebugGraphics && scene.tileDebugGraphics.scene;
    if (this.showCollisions && !tileGraphicsAlive && scene.collisionLayers) {
      const graphics = scene.add.graphics().setDepth(DEPTH.overlay - 1);
      scene.collisionLayers.forEach((layer) => layer.renderDebug(graphics, {
        tileColor: null,   // don't shade tiles that aren't solid
        collidingTileColor: new Phaser.Display.Color(228, 59, 68, 90),
        faceColor: new Phaser.Display.Color(254, 231, 97, 200),
      }));
      scene.tileDebugGraphics = graphics;
    } else if (!this.showCollisions && tileGraphicsAlive) {
      scene.tileDebugGraphics.destroy();
      scene.tileDebugGraphics = null;
    }
  }
}
