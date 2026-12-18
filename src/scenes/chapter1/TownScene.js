// CHAPTER 1: walking around Dullsville (sequences 2 and 3).
//
// SEQUENCE 2  The player walks Todd from the station to the motel (the paper
//             map, M, shows the way). On the way he passes a police officer,
//             who stops, turns round for another look, suddenly recognises
//             him and starts towards him, until an old lady stops him for a
//             chat. It all happens to the side: the player keeps walking.
//   ...ending The next morning the officer shows him round town (the tour,
//             below): he walks to a stop, waits there, and only talks once
//             the player comes up and talks to him (E). The last stop, at the
//             sheriff's office, is the conversation about Todd's last case.
//             Then "Return to the motel." Reaching it ends sequence 2.
// SEQUENCE 3  The next day: to the police station (the sheriff's office, its
//             own scene). Coming out, a man he doesn't know gives him a note
//             and drives off. Then back to the motel, to Room 3.
//
//   spawn 'from_station'       off the platform (the start of sequence 2)
//   spawn 'platform'           straight on from sequence 1's map moment:
//                              data.at = where he was standing
//   spawn 'from_motel_office'  coming out of the motel office
//   spawn 'from_room_3'        coming out of Room 3
//   spawn 'tour'               the tour (from the room, or Continue): the
//                              officer starts from the last stop talked through
//   spawn 'seq3_start'         the start of sequence 3 ("The next day")
//   spawn 'from_police'        coming out of the police station (the man
//                              with the note is waiting, the first time)
//
// THE SANDBOX  After the riddle (the story so far), the town is open: every
//             door works, and townsfolk wander the streets, each with a
//             random PULSE personality (src/systems/PulseWorld.js). Walk up
//             and press E to talk; F9 shows what PULSE is thinking.
//
// The motel office door is a doorway (MotelScene). Room 3's door opens with
// the key (MotelRoomScene). The sheriff's office door is the police station.

import * as Phaser from 'phaser';
import { DEPTH } from '../../config.js';
import { PALETTE } from '../../data/palette.js';
import { propTextureKey } from '../../data/assets.js';
import { fillPlaceholders } from '../../data/storyConfig.js';
import { buildTiledMap } from '../../systems/TiledMap.js';
import { gameState } from '../../systems/GameState.js';
import { saveGame } from '../../systems/SaveGame.js';
import { Audio } from '../../systems/Audio.js';
import { Sfx } from '../../systems/Sfx.js';
import { Cinematic } from '../../systems/Cinematic.js';
import { addExits } from '../../systems/Exits.js';
import { addNotebookEntry } from '../../systems/Notebook.js';
import { PathFinder } from '../../systems/PathFinder.js';
import { fadeIn, fadeToScene } from '../../systems/SceneTransition.js';
import { Player } from '../../objects/Player.js';
import { NPC } from '../../objects/NPC.js';
import { showBubble, showMarker } from '../../ui/Bubble.js';
import { showCaption } from '../../ui/Caption.js';
import { showEndCard } from '../../ui/EndCard.js';
import { GameClock } from '../../systems/GameClock.js';
import { PulseWorld } from '../../systems/PulseWorld.js';
import { openPulseTalk } from '../PulseTalkScene.js';

const MORNING = { colour: PALETTE.amber, alpha: 0.12 };   // the same low sun as the station
const NOTICE_NEAR = 70;     // the officer "clocks" Todd when they pass this close...
const NOTICE_FAR = 60;      // ...and reacts once they're this far apart again

// The tour. Each stop: the map point he waits at, what he says there, and
// the story flag that says it's done. The last one is the sheriff's office.
const TOUR_STOPS = [
  { point: 'tour_1', dialogue: 'ch1_tour_park', flag: 'tourStop1' },
  { point: 'tour_2', dialogue: 'ch1_tour_bandstand', flag: 'tourStop2' },
  { point: 'tour_3', dialogue: 'ch1_tour_hall', flag: 'tourStop3' },
  { point: 'tour_4', dialogue: 'ch1_tour_diner', flag: 'tourStop4' },
  { point: 'tour_5', final: true },
];
const TOUR_SPEED = 40;      // the officer's walking speed (Todd walks at 60)
const LEASH_FAR = 110;      // if Todd falls this far behind, the officer stops and waits...
const LEASH_NEAR = 70;      // ...until he's this close again
const CALL_EVERY_MS = 5000; // how often he calls "This way!" while waiting for him to catch up
const STUCK_MS = 3000;      // not moving this long (and nothing in his way): he works out his route again
const CAR_FROM_BELOW = 260; // the stranger's car drives in from this far down Main Street
const CAR_SIDE = 8;         // how far left of the car's middle he gets in and out
const WANDER_PAUSE_MS = [1500, 6000];  // sandbox townsfolk: how long they stand about between walks
const WANDER_SPEED = [22, 34];         // ...and how fast they walk
const FAR_FROM_TODD = 60;              // they start at least this far from him
const SEES_FROM = 90;                  // townsfolk this close see what Todd does to someone
const CHAT_NEAR = 18;                  // two townsfolk passing this close may stop for a word
const CHAT_CHANCE = 0.3;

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
    this.tour = null;
    this.ending = false;
    this.toldToGoToRoom = false;
    this.footstepSurface = 'pavement';
    this.townsfolk = [];
    fadeIn(this);
    Audio.music(null, { fade: 2500 });
    Audio.ambience('amb_town', { fade: 2000 });

    this.cine = new Cinematic(this);
    this.room = buildTiledMap(this, 'town');
    const { widthInPixels: w, heightInPixels: h } = this.room.map;
    this.add.rectangle(0, 0, w, h, MORNING.colour, MORNING.alpha).setOrigin(0).setDepth(DEPTH.overlay - 3).setBlendMode(Phaser.BlendModes.ADD);
    this.motelGrounds = this.room.getObjects('interactables').find((o) => o.name === 'motel_grounds');

    const spawn = data.spawn ?? 'from_station';
    this.spawn = spawn;
    const start = data.at ?? this.room.getSpawnPoint(this.spawnPointFor(spawn));
    this.todd = new Player(this, start.x, start.y, 'player_coat');
    this.todd.faceDirection('down');
    this.room.addColliders(this.todd);
    this.cameras.main.startFollow(this.todd, true, 0.1, 0.1);
    this.cameras.main.setFollowOffset(0, 16);

    // Walking him; the doors.
    this.cine.playable(this.todd);
    addExits(this, this.room, this.todd, { canUse: (exit) => this.canUseDoor(exit), onRefused: (exit) => this.refuseDoor(exit) });
    this.addRoomDoor();

    // What happens here depends on how far the story has got.
    if (gameState.getFlag('tourOffered') && !gameState.getFlag('tourDone')) { this.startTour(spawn === 'tour'); return; }
    if (spawn === 'seq3_start') { this.playNextDay(); return; }
    if (spawn === 'from_police' && gameState.getFlag('askedPoliceAboutJR') && !gameState.getFlag('metStranger')) { this.playStranger(); return; }

    // The officer: only the first time through town.
    if (!gameState.getFlag('officerNoticedTodd') && (spawn === 'from_station' || spawn === 'platform')) this.addOfficer();

    if (gameState.getFlag('riddleSolved')) this.startSandbox();
    this.cine.giveControl(this.currentObjective());
    // Checkpoint: in town, on the way to the motel.
    if (spawn === 'from_station' || spawn === 'platform') {
      saveGame({ scene: 'TownScene', spawn: 'from_station' });
      this.cine.ui.showSaving();
    }
  }

  spawnPointFor(spawn) {
    if (spawn === 'platform') return 'from_station';
    if (spawn === 'tour' || spawn === 'seq3_start') return 'from_room_3';
    return spawn;
  }

  // The objective while walking around town, from the story so far.
  currentObjective() {
    const flag = (name) => gameState.getFlag(name);
    if (!flag('tourOffered')) return flag('hasRoomKey') ? 'ch1_go_to_room' : 'ch1_go_to_motel';
    if (!flag('tourDone')) return 'ch1_follow_officer';
    if (!flag('sequence2Complete')) return 'ch1_return_motel';
    if (!flag('askedPoliceAboutJR')) return 'ch1_go_police';
    if (!flag('riddleSolved')) return this.toldToGoToRoom ? 'ch1_go_to_room_note' : 'ch1_return_motel';
    return 'ch1_free_roam';
  }

  // For the paper map's "you are here".
  whereOnTownMap() {
    return { x: this.todd.x, y: this.todd.y };
  }

  // For the paper map: the officer, while he's showing Todd round.
  townMapMarkers() {
    const officer = this.tour?.officer;
    return officer?.active ? [{ x: officer.x, y: officer.y, label: fillPlaceholders('Officer {officerName}') }] : [];
  }

  // Plays a thought (or any dialogue) while he's walking around, then gives
  // him back control.
  async think(dialogueId) {
    this.cine.takeControl({ bars: false });
    await this.cine.say(dialogueId);
    this.cine.giveControl(this.currentObjective());
  }

  // ---------------------------------------------------------------------------
  // Doors
  // ---------------------------------------------------------------------------

  // Room 3's door (the key comes from the receptionist). Open before the
  // officer's first visit, and again in sequence 3 once he has the note.
  addRoomDoor() {
    const door = this.room.getSpawnPoint('room_3_door');
    this.cine.interactions.add({
      x: door.x - 6, y: door.y - 12, width: 12, height: 16, promptY: door.y - 16,
      isAvailable: () => gameState.getFlag('hasRoomKey') && (!gameState.getFlag('officerVisited') || gameState.getFlag('hasStrangerNote')),
      onInteract: () => {
        this.cine.takeControl({ bars: false });
        Sfx.keyJingle();
        this.time.delayedCall(300, () => { Sfx.door(); fadeToScene(this, 'MotelRoomScene', { spawn: 'door' }, { quiet: true }); });
      },
    });
  }

  // The doorways in the map (the motel office, the police station).
  canUseDoor(exit) {
    const flag = (name) => gameState.getFlag(name);
    if (flag('riddleSolved')) return true;   // the sandbox: everywhere is open
    if (exit.name === 'motel_office') return !flag('tourOffered');   // (reception is done with by then)
    if (exit.name === 'police_station') return flag('sequence2Complete') && !flag('askedPoliceAboutJR');
    return true;
  }

  async refuseDoor(exit) {
    // A step back out of the doorway, so it doesn't ask again straight away.
    this.todd.stop();
    this.todd.y += 8;
    this.todd.faceDirection('down');
    const touring = gameState.getFlag('tourOffered') && !gameState.getFlag('tourDone');
    if (touring) return this.think('ch1_tour_not_now');
    if (exit.name === 'motel_office') return this.think('ch1_motel_office_not_now');
    if (exit.name === 'police_station') return this.think(gameState.getFlag('askedPoliceAboutJR') ? 'ch1_police_done' : 'ch1_police_not_now');
    return undefined;
  }

  // ---------------------------------------------------------------------------
  // Sequence 2: the officer who recognises him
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

  // ---------------------------------------------------------------------------
  // Sequence 2 (ending): the tour
  //
  // tour.state:  'walking'  on his way to the next stop (waits if Todd falls behind)
  //              'waiting'  at a stop, with a "!" over him, until Todd talks to him
  //              'talking'  the conversation at the stop
  //              'leaving'  the end: back into the sheriff's office
  // ---------------------------------------------------------------------------

  startTour(placeTodd) {
    this.finder = new PathFinder(this, this.room);
    // He starts from the last stop already talked through (or outside Room 3).
    const done = TOUR_STOPS.filter((stop) => stop.flag && gameState.getFlag(stop.flag)).length;
    const from = this.room.getSpawnPoint(done === 0 ? 'tour_start' : TOUR_STOPS[done - 1].point);
    const officer = new NPC(this, from.x, from.y, 'police_officer', { facing: 'left', speed: TOUR_SPEED });
    officer.blocker = this.todd;
    this.physics.add.collider(this.todd, officer);
    this.tour = { officer, index: done, state: 'walking', marker: null, calledAt: 0, stuck: { x: from.x, y: from.y, ms: 0 } };
    // On Continue, Todd stands just by him.
    if (placeTodd && done > 0) {
      const spot = this.finder.nearestFree(from.x, from.y + 22);
      if (spot) this.todd.setPosition(spot.c * 8 + 4, spot.r * 8 + 4);
    }
    officer.faceTowards(this.todd);
    this.todd.faceTowards(officer.x, officer.y);
    this.cameras.main.centerOn(this.todd.x, this.todd.y + 16);

    // Talking to him when he's waiting at a stop (only then: never from afar).
    this.cine.interactions.add({
      getRect: () => officer.getInteractRect(),
      getPromptY: () => officer.y - 46,
      priority: 2,
      isAvailable: () => this.tour?.state === 'waiting' && officer.active,
      onInteract: () => this.talkAtStop(),
    });
    this.addEdgeArrow();
    this.cine.giveControl('ch1_follow_officer');
    this.time.delayedCall(400, () => {
      if (done === 0) showBubble(this, officer, 'This way!', 1200);
      this.walkToStop();
    });
  }

  // Off to the next stop.
  walkToStop() {
    const tour = this.tour;
    const officer = tour.officer;
    const stop = TOUR_STOPS[tour.index];
    const target = this.room.getSpawnPoint(stop.point);
    tour.state = 'walking';
    tour.marker?.remove();
    tour.marker = null;
    // (Each walk gets a number. If he has to set off again from where he is,
    // the old walk ends, and its number no longer matches, so it's ignored.)
    tour.leg = (tour.leg ?? 0) + 1;
    const leg = tour.leg;
    const route = this.finder.find({ x: officer.x, y: officer.y }, target) ?? [target];
    officer.walkPath(route, { speed: TOUR_SPEED }).then(() => {
      if (!this.tour || this.tour.leg !== leg || this.tour.state !== 'walking' || !officer.active) return;
      // There: he turns to look for Todd, and waits.
      tour.state = 'waiting';
      officer.paused = false;
      officer.faceTowards(this.todd);
      tour.marker = showMarker(this, officer, '!');
    });
  }

  // Each frame of the tour.
  updateTour(delta) {
    const tour = this.tour;
    const officer = tour.officer;
    if (!officer.active) { this.edgeArrow?.clear(); return; }
    const distance = Phaser.Math.Distance.Between(officer.x, officer.y, this.todd.x, this.todd.y);
    if (tour.state === 'walking') {
      // Not too far ahead: if Todd falls behind (or wanders off) he stops and
      // waits for him, facing him, calling now and then.
      if (!officer.paused && distance > LEASH_FAR) {
        officer.paused = true;
        officer.faceTowards(this.todd);
      } else if (officer.paused && distance < LEASH_NEAR) {
        officer.paused = false;
      }
      if (officer.paused && this.time.now - tour.calledAt > CALL_EVERY_MS && this.isOnScreen(officer)) {
        tour.calledAt = this.time.now;
        showBubble(this, officer, 'This way!', 1200);
      }
      // Never stuck: if he hasn't moved for a while (and isn't waiting for
      // Todd or for Todd to get out of his way), he works out his route again
      // from where he's standing and walks on. (He never jumps ahead.)
      const route = officer.route;
      const moved = Math.abs(officer.x - tour.stuck.x) + Math.abs(officer.y - tour.stuck.y) > 0.5;
      tour.stuck.x = officer.x; tour.stuck.y = officer.y;
      if (moved || officer.paused || !route || route.blockedMs > 0 || route.waitMs > 0) tour.stuck.ms = 0;
      else if ((tour.stuck.ms += delta) > STUCK_MS) {
        tour.stuck.ms = 0;
        this.walkToStop();
      }
    }
    if (tour.state === 'waiting' && this.cine.inControl) officer.faceTowards(this.todd);
    this.drawEdgeArrow();
  }

  // Todd talks to him at a stop.
  async talkAtStop() {
    const tour = this.tour;
    const officer = tour.officer;
    const stop = TOUR_STOPS[tour.index];
    tour.state = 'talking';
    tour.marker?.remove();
    tour.marker = null;
    const cine = this.cine;
    cine.takeControl({ bars: false });
    officer.faceTowards(this.todd);
    this.todd.faceTowards(officer.x, officer.y);
    if (stop.final) { this.lastStop(); return; }
    await cine.say(stop.dialogue);
    gameState.setFlag(stop.flag);
    tour.index += 1;
    cine.giveControl('ch1_follow_officer');
    // Checkpoint: Continue starts the tour again from here.
    saveGame({ scene: 'TownScene', spawn: 'tour' });
    cine.ui.showSaving();
    await cine.wait(500);
    if (this.tour === tour) this.walkToStop();
  }

  // The last stop: the sheriff's office. His last case comes up.
  async lastStop() {
    const cine = this.cine;
    const officer = this.tour.officer;
    const todd = this.todd;
    await cine.say('ch1_tour_final_1');
    // Todd goes quiet, and looks away.
    await cine.wait(700);
    todd.faceDirection(officer.x > todd.x ? 'left' : 'right');
    await showBubble(this, todd, '...', 1600);
    await cine.wait(400);
    // The officer notices.
    officer.faceTowards(todd);
    await showBubble(this, officer, '...', 1100);
    await cine.wait(400);
    await cine.say('ch1_tour_final_2');
    // No answer. Todd doesn't look round. The officer understands. (So does PULSE.)
    PulseWorld.observe("Todd didn't answer Hayes", { actor: 'player', act: 'ignored_kind_words', target: 'hayes', place: 'street', tags: [] }, ['hayes']);
    await cine.wait(1800);
    await showBubble(this, officer, '...', 1100);
    await cine.wait(1200);
    await cine.say('ch1_tour_final_3');
    // Back to work: into the sheriff's office.
    this.tour.state = 'leaving';
    const door = this.room.getSpawnPoint('sheriff_door');
    const route = this.finder.find({ x: officer.x, y: officer.y }, door) ?? [door];
    officer.paused = false;
    await officer.walkPath(route, { speed: TOUR_SPEED });
    officer.faceDirection('up');
    Sfx.door();
    await officer.disappear(250);
    Sfx.doorClose();
    this.tour = null;
    this.edgeArrow?.clear();
    gameState.setFlag('tourDone');
    PulseWorld.record('hayes', { type: 'shared_activity', activity: 'walk', enjoyment: 40 });   // (the tour, for PULSE: a walk together)
    await cine.wait(600);
    cine.giveControl('ch1_return_motel');
    // Checkpoint: outside the sheriff's office, on the way back.
    saveGame({ scene: 'TownScene', spawn: 'from_police' });
    cine.ui.showSaving();
  }

  // An arrow at the edge of the screen pointing at the officer whenever he's
  // out of sight, so the player can always find him again.
  addEdgeArrow() {
    this.edgeArrow = this.add.graphics().setScrollFactor(0).setDepth(DEPTH.overlay - 4);
  }

  isOnScreen(sprite, margin = 0) {
    const view = this.cameras.main.worldView;
    return sprite.x > view.x + margin && sprite.x < view.right - margin && sprite.y - 16 > view.y + margin && sprite.y - 16 < view.bottom - margin;
  }

  drawEdgeArrow() {
    const g = this.edgeArrow;
    const officer = this.tour?.officer;
    g.clear();
    if (!officer?.active || this.isOnScreen(officer, 4) || !this.cine.inControl) return;
    const view = this.cameras.main.worldView;
    const w = this.scale.width, h = this.scale.height;
    // From the middle of the screen towards him, stopped at the edge.
    const dx = officer.x - (view.x + view.width / 2), dy = officer.y - 16 - (view.y + view.height / 2);
    const angle = Math.atan2(dy, dx);
    const marginX = 14, marginTop = 26, marginBottom = 14;   // (clear of the objective and phone buttons)
    const halfW = w / 2 - marginX, halfH = (dy < 0 ? h / 2 - marginTop : h / 2 - marginBottom);
    const scale = Math.min(halfW / Math.max(Math.abs(dx), 0.001), halfH / Math.max(Math.abs(dy), 0.001));
    const x = Math.round(w / 2 + dx * scale), y = Math.round(h / 2 + dy * scale);
    const pulse = 1 + Math.sin(this.time.now / 180) * 0.15;
    const tip = (len, a) => ({ x: x + Math.cos(angle + a) * len * pulse, y: y + Math.sin(angle + a) * len * pulse });
    const a = tip(10, 0), b = tip(7, 2.4), c = tip(7, -2.4);
    g.fillStyle(PALETTE.black, 1).fillTriangle(a.x, a.y + 1, b.x, b.y + 1, c.x, c.y + 1);
    g.fillStyle(PALETTE.butter, 1).fillTriangle(a.x, a.y, b.x, b.y, c.x, c.y);
    // The same blue badge as on the paper map, so it's clear who it points at.
    g.fillStyle(PALETTE.cream, 1).fillCircle(x, y, 3.5);
    g.fillStyle(PALETTE.blue, 1).fillCircle(x, y, 2.5);
  }

  // Back at the motel after the tour: the end of sequence 2.
  async endSequence2() {
    const cine = this.cine;
    this.ending = true;
    cine.takeControl();
    gameState.setFlag('sequence2Complete');
    // Checkpoint: Continue starts sequence 3.
    saveGame({ scene: 'TownScene', spawn: 'seq3_start' });
    cine.ui.showSaving();
    gameState.setObjective(null);
    await cine.wait(900);
    this.ending = false;   // (showEndCard sets it again)
    showEndCard(this, cine, 'The Motel', { next: () => this.scene.start('TownScene', { spawn: 'seq3_start' }) });
  }

  // ---------------------------------------------------------------------------
  // Sequence 3
  // ---------------------------------------------------------------------------

  // The next day: out of Room 3, to the police station.
  async playNextDay() {
    const cine = this.cine;
    cine.takeControl({ bars: false });
    if (!gameState.getFlag('seq3Started')) GameClock.skipToHour(9);   // (once: not again on Continue)
    gameState.setFlag('seq3Started');
    Sfx.doorClose();
    await showCaption(this, 'The next day');
    cine.giveControl('ch1_go_police');
    // Checkpoint: the start of sequence 3.
    saveGame({ scene: 'TownScene', spawn: 'seq3_start' });
    cine.ui.showSaving();
  }

  // Coming out of the station: a man he doesn't know is waiting. He hands
  // over a note, gets into his car and drives off.
  async playStranger() {
    const cine = this.cine;
    const todd = this.todd;
    cine.takeControl();
    this.finder = new PathFinder(this, this.room);
    // A dark car comes up Main Street from the south and pulls in.
    const at = this.room.getSpawnPoint('stranger_car');
    const car = this.add.image(at.x, at.y + CAR_FROM_BELOW, propTextureKey('car_dark_rear')).setOrigin(0.5, 1).setDepth(at.y + CAR_FROM_BELOW);
    await cine.wait(500);
    Sfx.carPass(0, 0.5);
    todd.faceTowards(car.x, car.y);
    await cine.tween({ targets: car, y: at.y, duration: 2600, ease: 'Quad.easeOut', onUpdate: () => car.setDepth(car.y) });
    await cine.wait(500);
    // A man gets out (the driver's side, on the left) and steps away from it.
    const from = this.room.getSpawnPoint('stranger_start');
    const carSide = { x: at.x - CAR_SIDE, y: from.y };
    const man = new NPC(this, carSide.x, carSide.y, 'anon_man', { facing: 'left', speed: 34 });
    man.setAlpha(0);
    Sfx.door();
    man.appear(200);
    await man.walkTo(from.x, from.y);
    Sfx.doorClose();
    await cine.wait(400);
    // He comes over.
    const meet = { x: Math.round(todd.x + 20), y: Math.round(todd.y) };
    await man.walkPath(this.finder.find(from, meet) ?? [meet]);
    man.faceTowards(todd);
    todd.faceTowards(man.x, man.y);
    await showBubble(this, todd, '?', 900);
    await cine.say('ch1_stranger_1');
    // The note.
    Sfx.paper();
    await todd.playInteract(350);
    gameState.setFlag('metStranger');
    gameState.setFlag('hasStrangerNote');
    addNotebookEntry(this, 'stranger_note');
    await cine.say('ch1_stranger_note');
    // He walks off while Todd is still reading it.
    const back = { x: from.x, y: from.y };
    const walkingAway = man.walkPath(this.finder.find({ x: man.x, y: man.y }, back) ?? [back]);
    await cine.wait(300);
    todd.faceTowards(man.x, man.y);
    await cine.say('ch1_stranger_2');
    await walkingAway;
    // Into the car (he steps in as the door opens), and away up Main Street.
    // Todd watches him go.
    Sfx.door();
    man.walkTo(carSide.x, carSide.y);
    await man.disappear(300);
    Sfx.doorClose();
    todd.faceTowards(car.x, car.y);
    await cine.wait(900);
    Sfx.carPass(0, 0.6);
    await cine.tween({ targets: car, y: car.y - 420, duration: 3200, ease: 'Quad.easeIn', onUpdate: () => car.setDepth(car.y) });
    car.destroy();
    await cine.wait(700);
    await cine.say('ch1_stranger_after');
    cine.giveControl('ch1_return_motel');
    // Checkpoint: the note in his pocket, on the way back to the motel.
    saveGame({ scene: 'TownScene', spawn: 'from_police' });
    cine.ui.showSaving();
  }

  // ---------------------------------------------------------------------------
  // The sandbox: townsfolk with PULSE minds
  // ---------------------------------------------------------------------------

  startSandbox() {
    this.finder = new PathFinder(this, this.room);
    for (const person of PulseWorld.ensureTownsfolk()) {
      const at = this.randomSpot(FAR_FROM_TODD);
      if (!at) continue;
      const npc = new NPC(this, at.x, at.y, person.sheet, { facing: 'down', speed: Phaser.Math.Between(...WANDER_SPEED) });
      npc.person = person;
      npc.blocker = this.todd;
      this.physics.add.collider(this.todd, npc);
      this.cine.interactions.add({
        getRect: () => npc.getInteractRect(),
        getPromptY: () => npc.y - 38,
        priority: 1,
        isAvailable: () => npc.active && !npc.chatting,
        onInteract: () => this.talkToTownsperson(npc),
      });
      this.townsfolk.push(npc);
      this.time.delayedCall(Phaser.Math.Between(0, 3000), () => this.wander(npc));
    }
  }

  // A free spot on the map that Todd could walk to (so not inside a building).
  randomSpot(awayFromTodd = 0) {
    const f = this.finder;
    for (let tries = 0; tries < 40; tries++) {
      const c = Phaser.Math.Between(0, f.cols - 1), r = Phaser.Math.Between(0, f.rows - 1);
      if (!f.isFree(c, r)) continue;
      const spot = { x: c * 8 + 4, y: r * 8 + 7 };
      if (Phaser.Math.Distance.Between(spot.x, spot.y, this.todd.x, this.todd.y) < awayFromTodd) continue;
      if (f.find({ x: this.todd.x, y: this.todd.y }, spot)) return spot;
    }
    return null;
  }

  // Off somewhere else, a rest, and again.
  async wander(npc) {
    if (!npc.active || npc.talking || npc.chatting) return;
    const to = this.randomSpot();
    const route = to && this.finder.find({ x: npc.x, y: npc.y }, to);
    if (route) await npc.walkPath(route);
    if (!npc.active || npc.talking || npc.chatting) return;   // (stopped to talk: they carry on afterwards)
    this.time.delayedCall(Phaser.Math.Between(...WANDER_PAUSE_MS), () => this.wander(npc));
  }

  // Two townsfolk passing close: sometimes they stop and have a word. (Only
  // for show: what PULSE has them pass on to each other is in the inspector.)
  checkTownsfolkChats() {
    for (let i = 0; i < this.townsfolk.length; i++) {
      for (let j = i + 1; j < this.townsfolk.length; j++) {
        const a = this.townsfolk[i], b = this.townsfolk[j];
        if (a.chatting || b.chatting || a.talking || b.talking) continue;
        const near = Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y) < CHAT_NEAR;
        const pairKey = `${a.person.id}|${b.person.id}`;
        if (!near) { this.lastPairs?.delete(pairKey); continue; }
        this.lastPairs ??= new Set();
        if (this.lastPairs.has(pairKey)) continue;   // (one roll per meeting)
        this.lastPairs.add(pairKey);
        if (Math.random() < CHAT_CHANCE) this.townsfolkChat(a, b);
      }
    }
  }

  async townsfolkChat(a, b) {
    for (const npc of [a, b]) { npc.chatting = true; npc.stopWalking(); }
    a.faceTowards(b); b.faceTowards(a);
    showBubble(this, a, '...', 1400);
    await this.cine.wait(1600);
    showBubble(this, b, '...', 1400);
    await this.cine.wait(1600);
    for (const npc of [a, b]) { npc.chatting = false; this.wander(npc); }
  }

  talkToTownsperson(npc) {
    npc.talking = true;
    npc.stopWalking();
    npc.faceTowards(this.todd);
    this.todd.faceTowards(npc.x, npc.y);
    // Who else is close enough to see how Todd treats them.
    const nearby = this.townsfolk.filter((other) => other !== npc && other.active)
      .map((other) => ({ id: other.person.id, distance: Phaser.Math.Distance.Between(other.x, other.y, this.todd.x, this.todd.y) }))
      .filter((w) => w.distance < SEES_FROM);
    openPulseTalk(this, npc.person.id, {
      nearby,
      onClose: () => {
        npc.talking = false;
        this.time.delayedCall(800, () => this.wander(npc));
        // Talking moves PULSE on: keep it (and the townsfolk) in the save.
        saveGame({ scene: 'TownScene', spawn: 'from_room_3' });
      },
    });
  }

  // Is Todd on the motel forecourt?
  atMotel() {
    const z = this.motelGrounds;
    return z && this.todd.x >= z.x && this.todd.x <= z.x + z.width && this.todd.y >= z.y && this.todd.y <= z.y + z.height;
  }

  update(time, delta) {
    this.cine.update(time);
    if (this.officerState === 'walking') this.watchOfficer();
    if (this.tour) this.updateTour(delta);
    if (this.townsfolk.length) this.checkTownsfolkChats();
    if (!this.cine.inControl || this.ending || this.cine.ui.isBusy()) return;
    // Back at the motel.
    if (this.atMotel()) {
      if (gameState.getFlag('tourDone') && !gameState.getFlag('sequence2Complete')) this.endSequence2();
      else if (gameState.getFlag('hasStrangerNote') && !gameState.getFlag('riddleSolved') && !this.toldToGoToRoom) {
        this.toldToGoToRoom = true;
        gameState.setObjective('ch1_go_to_room_note');
      }
    }
  }
}
