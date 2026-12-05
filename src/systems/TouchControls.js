// On-screen controls for phones and tablets: a joystick on the left, an
// interact button (E), and pause, notebook and (once he has it) town map
// buttons on the right.
//
// They are plain HTML laid over the game, not Phaser objects, because:
//  - they stay sharp at any screen size, and
//  - they can sit half over the black border beside the game picture.
//
// They only appear on touch screens, so the desktop game is unchanged.
// Gameplay code never talks to them directly: src/systems/Controls.js merges
// them with the keyboard, so "press E" and "tap E" are the same thing.

import * as Phaser from 'phaser';
import { gameState } from './GameState.js';

// How far (as a share of the joystick's radius) the thumb must move before
// it counts as a direction. Stops tiny wobbles from walking the player.
const DEAD_ZONE = 0.3;

const STYLE = `
  #touch-controls { position: fixed; inset: 0; z-index: 5; pointer-events: none; display: none;
    font-family: monospace; }
  #touch-controls.visible { display: block; }
  #touch-controls .zone { position: absolute; left: 0; bottom: 0; width: 45%; height: 75%; pointer-events: auto; }
  #touch-controls .stick { position: absolute; width: 26vmin; height: 26vmin; margin: -13vmin 0 0 -13vmin;
    border: 3px solid rgba(184,181,185,0.55); background: rgba(33,33,35,0.35); border-radius: 50%; }
  #touch-controls .knob { position: absolute; left: 50%; top: 50%; width: 11vmin; height: 11vmin;
    margin: -5.5vmin 0 0 -5.5vmin; border-radius: 50%; background: rgba(242,240,229,0.65);
    border: 3px solid rgba(33,33,35,0.6); }
  #touch-controls .button { position: absolute; pointer-events: auto; display: flex; align-items: center;
    justify-content: center; color: #f2f0e5; font-weight: bold; border: 3px solid rgba(184,181,185,0.7);
    background: rgba(33,33,35,0.45); border-radius: 22%; box-sizing: border-box; }
  #touch-controls .button.pressed { background: rgba(211,160,104,0.7); }
  #touch-controls .interact { right: max(4vmin, env(safe-area-inset-right)); bottom: 8vmin;
    width: 19vmin; height: 19vmin; font-size: 8vmin; }
  #touch-controls .interact.highlight { border-color: #d3a068; box-shadow: 0 0 0 3px rgba(211,160,104,0.45); }
  #touch-controls .pause { right: max(3vmin, env(safe-area-inset-right)); top: 3vmin;
    width: 11vmin; height: 11vmin; font-size: 4.5vmin; }
  #touch-controls .notebook { right: calc(max(3vmin, env(safe-area-inset-right)) + 14vmin); top: 3vmin;
    width: 11vmin; height: 11vmin; }
  #touch-controls .notebook svg { width: 62%; height: 62%; }
  #touch-controls .map { right: calc(max(3vmin, env(safe-area-inset-right)) + 28vmin); top: 3vmin;
    width: 11vmin; height: 11vmin; display: none; }
  #touch-controls .map svg { width: 66%; height: 66%; }
  #touch-controls.has-map .map { display: flex; }
  #touch-controls.has-map.menu .map, #touch-controls.has-map.dialogue .map,
  #touch-controls.has-map.cinematic .map { display: none; }
  #touch-controls.menu .zone, #touch-controls.menu .stick, #touch-controls.menu .interact,
  #touch-controls.menu .pause, #touch-controls.menu .notebook { display: none; }
  #touch-controls.dialogue .zone, #touch-controls.dialogue .stick, #touch-controls.dialogue .interact,
  #touch-controls.dialogue .notebook { display: none; }
  #touch-controls.cinematic .zone, #touch-controls.cinematic .stick, #touch-controls.cinematic .interact,
  #touch-controls.cinematic .notebook { display: none; }
`;

class TouchControls extends Phaser.Events.EventEmitter {
  constructor() {
    super();
    this.direction = null;   // 'up' | 'down' | 'left' | 'right' | null
    this.mode = 'menu';      // 'gameplay' shows everything, 'menu' shows nothing,
                             // 'cinematic' (cutscenes) shows only the pause button
    this.isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
  }

  // Builds the HTML once. Called from main.js.
  init() {
    const style = document.createElement('style');
    style.textContent = STYLE;
    document.head.appendChild(style);

    const root = document.createElement('div');
    root.id = 'touch-controls';
    root.innerHTML = `
      <div class="zone"></div>
      <div class="stick"><div class="knob"></div></div>
      <div class="button interact" aria-label="Interact">E</div>
      <div class="button pause" aria-label="Pause">II</div>
      <div class="button notebook" aria-label="Notebook">
        <svg viewBox="0 0 10 12" shape-rendering="crispEdges"><rect x="1" y="0" width="8" height="12" fill="#f2f0e5"/>
        <rect x="1" y="0" width="2" height="12" fill="#b45252"/><rect x="4" y="3" width="4" height="1" fill="#45444f"/>
        <rect x="4" y="5" width="4" height="1" fill="#45444f"/><rect x="4" y="7" width="3" height="1" fill="#45444f"/></svg>
      </div>
      <div class="button map" aria-label="Town map">
        <svg viewBox="0 0 12 10" shape-rendering="crispEdges"><rect x="0" y="0" width="12" height="10" fill="#f1ebd0"/>
        <rect x="0" y="4" width="12" height="2" fill="#b8b5b9"/><rect x="5" y="0" width="2" height="10" fill="#b8b5b9"/>
        <rect x="8" y="1" width="3" height="2" fill="#8ab060"/><rect x="1" y="7" width="3" height="2" fill="#4b80ca"/>
        <rect x="2" y="1" width="2" height="2" fill="#b45252"/></svg>
      </div>`;
    document.body.appendChild(root);

    this.root = root;
    this.stick = root.querySelector('.stick');
    this.knob = root.querySelector('.knob');
    this.interactButton = root.querySelector('.interact');
    this.setupJoystick(root.querySelector('.zone'));
    this.setupButton(this.interactButton, 'interact');
    this.setupButton(root.querySelector('.pause'), 'pause');
    this.setupButton(root.querySelector('.notebook'), 'notebook');
    this.setupButton(root.querySelector('.map'), 'map');
    gameState.on('changed', () => this.refresh());   // the map button, once he has the map
    this.resetStickPosition();

    // A touch anywhere means this is a touch screen (catches tablets with a
    // mouse-like pointer setting). A movement key means someone has a keyboard.
    window.addEventListener('touchstart', () => this.setTouchDevice(true), { passive: true });
    window.addEventListener('keydown', (e) => {
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        this.setTouchDevice(false);
      }
    });
    window.addEventListener('resize', () => this.resetStickPosition());
    this.refresh();
  }

  setTouchDevice(isTouch) {
    if (this.isTouchDevice === isTouch) return;
    this.isTouchDevice = isTouch;
    this.refresh();
  }

  // 'gameplay' while walking around, 'menu' on menus and title screens,
  // 'cinematic' during cutscenes (just the pause button).
  setMode(mode) {
    this.mode = mode;
    if (mode !== 'gameplay') this.releaseStick();
    this.refresh();
  }

  // Hides the joystick and E button while a dialogue box is open.
  setDialogueOpen(open) {
    this.dialogueOpen = open;
    if (open) this.releaseStick();
    this.refresh();
  }

  // Makes the E button glow when there is something to interact with.
  setInteractHighlight(on) {
    if (this.interactButton) this.interactButton.classList.toggle('highlight', on);
  }

  refresh() {
    if (!this.root) return;
    this.root.classList.toggle('visible', this.isTouchDevice);
    this.root.classList.toggle('menu', this.mode === 'menu');
    this.root.classList.toggle('cinematic', this.mode === 'cinematic');
    this.root.classList.toggle('dialogue', !!this.dialogueOpen);
    this.root.classList.toggle('has-map', gameState.getFlag('hasTownMap'));
  }

  // --- Joystick ------------------------------------------------------------
  // It is "floating": put your thumb down anywhere in the left part of the
  // screen and the stick appears under it.

  setupJoystick(zone) {
    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      zone.setPointerCapture(e.pointerId);
      this.stickPointer = e.pointerId;
      this.stickCentre = { x: e.clientX, y: e.clientY };
      this.stick.style.left = `${e.clientX}px`;
      this.stick.style.top = `${e.clientY}px`;
      this.moveStick(e);
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.stickPointer) this.moveStick(e);
    });
    const end = (e) => { if (e.pointerId === this.stickPointer) this.releaseStick(); };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
  }

  moveStick(e) {
    const radius = this.stick.offsetWidth / 2;
    let dx = e.clientX - this.stickCentre.x;
    let dy = e.clientY - this.stickCentre.y;
    const distance = Math.hypot(dx, dy);
    // Keep the knob inside the ring.
    if (distance > radius) { dx = (dx / distance) * radius; dy = (dy / distance) * radius; }
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;

    // Four directions only (brief section 9): whichever axis the thumb moved further along.
    if (distance < radius * DEAD_ZONE) this.direction = null;
    else if (Math.abs(dx) > Math.abs(dy)) this.direction = dx > 0 ? 'right' : 'left';
    else this.direction = dy > 0 ? 'down' : 'up';
  }

  releaseStick() {
    this.stickPointer = null;
    this.direction = null;
    if (this.knob) this.knob.style.transform = '';
    this.resetStickPosition();
  }

  // Where the stick rests when nobody is touching it.
  resetStickPosition() {
    if (!this.stick || this.stickPointer != null) return;
    const size = this.stick.offsetWidth || 100;
    this.stick.style.left = `${Math.max(16, window.innerWidth * 0.04) + size / 2}px`;
    this.stick.style.top = `${window.innerHeight - size / 2 - window.innerHeight * 0.08}px`;
  }

  // --- Buttons -------------------------------------------------------------

  setupButton(element, eventName) {
    element.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      element.classList.add('pressed');
      this.emit(eventName);
    });
    const release = () => element.classList.remove('pressed');
    element.addEventListener('pointerup', release);
    element.addEventListener('pointercancel', release);
    element.addEventListener('pointerleave', release);
  }
}

// One shared set of controls for the whole game.
export const touchControls = new TouchControls();
