// Reads WASD and the arrow keys and turns them into ONE of four directions.
//
// The brief asks for 4-direction movement, so diagonals are not allowed.
// When two keys are held, the one pressed most recently wins: this feels
// natural when you are already walking and tap a new direction to turn.

import * as Phaser from 'phaser';

const KEYS_FOR_DIRECTION = {
  up: ['W', 'UP'],
  down: ['S', 'DOWN'],
  left: ['A', 'LEFT'],
  right: ['D', 'RIGHT'],
};

export class MovementInput {
  constructor(scene) {
    this.heldDirections = [];   // oldest first, most recent last
    this.enabled = true;
    this.keys = [];

    for (const [direction, keyNames] of Object.entries(KEYS_FOR_DIRECTION)) {
      for (const keyName of keyNames) {
        const key = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[keyName]);
        key.on('down', () => this.press(direction));
        key.on('up', () => this.release(direction));
        this.keys.push({ key, direction });
      }
    }
  }

  press(direction) {
    this.heldDirections = this.heldDirections.filter((d) => d !== direction);
    this.heldDirections.push(direction);
  }

  release(direction) {
    // Both WASD and an arrow key can mean the same direction. Only let go of
    // the direction when no key for it is still held.
    const stillHeld = this.keys.some((k) => k.direction === direction && k.key.isDown);
    if (!stillHeld) this.heldDirections = this.heldDirections.filter((d) => d !== direction);
  }

  // Returns 'up' | 'down' | 'left' | 'right', or null when standing still.
  getDirection() {
    if (!this.enabled) return null;
    return this.heldDirections[this.heldDirections.length - 1] ?? null;
  }

  // Used when control is taken away (cutscenes, dialogue) so the player does
  // not keep walking because of a key that was held when control was lost.
  clear() {
    this.heldDirections = [];
  }
}
