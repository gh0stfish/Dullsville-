// The detective notebook (brief section 11): a list of short notes.
//
// Entries are written in src/data/notebook.json; the game only stores which
// ids have been found (gameState.notebook), in order. Milestone 9 adds the
// screen that shows them.

import { gameState } from './GameState.js';

// Adds an entry (once) and shows a small "Notebook updated" message.
export function addNotebookEntry(scene, id) {
  if (gameState.notebook.includes(id)) return false;
  const entries = scene.cache.json.get('notebook');
  if (!entries?.[id]) console.warn(`No notebook entry "${id}" in notebook.json.`);
  gameState.notebook.push(id);
  gameState.emit('changed');
  scene.scene.get('UIScene').showToast('Notebook updated');
  return true;
}
