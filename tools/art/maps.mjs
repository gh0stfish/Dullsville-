// Tiled maps written by the generator.
//
// store.json is a DRAFT of the convenience store: floor, walls and furniture.
// The test room uses it for now; milestone 5 adds the tutorial, customers and
// the manager on top of it. Open it in Tiled to move things around: props are
// "tile objects" in the "props" layer, so Tiled shows the actual pictures.

import { T, tileId, tiledTilesetJson, TILES } from './tiles.mjs';
import { PROPS } from './props.mjs';

// Tiled stores image-based objects in an "image collection" tileset.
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

export function makeStoreMap() {
  const W = 26, H = 15;
  const gid = (name) => tileId(name) + 1;            // Tiled counts tiles from 1; 0 = empty
  const grid = () => new Array(W * H).fill(0);
  const set = (layer, x, y, name) => { layer[y * W + x] = gid(name); };

  const ground = grid();
  const walls = grid();
  const ENTRANCE = [9, 10];                           // gap in the bottom wall

  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    set(ground, x, y, 'floor_store');
    const side = x === 0 || x === W - 1;
    if (y === 0 || side) set(walls, x, y, 'wall_top');
    else if (y === 1) set(walls, x, y, 'wall_store_upper');
    else if (y === 2) set(walls, x, y, 'wall_store_lower');
    else if (y === H - 1 && !ENTRANCE.includes(x)) set(walls, x, y, 'wall_top');
  }
  for (const x of ENTRANCE) { set(ground, x, H - 1, 'floor_mat'); set(ground, x, H - 2, 'floor_mat'); }

  // Props: (name, left x, bottom y) in pixels.
  const propGid = (name) => {
    const index = PROPS.findIndex((p) => p.name === name);
    if (index < 0) throw new Error(`No prop named ${name}`);
    return TILES.length + 1 + index;
  };
  let nextId = 1;
  const props = [];
  const place = (name, x, bottomY) => {
    const p = PROPS.find((q) => q.name === name);
    props.push({ id: nextId++, gid: propGid(name), name: '', type: '', x, y: bottomY, width: p.w, height: p.h, rotation: 0, visible: true });
    return { x, bottom: bottomY, top: bottomY - p.h, width: p.w, base: p.base };
  };

  // Interactables: rectangles the player can examine, each pointing at a
  // dialogue in src/data/dialogue.json.
  const interactables = [];
  const examine = (name, dialogue, rect, promptY) => {
    interactables.push({
      id: nextId++, name, type: 'examine', x: rect.x, y: rect.y, width: rect.width, height: rect.height, rotation: 0, visible: true,
      properties: [
        { name: 'dialogue', type: 'string', value: dialogue },
        { name: 'promptY', type: 'int', value: Math.round(promptY) },
      ],
    });
  };
  // Furniture standing on the floor: the solid footprint is what you reach.
  const examineProp = (name, dialogue, p) =>
    examine(name, dialogue, { x: p.x, y: p.bottom - Math.max(p.base, 8), width: p.width, height: Math.max(p.base, 8) }, p.top - 1);
  // Things on the back wall: reachable from the floor just in front of the wall.
  const examineWall = (name, dialogue, p) =>
    examine(name, dialogue, { x: p.x, y: 2 * T, width: p.width, height: T + 4 }, p.top - 1);

  const WALL_BOTTOM = 3 * T;                          // where the back wall meets the floor
  // Back wall: staff door, window, posters, clock, cameras in both corners.
  place('cctv_camera', 18, 26);
  examineWall('staff_door', 'examine_staff_door', place('staff_door', 2 * T + 4, WALL_BOTTOM));
  examineWall('window', 'examine_window', place('window', 5 * T + 8, WALL_BOTTOM - 4));
  place('price_board', 9 * T + 2, WALL_BOTTOM - 14);
  examineWall('poster', 'examine_poster', place('poster_sale', 11 * T + 4, WALL_BOTTOM - 8));
  examineWall('clock', 'examine_clock', place('clock', 13 * T + 3, WALL_BOTTOM - 18));
  place('cctv_camera', (W - 1) * T - 13, 26);
  // Fridges along the back wall, then the coffee corner.
  const fridges = [0, 1, 2, 3].map((i) => place('fridge', 14 * T + i * 32, WALL_BOTTOM + 8));
  examineProp('fridges', 'examine_fridge', { ...fridges[0], width: 4 * 32 });
  place('poster_lottery', 22 * T + 9, WALL_BOTTOM - 8);
  examineProp('coffee', 'examine_coffee', place('coffee_station', 22 * T + 8, WALL_BOTTOM + 10));
  place('boxes_stack', 4 * T + 2, WALL_BOTTOM + 8);

  // Checkout counter near the entrance; the clerk stands behind (north of) it.
  examineProp('register', 'examine_register', place('counter', 1 * T, 11 * T));
  examineProp('magazines', 'examine_magazines', place('magazine_rack', 5 * T, 11 * T));

  // Three aisles of shelving, each with special-offer end caps.
  const aisles = [
    { bottom: 6 * T + 8, shelves: ['shelf_snacks', 'shelf_snacks', 'shelf_household', 'shelf_household'] },
    { bottom: 9 * T + 8, shelves: ['shelf_cereal', 'shelf_cereal', 'shelf_breakfast', 'shelf_breakfast'] },
    { bottom: 12 * T + 8, shelves: ['shelf_cans', 'shelf_cans', 'shelf_snacks', 'shelf_cans'] },
  ];
  for (const aisle of aisles) {
    place('shelf_end', 8 * T, aisle.bottom);
    const placed = aisle.shelves.map((name, i) => place(name, 9 * T + i * 48, aisle.bottom));
    // The cereal shelves matter later (the box swap), so they can be examined now.
    if (aisle.shelves[0] === 'shelf_cereal') examineProp('cereal', 'examine_cereal', { ...placed[0], width: 2 * 48 });
    place('shelf_end', 21 * T, aisle.bottom);
  }

  // Odds and ends.
  examineProp('freezer', 'examine_freezer', place('freezer', 22 * T + 4, 12 * T + 8));
  place('plant', 7 * T + 8, 14 * T);
  place('basket_stack', 11 * T + 4, 14 * T - 2);
  place('trash_bin', 12 * T + 6, 14 * T - 1);
  examineProp('wet_floor_sign', 'examine_wet_floor', place('wet_floor_sign', 15 * T, 10 * T + 12));

  const tileLayer = (id, name, data) => ({ id, name, type: 'tilelayer', width: W, height: H, x: 0, y: 0, opacity: 1, visible: true, data });
  const objectLayer = (id, name, objects) => ({ id, name, type: 'objectgroup', draworder: 'topdown', x: 0, y: 0, opacity: 1, visible: true, objects });

  return {
    type: 'map', version: '1.10', tiledversion: '1.10.2', orientation: 'orthogonal', renderorder: 'right-down',
    infinite: false, compressionlevel: -1, width: W, height: H, tilewidth: T, tileheight: T,
    nextlayerid: 8, nextobjectid: nextId + 2,
    layers: [
      tileLayer(1, 'ground', ground),
      tileLayer(2, 'walls', walls),
      objectLayer(3, 'props', props),
      objectLayer(4, 'collisions', []),
      objectLayer(5, 'interactables', interactables),
      objectLayer(6, 'npc_paths', []),
      objectLayer(7, 'spawn_points', [
        { id: nextId, name: 'player_start', type: '', point: true, x: 3 * T, y: 9 * T + 12, width: 0, height: 0, rotation: 0, visible: true },
        // Only used by the test room, to try out talking to someone.
        { id: nextId + 1, name: 'test_manager', type: '', point: true, x: 6 * T + 8, y: 6 * T + 4, width: 0, height: 0, rotation: 0, visible: true },
      ]),
    ],
    tilesets: [tiledTilesetJson(), propsTilesetJson(TILES.length + 1)],
  };
}
