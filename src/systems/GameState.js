// The one central record of story progress (brief section 13).
//
// Scenes ask this object "has X happened yet?" instead of keeping their own
// hidden variables. That makes saving simple (save this object) and lets the
// debug overlay show exactly where the player is in the story.

import * as Phaser from 'phaser';
import { STANDING, HISTORY_LENGTH } from '../data/detectiveStanding.js';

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
  // Chapter 1, sequence 2 (ending): a walk around town.
  'tourOffered',         // the next morning: the officer offered a tour (and Todd gave in)
  'tourStop1',           // each stop of the tour talked through, in order
  'tourStop2',
  'tourStop3',
  'tourStop4',
  'tourDone',            // the last stop: the officer went back to work
  'sequence2Complete',   // back at the motel after the tour
  // Chapter 1, sequence 3: the first lead.
  'seq3Started',         // the next day: out of the room, to the police station
  'askedPoliceAboutJR',  // asked at the police station (the case is closed)
  'metStranger',         // the man outside the station
  'hasStrangerNote',     // ...who left him a note
  'standingIntroduced',  // the Detective Standing profile was introduced (pause menu entry)
  'riddleSolved',        // worked out where the note points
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
    this.standing = freshStanding();   // Detective Standing (see src/systems/DetectiveStanding.js)
    for (const part of Object.values(this.saveParts ?? {})) part.reset();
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
    this.standing = readStanding(data.standing);   // (saves from before sequence 3 have none: a fresh one)
    // Other systems' saved data (older saves have none: each part starts fresh).
    for (const [name, part] of Object.entries(this.saveParts ?? {})) {
      if (data[name] !== undefined) part.load(data[name]);
    }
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
      standing: { score: this.standing.score, history: this.standing.history.map((h) => ({ ...h })), hints: { ...this.standing.hints } },
      ...Object.fromEntries(Object.entries(this.saveParts ?? {}).map(([name, part]) => [name, part.save()])),
    };
  }

  // Lets another system keep its own data in the save, without this file
  // having to know about it (and without the two files importing each other):
  //   gameState.addSavePart('clock', { save: () => data, load: (data) => {...}, reset: () => {...} });
  // reset() runs for a new game and before a save is loaded; load() only if
  // the save has that part.
  addSavePart(name, part) {
    this.saveParts = { ...(this.saveParts ?? {}), [name]: part };
    part.reset();
  }
}

// Detective Standing's saved part: { score, history, hints }. (Here rather than
// in DetectiveStanding.js so the two files don't import each other.)
export function freshStanding() {
  return { score: STANDING.START, history: [], hints: {} };
}

// A saved standing, checked and filled in.
export function readStanding(data) {
  const fresh = freshStanding();
  if (!data || typeof data !== 'object') return fresh;
  return {
    score: Number.isFinite(data.score) ? Math.max(0, Math.min(STANDING.MAX, data.score)) : fresh.score,
    history: Array.isArray(data.history) ? data.history.slice(0, HISTORY_LENGTH) : [],
    hints: data.hints && typeof data.hints === 'object' ? { ...data.hints } : {},
  };
}

// One shared instance for the whole game.
export const gameState = new GameState();
