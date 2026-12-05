// Doorways the player walks through to reach another scene. They are drawn
// in Tiled as rectangles of type "exit" in the "interactables" layer, with
// properties toScene (e.g. "StoreScene") and toSpawn (a spawn point there).

import { fadeToScene } from './SceneTransition.js';
import { readProperties } from './TiledMap.js';

// canUse(exit) can say no (e.g. "not yet"); onRefused(exit) then runs instead.
export function addExits(scene, room, player, { canUse = () => true, onRefused = () => {} } = {}) {
  for (const obj of room.getObjects('interactables')) {
    if (obj.type !== 'exit') continue;
    const exit = { name: obj.name, ...readProperties(obj) };
    const zone = scene.add.zone(obj.x + obj.width / 2, obj.y + obj.height / 2, obj.width, obj.height);
    scene.physics.add.existing(zone, true);
    let busy = false;
    scene.physics.add.overlap(player, zone, () => {
      if (busy) return;
      busy = true;
      if (canUse(exit)) {
        fadeToScene(scene, exit.toScene, { spawn: exit.toSpawn });
      } else {
        Promise.resolve(onRefused(exit)).then(() => scene.time.delayedCall(400, () => { busy = false; }));
      }
    });
  }
}
