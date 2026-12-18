// CHAPTER 1: Room 3 at the motel (sequences 2 and 3).
//
// SEQUENCE 2
//   Settling in: a moment to breathe. The player looks around (bed, window,
//   television, bathroom, phone). A knock: the police officer from town, a
//   huge fan of Todd's detective career.
//   The next morning: another knock. The officer again, offering to show him
//   round town. Todd isn't keen, but gives in: out to the tour (TownScene).
// SEQUENCE 3
//   Back with the stranger's note. The Detective Standing is introduced, then
//   the riddle on the note can be worked out (RiddleScene). Working it out
//   ends the sequence.
//
//   spawn 'door'      coming in from town
//   spawn 'morning'   the next morning (also Continue)
//   spawn 'end'       (older saves: the end of sequence 2 used to be here)
//   spawn 'seq3_end'  Continue after sequence 3: the end card again, then on
//   spawn 'free'      after the end card: the sandbox (free roam, PULSE townsfolk)
//
// Which part plays comes from the story flags, so every Continue lands in
// the right one.

import * as Phaser from 'phaser';
import { DEPTH } from '../../config.js';
import { PALETTE } from '../../data/palette.js';
import { propTextureKey } from '../../data/assets.js';
import { RIDDLE } from '../../data/riddle.js';
import { buildTiledMap } from '../../systems/TiledMap.js';
import { gameState } from '../../systems/GameState.js';
import { saveGame } from '../../systems/SaveGame.js';
import { Audio } from '../../systems/Audio.js';
import { Sfx } from '../../systems/Sfx.js';
import { Cinematic } from '../../systems/Cinematic.js';
import { openStanding } from '../../systems/DetectiveStanding.js';
import { addNotebookEntry } from '../../systems/Notebook.js';
import { fadeIn, fadeToScene } from '../../systems/SceneTransition.js';
import { Player } from '../../objects/Player.js';
import { NPC } from '../../objects/NPC.js';
import { showBubble } from '../../ui/Bubble.js';
import { showCaption } from '../../ui/Caption.js';
import { showEndCard } from '../../ui/EndCard.js';
import { GameClock } from '../../systems/GameClock.js';
import { openRiddle } from './RiddleScene.js';

// The things to look at in the room (map interactables), and how many he
// looks at before the knock.
const ROOM_THINGS = ['room3_bed', 'room3_window', 'room3_tv', 'room3_bathroom', 'room3_phone'];
const LOOKS_BEFORE_KNOCK = 3;
const KNOCK_AGAIN_MS = 7000;
const BY_THE_BED = { x: 54, y: 110 };   // where he is in the morning
const NOTE_ON_BED = { x: 53, y: 62 };   // where the stranger's note lies (sequence 3)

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
    this.mode = 'night';        // 'night' | 'morning' | 'seq3' | 'free'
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

    const flag = (name) => gameState.getFlag(name);
    if (flag('riddleSolved') && data.spawn === 'free') { this.playSandbox(); return; }
    if (flag('riddleSolved')) { this.playEnd('The First Lead'); return; }
    if (flag('hasStrangerNote')) { this.playBackWithNote(); return; }
    if (flag('officerVisited') && !flag('tourOffered')) { this.playMorning(); return; }
    if (flag('officerVisited')) { this.mode = 'free'; this.cine.giveControl(null); return; }   // (nothing left to do here)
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
  // The door: answering it (both visits), or going out (sequence 3)
  // ---------------------------------------------------------------------------

  addDoor() {
    const at = this.points.answer_door;
    this.cine.interactions.add({
      x: at.x - 16, y: at.y + 2, width: 32, height: 16, promptY: at.y - 6, priority: 1,
      isAvailable: () => this.knocked || this.mode === 'seq3' || this.mode === 'free',
      onInteract: () => {
        if (this.knocked) this.answerDoor();
        else this.goOut();
      },
    });
  }

  async goOut() {
    this.cine.takeControl({ bars: false });
    await this.todd.playInteract(300);
    Sfx.door();
    fadeToScene(this, 'TownScene', { spawn: 'from_room_3' }, { quiet: true });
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

  // Opens the door: the officer is outside.
  async openDoorToOfficer() {
    const cine = this.cine;
    this.knockAgain?.remove();
    this.knocked = false;
    cine.takeControl();
    // He walks the last step or two to the door.
    const at = this.points.answer_door;
    await cine.stepPlayerTo(at.x, at.y);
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
    return officer;
  }

  answerDoor() {
    if (this.mode === 'morning') this.answerDoorMorning();
    else this.answerDoorNight();
  }

  // The first visit (sequence 2): the officer is a fan.
  async answerDoorNight() {
    const cine = this.cine;
    await this.openDoorToOfficer();
    gameState.setFlag('officerVisited');
    await cine.say('ch1_officer_door');
    await cine.wait(500);
    await cine.say('ch1_officer_after');
    // The night passes (PULSE's clock too). Checkpoint: the next morning.
    GameClock.skipToHour(8);
    saveGame({ scene: 'MotelRoomScene', spawn: 'morning' });
    cine.ui.showSaving();
    await cine.wait(900);
    await cine.fadeOut(1500);
    this.scene.start('MotelRoomScene', { spawn: 'morning' });
  }

  // ---------------------------------------------------------------------------
  // Sequence 2 (ending): the next morning, the offer of a tour
  // ---------------------------------------------------------------------------

  async playMorning() {
    const cine = this.cine;
    this.mode = 'morning';
    cine.takeControl({ bars: false });
    this.todd.setPosition(BY_THE_BED.x, BY_THE_BED.y);
    this.todd.faceDirection('down');
    saveGame({ scene: 'MotelRoomScene', spawn: 'morning' });
    await showCaption(this, 'The next morning');
    await cine.wait(400);
    this.knock();
  }

  async answerDoorMorning() {
    const cine = this.cine;
    await this.openDoorToOfficer();
    await cine.say('ch1_tour_offer');
    gameState.setFlag('tourOffered');
    // Checkpoint: the tour (it starts outside the room).
    saveGame({ scene: 'TownScene', spawn: 'tour' });
    cine.ui.showSaving();
    await cine.wait(600);
    fadeToScene(this, 'TownScene', { spawn: 'tour' });
  }

  // ---------------------------------------------------------------------------
  // Sequence 3: back with the note. The Detective Standing; the riddle.
  // ---------------------------------------------------------------------------

  async playBackWithNote() {
    const cine = this.cine;
    this.mode = 'seq3';
    this.addNote();
    if (gameState.getFlag('standingIntroduced')) {
      cine.giveControl('ch1_solve_riddle');
      return;
    }
    // The first time: the Detective Standing is introduced.
    cine.takeControl({ bars: false });
    Sfx.doorClose();
    await cine.wait(800);
    await cine.say('ch1_room_note');
    await cine.wait(300);
    gameState.setFlag('standingIntroduced');
    await openStanding(this, cine.controls, { intro: true });
    cine.giveControl('ch1_solve_riddle');
    // Checkpoint: in the room with the note.
    saveGame({ scene: 'MotelRoomScene', spawn: 'door' });
    cine.ui.showSaving();
  }

  // The stranger's note, on the bed (E on the bed reads it).
  addNote() {
    const note = this.add.graphics().setDepth(91);
    note.fillStyle(PALETTE.black, 0.4).fillRect(NOTE_ON_BED.x - 3, NOTE_ON_BED.y - 1, 8, 6);
    note.fillStyle(PALETTE.cream, 1).fillRect(NOTE_ON_BED.x - 4, NOTE_ON_BED.y - 2, 8, 6);
    note.fillStyle(PALETTE.slate, 1).fillRect(NOTE_ON_BED.x - 3, NOTE_ON_BED.y - 1, 5, 1).fillRect(NOTE_ON_BED.x - 3, NOTE_ON_BED.y + 1, 6, 1);
    this.tweens.add({ targets: note, alpha: 0.75, duration: 700, yoyo: true, repeat: -1 });   // (a little shimmer: look here)
    this.note = note;
    this.cine.interactions.add({
      x: 28, y: 82, width: 50, height: 14, promptY: NOTE_ON_BED.y - 8, priority: 2,
      isAvailable: () => this.mode === 'seq3' && !gameState.getFlag('riddleSolved'),
      onInteract: () => this.readNote(),
    });
  }

  async readNote() {
    const cine = this.cine;
    cine.takeControl({ bars: false });
    this.todd.faceDirection('up');
    Sfx.paper();
    const result = await openRiddle(this, cine.controls);
    if (!result?.solved) { cine.giveControl('ch1_solve_riddle'); return; }
    // Worked out.
    gameState.setFlag('riddleSolved');
    await cine.say(RIDDLE.solvedDialogue);
    addNotebookEntry(this, 'riddle_answer');
    // The end of sequence 3. Checkpoint.
    saveGame({ scene: 'MotelRoomScene', spawn: 'seq3_end' });
    cine.ui.showSaving();
    gameState.setObjective(null);
    await cine.wait(1600);
    showEndCard(this, cine, 'The First Lead', { next: () => this.toSandbox() });
  }

  // Continue after the end: the room, then the card.
  async playEnd(title) {
    if (gameState.getFlag('hasStrangerNote')) this.addNote();
    await this.cine.wait(1800);
    showEndCard(this, this.cine, title, { next: () => this.toSandbox() });
  }

  // ---------------------------------------------------------------------------
  // After the story so far: the sandbox. Dullsville is open to walk around,
  // with townsfolk to meet, each run by a random PULSE personality (TownScene).
  // ---------------------------------------------------------------------------

  toSandbox() {
    saveGame({ scene: 'MotelRoomScene', spawn: 'free' });
    this.scene.start('MotelRoomScene', { spawn: 'free' });
  }

  playSandbox() {
    this.mode = 'free';
    if (gameState.getFlag('hasStrangerNote')) this.addNote();
    this.cine.giveControl('ch1_free_roam');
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
    if (this.mode === 'night' && !this.knocked && !this.ending && !gameState.getFlag('officerVisited') && this.cine.inControl && !this.cine.ui.isBusy() && !this.cine.ui.justClosedDialogue(1200) && this.looksAround() >= LOOKS_BEFORE_KNOCK) {
      this.knock();
    }
  }
}
