// Opening the paper town map (chapter 1 onwards) over a scene in Dullsville.
//
// Todd picks it up from a bench at the station (story flag 'hasTownMap').
// After that, M (or the map button on phones) opens it wherever he is in town.
// It shows where he is ("you are here") and circles where the current
// objective sends him (src/data/townMap.js).
//
//   await openTownMap(scene, controls, { you: { x, y }, firstLook: true });
//   markers: [{ x, y, label }]  other people to find (town map pixels)
//
// The scene underneath waits (paused) until the map is folded away again.

import { touchControls } from './TouchControls.js';

// Resolves when the map closes. `you` is Todd's position in town map pixels
// (leave it out when he isn't in town). `firstLook` plays his first thought
// about it.
export function openTownMap(scene, controls, { you = null, firstLook = false, markers = [] } = {}) {
  return new Promise((resolve) => {
    const ui = scene.scene.get('UIScene');
    if (ui.isBusy() || scene.isTransitioning || scene.scene.isPaused()) { resolve(false); return; }
    const wasEnabled = controls.enabled;
    controls.setEnabled(false);
    scene.events.once('resume', () => {
      touchControls.setMode('gameplay');
      controls.setEnabled(wasEnabled);
      resolve(true);
    });
    scene.scene.launch('TownMapScene', { from: scene.sys.settings.key, you, firstLook, markers });
    scene.scene.pause();
  });
}
