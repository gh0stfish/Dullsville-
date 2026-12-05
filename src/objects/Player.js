// The protagonist: the only playable character in the prologue.
//
// The player only knows how to walk and face a direction. What happens when
// he walks somewhere (dialogue, cutscenes...) is decided by the scene.

import * as Phaser from 'phaser';
import { PLAYER_SPEED } from '../config.js';
import { Audio } from '../systems/Audio.js';

// The collision box covers only the feet, so the head and body can overlap
// things "behind" him (like the top of a shelf) — normal for top-down games.
const FEET = { width: 10, height: 6, offsetX: 3, offsetY: 26 };

export class Player extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, sheetKey = 'player') {
    super(scene, x, y, sheetKey, 0);
    this.sheetKey = sheetKey;
    this.facing = 'down';

    scene.add.existing(this);
    scene.physics.add.existing(this);

    // (x, y) is where his feet touch the floor, which makes spawn points
    // and depth sorting line up with the map.
    this.setOrigin(0.5, 1);
    this.body.setSize(FEET.width, FEET.height);
    this.body.setOffset(FEET.offsetX, FEET.offsetY);
    this.setCollideWorldBounds(true);

    this.play(`${sheetKey}-idle-down`);

    // Footsteps: on every other walk frame (when a foot touches the ground).
    // The scene says what he's walking on: 'tile', 'pavement' or 'wood'.
    this.on('animationupdate', (animation, frame) => {
      if (animation.key.includes('-walk-') && frame.index % 2 === 0) Audio.footstep(scene.footstepSurface ?? 'tile');
    });
  }

  // Call every frame with a direction from Controls (or null to stop).
  move(direction) {
    const velocity = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[direction] ?? [0, 0];
    this.setVelocity(velocity[0] * PLAYER_SPEED, velocity[1] * PLAYER_SPEED);

    if (direction) {
      this.facing = direction;
      this.play(`${this.sheetKey}-walk-${direction}`, true);  // true = don't restart if already playing
    } else {
      this.play(`${this.sheetKey}-idle-${this.facing}`, true);
    }

    // Lower on screen = drawn in front. Using y as depth does this automatically.
    this.setDepth(this.y);
  }

  stop() {
    this.move(null);
  }

  faceDirection(direction) {
    this.facing = direction;
    this.play(`${this.sheetKey}-idle-${direction}`, true);
  }

  // Turns to look at someone or something at (x, y).
  faceTowards(x, y) {
    const dx = x - this.x;
    const dy = y - this.y;
    if (Math.abs(dx) > Math.abs(dy)) this.faceDirection(dx > 0 ? 'right' : 'left');
    else this.faceDirection(dy > 0 ? 'down' : 'up');
  }

  // Plays the reach / pick-up pose. Resolves when it is finished.
  playInteract(durationMs = 450) {
    this.setVelocity(0, 0);
    this.play(`${this.sheetKey}-interact-${this.facing}`);
    return new Promise((resolve) => {
      this.scene.time.delayedCall(durationMs, () => { this.faceDirection(this.facing); resolve(); });
    });
  }
}
