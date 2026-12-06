// Saving and loading the story (brief section 13).
//
// The game saves itself at key moments ("checkpoints"): after the tutorial,
// after marking the footage, on arriving home and after the title reveal.
// One save slot, in the browser's localStorage. Settings are saved
// separately (Settings.js), so starting a new game keeps them.
//
// Every save has a version number (SAVE_VERSION in GameState.js). If a later
// update changes what is saved, add a step to upgradeSave() below so old
// saves keep working instead of breaking.

import { gameState, SAVE_VERSION } from './GameState.js';

const SAVE_KEY = 'dullsville.save';

// Saves now. `resume` says where Continue should put the player:
// { scene: 'StoreScene', spawn: 'player_start' }.
export function saveGame(resume) {
  const data = { ...gameState.toSaveData(), resume, savedAt: new Date().toISOString() };
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;   // storage blocked (private browsing): the game still plays
  }
}

function readSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? upgradeSave(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

// Brings an older save up to date, or returns null if it can't be used.
function upgradeSave(data) {
  if (!data || typeof data !== 'object' || typeof data.version !== 'number') return null;
  if (data.version > SAVE_VERSION) return null;   // made by a newer version of the game
  // Example for the future:
  //   if (data.version === 1) { data.newThing = 'default'; data.version = 2; }
  if (!data.resume?.scene) return null;
  return data;
}

export function hasSave() {
  return readSave() !== null;
}

// Loads the save into gameState and returns where to resume, or null.
export function loadGame() {
  const data = readSave();
  if (!data) return null;
  gameState.fromSaveData(data);
  return data.resume;
}

export function deleteSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* nothing to do */ }
}

// A short description of the save for the main menu, e.g. "Home".
// "Scene:spawn" entries win over plain "Scene" ones.
const PLACES = {
  StoreScene: 'The store', CCTVScene: 'The back room', StreetScene: 'The street',
  ApartmentScene: 'Home', IntroScene: 'Dullsville',
  TrainExteriorScene: 'The train', TrainInteriorScene: 'The train',
  'TrainExteriorScene:platform': 'Dullsville station',
  'TrainExteriorScene:arrived': 'Dullsville station',
  TownScene: 'Dullsville', MotelScene: 'The motel', MotelRoomScene: 'The motel, Room 3',
  'TownScene:tour': 'Dullsville (the tour)', 'TownScene:seq3_start': 'The motel',
  'TownScene:from_police': 'Dullsville', PoliceStationScene: 'The police station',
};
export function describeSave() {
  const data = readSave();
  if (!data) return '';
  return PLACES[`${data.resume.scene}:${data.resume.spawn}`] ?? PLACES[data.resume.scene] ?? '';
}
