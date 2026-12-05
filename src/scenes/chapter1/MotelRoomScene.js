// CHAPTER 1, SEQUENCE 2: THE MOTEL. Scenes 5-6: Room 3.
//
// SCENE 5  Settling in: a moment to breathe. The player looks around (bed,
//          window, television, bathroom, phone).
// SCENE 6  A knock. Todd opens the door: the police officer from town. He's a
//          huge fan of Todd's detective career. The sequence ends with Todd
//          dealing with this unexpected visitor.
//
//   spawn 'door'  coming in (from town, with the key)
//   spawn 'end'   Continue after the end: the end card again

import * as Phaser from 'phaser';
import { DEPTH } from '../../config.js';
import { PALETTE } from '../../data/palette.js';
import { propTextureKey } from '../../data/assets.js';
import { buildTiledMap } from '../../systems/TiledMap.js';
import { gameState } from '../../systems/GameState.js';
import { saveGame } from '../../systems/SaveGame.js';
import { Audio } from '../../systems/Audio.js';
import { Sfx } from '../../systems/Sfx.js';
import { Cinematic } from '../../systems/Cinematic.js';
import { fadeIn } from '../../systems/SceneTransition.js';
import { Player } from '../../objects/Player.js';
import { NPC } from '../../objects/NPC.js';
import { showBubble } from '../../ui/Bubble.js';
import { showEndCard } from '../../ui/EndCard.js';

// The things to look at in the room (map interactables), and how many he
// looks at before the knock.
const ROOM_THINGS = ['room3_bed', 'room3_window', 'room3_tv', 'room3_bathroom', 'room3_phone'];
const LOOKS_BEFORE_KNOCK = 3;
const KNOCK_AGAIN_MS = 7000;

export class MotelRoomScene extends Phaser.Scene {
  constructor() {
    super('MotelRoomScene');
  }

  create(data = {}) {
    gameState.currentScene = 'MotelRoomScene';
    gameState.timeline = 'present';
    // (Phaser reuses this scene object: reset everything.)
    this.ending = false;
    this.knocked = false;
    this.footstepSurface = 'wood';
    fadeIn(this);
    Audio.music(null, { fade: 1500 });
    Audio.ambience('amb_apartment', { fade: 2000 });   // a quiet room, a clock, the road outside

    this.cine = new Cinematic(this);
    this.room = buildTiledMap(this, 'motel_room');
    this.points = Object.fromEntries(this.room.getObjects('spawn_points').map((p) => [p.name, { x: p.x, y: p.y }]));
    this.addLighting();

    // The door, closed (in the bottom wall).
    const frame = this.points.door_frame;
    this.door = this.add.image(frame.x + 8, frame.y, propTextureKey('motel_room_door')).setOrigin(0, 1).setDepth(DEPTH.wallDecor + 1);

    const start = this.points.door;
    this.todd = new Player(this, start.x, start.y, 'player_coat');
    this.todd.faceDirection('up');
    this.room.addColliders(this.todd);
    // (A small room, narrower than the screen: the camera just holds it in the
    // middle. No camera bounds, or it would sit against the left edge.)
    this.cameras.main.removeBounds().centerOn(this.room.map.widthInPixels / 2, this.room.map.heightInPixels / 2);

    const interactions = this.cine.playable(this.todd);
    interactions.addFromMap(this.room);
    this.addDoor();

    if (data.spawn === 'end') { this.playEnd(); return; }
    if (gameState.getFlag('officerVisited')) { this.playEnd(); return; }
    Sfx.doorClose();
    this.cine.giveControl('ch1_settle_in');
    // Checkpoint: in the room.
    saveGame({ scene: 'MotelRoomScene', spawn: 'door' });
    this.cine.ui.showSaving();
  }

  // How many of the room's things he has looked at.
  looksAround() {
    return ROOM_THINGS.filter((name) => gameState.examined[name]).length;
  }

  // ---------------------------------------------------------------------------
  // SCENE 6: the knock
  // ---------------------------------------------------------------------------

  addDoor() {
    const at = this.points.answer_door;
    this.cine.interactions.add({
      x: at.x - 16, y: at.y + 2, width: 32, height: 16, promptY: at.y - 6, priority: 1,
      isAvailable: () => this.knocked && !gameState.getFlag('officerVisited'),
      onInteract: () => this.answerDoor(),
    });
  }

  async knock() {
    this.knocked = true;
    const cine = this.cine;
    cine.takeControl({ bars: false });
    await cine.wait(300);
    Sfx.knock();
    await cine.wait(600);
    this.todd.faceDirection('down');
    await showBubble(this, this.todd, '!', 800);
    cine.giveControl('ch1_answer_door');
    // Knocks again now and then until he answers.
    this.knockAgain = this.time.addEvent({ delay: KNOCK_AGAIN_MS, loop: true, callback: () => Sfx.knock() });
  }

  async answerDoor() {
    const cine = this.cine;
    this.knockAgain?.remove();
    cine.takeControl();
    const at = this.points.answer_door;
    this.todd.setPosition(at.x, at.y);
    this.todd.faceDirection('down');
    await this.todd.playInteract(350);
    Sfx.door();
    this.door.setTexture(propTextureKey('motel_room_door_open'));
    // The officer, in the doorway.
    const o = this.points.officer;
    const officer = new NPC(this, o.x, o.y - 14, 'police_officer', { facing: 'up' });
    officer.setDepth(o.y);
    // The camera drops to the doorway, so the two of them stay clear of the
    // dialogue box (the dark below the room is the walkway outside).
    const cam = this.cameras.main;
    // He steps back to let the door open.
    this.todd.play('player_coat-walk-down', true);
    await cine.tween({ targets: this.todd, y: at.y - 12, duration: 350 });
    this.todd.faceDirection('down');
    await cine.tween({ targets: cam, scrollY: cam.scrollY + 60, duration: 700, ease: 'Sine.easeInOut' });
    gameState.setFlag('officerVisited');
    await cine.say('ch1_officer_door');
    await cine.wait(500);
    await cine.say('ch1_officer_after');
    // The end of sequence 2. Checkpoint (sequence 3 starts from here).
    saveGame({ scene: 'MotelRoomScene', spawn: 'end' });
    cine.ui.showSaving();
    gameState.setObjective(null);
    await cine.wait(1200);
    showEndCard(this, cine, 'The Motel');
  }

  // Continue after the end: the room, then the card.
  async playEnd() {
    await this.cine.wait(1800);
    showEndCard(this, this.cine, 'The Motel');
  }

  // ---------------------------------------------------------------------------
  // Lighting: daylight through the window, the bedside lamp.
  // ---------------------------------------------------------------------------

  addLighting() {
    const light = this.add.graphics().setDepth(DEPTH.overlay - 2).setBlendMode(Phaser.BlendModes.ADD);
    const lamp = this.points.light_lamp;
    light.fillStyle(PALETTE.amber, 0.08); light.fillEllipse(lamp.x, lamp.y, 110, 60);
    light.fillStyle(PALETTE.amber, 0.08); light.fillEllipse(lamp.x, lamp.y, 60, 32);
    // Daylight falling from the window onto the carpet.
    light.fillStyle(PALETTE.cream, 0.06);
    light.fillPoints([{ x: 108, y: 48 }, { x: 144, y: 48 }, { x: 160, y: 110 }, { x: 120, y: 110 }], true);
  }

  update(time) {
    this.cine.update(time);
    // After a little while looking around: a knock at the door.
    if (!this.knocked && !this.ending && this.cine.inControl && !this.cine.ui.isBusy() && !this.cine.ui.justClosedDialogue(1200) && this.looksAround() >= LOOKS_BEFORE_KNOCK) {
      this.knock();
    }
  }
}
