// CHAPTER 1, SEQUENCE 2: THE MOTEL. Scene 1: walking through Dullsville.
//
// The player walks Todd from the station to the motel (the paper map, M,
// shows the way). On the way he passes a police officer, who stops, turns
// round for another look, suddenly recognises him and starts towards him,
// until an old lady stops him for a chat. It all happens to the side: the
// player keeps walking. (Why the officer cares comes later, at the motel.)
//
//   spawn 'from_station'       off the platform (the start of sequence 2)
//   spawn 'platform'           straight on from sequence 1's map moment:
//                              data.at = where he was standing
//   spawn 'from_motel_office'  coming out of the motel office
//   spawn 'from_room_3'        (not used yet: sequence 2 ends in the room)
//
// The motel office door is a doorway (MotelScene). Room 3's door opens once
// he has the key (MotelRoomScene).

import * as Phaser from 'phaser';
import { DEPTH } from '../../config.js';
import { PALETTE } from '../../data/palette.js';
import { buildTiledMap } from '../../systems/TiledMap.js';
import { gameState } from '../../systems/GameState.js';
import { saveGame } from '../../systems/SaveGame.js';
import { Audio } from '../../systems/Audio.js';
import { Sfx } from '../../systems/Sfx.js';
import { Cinematic } from '../../systems/Cinematic.js';
import { addExits } from '../../systems/Exits.js';
import { fadeIn, fadeToScene } from '../../systems/SceneTransition.js';
import { Player } from '../../objects/Player.js';
import { NPC } from '../../objects/NPC.js';
import { showBubble } from '../../ui/Bubble.js';

const MORNING = { colour: PALETTE.amber, alpha: 0.12 };   // the same low sun as the station
const NOTICE_NEAR = 70;     // the officer "clocks" Todd when they pass this close...
const NOTICE_FAR = 60;      // ...and reacts once they're this far apart again

export class TownScene extends Phaser.Scene {
  constructor() {
    super('TownScene');
  }

  create(data = {}) {
    gameState.currentScene = 'TownScene';
    gameState.timeline = 'present';
    // (Phaser reuses this scene object: reset everything.)
    this.officer = null;
    this.officerState = 'none';
    this.closestToOfficer = Infinity;
    this.footstepSurface = 'pavement';
    fadeIn(this);
    Audio.music(null, { fade: 2500 });
    Audio.ambience('amb_town', { fade: 2000 });

    this.cine = new Cinematic(this);
    this.room = buildTiledMap(this, 'town');
    const { widthInPixels: w, heightInPixels: h } = this.room.map;
    this.add.rectangle(0, 0, w, h, MORNING.colour, MORNING.alpha).setOrigin(0).setDepth(DEPTH.overlay - 3).setBlendMode(Phaser.BlendModes.ADD);

    const spawn = data.spawn ?? 'from_station';
    const start = data.at ?? this.room.getSpawnPoint(spawn === 'platform' ? 'from_station' : spawn);
    this.todd = new Player(this, start.x, start.y, 'player_coat');
    this.todd.faceDirection('down');
    this.room.addColliders(this.todd);
    this.cameras.main.startFollow(this.todd, true, 0.1, 0.1);
    this.cameras.main.setFollowOffset(0, 16);

    // Walking him; the doors.
    this.cine.playable(this.todd);
    addExits(this, this.room, this.todd);
    this.addRoomDoor();

    // The officer: only the first time through town.
    if (!gameState.getFlag('officerNoticedTodd') && (spawn === 'from_station' || spawn === 'platform')) this.addOfficer();

    this.cine.giveControl(gameState.getFlag('hasRoomKey') ? 'ch1_go_to_room' : 'ch1_go_to_motel');
    // Checkpoint: in town, on the way to the motel.
    if (spawn === 'from_station' || spawn === 'platform') {
      saveGame({ scene: 'TownScene', spawn: 'from_station' });
      this.cine.ui.showSaving();
    }
  }

  // For the paper map's "you are here".
  whereOnTownMap() {
    return { x: this.todd.x, y: this.todd.y };
  }

  // Room 3's door (the key comes from the receptionist).
  addRoomDoor() {
    const door = this.room.getSpawnPoint('room_3_door');
    this.cine.interactions.add({
      x: door.x - 6, y: door.y - 12, width: 12, height: 16, promptY: door.y - 16,
      isAvailable: () => gameState.getFlag('hasRoomKey'),
      onInteract: () => {
        this.cine.takeControl({ bars: false });
        Sfx.keyJingle();
        this.time.delayedCall(300, () => { Sfx.door(); fadeToScene(this, 'MotelRoomScene', { spawn: 'door' }, { quiet: true }); });
      },
    });
  }

  // ---------------------------------------------------------------------------
  // The officer who recognises him
  // ---------------------------------------------------------------------------

  addOfficer() {
    const from = this.room.getSpawnPoint('officer_start');
    const to = this.room.getSpawnPoint('officer_walk_to');
    // He walks his beat along Station Road, up and down, until he passes Todd.
    this.officer = new NPC(this, to.x, from.y, 'police_officer', { facing: 'left', speed: 30 });
    this.officer.blocker = this.todd;
    this.physics.add.collider(this.todd, this.officer);
    this.officer.walkPath([{ x: from.x, y: from.y }, { x: to.x, y: to.y }], { loop: true });
    this.officerState = 'walking';
  }

  // Each frame while he walks: has he passed Todd yet?
  watchOfficer() {
    const officer = this.officer;
    const distance = Phaser.Math.Distance.Between(officer.x, officer.y, this.todd.x, this.todd.y);
    this.closestToOfficer = Math.min(this.closestToOfficer, distance);
    const passed = this.closestToOfficer < NOTICE_NEAR && distance > NOTICE_FAR;
    // (If Todd hurries past without coming close, the officer still spots him
    // from behind once Todd is across the road and on his way.)
    const onScreen = this.cameras.main.worldView.contains(officer.x, officer.y - 16);
    const leaving = this.todd.y > officer.y + 40 && distance < 180 && onScreen;
    if (passed || leaving) this.officerNotices();
  }

  // He stops, turns round for another look, suddenly recognises him, and
  // starts towards him... and gets stopped for a chat.
  async officerNotices() {
    const officer = this.officer;
    this.officerState = 'noticed';
    gameState.setFlag('officerNoticedTodd');
    officer.stopWalking();
    await this.cine.wait(500);
    officer.faceTowards(this.todd);                       // another look
    await showBubble(this, officer, '?', 1000);
    await this.cine.wait(250);
    officer.faceTowards(this.todd);
    showBubble(this, officer, '!', 900);                   // it's him!
    await this.cine.wait(500);
    // Towards Todd: along the sidewalk, a few steps his way.
    const towards = Math.sign(this.todd.x - officer.x) || 1;
    const stepTo = officer.x + towards * 28;
    officer.walkTo(stepTo, officer.y, { speed: 44 });
    // An old lady comes up behind him: "Officer!"
    const lady = new NPC(this, officer.x - towards * 70, officer.y, 'civ_elderly', { facing: towards > 0 ? 'right' : 'left', speed: 46 });
    lady.blocker = this.todd;
    this.physics.add.collider(this.todd, lady);
    lady.walkTo(stepTo - towards * 18, officer.y);
    await this.cine.wait(700);
    showBubble(this, lady, 'Officer!', 1000);
    await this.cine.wait(300);
    officer.stopWalking();
    officer.faceTowards(lady);
    await this.cine.wait(900);
    officer.faceTowards(this.todd);                       // a glance back...
    await this.cine.wait(500);
    officer.faceTowards(lady);                            // ...but she's talking
    this.officerState = 'chatting';
    // They stay there chatting (she does most of the talking).
    for (let i = 0; this.scene.isActive() && i < 40; i++) {
      await showBubble(this, i % 3 === 2 ? officer : lady, '...', 1300);
      await this.cine.wait(500);
      if (lady.route == null) lady.faceTowards(officer);
    }
  }

  update(time) {
    this.cine.update(time);
    if (this.officerState === 'walking') this.watchOfficer();
  }
}
