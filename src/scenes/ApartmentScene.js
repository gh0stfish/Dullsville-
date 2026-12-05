// SCENE 4: THE APARTMENT (brief sections 7, 8 and 14).
//
// Small, clean, a little lonely after the busy street. He comes in, puts the
// cereal box on the kitchen table, and the player can look around: six
// objects hint at who he used to be (each adds a note to the notebook).
// Opening the box is milestone 10.

import * as Phaser from 'phaser';
import { CAMERA_LERP, DEPTH } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { propTextureKey } from '../data/assets.js';
import { Player } from '../objects/Player.js';
import { Controls } from '../systems/Controls.js';
import { InteractionSystem } from '../systems/InteractionSystem.js';
import { gameState } from '../systems/GameState.js';
import { buildTiledMap } from '../systems/TiledMap.js';
import { openNotebook } from '../systems/Notebook.js';
import { fadeIn, fadeToScene } from '../systems/SceneTransition.js';
import { Audio } from '../systems/Audio.js';
import { openPause } from '../systems/Pause.js';
import { saveGame } from '../systems/SaveGame.js';
import { Sfx } from '../systems/Sfx.js';

const NIGHT_COLOUR = 0x0d0d26;
const NIGHT_ALPHA = 0.4;

export class ApartmentScene extends Phaser.Scene {
  constructor() {
    super('ApartmentScene');
  }

  create(data = {}) {
    gameState.currentScene = 'ApartmentScene';
    fadeIn(this);
    // After the busy street: a clock ticking, the city far away, a quiet piano.
    Audio.music('mus_apartment', { fade: 3000 });
    Audio.ambience('amb_apartment', { fade: 2000 });
    this.footstepSurface = 'wood';
    this.ui = this.scene.get('UIScene');

    this.room = buildTiledMap(this, 'apartment');
    this.addLighting();

    const start = this.room.getSpawnPoint(data.spawn ?? 'from_street');
    this.player = new Player(this, start.x, start.y);
    this.player.faceDirection('up');
    this.room.addColliders(this.player);

    this.controls = new Controls(this);
    this.controls.on('pause', () => openPause(this, this.controls));
    this.controls.on('notebook', () => openNotebook(this, this.controls));
    this.interactions = new InteractionSystem(this, this.player, this.controls);
    this.interactions.addFromMap(this.room);
    this.addCerealBox();

    this.cameras.main.startFollow(this.player, true, CAMERA_LERP, CAMERA_LERP);
    this.cameras.main.setFollowOffset(0, 16);

    this.autoWalk = null;
    if (gameState.getFlag('arrivedHome')) this.showBox();
    else this.arrive();
  }

  // ---------------------------------------------------------------------------
  // Coming home: he walks to the table and puts the box down.
  // ---------------------------------------------------------------------------

  async arrive() {
    this.controls.setEnabled(false);
    Sfx.doorClose();
    await this.wait(600);
    const spot = this.room.getSpawnPoint('stand_at_table');
    await this.walkTo(this.player.x, spot.y);
    await this.walkTo(spot.x, spot.y);
    this.player.faceDirection('up');
    await this.wait(200);
    await this.player.playInteract(450);
    this.showBox();
    Sfx.boxPickup();
    gameState.setFlag('arrivedHome');
    gameState.setObjective('open_box');
    // Checkpoint: home.
    saveGame({ scene: 'ApartmentScene', spawn: 'from_street' });
    this.ui.showSaving();
    await this.wait(400);
    await this.ui.playDialogue('thought_home_arrive');
    this.controls.setEnabled(true);
  }

  addCerealBox() {
    const spot = this.room.getSpawnPoint('box_spot');
    this.box = this.add.image(spot.x, spot.y + 11, propTextureKey('cereal_on_table'))
      .setOrigin(0, 1).setDepth(7 * 16 + 1).setVisible(false);
    // Reached from in front of the table; wins over "examine the table".
    this.interactions.add({
      x: spot.x - 6, y: spot.y + 2, width: 20, height: 14, promptY: spot.y - 2, priority: 1,
      isAvailable: () => this.box.visible,
      onInteract: () => this.openBox(),
    });
  }

  showBox() {
    this.box.setVisible(true);
  }

  // Picks up the box and opens it: the close-up (TicketScene, milestone 10).
  async openBox() {
    if (this.isTransitioning) return;
    this.controls.setEnabled(false);
    this.player.stop();
    this.player.faceDirection('up');
    if (!gameState.getFlag('openedBox')) await this.ui.playDialogue('thought_box_m9');
    Sfx.boxPickup();
    await this.player.playInteract(400);
    fadeToScene(this, 'TicketScene', {}, { quiet: true });
  }

  // Walks the player in a straight line (no diagonals) to (x, y).
  walkTo(x, y) {
    return new Promise((resolve) => { this.autoWalk = { x, y, resolve }; });
  }

  stepAutoWalk() {
    const target = this.autoWalk;
    const dx = target.x - this.player.x;
    const dy = target.y - this.player.y;
    if (Math.abs(dx) < 1.5 && Math.abs(dy) < 1.5) {
      this.player.stop();
      this.player.setPosition(target.x, target.y);
      this.autoWalk = null;
      target.resolve();
      return;
    }
    const direction = Math.abs(dy) >= 1.5 ? (dy > 0 ? 'down' : 'up') : (dx > 0 ? 'right' : 'left');
    this.player.move(direction);
  }

  // ---------------------------------------------------------------------------
  // Lighting: dim and cool, a warm lamp, the glow under the kitchen cupboards,
  // a bedside lamp, and pale moonlight from the windows.
  // ---------------------------------------------------------------------------

  addLighting() {
    addApartmentLighting(this, this.room);
  }

  wait(ms) {
    return new Promise((resolve) => this.time.delayedCall(ms, resolve));
  }

  update(time) {
    if (this.autoWalk) this.stepAutoWalk();
    else this.player.move(this.controls.getDirection());
    this.interactions.update(time);
  }
}

// The apartment's night lighting, shared with chapter 1's flashback so the
// flat always looks the same. Returns the darkness layer and the lights.
export function addApartmentLighting(scene, room) {
  const { widthInPixels: w, heightInPixels: h } = room.map;
  const night = scene.add.rectangle(0, 0, w, h, NIGHT_COLOUR, NIGHT_ALPHA).setOrigin(0).setDepth(DEPTH.overlay - 3);
  const light = scene.add.graphics().setDepth(DEPTH.overlay - 2).setBlendMode(Phaser.BlendModes.ADD);
  const pool = (name, colour, width, height, alpha) => {
    const p = room.getSpawnPoint(name);
    light.fillStyle(colour, alpha * 0.5); light.fillEllipse(p.x, p.y, width, height);
    light.fillStyle(colour, alpha * 0.5); light.fillEllipse(p.x, p.y, width * 0.55, height * 0.55);
  };
  pool('light_lamp', PALETTE.amber, 150, 80, 0.24);
  pool('light_cupboards', PALETTE.butter, 70, 22, 0.22);
  pool('light_nightstand', PALETTE.amber, 60, 34, 0.18);
  // Moonlight falling from each window onto the floor.
  light.fillStyle(PALETTE.cyan, 0.05);
  for (const left of [150, 298]) {
    light.fillPoints([{ x: left + 4, y: 50 }, { x: left + 36, y: 50 }, { x: left + 52, y: 112 }, { x: left + 18, y: 112 }], true);
  }
  return { night, light };
}
