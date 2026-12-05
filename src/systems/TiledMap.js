// Builds a playable room from a Tiled JSON map (brief section 17).
//
// Map conventions, so every room is set up the same way in Tiled:
//   Tile layers:   "ground" (floor), "walls" (solid stuff), "decor" (extra details).
//                  Any tile whose tileset property `collides` is true is solid.
//   Object layers: "props"         furniture placed as Tiled "tile objects" (pictures);
//                                  each becomes an image sorted by depth, solid at its base
//                  "collisions"    rectangles that block movement (invisible walls)
//                  "interactables" things the player can examine or use
//                  "npc_paths"     polylines NPCs walk along
//                  "spawn_points"  points where characters appear, e.g. "player_start"

import { DEPTH } from '../config.js';
import { propTextureKey, propGlowKey } from '../data/assets.js';

const TILE_LAYERS = ['ground', 'walls', 'decor'];
// Tilesets are matched by the name they have in Tiled -> the texture key loaded in PreloadScene.
const TILESET_TEXTURES = { 'placeholder-tiles': 'tiles' };

export function buildTiledMap(scene, mapKey) {
  const map = scene.make.tilemap({ key: mapKey });
  // Only tile sheets get a texture here. (Phaser also lists each prop picture
  // as a tileset; props are handled separately in createProps below.)
  const tilesets = map.tilesets
    .filter((ts) => TILESET_TEXTURES[ts.name])
    .map((ts) => map.addTilesetImage(ts.name, TILESET_TEXTURES[ts.name]));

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

  const props = createProps(scene, mapKey, map, blockers);

  // Keep characters and the camera inside the map.
  scene.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
  scene.cameras.main.setBounds(0, 0, map.widthInPixels, map.heightInPixels);

  // The debug overlay draws these so collision areas can be checked by eye.
  scene.collisionLayers = collisionLayers;

  return {
    map,
    layers,
    props,                 // every prop image (each has .propName, and .glow if it has lights)
    collisionLayers,
    blockers,
    getObjects: (layerName) => getObjects(map, layerName),
    // Returns {x, y} of a named point in "spawn_points", or the map centre if missing.
    getSpawnPoint: (name) => {
      const point = getObjects(map, 'spawn_points').find((o) => o.name === name);
      if (!point) console.warn(`Spawn point "${name}" not found in map "${mapKey}".`);
      return point ? { x: point.x, y: point.y } : { x: map.widthInPixels / 2, y: map.heightInPixels / 2 };
    },
    // Returns a named polyline from "npc_paths" as
    // { points: [{x, y}, ...], loop, pauseAt: [point numbers] }, or null.
    getPath: (name) => {
      const obj = getObjects(map, 'npc_paths').find((o) => o.name === name);
      if (!obj || !obj.polyline) { console.warn(`Path "${name}" not found in map "${mapKey}".`); return null; }
      const props = readProperties(obj);
      return {
        points: obj.polyline.map((p) => ({ x: obj.x + p.x, y: obj.y + p.y })),   // Tiled stores them relative to the object
        loop: !!props.loop,
        pauseAt: String(props.pauseAt ?? '').split(',').filter((n) => n !== '').map(Number),
      };
    },
    // Makes a sprite bump into every solid thing in this map.
    addColliders: (sprite) => {
      collisionLayers.forEach((layer) => scene.physics.add.collider(sprite, layer));
      scene.physics.add.collider(sprite, blockers);
    },
  };
}

// Turns every object in the "props" layer into an image.
//
// Props are drawn by depth = their bottom edge, exactly like characters, so a
// person standing behind a shelf is hidden by it and one in front covers it.
// Each prop's solid footprint (its bottom `base` pixels) blocks movement.
function createProps(scene, mapKey, map, blockers) {
  const objects = getObjects(map, 'props');
  const images = [];
  if (objects.length === 0) return images;

  // Sizes and footprints come from assets/props/props.json.
  const propInfo = new Map(scene.cache.json.get('props').map((p) => [p.name, p]));
  const findName = makePropNameLookup(scene.cache.tilemap.get(mapKey).data);

  for (const obj of objects) {
    const name = findName(obj.gid);
    const info = propInfo.get(name);
    if (!info) { console.warn(`Map "${mapKey}" uses unknown prop "${name}".`); continue; }

    // Tiled places tile objects by their bottom-left corner.
    const image = scene.add.image(obj.x, obj.y, propTextureKey(name)).setOrigin(0, 1);
    image.setDepth(info.wall ? DEPTH.wallDecor : obj.y);
    image.propName = name;
    images.push(image);

    // Lights (lit windows, signs, lamps) get a second picture on top of the
    // darkness overlay that night scenes draw, so they stay bright.
    if (info.glow) {
      image.glow = scene.add.image(obj.x, obj.y, propGlowKey(name)).setOrigin(0, 1).setDepth(DEPTH.overlay - 1);
    }

    if (!info.wall && info.base > 0) {
      blockers.add(scene.add.zone(obj.x + info.width / 2, obj.y - info.base / 2, info.width, info.base));
    }
  }
  return images;
}

// Tiled stores each prop as a number (gid) pointing into the "props" image
// collection. This returns a function that turns that number into the prop's
// name, taken from its image file name (e.g. ../props/fridge.png -> "fridge").
function makePropNameLookup(rawMap) {
  // The top bits of a gid are Tiled's flip flags; mask them off.
  const GID_MASK = 0x1fffffff;
  return (gid) => {
    const id = gid & GID_MASK;
    for (const tileset of rawMap.tilesets) {
      const tile = (tileset.tiles || []).find((t) => t.image && tileset.firstgid + t.id === id);
      if (tile) return tile.image.split('/').pop().replace(/\.png$/, '');
    }
    return null;
  };
}

// Tiled custom properties arrive as [{ name, value }, ...]; this turns them
// into a plain { name: value } object.
export function readProperties(obj) {
  if (!obj.properties) return {};
  if (!Array.isArray(obj.properties)) return obj.properties;
  return Object.fromEntries(obj.properties.map((p) => [p.name, p.value]));
}

function getObjects(map, layerName) {
  const layer = map.getObjectLayer(layerName);
  return layer ? layer.objects : [];
}
