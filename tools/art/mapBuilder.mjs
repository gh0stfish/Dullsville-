// A small helper for writing Tiled maps from code (used by the back room,
// street and apartment maps). The output is a normal Tiled JSON map, so it can
// be opened and edited in Tiled afterwards.
//
// Layers (brief section 17):
//   ground, walls, decor  tile layers ("walls" tiles block movement)
//   props                 furniture as tile objects (pictures in Tiled)
//   collisions            invisible walls
//   interactables         things to examine; type "exit" = walk-through doorway
//   npc_paths             polylines people walk along
//   spawn_points          named points

import { T, tileId, tiledTilesetJson, TILES } from './tiles.mjs';
import { PROPS } from './props.mjs';

function propsTilesetJson(firstgid) {
  return {
    firstgid,
    name: 'props',
    columns: 0, margin: 0, spacing: 0,
    tilecount: PROPS.length,
    tilewidth: Math.max(...PROPS.map((p) => p.w)),
    tileheight: Math.max(...PROPS.map((p) => p.h)),
    grid: { orientation: 'orthogonal', width: 1, height: 1 },
    tiles: PROPS.map((p, id) => ({ id, image: `../props/${p.name}.png`, imagewidth: p.w, imageheight: p.h })),
  };
}

const property = (name, value) => ({
  name, value,
  type: typeof value === 'boolean' ? 'bool' : Number.isInteger(value) ? 'int' : typeof value === 'number' ? 'float' : 'string',
});

export class MapBuilder {
  constructor(width, height) {
    this.W = width;
    this.H = height;
    this.tileLayers = { ground: this.grid(), walls: this.grid(), decor: this.grid() };
    this.objects = { props: [], collisions: [], interactables: [], npc_paths: [], spawn_points: [] };
    this.nextId = 1;
  }

  grid() { return new Array(this.W * this.H).fill(0); }

  // --- Tiles ---------------------------------------------------------------
  tile(layer, x, y, name) {
    if (x < 0 || y < 0 || x >= this.W || y >= this.H) return;
    this.tileLayers[layer][y * this.W + x] = name ? tileId(name) + 1 : 0;   // Tiled counts from 1; 0 = empty
  }
  fill(layer, x0, y0, w, h, name) {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.tile(layer, x, y, name);
  }

  // --- Props ---------------------------------------------------------------
  // Places a prop by its left edge and bottom edge, in pixels. Returns its box.
  place(name, x, bottomY) {
    const index = PROPS.findIndex((p) => p.name === name);
    if (index < 0) throw new Error(`No prop named ${name}`);
    const p = PROPS[index];
    this.objects.props.push({ id: this.nextId++, gid: TILES.length + 1 + index, name: '', type: '', x, y: bottomY, width: p.w, height: p.h, rotation: 0, visible: true });
    return { name, x, bottom: bottomY, top: bottomY - p.h, width: p.w, base: p.base };
  }

  // --- Objects -------------------------------------------------------------
  rectObject(layer, name, type, rect, props = {}) {
    const obj = { id: this.nextId++, name, type, x: rect.x, y: rect.y, width: rect.width, height: rect.height, rotation: 0, visible: true };
    const entries = Object.entries(props).filter(([, v]) => v !== undefined);
    if (entries.length) obj.properties = entries.map(([k, v]) => property(k, v));
    this.objects[layer].push(obj);
    return obj;
  }

  // Something to look at. extra: { showIf, hideIf, setFlag, ... }
  examine(name, dialogue, rect, promptY, extra = {}) {
    return this.rectObject('interactables', name, 'examine', rect, { dialogue, promptY: Math.round(promptY), ...extra });
  }
  // Furniture: reach its solid footprint.
  examineProp(name, dialogue, p, extra) {
    const h = Math.max(p.base, 8);
    return this.examine(name, dialogue, { x: p.x, y: p.bottom - h, width: p.width, height: h }, p.top - 1, extra);
  }
  // Something on the back wall, whose foot is at wallBottom: reach it from the floor just below.
  examineWall(name, dialogue, p, wallBottom, extra) {
    return this.examine(name, dialogue, { x: p.x, y: wallBottom - T, width: p.width, height: T + 4 }, p.top - 1, extra);
  }
  // A doorway the player walks through to another scene.
  exit(name, rect, toScene, toSpawn, extra = {}) {
    return this.rectObject('interactables', name, 'exit', rect, { toScene, toSpawn, ...extra });
  }
  collision(name, rect) {
    return this.rectObject('collisions', name, '', rect);
  }
  point(name, x, y) {
    this.objects.spawn_points.push({ id: this.nextId++, name, type: '', point: true, x, y, width: 0, height: 0, rotation: 0, visible: true });
  }
  path(name, points, { loop = false, pauseAt = [] } = {}) {
    const [first] = points;
    this.objects.npc_paths.push({
      id: this.nextId++, name, type: 'path', x: first[0], y: first[1], width: 0, height: 0, rotation: 0, visible: true,
      polyline: points.map(([x, y]) => ({ x: x - first[0], y: y - first[1] })),
      properties: [property('loop', loop), property('pauseAt', pauseAt.join(','))],
    });
  }

  toJSON() {
    const tileLayer = (id, name) => ({ id, name, type: 'tilelayer', width: this.W, height: this.H, x: 0, y: 0, opacity: 1, visible: true, data: this.tileLayers[name] });
    const objectLayer = (id, name) => ({ id, name, type: 'objectgroup', draworder: 'topdown', x: 0, y: 0, opacity: 1, visible: true, objects: this.objects[name] });
    return {
      type: 'map', version: '1.10', tiledversion: '1.10.2', orientation: 'orthogonal', renderorder: 'right-down',
      infinite: false, compressionlevel: -1, width: this.W, height: this.H, tilewidth: T, tileheight: T,
      nextlayerid: 9, nextobjectid: this.nextId,
      layers: [
        tileLayer(1, 'ground'), tileLayer(2, 'walls'), tileLayer(3, 'decor'),
        objectLayer(4, 'props'), objectLayer(5, 'collisions'), objectLayer(6, 'interactables'),
        objectLayer(7, 'npc_paths'), objectLayer(8, 'spawn_points'),
      ],
      tilesets: [tiledTilesetJson(), propsTilesetJson(TILES.length + 1)],
    };
  }
}
