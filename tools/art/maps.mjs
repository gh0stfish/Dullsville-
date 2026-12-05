// Tiled maps written by the generator.
//
// store.json is the convenience store (StoreScene; the test room reuses it).
// Open it in Tiled to move things around: props are "tile objects" in the
// "props" layer, so Tiled shows the actual pictures. Layers:
//   collisions     extra invisible walls
//   interactables  rectangles the player can examine (dialogue, flags)
//   npc_paths      polylines that customers and the manager walk along
//   spawn_points   named points: where people start, the messy shelf spots...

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
  // Only the till end of the counter is "the register", so its E prompt
  // doesn't sit on the player's head when he stands behind the counter.
  const counter = place('counter', 1 * T, 11 * T);
  examine('register', 'examine_register', { x: counter.x, y: counter.bottom - counter.base, width: 26, height: counter.base }, counter.top - 4);
  examineProp('magazines', 'examine_magazines', place('magazine_rack', 5 * T, 11 * T));

  // Three aisles of shelving. The left end of each shows the aisle number;
  // the right end has a special-offer card.
  const aisles = [
    { bottom: 6 * T + 8, shelves: ['shelf_snacks', 'shelf_snacks', 'shelf_household', 'shelf_household'] },
    { bottom: 9 * T + 8, shelves: ['shelf_cereal', 'shelf_cereal', 'shelf_breakfast', 'shelf_breakfast'] },
    { bottom: 12 * T + 8, shelves: ['shelf_cans', 'shelf_cans', 'shelf_snacks', 'shelf_cans'] },
  ];
  aisles.forEach((aisle, index) => {
    place(`shelf_end_${index + 1}`, 8 * T, aisle.bottom);
    const placed = aisle.shelves.map((name, i) => place(name, 9 * T + i * 48, aisle.bottom));
    // The cereal shelves matter later (the box swap), so they can be examined now.
    if (aisle.shelves[0] === 'shelf_cereal') examineProp('cereal', 'examine_cereal', { ...placed[0], width: 2 * 48 });
    place('shelf_end', 21 * T, aisle.bottom);
  });

  // Odds and ends.
  examineProp('freezer', 'examine_freezer', place('freezer', 22 * T + 4, 12 * T + 8));
  place('plant', 7 * T + 8, 14 * T);
  place('basket_stack', 11 * T + 4, 14 * T - 2);
  place('trash_bin', 12 * T + 6, 14 * T - 1);
  examineProp('wet_floor_sign', 'examine_wet_floor', place('wet_floor_sign', 15 * T, 10 * T + 12));

  // The way out. The player can't leave until the shift is over (milestone 7),
  // so an invisible wall blocks the doorway and examining it explains why.
  const ENTRANCE_X = ENTRANCE[0] * T;
  const collisions = [
    { id: nextId++, name: 'entrance_block', type: '', x: ENTRANCE_X, y: H * T - 8, width: 2 * T, height: 8, rotation: 0, visible: true },
  ];
  interactables.push({
    id: nextId++, name: 'exit', type: 'examine', x: ENTRANCE_X, y: H * T - 20, width: 2 * T, height: 20, rotation: 0, visible: true,
    properties: [
      { name: 'dialogue', type: 'string', value: 'examine_exit' },
      { name: 'hideIf', type: 'string', value: 'shiftEnded' },
    ],
  });

  // Paths people walk along. Points are in pixels, at the walker's feet.
  //   loop     true: go round and round; false: walk once and stop
  //   pauseAt  comma-separated point numbers (counting from 0) where the
  //            walker stops for a moment to look at the shelf in front (up)
  const LANE_AISLE_1 = 7 * T + 8;     // walking lane in front of aisle 1
  const LANE_AISLE_2 = 10 * T + 8;    // ...in front of aisle 2 (the cereal aisle)
  const LANE_AISLE_3 = 13 * T + 4;    // ...in front of aisle 3, near the door
  const DOOR_X = ENTRANCE_X + T;
  const npcPaths = [];
  const path = (name, points, { loop = false, pauseAt = [] } = {}) => {
    const [first] = points;
    npcPaths.push({
      id: nextId++, name, type: 'path', x: first[0], y: first[1], width: 0, height: 0, rotation: 0, visible: true,
      polyline: points.map(([x, y]) => ({ x: x - first[0], y: y - first[1] })),   // Tiled stores points relative to the first
      properties: [
        { name: 'loop', type: 'bool', value: loop },
        { name: 'pauseAt', type: 'string', value: pauseAt.join(',') },
      ],
    });
  };
  // The tutorial customer: in through the door, round to the counter.
  path('customer_to_counter', [[DOOR_X, H * T - 2], [DOOR_X, LANE_AISLE_3], [2 * T + 4, LANE_AISLE_3], [2 * T + 4, 11 * T + 14]]);
  // Browsing customers.
  path('browse_aisles', [[7 * T + 8, LANE_AISLE_1], [12 * T, LANE_AISLE_1], [18 * T, LANE_AISLE_1], [23 * T + 4, LANE_AISLE_1],
    [23 * T + 4, LANE_AISLE_2], [16 * T, LANE_AISLE_2], [11 * T, LANE_AISLE_2], [7 * T + 8, LANE_AISLE_2]], { loop: true, pauseAt: [1, 2, 5, 6] });
  path('browse_fridges', [[12 * T + 4, 4 * T + 8], [16 * T, 4 * T + 8], [20 * T, 4 * T + 8]], { loop: true, pauseAt: [1, 2] });
  // The mysterious man (milestone 6): in, a slow loop of the store, the
  // cereal shelf in aisle 2 (where he swaps a box), then back out.
  const SWAP_X = 10 * T + 9;          // where he stands to reach the swapped box
  path('stranger_loop', [[DOOR_X, H * T - 2], [DOOR_X, LANE_AISLE_3], [7 * T + 8, LANE_AISLE_3], [7 * T + 8, LANE_AISLE_1],
    [14 * T, LANE_AISLE_1], [19 * T, LANE_AISLE_1], [23 * T + 4, LANE_AISLE_1], [23 * T + 4, LANE_AISLE_2], [SWAP_X, LANE_AISLE_2]], { pauseAt: [5] });
  path('stranger_exit', [[SWAP_X, LANE_AISLE_2], [7 * T + 8, LANE_AISLE_2], [7 * T + 8, LANE_AISLE_3], [DOOR_X, LANE_AISLE_3], [DOOR_X, H * T - 2]]);

  // The manager: out of the back room to the counter, then to where he keeps an eye on things.
  path('manager_to_counter', [[3 * T - 1, 3 * T + 10], [3 * T - 1, 7 * T + 12]]);
  path('manager_to_post', [[3 * T - 1, 7 * T + 12], [6 * T + 4, 7 * T + 12], [6 * T + 4, 4 * T + 12]]);

  // Spots on the aisle 2 shelves that need tidying ("facing"). x = left edge of
  // the mess, y = the shelf board it sits on (aisle 2's boards are at y 132/140/148).
  const point = (name, x, y) => ({ id: nextId++, name, type: '', point: true, x, y, width: 0, height: 0, rotation: 0, visible: true });
  const spawnPoints = [
    point('player_start', 3 * T, 9 * T + 12),                       // behind the counter
    point('manager_start', 3 * T - 1, 3 * T + 10),                  // just out of the staff door
    point('from_backroom', 3 * T - 1, 3 * T + 12),                  // coming back out of the back room
    point('customer_browse_1', 12 * T, LANE_AISLE_1),
    point('customer_browse_2', 16 * T, 4 * T + 8),
    point('mess_1', 9 * T + 8, 140),
    point('mess_2', 12 * T + 12, 132),
    point('mess_3', 18 * T + 10, 148),
    // The box the mysterious man swaps: left edge, and the shelf board it stands on.
    point('swap_box', SWAP_X - 3, 132),
    // Only used by the test room, to try out talking to someone.
    point('test_manager', 6 * T + 8, 6 * T + 4),
  ];

  const tileLayer = (id, name, data) => ({ id, name, type: 'tilelayer', width: W, height: H, x: 0, y: 0, opacity: 1, visible: true, data });
  const objectLayer = (id, name, objects) => ({ id, name, type: 'objectgroup', draworder: 'topdown', x: 0, y: 0, opacity: 1, visible: true, objects });

  return {
    type: 'map', version: '1.10', tiledversion: '1.10.2', orientation: 'orthogonal', renderorder: 'right-down',
    infinite: false, compressionlevel: -1, width: W, height: H, tilewidth: T, tileheight: T,
    nextlayerid: 8, nextobjectid: nextId,
    layers: [
      tileLayer(1, 'ground', ground),
      tileLayer(2, 'walls', walls),
      objectLayer(3, 'props', props),
      objectLayer(4, 'collisions', collisions),
      objectLayer(5, 'interactables', interactables),
      objectLayer(6, 'npc_paths', npcPaths),
      objectLayer(7, 'spawn_points', spawnPoints),
    ],
    tilesets: [tiledTilesetJson(), propsTilesetJson(TILES.length + 1)],
  };
}
