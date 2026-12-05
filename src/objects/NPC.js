// A non-player character. For now NPCs stand in place, face whoever talks
// to them and block the way; walking along paths comes in milestones 5 and 8.

import * as Phaser from 'phaser';

// Same feet-only collision box as the player.
const FEET = { width: 10, height: 6, offsetX: 3, offsetY: 26 };

export class NPC extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, sheetKey, { facing = 'down' } = {}) {
    super(scene, x, y, sheetKey, 0);
    this.sheetKey = sheetKey;
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setOrigin(0.5, 1);   // (x, y) is where the feet touch the floor
    this.body.setSize(FEET.width, FEET.height);
    this.body.setOffset(FEET.offsetX, FEET.offsetY);
    this.setImmovable(true);  // the player can't shove NPCs around
    this.setDepth(y);
    this.faceDirection(facing);
  }

  faceDirection(direction) {
    this.facing = direction;
    this.play(`${this.sheetKey}-idle-${direction}`, true);
  }

  // Turns to look at another character (e.g. the player who spoke to him).
  faceTowards(target) {
    const dx = target.x - this.x;
    const dy = target.y - this.y;
    if (Math.abs(dx) > Math.abs(dy)) this.faceDirection(dx > 0 ? 'right' : 'left');
    else this.faceDirection(dy > 0 ? 'down' : 'up');
  }

  // The area the player can interact with: around the NPC's body.
  getInteractRect() {
    return { x: this.x - 10, y: this.y - 24, width: 20, height: 28 };
  }
}
