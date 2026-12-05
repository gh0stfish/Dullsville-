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
// Milestone 6 continues from step 5 with the mysterious man.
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

// Timings, in milliseconds.
const INTRO_DELAY = 700;             // after the fade-in, before the first thought
const CUSTOMER_AFTER_MOVING = 3000;  // the customer comes in this long after he first moves...
const CUSTOMER_AT_LATEST = 12000;    // ...or after this long anyway
const MANAGER_DELAY = 1200;          // after the customer leaves
const MESS_SPOTS = ['mess_1', 'mess_2', 'mess_3'];   // spawn points in the map, all on aisle 2
const AISLE_2_BOTTOM = 152;          // bottom edge of the aisle 2 shelves in store.json
const SHELF_BASE = 12;               // the bottom 12px of a shelf is its solid footprint

export class StoreScene extends Phaser.Scene {
  constructor() {
    super('StoreScene');
  }

  create() {
    gameState.currentScene = 'StoreScene';
    fadeIn(this);
    this.ui = this.scene.get('UIScene');

    this.room = buildTiledMap(this, 'store');
    this.addLighting();

    const start = this.room.getSpawnPoint('player_start');
    this.player = new Player(this, start.x, start.y);
    this.player.faceDirection('down');
    this.room.addColliders(this.player);

    this.controls = new Controls(this);
    // Until the pause menu exists (milestone 11), pause goes back to the menu.
    this.controls.on('pause', () => fadeToScene(this, 'MainMenuScene'));

    this.interactions = new InteractionSystem(this, this.player, this.controls);
    this.interactions.addFromMap(this.room);

    this.cameras.main.startFollow(this.player, true, CAMERA_LERP, CAMERA_LERP);
    this.cameras.main.setFollowOffset(0, 16);   // centre on his body, not his feet

    this.npcs = [];
    this.createManager();
    this.createBrowsingCustomers();
    this.createMessSpots();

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
  addTalk(npc, lines, { onlyIf = () => true } = {}) {
    let next = 0;
    this.interactions.add({
      getRect: () => npc.getInteractRect(),
      getPromptY: () => npc.y - 34,
      isAvailable: () => npc.active && npc.visible && onlyIf(),
      onInteract: async () => {
        npc.paused = true;
        npc.faceTowards(this.player);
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
      // Skipped ahead (debug overlay): go straight to facing the shelves.
      this.beginShelfTask();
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
      // Milestone 6: the door chimes and the mysterious man walks in.
    }
    this.controls.setEnabled(true);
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
