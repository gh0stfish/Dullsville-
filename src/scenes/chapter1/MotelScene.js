// CHAPTER 1, SEQUENCE 2: THE MOTEL. Scenes 2-4: the motel office.
//
// SCENE 2  The receptionist, a young woman absorbed in Repercussion on her
//          phone. Fully booked; one room left, with no electricity; the
//          engineer won't be here any time soon. She lets him into the
//          electrical room.
// SCENE 3  The electrical room (a small puzzle): find the breaker panel; Room
//          3's breaker trips straight back off; the fault is a loose wire in
//          Room 3's junction box; a screwdriver from the toolbox fixes it; the
//          breaker stays on.
// SCENE 4  Back at the desk: it actually worked. The room is free. The key.
//
// Everything is set up from the story flags, so Continue (and coming back in
// from town) puts the office in the right state.
//
//   spawn 'front_door'  coming in from town
//   spawn 'at_desk'     in front of the desk (checkpoints)
//   spawn 'electrical'  in the electrical room (checkpoint: power restored)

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
import { addExits } from '../../systems/Exits.js';
import { fadeIn } from '../../systems/SceneTransition.js';
import { Player } from '../../objects/Player.js';
import { NPC } from '../../objects/NPC.js';
import { showBubble } from '../../ui/Bubble.js';
import { addText } from '../../ui/text.js';
import { openBreakerPanel } from './BreakerPanelScene.js';
import { PulseWorld } from '../../systems/PulseWorld.js';
import { openPulseTalk } from '../PulseTalkScene.js';

const DIVIDER_X = 15 * 16;      // the wall between the reception and the electrical room

export class MotelScene extends Phaser.Scene {
  constructor() {
    super('MotelScene');
  }

  create(data = {}) {
    gameState.currentScene = 'MotelScene';
    gameState.timeline = 'present';
    this.footstepSurface = 'wood';
    fadeIn(this);
    Audio.music(null, { fade: 1500 });
    Audio.ambience('amb_motel', { fade: 1500 });

    this.cine = new Cinematic(this);
    this.room = buildTiledMap(this, 'motel');
    this.points = Object.fromEntries(this.room.getObjects('spawn_points').map((p) => [p.name, { x: p.x, y: p.y }]));
    this.addLighting();

    // The receptionist, behind the desk.
    const r = this.points.receptionist;
    this.receptionist = new NPC(this, r.x, r.y, 'receptionist', { facing: 'down' });

    const spawn = data.spawn ?? 'front_door';
    const start = this.points[spawn] ?? this.points.front_door;
    this.todd = new Player(this, start.x, start.y, 'player_coat');
    this.todd.faceDirection(spawn === 'electrical' ? 'down' : 'up');
    this.room.addColliders(this.todd);
    this.cameras.main.startFollow(this.todd, true, 0.12, 0.12);
    this.cameras.main.setFollowOffset(0, 12);

    const interactions = this.cine.playable(this.todd);
    interactions.addFromMap(this.room);
    addExits(this, this.room, this.todd, {
      // (Not while the conversation is going.)
      canUse: () => this.cine.inControl,
    });
    this.addDesk();
    this.addSideDoor();
    this.addElectricalRoom();

    this.cine.giveControl(this.currentObjective());
    // Checkpoint: arriving at the motel.
    if (spawn === 'front_door' && !gameState.getFlag('metReceptionist')) {
      saveGame({ scene: 'MotelScene', spawn: 'front_door' });
      this.cine.ui.showSaving();
    }
  }

  // What he should be doing, from how far he's got.
  currentObjective() {
    if (!gameState.getFlag('metReceptionist')) return 'ch1_ask_reception';
    if (!gameState.getFlag('powerRestored')) return 'ch1_fix_power';
    if (!gameState.getFlag('hasRoomKey')) return 'ch1_back_to_reception';
    return 'ch1_go_to_room';
  }

  // ---------------------------------------------------------------------------
  // The desk and the receptionist
  // ---------------------------------------------------------------------------

  addDesk() {
    const desk = this.room.props.find((p) => p.propName === 'motel_desk').getBounds();
    // Talk to her from in front of the counter.
    this.cine.interactions.add({
      x: this.receptionist.x - 14, y: desk.bottom - 14, width: 28, height: 16, promptY: this.receptionist.y - 34, priority: 1,
      onInteract: () => this.talk(),
    });
    // Her phone, on the counter once she has put it down.
    this.phoneOnDesk = this.add.rectangle(desk.x + 22, desk.y + 11, 3, 5, PALETTE.black).setDepth(desk.bottom + 1)
      .setVisible(gameState.getFlag('metReceptionist'));
  }

  async talk() {
    // The sandbox (after the story so far): talking is PULSE's.
    if (gameState.getFlag('riddleSolved')) return openPulseTalk(this, 'receptionist');
    if (!gameState.getFlag('metReceptionist')) return this.sceneReception();
    if (gameState.getFlag('powerRestored') && !gameState.getFlag('hasRoomKey')) return this.sceneReward();
    await this.say(gameState.getFlag('hasRoomKey') ? 'ch1_rec_enjoy' : 'ch1_rec_unless');
  }

  // A line or two with the controls off (no letterbox: just a word).
  async say(id) {
    const cine = this.cine;
    cine.inControl = false;
    cine.controls.setEnabled(false);
    this.todd.stop();
    await cine.say(id);
    cine.inControl = true;
    cine.controls.setEnabled(true);
  }

  // SCENE 2: "Hold on, hold on. I need to defeat this demon."
  async sceneReception() {
    const cine = this.cine;
    const her = this.receptionist;
    cine.takeControl();
    this.todd.faceDirection('up');
    // Her phone game, shown up close beside the desk.
    const phone = this.showPhone();
    const bleeps = this.time.addEvent({ delay: 1500, loop: true, callback: () => Sfx.phoneBleeps() });
    Sfx.phoneBleeps();
    await cine.wait(900);
    await cine.say('ch1_rec_demon');
    // [Todd waits.]
    await cine.wait(1800);
    bleeps.remove();
    phone.lose();
    Sfx.phoneLose();
    await cine.wait(900);
    await cine.say('ch1_rec_lost');
    // [She puts her phone down.]
    phone.hide();
    Sfx.cctvClick();
    this.phoneOnDesk.setVisible(true);
    await cine.wait(500);
    await cine.say('ch1_rec_repercussion');
    // [She looks Todd over briefly]: the camera's eye runs down him and back.
    const cam = this.cameras.main;
    const offsetY = cam.followOffset.y;
    await cine.tween({ targets: cam.followOffset, y: offsetY - 14, duration: 650, ease: 'Sine.easeInOut' });
    await cine.tween({ targets: cam.followOffset, y: offsetY, duration: 500, ease: 'Sine.easeInOut' });
    await cine.say('ch1_rec_help');
    // [Todd is visibly confused.]
    await showBubble(this, this.todd, '?', 1100);
    await cine.say('ch1_rec_room');
    // [She pauses.]
    await cine.wait(1100);
    await cine.say('ch1_rec_unless');
    // She lets him into the electrical room: a nod at the side door, the lock.
    her.faceDirection('right');
    await cine.wait(400);
    this.openSideDoor();
    await cine.wait(500);
    her.faceDirection('down');
    gameState.setFlag('metReceptionist');
    cine.giveControl('ch1_fix_power');
    // Checkpoint: the electrical room is open.
    saveGame({ scene: 'MotelScene', spawn: 'at_desk' });
    cine.ui.showSaving();
  }

  // The phone screen, beside the desk: returns { lose(), hide() }.
  showPhone() {
    const sw = this.scale.width;
    const x = sw - 74, y = 22;
    const image = this.add.image(x, y, 'phone_repercussion').setOrigin(0);
    // The game's name underneath, on a dark strip so it reads over the room.
    const title = addText(this, x + 22, y + 75, 'REPERCUSSION', { origin: [0.5, 0], colour: PALETTE.red });
    const strip = this.add.rectangle(x + 22, y + 74, Math.ceil(title.width) + 6, 9, PALETTE.black, 0.8).setOrigin(0.5, 0);
    const panel = this.add.container(0, 0, [image, strip, title]).setScrollFactor(0).setDepth(DEPTH.overlay + 2).setAlpha(0);
    this.tweens.add({ targets: panel, alpha: 1, duration: 300 });
    // The little hero hits the demon now and then.
    const shake = this.time.addEvent({ delay: 700, loop: true, callback: () => image.setX(x + (image.x === x ? 1 : 0)) });
    return {
      lose: () => { shake.remove(); image.setX(x).setTexture('phone_repercussion_lost'); },
      hide: () => this.tweens.add({ targets: panel, alpha: 0, y: 20, duration: 300, onComplete: () => panel.destroy() }),
    };
  }

  // SCENE 4: "Oh! It actually worked."
  async sceneReward() {
    const cine = this.cine;
    const her = this.receptionist;
    cine.takeControl();
    this.todd.faceDirection('up');
    await cine.say('ch1_rec_fixed');
    // [She checks the computer.]
    her.faceDirection('right');
    Sfx.typing();
    await cine.wait(1400);
    her.faceDirection('down');
    await cine.say('ch1_rec_worked');
    // [She hands him the room key] (without looking up from the screen).
    her.faceDirection('right');
    Sfx.keyJingle();
    await this.todd.playInteract(450);
    gameState.setFlag('hasRoomKey');
    cine.ui.showToast('Room 3 key');
    await cine.wait(500);
    await cine.say('ch1_rec_enjoy');
    // [Todd walks away.] Checkpoint: he has the key.
    cine.giveControl('ch1_go_to_room');
    saveGame({ scene: 'MotelScene', spawn: 'at_desk' });
    cine.ui.showSaving();
  }

  // ---------------------------------------------------------------------------
  // The side door to the electrical room
  // ---------------------------------------------------------------------------

  addSideDoor() {
    const at = this.points.side_door;
    this.sideDoor = this.add.image(at.x, at.y, propTextureKey('motel_side_door')).setOrigin(0, 1).setDepth(at.y);
    this.sideDoorBlock = this.add.zone(at.x, at.y - 32, 16, 32).setOrigin(0);
    this.physics.add.existing(this.sideDoorBlock, true);
    this.physics.add.collider(this.todd, this.sideDoorBlock);
    // Locked, until she lets him in.
    this.cine.interactions.add({
      x: at.x - 6, y: at.y - 32, width: 8, height: 32, promptY: at.y - 44,
      isAvailable: () => !gameState.getFlag('metReceptionist'),
      onInteract: () => this.say('ch1_side_door_locked'),
    });
    if (gameState.getFlag('metReceptionist')) this.openSideDoor({ quiet: true });
  }

  openSideDoor({ quiet = false } = {}) {
    if (!quiet) { Sfx.cctvClick(); this.time.delayedCall(250, () => Sfx.door()); }
    // It swings open against the wall (into the electrical room).
    this.sideDoor.setX(this.points.side_door.x + 14).setScale(0.25, 1).setDepth(this.points.side_door.y - 32);
    this.sideDoorBlock.body.enable = false;
  }

  // ---------------------------------------------------------------------------
  // SCENE 3: the electrical room
  // ---------------------------------------------------------------------------

  addElectricalRoom() {
    const interactions = this.cine.interactions;
    const panel = this.points.breaker_panel;
    interactions.add({
      x: panel.x - 14, y: panel.y - 8, width: 28, height: 20, promptY: panel.y - 34,
      onInteract: () => this.usePanel(),
    });
    const box = this.points.junction_box;
    this.junction = this.room.props.find((p) => p.propName === 'motel_junction_box');
    if (gameState.getFlag('wireFixed')) this.junction.setTexture(propTextureKey('motel_junction_box_fixed'));
    interactions.add({
      x: box.x - 12, y: box.y - 8, width: 24, height: 20, promptY: box.y - 22,
      onInteract: () => this.useJunctionBox(),
    });
    const bench = this.points.workbench;
    interactions.add({
      x: bench.x - 22, y: bench.y - 12, width: 44, height: 14, promptY: bench.y - 28,
      onInteract: () => this.useToolbox(),
    });
  }

  async usePanel() {
    const cine = this.cine;
    if (!gameState.getFlag('panelFound')) gameState.setFlag('panelFound');
    if (gameState.getFlag('powerRestored')) { await this.say('ch1_panel_all_on'); return; }
    if (!gameState.getFlag('faultFound')) await this.say('ch1_panel_tripped');
    cine.inControl = false;
    this.todd.stop();
    const result = await openBreakerPanel(this, cine.controls);
    cine.inControl = true;
    cine.controls.setEnabled(true);
    if (result === 'tripped') {
      const first = !gameState.getFlag('faultFound');
      gameState.setFlag('faultFound');
      await this.say(first ? 'ch1_panel_trips_again' : 'ch1_panel_still_off');
    } else if (result === 'restored') {
      this.powerRestored();
    }
  }

  async useJunctionBox() {
    if (gameState.getFlag('wireFixed')) return this.say('ch1_junction_fixed');
    if (!gameState.getFlag('faultFound')) return this.say('ch1_junction_look');
    if (!gameState.getFlag('hasScrewdriver')) return this.say('ch1_junction_fault');
    // He screws the loose wire back in.
    const cine = this.cine;
    cine.inControl = false;
    cine.controls.setEnabled(false);
    this.todd.faceDirection('up');
    Sfx.screwdriver();
    await this.todd.playInteract(1200);
    this.junction.setTexture(propTextureKey('motel_junction_box_fixed'));
    gameState.setFlag('wireFixed');
    cine.inControl = true;
    cine.controls.setEnabled(true);
    await this.say('ch1_junction_fixed');
  }

  async useToolbox() {
    if (gameState.getFlag('hasScrewdriver')) return this.say('ch1_toolbox_empty');
    const cine = this.cine;
    cine.inControl = false;
    cine.controls.setEnabled(false);
    this.todd.faceDirection('up');
    await this.todd.playInteract(450);
    Sfx.boxPickup();
    gameState.setFlag('hasScrewdriver');
    cine.ui.showToast('Screwdriver');
    cine.inControl = true;
    cine.controls.setEnabled(true);
    await this.say('ch1_toolbox');
  }

  // Room 3 has power. Back to the desk.
  async powerRestored() {
    gameState.setFlag('powerRestored');
    // PULSE: she saw him get her power back on.
    PulseWorld.observe('Todd got the motel power back on', { actor: 'player', act: 'fixed_motel_power', target: 'receptionist', place: 'the motel', tags: [] }, ['receptionist']);
    Sfx.lightSwitch();
    // The bulb in here brightens for a moment as the load comes on.
    this.tweens.add({ targets: this.bulb, alpha: { from: 0.5, to: 0.18 }, duration: 600 });
    await this.say('ch1_power_on');
    gameState.setObjective('ch1_back_to_reception');
    // Checkpoint: power restored.
    saveGame({ scene: 'MotelScene', spawn: 'electrical' });
    this.cine.ui.showSaving();
  }

  // ---------------------------------------------------------------------------
  // Lighting: a strip light over the reception; the electrical room dim, one
  // bare bulb.
  // ---------------------------------------------------------------------------

  addLighting() {
    const { widthInPixels: w, heightInPixels: h } = this.room.map;
    // The electrical room is darker.
    this.add.rectangle(DIVIDER_X + 16, 0, w - DIVIDER_X - 16, h, 0x0d0d26, 0.32).setOrigin(0).setDepth(DEPTH.overlay - 3);
    const light = this.add.graphics().setDepth(DEPTH.overlay - 2).setBlendMode(Phaser.BlendModes.ADD);
    light.fillStyle(PALETTE.butter, 0.06); light.fillEllipse(120, 100, 220, 120);
    const bulb = this.points.light_bulb;
    this.bulb = this.add.ellipse(bulb.x, bulb.y + 40, 120, 90, PALETTE.amber, 0.18).setDepth(DEPTH.overlay - 2).setBlendMode(Phaser.BlendModes.ADD);
    void h;
  }

  update(time) {
    this.cine.update(time);
  }
}
