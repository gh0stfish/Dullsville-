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
//   8. Back from the footage: he takes the swapped box.         -> tookBox
//   9. Closing time. The manager leaves him a list, ticked off on screen,
//      in any order: serve a last customer, count the till, mop a spill
//      (fetch the mop first), pull down the blinds, switch off the coffee
//      machine. Lights go last; then the manager sends him home, and it's
//      out to the street.         -> closingStarted ... lightsOff, shiftEnded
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

// Closing time. Every job is a story flag, so it saves and the debug overlay
// can tick it; the list on screen comes from "close_store" in objectives.json.
const CLOSING_JOBS = ['lastCustomerServed', 'tillCounted', 'spillMopped', 'blindsDown', 'coffeeOff'];   // then 'lightsOff'
const LATE_CUSTOMER_DELAY = 2500;    // after the manager gives him the list
const SPILL = { x: 262, bottom: 74 };          // by the fridges (left edge, bottom edge)
const MOP_BUCKET = { x: 17, bottom: 66 };      // in the corner by the staff door
const LIGHT_SWITCH = { x: 59, bottom: 41 };    // on the wall, right of the staff door
const WINDOW = { x: 88, bottom: 44 };          // the window on the back wall (store.json)
const COFFEE_LIGHT = { x: 372, y: 30, depth: 58.5 };   // the coffee machine's light (coffee_station prop at 360, bottom 58)
const MOP_STROKES = 3;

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
    this.lateCustomer = null;
    this.carrying = null;         // 'mop' while he has the mop in his hands
    this.closingReady = false;
    this.spill = null;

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
    this.createClosingJobs();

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
    // What he says depends on where we are in the shift.
    this.interactions.add({
      getRect: () => this.manager.getInteractRect(),
      getPromptY: () => this.manager.y - 34,
      isAvailable: () => this.manager.active && this.manager.visible && gameState.getFlag('metManager') && !gameState.getFlag('lightsOff'),
      onInteract: async () => {
        this.manager.paused = true;
        this.manager.faceTowards(this.player);
        const line = gameState.getFlag('closingStarted') ? 'manager_closing_hint'
          : gameState.getFlag('shelvesFaced') ? 'manager_idle' : 'manager_repeat';
        await this.interactions.say(line);
        this.manager.paused = false;
      },
    });
  }

  createBrowsingCustomers() {
    this.browsers = [];
    if (gameState.getFlag('closingStarted')) return;   // everyone's gone home
    const a = this.room.getSpawnPoint('customer_browse_1');
    const shopper = this.addNpc(a.x, a.y, 'civ_shopper', { facing: 'up', speed: 30 });
    shopper.walkMapPath(this.room.getPath('browse_aisles'));
    this.addTalk(shopper, ['customer_cereal_question', 'customer_browse_busy']);
    this.browsers.push(shopper);

    const b = this.room.getSpawnPoint('customer_browse_2');
    const elderly = this.addNpc(b.x, b.y, 'civ_elderly', { facing: 'up', speed: 18 });
    elderly.walkMapPath(this.room.getPath('browse_fridges'));
    this.addTalk(elderly, ['customer_long_day', 'customer_traffic']);
    this.browsers.push(elderly);
  }

  // ---------------------------------------------------------------------------
  // The story, step by step
  // ---------------------------------------------------------------------------

  async startStory() {
    if (gameState.getFlag('closingStarted') && !gameState.getFlag('shiftEnded')) {
      this.beginClosing();   // a saved game from the middle of closing up
      return;
    }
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

    this.addCounterService(() => this.customer, () => this.serveCustomer());
  }

  // A customer waiting at the counter can be served by talking to them, or
  // from behind the register.
  addCounterService(getCustomer, serve) {
    this.interactions.add({
      getRect: () => getCustomer().getInteractRect(),
      getPromptY: () => getCustomer().y - 34,
      isAvailable: () => !!getCustomer()?.waiting,
      priority: 1,
      onInteract: serve,
    });
    const counter = { x: 16, y: 156, width: 64, height: 22 };
    this.interactions.add({
      ...counter,
      getPromptY: () => getCustomer().y - 34,
      isAvailable: () => !!getCustomer()?.waiting && this.player.y < counter.y + 4,   // from behind the counter
      priority: 2,
      onInteract: serve,
    });
  }

  // Rings up a sale: a few words, the register, thanks. Leaves controls off.
  async ringUp(customer, before, after) {
    customer.waiting = false;
    this.controls.setEnabled(false);
    this.player.stop();
    this.player.faceTowards(customer.x, customer.y);
    customer.faceTowards(this.player);
    await this.ui.playDialogue(before);
    await this.player.playInteract(350);
    Sfx.register();
    await this.wait(700);
    await this.ui.playDialogue(after);
  }

  async serveCustomer() {
    const customer = this.customer;
    if (!customer.waiting) return;
    this.ui.hidePrompt();
    await this.ringUp(customer, 'customer_counter', 'customer_counter_thanks');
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
      isAvailable: () => gameState.getFlag('strangerLeft') && !gameState.getFlag('tookBox'),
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
    await this.ui.playDialogue('manager_closing');
    this.controls.setEnabled(true);
    this.beginClosing();
    this.checkpoint();
  }

  // ---------------------------------------------------------------------------
  // 9. Closing time
  // ---------------------------------------------------------------------------

  checkpoint() {
    saveGame({ scene: 'StoreScene', spawn: 'player_start' });
    this.ui.showSaving();
  }

  // The things that are always in the store (the mop bucket, the light
  // switch), and the jobs' "E" spots, which only work once closing starts.
  createClosingJobs() {
    const closing = () => gameState.getFlag('closingStarted') && !gameState.getFlag('lightsOff');
    const job = (config) => this.interactions.add({ priority: 3, ...config, isAvailable: () => closing() && config.isAvailable() });

    // The mop and bucket, in the corner by the staff door.
    this.mopBucket = this.add.image(MOP_BUCKET.x, MOP_BUCKET.bottom, 'prop_store_mop_bucket').setOrigin(0, 1).setDepth(MOP_BUCKET.bottom);
    this.heldMop = this.add.image(0, 0, 'prop_held_mop').setOrigin(0.5, 1).setVisible(false);
    job({
      x: MOP_BUCKET.x - 2, y: MOP_BUCKET.bottom - 12, width: 20, height: 14, promptY: MOP_BUCKET.bottom - 30,
      isAvailable: () => !gameState.getFlag('spillMopped'),
      onInteract: () => this.takeMop(),
    });

    // The spill by the fridges.
    job({
      x: SPILL.x - 6, y: SPILL.bottom - 16, width: 38, height: 20, promptY: SPILL.bottom - 24,
      isAvailable: () => !!this.spill && !gameState.getFlag('spillMopped'),
      onInteract: () => this.mopSpill(),
    });

    // The till, from behind the counter.
    job({
      x: 16, y: 148, width: 40, height: 20, promptY: 138,
      isAvailable: () => !gameState.getFlag('tillCounted') && !this.lateCustomer?.waiting,
      onInteract: () => this.countTill(),
    });

    // The blinds over the window.
    this.blinds = this.add.image(WINDOW.x, WINDOW.bottom, 'prop_window_blinds').setOrigin(0, 1).setDepth(DEPTH.wallDecor + 1).setVisible(false);
    job({
      x: WINDOW.x, y: WINDOW.bottom - 12, width: 48, height: 20, promptY: WINDOW.bottom - 30,
      isAvailable: () => !gameState.getFlag('blindsDown'),
      onInteract: () => this.lowerBlinds(),
    });

    // The coffee machine. Its little green "on" light goes dark when it's off.
    const coffee = this.room.getObjects('interactables').find((o) => o.name === 'coffee');
    this.coffeeLight = this.add.rectangle(COFFEE_LIGHT.x, COFFEE_LIGHT.y, 1, 1, PALETTE.slate).setOrigin(0).setDepth(COFFEE_LIGHT.depth).setVisible(false);
    job({
      x: coffee.x, y: coffee.y, width: coffee.width, height: coffee.height, promptY: coffee.y - 22,
      isAvailable: () => !gameState.getFlag('coffeeOff'),
      onInteract: () => this.coffeeMachineOff(),
    });

    // The light switch, right of the staff door.
    this.add.image(LIGHT_SWITCH.x, LIGHT_SWITCH.bottom, 'prop_light_switch').setOrigin(0, 1).setDepth(DEPTH.wallDecor);
    job({
      x: LIGHT_SWITCH.x, y: 32, width: 9, height: 20, promptY: LIGHT_SWITCH.bottom - 18,
      isAvailable: () => true,
      onInteract: () => this.switchOffLights(),
    });
  }

  // The list goes up and everything is put where it should be (also used
  // when a saved game is continued half-way through closing).
  beginClosing() {
    gameState.setFlag('closingStarted');
    gameState.setObjective('close_store');
    if (this.closingReady) return;
    this.closingReady = true;
    // Shoppers head home.
    for (const npc of this.browsers ?? []) this.sendHome(npc);
    this.browsers = [];
    if (!gameState.getFlag('spillMopped')) {
      this.spill = this.add.image(SPILL.x, SPILL.bottom, 'prop_spill').setOrigin(0, 1).setDepth(DEPTH.floor + 60);
    }
    if (gameState.getFlag('blindsDown')) { this.blinds.setVisible(true); this.sunlight.setAlpha(0.2); }
    if (gameState.getFlag('coffeeOff')) this.coffeeLight.setVisible(true);
    if (!gameState.getFlag('lastCustomerServed')) this.time.delayedCall(LATE_CUSTOMER_DELAY, () => this.lateCustomerArrives());
  }

  // A browsing customer walks out of the front door (down the left of the shop).
  async sendHome(npc) {
    npc.stopWalking();
    const door = this.room.getPath('customer_to_counter').points[0];
    await npc.walkPath([{ x: 118, y: npc.y }, { x: 118, y: 212 }, { x: door.x, y: 212 }, door]);
    Sfx.doorChime();
    this.npcs = this.npcs.filter((other) => other !== npc);
    await npc.disappear();
  }

  // Someone rushes in just before closing.
  async lateCustomerArrives() {
    if (this.lateCustomer || gameState.getFlag('lastCustomerServed')) return;
    const path = this.room.getPath('customer_to_counter');
    const door = path.points[0];
    const customer = this.addNpc(door.x, door.y, 'civ_office', { facing: 'up', speed: 46 });
    this.lateCustomer = customer;
    customer.waiting = false;
    Sfx.doorChime();
    customer.appear();
    await customer.walkMapPath(path);
    if (!customer.active) return;
    customer.faceDirection('up');
    customer.waiting = true;
    this.addCounterService(() => this.lateCustomer, () => this.serveLateCustomer());
  }

  async serveLateCustomer() {
    const customer = this.lateCustomer;
    if (!customer?.waiting) return;
    await this.ringUp(customer, 'customer_late', 'customer_late_thanks');
    this.completeJob('lastCustomerServed');
    this.controls.setEnabled(true);
    await this.customerLeaves(customer);
  }

  async countTill() {
    if (!gameState.getFlag('lastCustomerServed')) { await this.interactions.say('closing_till_wait'); return; }
    this.controls.setEnabled(false);
    this.player.stop();
    this.player.faceDirection('down');
    Sfx.register();
    await this.player.playInteract(600);
    Sfx.coins();
    await this.wait(500);
    await this.ui.playDialogue('closing_till');
    Sfx.coins();
    this.completeJob('tillCounted');
    this.controls.setEnabled(true);
  }

  async takeMop() {
    if (this.carrying === 'mop') { await this.interactions.say('closing_mop_have'); return; }
    this.controls.setEnabled(false);
    this.player.stop();
    this.player.faceDirection('up');
    await this.player.playInteract(300);
    this.carrying = 'mop';
    this.mopBucket.setCrop(0, 11, 16, 13);   // just the bucket left behind
    this.heldMop.setVisible(true);
    await this.ui.playDialogue('closing_mop_take');
    this.controls.setEnabled(true);
  }

  async mopSpill() {
    if (this.carrying !== 'mop') { await this.interactions.say('closing_spill_look'); return; }
    this.controls.setEnabled(false);
    this.player.stop();
    this.player.faceTowards(SPILL.x + 13, SPILL.bottom - 6);
    // A few strokes, the puddle shrinking with each.
    for (let stroke = 1; stroke <= MOP_STROKES; stroke++) {
      Sfx.mop();
      this.tweens.add({ targets: this.heldMop, angle: { from: -25, to: 25 }, duration: 220, yoyo: true });
      await this.player.playInteract(480);
      this.spill.setAlpha(1 - stroke / MOP_STROKES).setScale(1 - stroke * 0.12, 1);
      await this.wait(120);
    }
    this.spill.destroy();
    this.spill = null;
    await this.ui.playDialogue('closing_spill_done');
    // Back in the bucket.
    this.carrying = null;
    this.heldMop.setVisible(false).setAngle(0);
    this.mopBucket.setCrop();
    this.completeJob('spillMopped');
    this.controls.setEnabled(true);
  }

  async lowerBlinds() {
    this.controls.setEnabled(false);
    this.player.stop();
    this.player.faceDirection('up');
    await this.player.playInteract(300);
    Sfx.blinds();
    // The slats come down from the top.
    this.blinds.setVisible(true).setCrop(0, 0, 48, 0);
    const reveal = { h: 0 };
    this.tweens.add({ targets: reveal, h: 26, duration: 650, ease: 'Quad.easeIn', onUpdate: () => this.blinds.setCrop(0, 0, 48, Math.round(reveal.h)) });
    this.tweens.add({ targets: this.sunlight, alpha: 0.2, duration: 650 });
    await this.wait(800);
    await this.ui.playDialogue('closing_blinds');
    this.completeJob('blindsDown');
    this.controls.setEnabled(true);
  }

  async coffeeMachineOff() {
    this.controls.setEnabled(false);
    this.player.stop();
    this.player.faceDirection('up');
    await this.player.playInteract(400);
    Sfx.coffeeOff();
    this.coffeeLight.setVisible(true);
    await this.wait(700);
    await this.ui.playDialogue('closing_coffee');
    this.completeJob('coffeeOff');
    this.controls.setEnabled(true);
  }

  // A job done: tick it off the list and save.
  completeJob(flag) {
    gameState.setFlag(flag);
    this.checkpoint();
  }

  // Lights last. Then the manager sends him home.
  async switchOffLights() {
    if (CLOSING_JOBS.some((flag) => !gameState.getFlag(flag))) { await this.interactions.say('closing_lights_not_yet'); return; }
    this.controls.setEnabled(false);
    this.player.stop();
    this.player.faceDirection('up');
    await this.player.playInteract(300);
    Sfx.lightSwitch();
    Audio.music(null, { fade: 150 });        // the radio goes off with the lights
    gameState.setFlag('lightsOff');
    this.darkenStore();
    await this.wait(1400);
    await this.ui.playDialogue('closing_lights_off');

    await this.wait(400);
    this.manager.faceTowards(this.player);
    this.player.faceTowards(this.manager.x, this.manager.y);
    await this.ui.playDialogue('manager_end_shift');
    gameState.setFlag('shiftEnded');
    gameState.setObjective(null);
    await this.wait(300);
    this.cameras.main.fadeOut(900, 0, 0, 0);   // a slower fade: the end of the day
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('StreetScene', { spawn: 'from_store' }));
  }

  // The tubes go out (with a flicker): only the fridges, the freezer and
  // the street outside light the shop.
  darkenStore() {
    const w = this.room.map.widthInPixels, h = this.room.map.heightInPixels;
    const dark = this.add.rectangle(0, 0, w, h, PALETTE.black, 0).setOrigin(0).setDepth(DEPTH.overlay - 20);
    this.tweens.chain({
      targets: dark,
      tweens: [
        { fillAlpha: 0.62, duration: 40 },
        { fillAlpha: 0.3, duration: 70 },
        { fillAlpha: 0.66, duration: 60 },
      ],
    });
    const glow = this.add.graphics().setDepth(DEPTH.overlay - 19).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    glow.fillStyle(PALETTE.cyan, 0.08);
    for (let x = 240; x <= 336; x += 32) { glow.fillEllipse(x, 52, 34, 40); glow.fillEllipse(x, 66, 40, 18); }
    glow.fillEllipse(372, 192, 40, 20);                         // the freezer
    glow.fillStyle(PALETTE.amber, 0.08);
    glow.fillEllipse(160, 236, 60, 30); glow.fillEllipse(160, 236, 30, 14);   // street light through the door
    this.tweens.add({ targets: glow, alpha: 1, duration: 600, delay: 200 });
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
    // Sunlight from the window (x 88-136 on the back wall), falling down-right.
    // (Its own layer, so it can fade when the blinds come down.)
    const sun = this.add.graphics().setDepth(DEPTH.floor + 50).setBlendMode(Phaser.BlendModes.ADD);
    sun.fillStyle(PALETTE.amber, 0.16);
    sun.fillPoints([{ x: 90, y: 48 }, { x: 134, y: 48 }, { x: 158, y: 96 }, { x: 108, y: 96 }], true);
    sun.fillStyle(PALETTE.amber, 0.08);
    sun.fillPoints([{ x: 108, y: 96 }, { x: 158, y: 96 }, { x: 170, y: 120 }, { x: 118, y: 120 }], true);
    this.sunlight = sun;
    const light = this.add.graphics().setDepth(DEPTH.floor + 50).setBlendMode(Phaser.BlendModes.ADD);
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

  // The mop in his hands: in front of him, or behind him when he faces away.
  positionHeldMop() {
    const p = this.player;
    // [x offset, y offset, in front (1) or behind (-1)]
    const [dx, dy, front] = { down: [6, 1, 1], up: [6, -3, -1], left: [-6, 1, 1], right: [6, 1, 1] }[p.facing] ?? [6, 1, 1];
    this.heldMop.setPosition(p.x + dx, p.y + dy).setFlipX(p.facing === 'left').setDepth(p.depth + front);
  }

  update(time) {
    const direction = this.controls.getDirection();
    this.player.move(direction);
    this.interactions.update(time);
    if (this.carrying === 'mop') this.positionHeldMop();
    if (direction && !this.hasMoved && !gameState.getFlag('customerServed')) this.onFirstMove();
  }
}
