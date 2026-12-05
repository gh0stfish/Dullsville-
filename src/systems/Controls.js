// The player's controls in a gameplay scene, from keyboard AND touch screen.
//
//   controls.getDirection()      -> 'up' | 'down' | 'left' | 'right' | null
//   controls.on('interact', fn)  -> E, Space, or the on-screen E button
//   controls.on('pause', fn)     -> Esc, P, or the on-screen pause button
//   controls.on('notebook', fn)  -> N, Tab, or the on-screen notebook button
//   controls.on('map', fn)       -> M, or the on-screen map button (once he has the town map)
//
// The brief asks for 4-direction movement, so diagonals are not allowed.
// When two keys are held, the one pressed most recently wins: this feels
// natural when you are already walking and tap a new direction to turn.

import * as Phaser from 'phaser';
import { touchControls } from './TouchControls.js';

const KEYS_FOR_DIRECTION = {
  up: ['W', 'UP'],
  down: ['S', 'DOWN'],
  left: ['A', 'LEFT'],
  right: ['D', 'RIGHT'],
};
const INTERACT_KEYS = ['E', 'SPACE'];
const PAUSE_KEYS = ['ESC', 'P'];
const NOTEBOOK_KEYS = ['N', 'TAB'];
const MAP_KEYS = ['M'];

export class Controls extends Phaser.Events.EventEmitter {
  constructor(scene) {
    super();
    this.heldDirections = [];   // oldest first, most recent last
    this.enabled = true;        // false during dialogue and cutscenes
    this.keys = [];

    const keyboard = scene.input.keyboard;
    for (const [direction, keyNames] of Object.entries(KEYS_FOR_DIRECTION)) {
      for (const keyName of keyNames) {
        const key = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[keyName]);
        key.on('down', () => this.press(direction));
        key.on('up', () => this.release(direction));
        this.keys.push({ key, direction });
      }
    }
    for (const name of INTERACT_KEYS) keyboard.addKey(name).on('down', () => this.emit('interact'));
    for (const name of PAUSE_KEYS) keyboard.addKey(name).on('down', () => this.emit('pause'));
    for (const name of NOTEBOOK_KEYS) keyboard.addKey(name).on('down', () => this.emit('notebook'));
    for (const name of MAP_KEYS) keyboard.addKey(name).on('down', () => this.emit('map'));

    // Forward the on-screen buttons, and stop when the scene ends.
    const onTouchInteract = () => this.emit('interact');
    const onTouchPause = () => this.emit('pause');
    const onTouchNotebook = () => this.emit('notebook');
    const onTouchMap = () => this.emit('map');
    touchControls.on('interact', onTouchInteract);
    touchControls.on('pause', onTouchPause);
    touchControls.on('notebook', onTouchNotebook);
    touchControls.on('map', onTouchMap);
    touchControls.setMode('gameplay');
    scene.events.once('shutdown', () => {
      touchControls.off('interact', onTouchInteract);
      touchControls.off('pause', onTouchPause);
      touchControls.off('notebook', onTouchNotebook);
      touchControls.off('map', onTouchMap);
      touchControls.setMode('menu');
      this.removeAllListeners();
    });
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

  getDirection() {
    if (!this.enabled) return null;
    const fromKeyboard = this.heldDirections[this.heldDirections.length - 1];
    return fromKeyboard ?? touchControls.direction;
  }

  // Takes control away (or gives it back). Forgetting held keys stops the
  // player walking on by himself after a cutscene ends.
  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) this.heldDirections = [];
  }
}
