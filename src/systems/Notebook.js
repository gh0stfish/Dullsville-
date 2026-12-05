// The detective notebook (brief section 11): a list of short notes.
//
// Entries are written in src/data/notebook.json; the game only stores which
// ids have been found (gameState.notebook), in order. NotebookScene shows them.

import { gameState } from './GameState.js';
import { touchControls } from './TouchControls.js';
import { Sfx } from './Sfx.js';

// Adds an entry (once) and shows a small "Notebook updated" message. The
// first time, it also says how to open the notebook.
export function addNotebookEntry(scene, id) {
  if (gameState.notebook.includes(id)) return false;
  const entries = scene.cache.json.get('notebook');
  if (!entries?.[id]) console.warn(`No notebook entry "${id}" in notebook.json.`);
  gameState.notebook.push(id);
  gameState.emit('changed');
  let message = 'Notebook updated';
  if (!gameState.hasExamined('notebook_hint')) {
    gameState.markExamined('notebook_hint');
    message += touchControls.isTouchDevice ? '  (tap the notebook, top right)' : '  (press N to read)';
  }
  scene.scene.get('UIScene').showToast(message);
  Sfx.toast();
  return true;
}

// Opens the notebook over a gameplay scene, which waits (paused) until it closes.
export function openNotebook(scene, controls) {
  const ui = scene.scene.get('UIScene');
  if (ui.isBusy() || scene.isTransitioning || !controls.enabled) return;
  controls.setEnabled(false);
  scene.events.once('resume', () => {
    touchControls.setMode('gameplay');
    controls.setEnabled(true);
  });
  scene.scene.launch('NotebookScene', { from: scene.sys.settings.key });
  scene.scene.pause();
}
