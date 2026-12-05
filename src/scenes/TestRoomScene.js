// Test room for movement, collisions and the camera, using the draft store
// map. It is not part of the story; the main menu and debug menu open it.
// Milestone 5 turns this map into the real StoreScene.

import * as Phaser from 'phaser';
import { CAMERA_LERP, DEPTH, GAME_WIDTH } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { Player } from '../objects/Player.js';
import { MovementInput } from '../systems/MovementInput.js';
import { buildTiledMap } from '../systems/TiledMap.js';
import { fadeIn, fadeToScene } from '../systems/SceneTransition.js';
import { addText } from '../ui/text.js';

export class TestRoomScene extends Phaser.Scene {
  constructor() {
    super('TestRoomScene');
  }

  create() {
    fadeIn(this);

    const room = buildTiledMap(this, 'store');
    const start = room.getSpawnPoint('player_start');
    this.player = new Player(this, start.x, start.y);
    room.addColliders(this.player);
    this.movement = new MovementInput(this);

    // Follow the player smoothly. The offset centres the camera on his body
    // rather than his feet (his position is at his feet).
    this.cameras.main.startFollow(this.player, true, CAMERA_LERP, CAMERA_LERP);
    this.cameras.main.setFollowOffset(0, 16);

    this.showMovementHint();
    this.input.keyboard.once('keydown-ESC', () => fadeToScene(this, 'MainMenuScene'));
  }

  // "WASD / Arrow keys to move" — fades away once the player has walked.
  showMovementHint() {
    this.hint = addText(this, GAME_WIDTH / 2, 160, 'WASD / Arrow keys to move', { origin: 0.5, colour: PALETTE.cream })
      .setScrollFactor(0)    // stays put on screen while the camera moves
      .setDepth(DEPTH.overlay);
    addText(this, 4, 4, 'TEST ROOM  -  Esc: menu', { colour: PALETTE.silver })
      .setScrollFactor(0).setDepth(DEPTH.overlay).setAlpha(0.7);
  }

  update() {
    const direction = this.movement.getDirection();
    this.player.move(direction);

    if (direction && this.hint && !this.hintFading) {
      this.hintFading = true;
      this.tweens.add({ targets: this.hint, alpha: 0, duration: 600, delay: 800 });
    }
  }
}
