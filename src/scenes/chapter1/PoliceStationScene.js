// CHAPTER 1, SEQUENCE 3: THE FIRST LEAD. Scene 1: the police station.
//
// Inside the sheriff's office on Elm Street. The player walks Todd up to the
// front counter and asks the desk sergeant about JR. The answer: JR was
// declared dead, the investigation is closed, there's nothing new. Officer
// Hayes (from the tour) is at his desk. Todd leaves dissatisfied; outside, a
// man is waiting (TownScene, spawn 'from_police').
//
//   spawn 'door'  coming in (also Continue, before or after asking)

import * as Phaser from 'phaser';
import { buildTiledMap } from '../../systems/TiledMap.js';
import { gameState } from '../../systems/GameState.js';
import { saveGame } from '../../systems/SaveGame.js';
import { Audio } from '../../systems/Audio.js';
import { Sfx } from '../../systems/Sfx.js';
import { Cinematic } from '../../systems/Cinematic.js';
import { addExits } from '../../systems/Exits.js';
import { addNotebookEntry } from '../../systems/Notebook.js';
import { fadeIn } from '../../systems/SceneTransition.js';
import { Player } from '../../objects/Player.js';
import { NPC } from '../../objects/NPC.js';
import { PulseWorld } from '../../systems/PulseWorld.js';
import { openPulseTalk } from '../PulseTalkScene.js';

export class PoliceStationScene extends Phaser.Scene {
  constructor() {
    super('PoliceStationScene');
  }

  create() {
    gameState.currentScene = 'PoliceStationScene';
    gameState.timeline = 'present';
    this.footstepSurface = 'tile';
    fadeIn(this);
    Audio.music(null, { fade: 1500 });
    Audio.ambience('amb_store', { fade: 2000 });   // a hum of strip lights and a fridge somewhere

    this.cine = new Cinematic(this);
    this.room = buildTiledMap(this, 'police');
    this.points = Object.fromEntries(this.room.getObjects('spawn_points').map((p) => [p.name, { x: p.x, y: p.y }]));
    // (A small room: the camera holds it in the middle of the screen.)
    this.cameras.main.removeBounds().centerOn(this.room.map.widthInPixels / 2, this.room.map.heightInPixels / 2);

    // The desk sergeant behind the counter; Officer Hayes by his desk.
    const s = this.points.sergeant;
    this.sergeant = new NPC(this, s.x, s.y, 'police_sergeant', { facing: 'down' });
    const h = this.points.hayes;
    this.hayes = new NPC(this, h.x, h.y, 'police_officer', { facing: 'left' });

    const start = this.points.door;
    this.todd = new Player(this, start.x, start.y, 'player_coat');
    this.todd.faceDirection('up');
    this.room.addColliders(this.todd);
    this.physics.add.collider(this.todd, this.hayes);

    const interactions = this.cine.playable(this.todd);
    interactions.addFromMap(this.room);
    addExits(this, this.room, this.todd);
    this.addPeople();

    Sfx.doorClose();
    const asked = gameState.getFlag('askedPoliceAboutJR');
    this.cine.giveControl(asked ? 'ch1_leave_police' : 'ch1_ask_police');
    // Checkpoint: inside the police station.
    saveGame({ scene: 'PoliceStationScene', spawn: 'door' });
    this.cine.ui.showSaving();
  }

  addPeople() {
    const at = this.points.at_counter;
    // The counter: talk to the sergeant across it.
    this.cine.interactions.add({
      x: at.x - 18, y: at.y - 26, width: 36, height: 16, promptY: this.sergeant.y - 40, priority: 1,
      onInteract: () => {
        if (gameState.getFlag('riddleSolved')) return openPulseTalk(this, 'sergeant');   // (the sandbox: PULSE)
        return gameState.getFlag('askedPoliceAboutJR') ? this.talk(this.sergeant, 'ch1_police_again') : this.askAboutJR();
      },
    });
    this.cine.interactions.add({
      getRect: () => this.hayes.getInteractRect(),
      getPromptY: () => this.hayes.y - 40,
      onInteract: () => {
        if (gameState.getFlag('riddleSolved')) return openPulseTalk(this, 'hayes');
        return this.talk(this.hayes, gameState.getFlag('askedPoliceAboutJR') ? 'ch1_police_hayes_again' : 'ch1_police_hayes_before');
      },
    });
  }

  // A short word with someone, then back to walking.
  async talk(npc, dialogueId) {
    const cine = this.cine;
    cine.takeControl({ bars: false });
    npc.faceTowards(this.todd);
    this.todd.faceTowards(npc.x, npc.y);
    await cine.say(dialogueId);
    if (npc === this.hayes) npc.faceDirection('left');
    else npc.faceDirection('down');
    cine.giveControl(gameState.getFlag('askedPoliceAboutJR') ? 'ch1_leave_police' : 'ch1_ask_police');
  }

  // Asking about JR. The case is closed; there's nothing new.
  async askAboutJR() {
    const cine = this.cine;
    cine.takeControl({ bars: false });
    this.todd.faceDirection('up');
    this.sergeant.faceDirection('down');
    await cine.say('ch1_police_ask');
    gameState.setFlag('askedPoliceAboutJR');
    addNotebookEntry(this, 'police_jr');
    // PULSE: the sergeant, and Hayes a few steps away, hear him ask.
    PulseWorld.observe('Todd asked about the closed JR case', { actor: 'player', act: 'asked_about_closed_case', place: 'the station', tags: [] }, ['sergeant', { id: 'hayes', distance: 4 }]);
    await cine.wait(400);
    // Hayes has been listening.
    this.hayes.faceTowards(this.todd);
    this.todd.faceTowards(this.hayes.x, this.hayes.y);
    await cine.say('ch1_police_hayes_after');
    await cine.wait(500);
    this.todd.faceDirection('down');
    await cine.say('ch1_police_after');
    this.hayes.faceDirection('left');
    cine.giveControl('ch1_leave_police');
    // Checkpoint: asked; on the way out.
    saveGame({ scene: 'PoliceStationScene', spawn: 'door' });
    cine.ui.showSaving();
  }

  update(time) {
    this.cine.update(time);
  }
}
