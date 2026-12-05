// Builds a playable room from a Tiled JSON map (brief section 17).
//
// Map conventions, so every room is set up the same way in Tiled:
//   Tile layers:   "ground" (floor), "walls" (solid stuff), "decor" (extra details).
//                  Any tile whose tileset property `collides` is true is solid.
//   Object layers: "collisions"    rectangles that block movement (invisible walls)
//                  "interactables" things the player can examine or use
//                  "npc_paths"     polylines NPCs walk along
//                  "spawn_points"  points where characters appear, e.g. "player_start"

import { DEPTH } from '../config.js';

const TILE_LAYERS = ['ground', 'walls', 'decor'];
// Tilesets are matched by the name they have in Tiled -> the texture key loaded in PreloadScene.
const TILESET_TEXTURES = { 'placeholder-tiles': 'tiles' };

export function buildTiledMap(scene, mapKey) {
  const map = scene.make.tilemap({ key: mapKey });
  const tilesets = map.tilesets.map((ts) => map.addTilesetImage(ts.name, TILESET_TEXTURES[ts.name]));

  // Create whichever of the standard tile layers this map has.
  const layers = {};
  const collisionLayers = [];
  TILE_LAYERS.forEach((name, index) => {
    if (!map.getLayer(name)) return;
    const layer = map.createLayer(name, tilesets, 0, 0);
    layer.setDepth(DEPTH.floor + index);   // floors always sit behind characters
    layer.setCollisionByProperty({ collides: true });
    layers[name] = layer;
    collisionLayers.push(layer);
  });

  // Rectangles from the "collisions" object layer become invisible static bodies.
  const blockers = scene.physics.add.staticGroup();
  for (const obj of getObjects(map, 'collisions')) {
    const zone = scene.add.zone(obj.x + obj.width / 2, obj.y + obj.height / 2, obj.width, obj.height);
    blockers.add(zone);   // adding to a static group gives the zone a static body
  }

  // Keep characters and the camera inside the map.
  scene.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
  scene.cameras.main.setBounds(0, 0, map.widthInPixels, map.heightInPixels);

  // The debug overlay draws these so collision areas can be checked by eye.
  scene.collisionLayers = collisionLayers;

  return {
    map,
    layers,
    collisionLayers,
    blockers,
    getObjects: (layerName) => getObjects(map, layerName),
    // Returns {x, y} of a named point in "spawn_points", or the map centre if missing.
    getSpawnPoint: (name) => {
      const point = getObjects(map, 'spawn_points').find((o) => o.name === name);
      if (!point) console.warn(`Spawn point "${name}" not found in map "${mapKey}".`);
      return point ? { x: point.x, y: point.y } : { x: map.widthInPixels / 2, y: map.heightInPixels / 2 };
    },
    // Makes a sprite bump into every solid thing in this map.
    addColliders: (sprite) => {
      collisionLayers.forEach((layer) => scene.physics.add.collider(sprite, layer));
      scene.physics.add.collider(sprite, blockers);
    },
  };
}

function getObjects(map, layerName) {
  const layer = map.getObjectLayer(layerName);
  return layer ? layer.objects : [];
}
