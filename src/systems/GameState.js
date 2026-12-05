// The one central record of story progress (brief section 13).
//
// Scenes ask this object "has X happened yet?" instead of keeping their own
// hidden variables. That makes saving simple (save this object) and lets the
// debug overlay show exactly where the player is in the story.

import * as Phaser from 'phaser';

// Bump this when the shape of the saved data changes, so old saves can be
// upgraded or safely ignored instead of breaking the game (milestone 11).
export const SAVE_VERSION = 1;

// Every story flag, in story order. Using a flag name that is
// not listed here prints a warning, which catches typos early.
export const STORY_FLAGS = [
  'customerServed',   // served the tutorial customer
  'tutorialDone',
  'metManager',
  'shelvesFaced',     // tidied the aisle 2 shelves
  'strangerEntered',
  'strangerLeft',
  'footageMarked',
  'tookBox',
  // Closing up the store (any order, lights last):
  'closingStarted',
  'lastCustomerServed',
  'tillCounted',
  'spillMopped',
  'blindsDown',
  'coffeeOff',
  'lightsOff',
  'shiftEnded',
  'arrivedHome',
  'openedBox',
  'prologueComplete',
  // Chapter 1, sequence 1: the train.
  'chapter1Started',
  'arrivedDullsville',   // got off the train at Dullsville station
  'hasTownMap',          // picked up the paper town map at the station (M opens it)
  // Chapter 1, sequence 2: the motel.
  'officerNoticedTodd',  // the officer in town recognised him (and got held up)
  'metReceptionist',     // asked for a room
  'panelFound',          // found the breaker panel in the electrical room
  'faultFound',          // Room 3's breaker tripped again: something's wrong on the line
  'hasScrewdriver',      // from the toolbox on the workbench
  'wireFixed',           // screwed the loose wire back in (Room 3's junction box)
  'powerRestored',       // Room 3's breaker stays on
  'hasRoomKey',          // the receptionist gave him Room 3's key
  'officerVisited',      // the officer knocked on Room 3's door
];

class GameState extends Phaser.Events.EventEmitter {
  constructor() {
    super();
    this.reset();
  }

  // Back to the very start of a new game.
  reset() {
    // "present" or "past". Only "present" is used in the prologue; flashback
    // scenes will set "past" later.
    this.timeline = 'present';
    this.currentScene = null;
    this.flags = Object.fromEntries(STORY_FLAGS.map((name) => [name, false]));
    this.examined = {};      // optional objects the player has looked at, e.g. { award: true }
    this.notebook = [];      // notebook entry ids, in the order they were found (milestone 9)
    this.objective = null;   // current objective id from src/data/objectives.json, or null
    this.emit('changed');
  }

  getFlag(name) {
    this.warnIfUnknown(name);
    return this.flags[name] === true;
  }

  setFlag(name, value = true) {
    this.warnIfUnknown(name);
    this.flags[name] = value;
    this.emit('changed');
  }

  // Sets the current goal (milestone 12 shows its text on screen). null = none.
  setObjective(objectiveId) {
    this.objective = objectiveId;
    this.emit('changed');
  }

  markExamined(objectId) {
    this.examined[objectId] = true;
    this.emit('changed');
  }

  hasExamined(objectId) {
    return this.examined[objectId] === true;
  }

  warnIfUnknown(name) {
    if (!STORY_FLAGS.includes(name)) console.warn(`Unknown story flag "${name}". Add it to STORY_FLAGS in GameState.js.`);
  }

  // Restores everything from a save (see SaveGame.js). Unknown or missing
  // flags are ignored / left false, so saves from older versions still load.
  fromSaveData(data) {
    this.reset();
    this.timeline = data.timeline ?? 'present';
    for (const name of STORY_FLAGS) this.flags[name] = data.flags?.[name] === true;
    this.objective = data.objective ?? null;
    this.examined = { ...(data.examined ?? {}) };
    this.notebook = [...(data.notebook ?? [])];
    this.emit('changed');
  }

  // Plain data for saving (SaveGame.js writes this to localStorage).
  toSaveData() {
    return {
      version: SAVE_VERSION,
      timeline: this.timeline,
      currentScene: this.currentScene,
      flags: { ...this.flags },
      objective: this.objective,
      examined: { ...this.examined },
      notebook: [...this.notebook],
    };
  }
}

// One shared instance for the whole game.
export const gameState = new GameState();
