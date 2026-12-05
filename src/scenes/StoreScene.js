// SCENE 1: THE STORE, late afternoon (brief sections 7, 9 and 14).
//
// What happens here, in order:
//   1. Fade in on the protagonist behind the counter. Thought: "Another Tuesday..."
//   2. Movement tutorial: "WASD / Arrow keys to move." (fades once he moves)
//   3. A customer comes to the counter. "Press E to interact." Serving her
//      plays the cash register sound.                     -> customerServed
//   4. The manager comes out of the back room and sends him to face the
//      shelves in aisle 2.                       -> metManager, tutorialDone
//   5. He tidies three messy spots in aisle 2 while customers browse.
//                                                          -> shelvesFaced
//   6. The door chimes. The mysterious man walks a slow loop, swaps a cereal
//      box in aisle 2 and leaves without buying anything. His visit is
//      recorded for the CCTV footage.            -> strangerEntered, strangerLeft
//   7. Thought: "He didn't buy anything..." Objective: check the cameras.
//      The STAFF ONLY door now leads to the back room (CCTVScene).
//   8. Back from the footage: he takes the swapped box, the manager ends
//      the shift, fade out to the street.          -> tookBox, shiftEnded
//
// Every step checks and sets story flags (GameState), never hidden variables,
// so the debug overlay can skip ahead by switching flags on.

import * as Phaser from 'phaser';
import { CAMERA_LERP, DEPTH } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { Player } from '../objects/Player.js';
import { NPC } from '../objects/NPC.js';
import { Controls } from '../systems/Controls.js';
import { InteractionSystem } from '../systems/InteractionSystem.js';
import { touchControls } from '../systems/TouchControls.js';
import { gameState } from '../systems/GameState.js';
import { buildTiledMap } from '../systems/TiledMap.js';
import { fadeIn, fadeToScene } from '../systems/SceneTransition.js';
import { Sfx } from '../systems/Sfx.js';
import { Audio } from '../systems/Audio.js';
import { openPause } from '../systems/Pause.js';
import { saveGame } from '../systems/SaveGame.js';
import { FootageRecorder } from '../systems/Footage.js';
import { addNotebookEntry, openNotebook } from '../systems/Notebook.js';

// Timings, in milliseconds.
const INTRO_DELAY = 700;             // after the fade-in, before the first thought
const CUSTOMER_AFTER_MOVING = 3000;  // the customer comes in this long after he first moves...
const CUSTOMER_AT_LATEST = 12000;    // ...or after this long anyway
const MANAGER_DELAY = 1200;          // after the customer leaves
const STRANGER_DELAY = 4000;         // after the shelves are done, the mysterious man comes in
const STRANGER_SPEED = 24;           // a slow, unhurried walk (customers walk at 30-40)
const MESS_SPOTS = ['mess_1', 'mess_2', 'mess_3'];   // spawn points in the map, all on aisle 2
const AISLE_2_BOTTOM = 152;          // bottom edge of the aisle 2 shelves in store.json
const SHELF_BASE = 12;               // the bottom 12px of a shelf is its solid footprint

export class StoreScene extends Phaser.Scene {
  constructor() {
    super('StoreScene');
  }

  create(data = {}) {
    // Phaser reuses this scene object every time the scene starts, so clear
    // anything left over from a previous visit (or a previous game).
    this.customer = null;
    this.customerTimer = null;
    this.stranger = null;
    this.recorder = null;
    this.swappedBox = null;
    this.messLeft = 0;

    gameState.currentScene = 'StoreScene';
    fadeIn(this);
    // The radio in the ceiling speakers, fridges humming, other shoppers.
    Audio.music('mus_store_radio');
    Audio.ambience('amb_store');
    this.footstepSurface = 'tile';
    this.ui = this.scene.get('UIScene');

    this.room = buildTiledMap(this, 'store');
    this.addLighting();

    // Usually behind the counter; just outside the staff door when coming
    // back from the back room.
    const start = this.room.getSpawnPoint(data.spawn ?? 'player_start');
    this.player = new Player(this, start.x, start.y);
    this.player.faceDirection('down');
    this.room.addColliders(this.player);

    this.controls = new Controls(this);
    this.controls.on('pause', () => openPause(this, this.controls));
    this.controls.on('notebook', () => openNotebook(this, this.controls));

    this.interactions = new InteractionSystem(this, this.player, this.controls);
    this.interactions.addFromMap(this.room);
    this.addStaffDoor();

    this.cameras.main.startFollow(this.player, true, CAMERA_LERP, CAMERA_LERP);
    this.cameras.main.setFollowOffset(0, 16);   // centre on his body, not his feet

    this.npcs = [];
    this.footageProps = [];   // small things the security cameras should record
    this.createManager();
    this.createBrowsingCustomers();
    this.createMessSpots();
    this.createSwappedBoxSpot();

    this.hasMoved = false;
    this.startStory();
  }

  // ---------------------------------------------------------------------------
  // Characters
  // ---------------------------------------------------------------------------

  // Adds an NPC that blocks the player and stops for him.
  addNpc(x, y, sheetKey, options) {
    const npc = new NPC(this, x, y, sheetKey, options);
    npc.blocker = this.player;
    this.physics.add.collider(this.player, npc);
    this.npcs.push(npc);
    return npc;
  }

  // Makes an NPC say something when the player talks to them. `lines` is a
  // list of dialogue ids, used in turn (brief: 1-3 short lines, may repeat).
  //   keepWalking: true = they don't stop or turn to face him (the stranger)
  addTalk(npc, lines, { onlyIf = () => true, keepWalking = false } = {}) {
    let next = 0;
    this.interactions.add({
      getRect: () => npc.getInteractRect(),
      getPromptY: () => npc.y - 34,
      isAvailable: () => npc.active && npc.visible && onlyIf(),
      onInteract: async () => {
        if (!keepWalking) { npc.paused = true; npc.faceTowards(this.player); }
        await this.interactions.say(lines[next % lines.length]);
        next += 1;
        npc.paused = false;
      },
    });
  }

  createManager() {
    const spot = this.room.getSpawnPoint('manager_start');
    this.manager = this.addNpc(spot.x, spot.y, 'manager', { facing: 'down', speed: 40 });
    // He starts in the back room (out of sight) until he is needed.
    const inBackRoom = !gameState.getFlag('metManager');
    this.manager.setVisible(!inBackRoom);
    this.manager.body.enable = !inBackRoom;
    if (!inBackRoom) {
      const post = this.room.getPath('manager_to_post').points.at(-1);
      this.manager.setPosition(post.x, post.y).setDepth(post.y);
    }
    this.addTalk(this.manager, ['manager_repeat'], { onlyIf: () => gameState.getFlag('metManager') });
  }

  createBrowsingCustomers() {
    const a = this.room.getSpawnPoint('customer_browse_1');
    const shopper = this.addNpc(a.x, a.y, 'civ_shopper', { facing: 'up', speed: 30 });
    shopper.walkMapPath(this.room.getPath('browse_aisles'));
    this.addTalk(shopper, ['customer_cereal_question', 'customer_browse_busy']);

    const b = this.room.getSpawnPoint('customer_browse_2');
    const elderly = this.addNpc(b.x, b.y, 'civ_elderly', { facing: 'up', speed: 18 });
    elderly.walkMapPath(this.room.getPath('browse_fridges'));
    this.addTalk(elderly, ['customer_long_day', 'customer_traffic']);
  }

  // ---------------------------------------------------------------------------
  // The story, step by step
  // ---------------------------------------------------------------------------

  async startStory() {
    if (gameState.getFlag('tutorialDone')) {
      // Coming back, or skipped ahead with the debug overlay: carry on from
      // wherever the story flags say we are.
      this.beginShelfTask();
      if (gameState.getFlag('footageMarked') && !gameState.getFlag('tookBox')) gameState.setObjective('take_box');
      else if (gameState.getFlag('strangerLeft') && !gameState.getFlag('footageMarked')) gameState.setObjective('check_cameras');
      if (gameState.getFlag('shelvesFaced') && !gameState.getFlag('strangerEntered')) {
        this.time.delayedCall(STRANGER_DELAY, () => this.strangerArrives());
      }
      return;
    }
    // 1. Fade in, then the opening thought, with the player held still.
    this.controls.setEnabled(false);
    await this.wait(INTRO_DELAY);
    await this.ui.playDialogue('thought_intro');
    this.controls.setEnabled(true);

    // 2. Movement tutorial. update() hides the prompt once he moves.
    this.ui.showPrompt(touchControls.isTouchDevice ? 'Drag on the left to move.' : 'WASD / Arrow keys to move.');
    this.customerTimer = this.time.delayedCall(CUSTOMER_AT_LATEST, () => this.customerArrives());
  }

  onFirstMove() {
    this.hasMoved = true;
    this.time.delayedCall(1500, () => { if (!this.customer) this.ui.hidePrompt(); });
    this.customerTimer?.remove();
    this.customerTimer = this.time.delayedCall(CUSTOMER_AFTER_MOVING, () => this.customerArrives());
  }

  // 3. A customer comes in and walks to the counter.
  async customerArrives() {
    if (this.customer || gameState.getFlag('customerServed')) return;
    this.customerTimer?.remove();
    gameState.setObjective('serve_customer');

    const path = this.room.getPath('customer_to_counter');
    const door = path.points[0];
    this.customer = this.addNpc(door.x, door.y, 'civ_pedestrian', { facing: 'up', speed: 40 });
    this.customer.waiting = false;
    Sfx.doorChime();
    this.customer.appear();
    await this.customer.walkMapPath(path);
    if (!this.customer?.active) return;
    this.customer.faceDirection('up');
    this.customer.waiting = true;
    this.ui.showPrompt(touchControls.isTouchDevice ? 'Tap E to interact.' : 'Press E to interact.');

    // He can serve her by talking to her, or from behind the register.
    this.interactions.add({
      getRect: () => this.customer.getInteractRect(),
      getPromptY: () => this.customer.y - 34,
      isAvailable: () => this.customer?.waiting,
      priority: 1,
      onInteract: () => this.serveCustomer(),
    });
    const counter = { x: 16, y: 156, width: 64, height: 22 };
    this.interactions.add({
      ...counter,
      getPromptY: () => this.customer.y - 34,
      isAvailable: () => this.customer?.waiting && this.player.y < counter.y + 4,   // from behind the counter
      priority: 2,
      onInteract: () => this.serveCustomer(),
    });
  }

  async serveCustomer() {
    const customer = this.customer;
    if (!customer.waiting) return;
    customer.waiting = false;
    this.ui.hidePrompt();

    this.controls.setEnabled(false);
    this.player.stop();
    this.player.faceTowards(customer.x, customer.y);
    customer.faceTowards(this.player);
    await this.ui.playDialogue('customer_counter');
    await this.player.playInteract(350);
    Sfx.register();
    await this.wait(700);
    await this.ui.playDialogue('customer_counter_thanks');
    gameState.setFlag('customerServed');
    gameState.setObjective(null);
    this.controls.setEnabled(true);

    // She leaves the way she came.
    this.customerLeaves(customer);
    this.time.delayedCall(MANAGER_DELAY, () => this.managerArrives());
  }

  async customerLeaves(customer) {
    const points = [...this.room.getPath('customer_to_counter').points].reverse();
    await customer.walkPath(points);
    Sfx.doorChime();
    this.npcs = this.npcs.filter((npc) => npc !== customer);
    await customer.disappear();
  }

  // 4. The manager comes out of the back room and puts him to work.
  async managerArrives() {
    this.controls.setEnabled(false);     // a short cutscene
    this.player.stop();
    const manager = this.manager;
    Sfx.door();
    manager.body.enable = true;
    await manager.appear();
    await manager.walkMapPath(this.room.getPath('manager_to_counter'));
    manager.faceTowards(this.player);
    this.player.faceTowards(manager.x, manager.y);

    await this.ui.playDialogue('manager_back_to_work');
    gameState.setFlag('metManager');
    gameState.setFlag('tutorialDone');
    this.controls.setEnabled(true);

    this.beginShelfTask();
    // Checkpoint: the tutorial is done.
    saveGame({ scene: 'StoreScene', spawn: 'player_start' });
    this.ui.showSaving();
    await manager.walkMapPath(this.room.getPath('manager_to_post'));
    manager.faceDirection('down');
  }

  // 5. Face (tidy) the shelves in aisle 2.
  beginShelfTask() {
    if (gameState.getFlag('shelvesFaced')) return;
    gameState.setObjective('face_shelves');
  }

  // The messy spots are drawn over the shelves from the start, so an
  // observant player can see them before being told.
  createMessSpots() {
    this.messLeft = 0;
    for (const name of MESS_SPOTS) {
      if (gameState.getFlag('shelvesFaced')) break;
      const spot = this.room.getSpawnPoint(name);
      const shelfBottom = AISLE_2_BOTTOM;
      const image = this.add.image(spot.x, spot.y, 'prop_shelf_mess').setOrigin(0, 1).setDepth(shelfBottom + 0.5);
      this.messLeft += 1;
      const mess = this.interactions.add({
        x: spot.x - 2, y: shelfBottom - SHELF_BASE, width: image.width + 4, height: SHELF_BASE,
        promptY: shelfBottom - 33,
        priority: 1,     // wins over "examine the cereal shelf" on the same spot
        isAvailable: () => !mess.done && gameState.getFlag('tutorialDone'),
        onInteract: () => this.tidy(mess, image),
      });
    }
  }

  async tidy(mess, image) {
    mess.done = true;
    this.controls.setEnabled(false);
    this.player.faceDirection('up');
    Sfx.shelf();
    await this.player.playInteract(500);
    this.tweens.add({ targets: image, alpha: 0, duration: 250, onComplete: () => image.destroy() });
    this.messLeft -= 1;
    const tidied = MESS_SPOTS.length - this.messLeft;

    if (tidied === 1) await this.ui.playDialogue('thought_facing_first');
    if (this.messLeft === 0) {
      await this.ui.playDialogue('thought_facing_done');
      gameState.setFlag('shelvesFaced');
      gameState.setObjective(null);
      this.time.delayedCall(STRANGER_DELAY, () => this.strangerArrives());
    }
    this.controls.setEnabled(true);
  }

  // 6. The mysterious man. The player keeps control the whole time, so he
  // can watch (or miss) what happens. Nothing about it is cartoonish: a slow
  // walk, a look at the shelves, a quick swap, out.
  async strangerArrives() {
    if (gameState.getFlag('strangerEntered')) return;
    gameState.setFlag('strangerEntered');

    const loop = this.room.getPath('stranger_loop');
    const door = loop.points[0];
    const stranger = this.addNpc(door.x, door.y, 'stranger', { facing: 'up', speed: STRANGER_SPEED });
    this.stranger = stranger;
    this.addTalk(stranger, ['stranger_ignore'], { keepWalking: true });   // "..." and he keeps walking

    // Record everyone while he is here, for the CCTV footage.
    this.recorder = new FootageRecorder(this, () => [...this.npcs, this.player, ...this.footageProps]);
    this.recorder.start();

    Sfx.doorChime();
    stranger.appear();
    await stranger.walkMapPath(loop);
    await this.swapBox(stranger);
    await stranger.walkMapPath(this.room.getPath('stranger_exit'));
    Sfx.doorChime();
    this.npcs = this.npcs.filter((npc) => npc !== stranger);
    await stranger.disappear();
    await this.wait(1000);
    this.recorder.stop();
    gameState.setFlag('strangerLeft');

    // 7. The protagonist's instincts kick in.
    await this.waitUntilFree();
    this.controls.setEnabled(false);
    this.player.stop();
    await this.ui.playDialogue('thought_bought_nothing');
    addNotebookEntry(this, 'loop_no_purchase');
    this.controls.setEnabled(true);
    gameState.setObjective('check_cameras');
  }

  // The STAFF ONLY door: just a thought at first; after the mysterious man
  // has left, it leads to the back room and its camera monitors.
  addStaffDoor() {
    const door = this.room.getObjects('interactables').find((o) => o.name === 'staff_door');
    this.interactions.add({
      x: door.x, y: door.y, width: door.width, height: door.height,
      promptY: door.properties?.find((p) => p.name === 'promptY')?.value ?? door.y,
      priority: 1,
      isAvailable: () => gameState.getFlag('strangerLeft') && !gameState.getFlag('shiftEnded'),
      onInteract: () => {
        Sfx.door();
        this.controls.setEnabled(false);
        this.player.stop();
        fadeToScene(this, 'CCTVScene', { spawn: 'from_store' });
      },
    });
  }

  // He takes a box out of his coat, puts it on the shelf and pockets the
  // original. Quick: about a second and a half.
  async swapBox(stranger) {
    const spot = this.room.getSpawnPoint('swap_box');
    const shelfX = spot.x + 3;
    const shelfY = spot.y - 3;
    stranger.faceDirection('up');
    await this.wait(700);                                     // a glance along the shelf
    stranger.play('stranger-interact-up');
    const handY = stranger.y - 17;

    const newBox = this.addFootageProp(stranger.x - 3, handY, 'prop_box_in_hand_new').setDepth(stranger.depth + 1);
    await this.tweenTo(newBox, shelfX, shelfY, 320);
    this.recorder.markSwap();
    this.removeFootageProp(newBox);
    this.showSwappedBox();
    Sfx.shelf();

    const oldBox = this.addFootageProp(shelfX, shelfY, 'prop_box_in_hand_old').setDepth(stranger.depth + 1);
    await this.tweenTo(oldBox, stranger.x + 2, handY + 3, 320);
    this.removeFootageProp(oldBox);                           // into his coat
    await this.wait(250);
    stranger.faceDirection('up');
  }

  // The swapped box, drawn over the shelf. Slightly different from the rest.
  showSwappedBox() {
    if (this.swappedBox) return;
    const spot = this.room.getSpawnPoint('swap_box');
    this.swappedBox = this.addFootageProp(spot.x, spot.y, 'prop_cereal_swapped').setOrigin(0, 1).setDepth(AISLE_2_BOTTOM + 0.5);
  }

  createSwappedBoxSpot() {
    if (gameState.getFlag('strangerLeft') && !gameState.getFlag('tookBox')) this.showSwappedBox();
    const spot = this.room.getSpawnPoint('swap_box');
    this.interactions.add({
      x: spot.x - 3, y: AISLE_2_BOTTOM - SHELF_BASE, width: 13, height: SHELF_BASE,
      promptY: AISLE_2_BOTTOM - 33,
      priority: 2,
      isAvailable: () => !!this.swappedBox && !gameState.getFlag('tookBox'),
      onInteract: async () => {
        // Before the footage: just a feeling. After it: he takes the box.
        if (gameState.getFlag('footageMarked')) { this.takeBox(); return; }
        gameState.markExamined('swapped_box');
        await this.interactions.say('examine_swapped_box');
      },
    });
  }

  // 8. He takes the box off the shelf, and the manager calls time on the shift.
  async takeBox() {
    this.controls.setEnabled(false);
    this.player.faceDirection('up');
    await this.player.playInteract(500);
    Sfx.shelf();
    this.removeFootageProp(this.swappedBox);
    this.swappedBox = null;
    gameState.setFlag('tookBox');
    gameState.setObjective(null);
    await this.ui.playDialogue('thought_box_in_hand');
    addNotebookEntry(this, 'took_box');

    await this.wait(600);
    this.manager.faceTowards(this.player);
    this.player.faceTowards(this.manager.x, this.manager.y);
    await this.ui.playDialogue('manager_end_shift');
    gameState.setFlag('shiftEnded');
    await this.wait(300);
    this.cameras.main.fadeOut(900, 0, 0, 0);   // a slower fade: the end of the day
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('StreetScene', { spawn: 'from_store' }));
  }

  // Images the security cameras should record (they need a sheetKey).
  addFootageProp(x, y, textureKey) {
    const image = this.add.image(x, y, textureKey);
    image.sheetKey = textureKey;
    image.footageId = `${textureKey}_${this.footageProps.length}`;
    this.footageProps.push(image);
    return image;
  }

  removeFootageProp(image) {
    this.footageProps = this.footageProps.filter((other) => other !== image);
    image.destroy();
  }

  tweenTo(target, x, y, duration) {
    return new Promise((resolve) => this.tweens.add({ targets: target, x, y, duration, ease: 'Sine.easeInOut', onComplete: resolve }));
  }

  // Waits until no dialogue or cutscene is running.
  async waitUntilFree() {
    while (this.ui.isBusy() || !this.controls.enabled) await this.wait(100);
  }

  // ---------------------------------------------------------------------------
  // Atmosphere
  // ---------------------------------------------------------------------------

  // Late-afternoon light: a warm patch of sunlight from the window and soft
  // pools under the fluorescent tubes. Drawn on top of the floor and under
  // everything else, using "add" blending so it brightens what is below.
  addLighting() {
    const light = this.add.graphics().setDepth(DEPTH.floor + 50).setBlendMode(Phaser.BlendModes.ADD);
    // Sunlight from the window (x 88-136 on the back wall), falling down-right.
    light.fillStyle(PALETTE.amber, 0.16);
    light.fillPoints([{ x: 90, y: 48 }, { x: 134, y: 48 }, { x: 158, y: 96 }, { x: 108, y: 96 }], true);
    light.fillStyle(PALETTE.amber, 0.08);
    light.fillPoints([{ x: 108, y: 96 }, { x: 158, y: 96 }, { x: 170, y: 120 }, { x: 118, y: 120 }], true);
    // Fluorescent tubes over the walking lanes.
    light.fillStyle(PALETTE.mint, 0.05);
    for (const [x, y] of [[48, 100], [180, 116], [300, 116], [180, 164], [300, 164], [180, 212], [300, 212], [376, 140], [280, 64]]) {
      light.fillEllipse(x, y, 90, 26);
      light.fillEllipse(x, y, 54, 14);
    }
  }

  // ---------------------------------------------------------------------------

  wait(ms) {
    return new Promise((resolve) => this.time.delayedCall(ms, resolve));
  }

  update(time) {
    const direction = this.controls.getDirection();
    this.player.move(direction);
    this.interactions.update(time);
    if (direction && !this.hasMoved && !gameState.getFlag('customerServed')) this.onFirstMove();
  }
}
