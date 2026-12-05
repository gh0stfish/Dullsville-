// Test room for movement, collisions, the camera, interaction and dialogue,
// using the draft store map. It is not part of the story; the main menu and
// debug menu open it. Milestone 5 turns this map into the real StoreScene.

import * as Phaser from 'phaser';
import { CAMERA_LERP, DEPTH, GAME_WIDTH } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { Player } from '../objects/Player.js';
import { NPC } from '../objects/NPC.js';
import { Controls } from '../systems/Controls.js';
import { InteractionSystem } from '../systems/InteractionSystem.js';
import { touchControls } from '../systems/TouchControls.js';
import { gameState } from '../systems/GameState.js';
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

    this.controls = new Controls(this);
    // Until the pause menu exists (milestone 11), pause goes back to the menu.
    this.controls.on('pause', () => fadeToScene(this, 'MainMenuScene'));

    this.interactions = new InteractionSystem(this, this.player, this.controls);
    this.interactions.addFromMap(room);
    this.addTestManager(room);

    // Follow the player smoothly. The offset centres the camera on his body
    // rather than his feet (his position is at his feet).
    this.cameras.main.startFollow(this.player, true, CAMERA_LERP, CAMERA_LERP);
    this.cameras.main.setFollowOffset(0, 16);

    this.showHints();
    // Try out the thought style straight away.
    this.time.delayedCall(600, () => this.interactions.say('thought_intro'));
  }

  // A manager to talk to, to test spoken dialogue, portraits and story flags.
  addTestManager(room) {
    const spot = room.getSpawnPoint('test_manager');
    const manager = new NPC(this, spot.x, spot.y, 'manager', { facing: 'down' });
    this.physics.add.collider(this.player, manager);
    this.interactions.add({
      getRect: () => manager.getInteractRect(),
      getPromptY: () => manager.y - 34,
      onInteract: async () => {
        manager.faceTowards(this.player);
        if (!gameState.getFlag('metManager')) {
          await this.interactions.say('manager_back_to_work');
          gameState.setFlag('metManager');
        } else {
          await this.interactions.say('manager_repeat');
        }
        manager.faceDirection('down');
      },
    });
  }

  showHints() {
    const moveHint = touchControls.isTouchDevice ? 'Joystick to move, E to look' : 'WASD / Arrows to move, E to look';
    const text = addText(this, GAME_WIDTH / 2, 6, moveHint, { origin: [0.5, 0], colour: PALETTE.cream });
    // A dark strip behind the text keeps it readable over the light floor.
    const backing = this.add.rectangle(GAME_WIDTH / 2, 4, Math.ceil(text.width) + 8, 13, PALETTE.plumDark, 0.85).setOrigin(0.5, 0);
    this.hint = this.add.container(0, 0, [backing, text])
      .setScrollFactor(0)    // stays put on screen while the camera moves
      .setDepth(DEPTH.overlay);
  }

  update(time) {
    const direction = this.controls.getDirection();
    this.player.move(direction);
    this.interactions.update(time);

    if (direction && this.hint && !this.hintFading) {
      this.hintFading = true;
      this.tweens.add({ targets: this.hint, alpha: 0, duration: 600, delay: 1500 });
    }
  }
}
