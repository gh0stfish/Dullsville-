// The town of Dullsville (the intro flies over it). The pictures are in
// town.mjs and the ground tiles at the end of tiles.mjs.
//
// 128 x 96 tiles (2048 x 1536 px): about six screens across and eight down.
// Like the rest of the game it's drawn "from the front and above": every
// building faces south (down the screen), with its pavement below it.
//
// From the top (rows):
//    0-9    farmland, a barn, the water tower
//   11-14   the railway and the station platform
//   15-19   the station and the shops on Station Road
//   20-24   Station Road
//   25-31   the row of buildings on the north side of the square
//   33-46   the town square (clock tower, fountain, bandstand); houses west,
//           the church and cemetery east
//   47-51   Elm Street
//   52-58   the sheriff, the school, more houses
//   60-72   the park and its pond
//   73-78   the river (Main Street crosses it on a bridge)
//   79-84   the motel and the gas station
//   85-89   Route 9, the road out of town
//   90-95   fields, and the WELCOME sign
// Main Street runs from top to bottom through the middle (columns 62-64).

import { T } from './tiles.mjs';
import { MapBuilder } from './mapBuilder.mjs';
import { PROPS } from './props.mjs';
import { makeRandom } from './random.mjs';
import { MOTEL_OFFICE_DOOR } from './motel.mjs';

export const TOWN = { W: 128, H: 96 };

// Roads are three tiles wide: kerb, middle (with the painted line), kerb.
const MAIN_X = 62;                        // Main Street: columns 62-64
const WEST_X = 20, EAST_X = 105;          // the two avenues
const STATION_ROAD = 21, ELM = 48, ROUTE9 = 86;   // top row of each street
const RIVER = { top: 73, bottom: 78 };
export const PARK = { x: 44, y: 60, w: 40, h: 13 };   // (tiles; also shaded on the paper town map)

export function makeTownMap() {
  const { W, H } = TOWN;
  const m = new MapBuilder(W, H);
  const rnd = makeRandom(3118);
  // "What is on this tile?" so trees only grow on plain grass.
  const kind = new Array(W * H).fill('grass');
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 'edge' : kind[y * W + x]);
  const set = (x, y, name, k) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    m.tile('ground', x, y, name);
    kind[y * W + x] = k;
  };
  const area = (x0, y0, w, h, name, k) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, typeof name === 'function' ? name(x, y) : name, k); };

  // --- Grass everywhere first ------------------------------------------------
  const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
  area(0, 0, W, H, (x, y) => { const v = hash(x, y) % 23; return v === 0 ? 'town_grass_flowers' : v < 8 ? 'town_grass_b' : 'town_grass'; }, 'grass');

  // --- Farmland (north) and the fields by Route 9 (south) ---------------------
  area(3, 1, 24, 7, 'town_field', 'field');
  area(30, 1, 18, 8, 'town_field_b', 'field');
  area(70, 1, 22, 7, 'town_field_b', 'field');
  area(97, 2, 27, 7, 'town_field', 'field');
  area(4, 91, 30, 5, 'town_field_b', 'field');
  area(80, 91, 20, 5, 'town_field', 'field');
  area(104, 91, 22, 5, 'town_field_b', 'field');
  // The farm track north from the level crossing, and the farmyard.
  area(MAIN_X, 0, 3, STATION_ROAD, 'town_dirt', 'road');
  area(66, 7, 12, 3, 'town_dirt', 'yard');

  // --- The railway ------------------------------------------------------------
  area(0, 11, W, 2, 'town_rail', 'rail');
  area(42, 13, 19, 2, 'town_platform', 'platform');
  area(47, 15, 14, 5, 'town_plaza', 'paved');   // the station forecourt

  // --- The town square ----------------------------------------------------------
  const SQ = { x0: 44, x1: 83, y0: 33, y1: 46 };
  area(SQ.x0 - 1, SQ.y0 - 1, SQ.x1 - SQ.x0 + 3, SQ.y1 - SQ.y0 + 3, 'town_sidewalk', 'walk');
  area(SQ.x0, SQ.y0, SQ.x1 - SQ.x0 + 1, SQ.y1 - SQ.y0 + 1, 'town_plaza', 'paved');
  // Lawns in the four corners of the square.
  for (const [x, y] of [[SQ.x0 + 1, SQ.y0 + 1], [SQ.x1 - 7, SQ.y0 + 1], [SQ.x0 + 1, SQ.y1 - 4], [SQ.x1 - 7, SQ.y1 - 4]]) area(x, y, 7, 4, (gx, gy) => (hash(gx, gy) % 5 ? 'town_grass' : 'town_grass_flowers'), 'lawn');
  // Sidewalks along the building rows.
  area(0, 32, SQ.x0 - 1, 1, 'town_sidewalk', 'walk');
  area(SQ.x1 + 2, 32, W - SQ.x1 - 2, 1, 'town_sidewalk', 'walk');

  // --- The park, its pond and the river -------------------------------------------
  area(PARK.x, PARK.y, PARK.w, PARK.h, (x, y) => (hash(x, y) % 9 === 0 ? 'town_grass_flowers' : 'town_grass'), 'park');
  // Footpaths across the park.
  area(45, 66, 38, 1, 'town_dirt', 'path');
  area(76, 60, 1, 13, 'town_dirt', 'path');
  const pond = { x: 48, y: 62, w: 12, h: 4 };
  area(pond.x, pond.y, pond.w, 1, 'town_bank_n', 'water');
  area(pond.x, pond.y + 1, pond.w, pond.h - 2, (x, y) => ((x + y) % 3 ? 'town_water' : 'town_water_b'), 'water');
  area(pond.x, pond.y + pond.h - 1, pond.w, 1, 'town_bank_s', 'water');
  // --- Roads ------------------------------------------------------------------
  const hRoad = (row, x0, x1) => {
    for (let x = x0; x <= x1; x++) {
      set(x, row - 1, 'town_sidewalk', 'walk');
      set(x, row, 'town_kerb_n', 'road');
      set(x, row + 1, x % 2 ? 'town_road' : 'town_road_dash_h', 'road');
      set(x, row + 2, 'town_kerb_s', 'road');
      set(x, row + 3, 'town_sidewalk', 'walk');
    }
  };
  const vRoad = (col, y0, y1) => {
    for (let y = y0; y <= y1; y++) {
      set(col - 1, y, 'town_sidewalk', 'walk');
      set(col, y, 'town_kerb_w', 'road');
      set(col + 1, y, y % 2 ? 'town_road' : 'town_road_dash_v', 'road');
      set(col + 2, y, 'town_kerb_e', 'road');
      set(col + 3, y, 'town_sidewalk', 'walk');
    }
  };
  // Where two roads cross: plain road, with zebra crossings on each side.
  const junction = (col, row) => {
    area(col, row, 3, 3, 'town_road', 'road');
    for (let i = 0; i < 3; i++) {
      if (at(col + i, row - 1) === 'road') set(col + i, row - 1, 'town_crossing_h', 'road');
      if (at(col + i, row + 3) === 'road') set(col + i, row + 3, 'town_crossing_h', 'road');
      if (at(col - 1, row + i) === 'road') set(col - 1, row + i, 'town_crossing_v', 'road');
      if (at(col + 3, row + i) === 'road') set(col + 3, row + i, 'town_crossing_v', 'road');
    }
  };
  hRoad(STATION_ROAD, 0, W - 1);
  hRoad(ELM, 0, W - 1);
  hRoad(ROUTE9, 0, W - 1);
  vRoad(WEST_X, STATION_ROAD + 3, ROUTE9);
  vRoad(EAST_X, STATION_ROAD + 3, ROUTE9);
  vRoad(MAIN_X, STATION_ROAD + 3, 32);     // Station Road down to the square
  vRoad(MAIN_X, ELM + 3, H - 1);           // Elm Street down and out of town
  // (Junctions after all the roads, so sidewalks don't cut across them.)
  for (const col of [WEST_X, MAIN_X, EAST_X]) for (const row of [STATION_ROAD, ELM]) junction(col, row);
  junction(WEST_X, ROUTE9); junction(MAIN_X, ROUTE9); junction(EAST_X, ROUTE9);
  // The level crossing: the farm track meets Station Road.
  for (let i = 0; i < 3; i++) set(MAIN_X + i, STATION_ROAD, 'town_road', 'road');
  // Parking in front of the motel.
  area(67, 82, 10, 3, (x) => (x % 2 ? 'town_road' : 'town_parking'), 'road');
  // ...and on along to the motel office (chapter 1).
  area(77, 82, 5, 3, (x) => (x % 2 ? 'town_road' : 'town_parking'), 'road');

  // The river last, so it runs under the roads (except on the bridges).
  area(0, RIVER.top, W, 1, 'town_bank_n', 'water');
  area(0, RIVER.top + 1, W, RIVER.bottom - RIVER.top - 1, (x, y) => ((x * 3 + y * 5) % 7 ? 'town_water' : 'town_water_b'), 'water');
  area(0, RIVER.bottom, W, 1, 'town_bank_s', 'water');
  // The bridge (Main Street) and a footbridge (West Avenue).
  for (const col of [MAIN_X, WEST_X]) {
    for (let y = RIVER.top; y <= RIVER.bottom; y++) {
      set(col - 1, y, 'town_parapet_w', 'road');
      set(col, y, 'town_kerb_w', 'road');
      set(col + 1, y, y % 2 ? 'town_road' : 'town_road_dash_v', 'road');
      set(col + 2, y, 'town_kerb_e', 'road');
      set(col + 3, y, 'town_parapet_e', 'road');
    }
  }
  // The gas station forecourt.
  area(51, 83, 8, 2, 'town_road', 'road');

  // ------------------------------------------------------------------------------
  // Buildings and everything else on top
  // ------------------------------------------------------------------------------
  const taken = [];   // pixel boxes already used, so trees don't grow through roofs
  const put = (name, x, bottom, { keepClear = true } = {}) => {
    const p = m.place(name, Math.round(x), Math.round(bottom));
    if (keepClear) taken.push({ x0: p.x - 2, x1: p.x + p.width + 2, y0: p.top - 2, y1: p.bottom + 4 });
    return p;
  };
  const prop = (name) => PROPS.find((p) => p.name === name);
  // Buildings stand on the pavement line ("frontage", in pixels).
  const row = (frontage, list) => list.map(([name, x]) => put(name, x, frontage));   // returns what it placed

  // Farmland: the barn, the silo and the water tower.
  put('town_barn', 66 * T, 8 * T);
  put('town_silo', 66 * T + 66, 8 * T);
  put('town_water_tower', 50 * T, 10 * T + 6);
  for (let x = 0; x < W * T; x += 32) if (x < MAIN_X * T - 32 || x > (MAIN_X + 3) * T) put('town_fence', x, 11 * T - 1, { keepClear: false });

  // Station Road, north side.
  const STATION_FRONT = (STATION_ROAD - 1) * T;
  const station = put('town_station', 49 * T, STATION_FRONT);
  row(STATION_FRONT, [
    ['town_grocery', 67 * T], ['town_hardware', 67 * T + 80], ['town_barber', 67 * T + 152], ['town_pharmacy', 67 * T + 204],
    ['town_house_3', 24 * T + 8], ['town_house_5', 24 * T + 72], ['town_house_big', 30 * T + 16],
    ['town_house_1', 4 * T], ['town_house_6', 8 * T + 8], ['town_house_2', 12 * T + 16],
    ['town_house_4', 109 * T], ['town_house_1', 113 * T], ['town_house_6', 117 * T], ['town_house_2', 121 * T + 8],
  ]);
  put('town_mailbox', 70 * T, STATION_FRONT + 10);
  put('town_bench', station.x + 20, 15 * T - 2, { keepClear: false });
  put('town_bench', station.x + 90, 15 * T - 2, { keepClear: false });

  // The north side of the square (facing it, across the pavement).
  const SQUARE_FRONT = 32 * T;
  const squareRow = row(SQUARE_FRONT, [
    ['town_library', 44 * T + 4], ['town_diner', 49 * T + 4], ['town_cinema', 55 * T + 2],
    ['town_hall', 66 * T], ['town_bank', 73 * T + 4], ['town_post_office', 77 * T + 12],
    ['town_house_2', 24 * T + 8], ['town_house_4', 28 * T + 8], ['town_house_big', 33 * T],
    ['town_house_5', 2 * T], ['town_house_3', 6 * T + 4], ['town_house_6', 12 * T],
    ['town_house_1', 109 * T + 8], ['town_house_3', 113 * T + 8], ['town_house_5', 119 * T],
  ]);

  // The square itself: the clock tower, the fountain, the bandstand.
  const midX = (MAIN_X + 1.5) * T;   // the middle of Main Street
  const clock = put('town_clock_tower', midX - 13, 38 * T);
  const fountain = put('town_fountain', midX - 20, 43 * T);
  const bandstand = put('town_bandstand', 52 * T, 40 * T);
  for (const [x, y] of [[midX - 62, 38 * T], [midX + 42, 38 * T], [midX - 62, 44 * T], [midX + 42, 44 * T]]) put('town_bench', x, y, { keepClear: false });
  for (const x of [SQ.x0 * T + 2, (SQ.x1 + 1) * T - 34]) { put('town_flowerbed', x, 35 * T, { keepClear: false }); put('town_flowerbed', x, 46 * T, { keepClear: false }); }
  for (const [x, y] of [[49 * T, 34 * T + 4], [78 * T, 34 * T + 4], [49 * T, 45 * T], [78 * T, 45 * T]]) put('town_tree_light', x, y);
  for (let x = SQ.x0 * T + 40; x < (SQ.x1 + 1) * T - 20; x += 96) { put('town_lamp', x, (SQ.y0 + 0.5) * T, { keepClear: false }); put('town_lamp', x, (SQ.y1 + 1) * T - 2, { keepClear: false }); }

  // West of the square: a street of houses with white fences.
  const HOUSES_WEST = 41 * T;
  const westHouses = [2, 6, 10, 14, 25, 29, 33, 37];
  westHouses.forEach((col, i) => {
    const h = put(`town_house_${(i % 6) + 1}`, col * T, HOUSES_WEST);
    put('town_fence', h.x - 6, HOUSES_WEST + 14, { keepClear: false });
    put('town_fence', h.x + 26, HOUSES_WEST + 14, { keepClear: false });
    put('town_mailbox', h.x + 2, HOUSES_WEST + 12, { keepClear: false });
  });
  // East of the square: the church and its cemetery.
  const church = put('town_church', 88 * T, 44 * T);
  for (let gy = 0; gy < 3; gy++) for (let gx = 0; gx < 6; gx++) {
    put(rnd.next() < 0.3 ? 'town_grave_cross' : 'town_grave', 93 * T + gx * 16 + (gy % 2) * 6, 39 * T + gy * 22, { keepClear: false });
  }
  put('town_hedge', 92 * T, 46 * T, { keepClear: false }); put('town_hedge', 96 * T, 46 * T, { keepClear: false }); put('town_hedge', 100 * T, 46 * T, { keepClear: false });
  put('town_pine', 99 * T + 8, 37 * T);
  [110, 114, 118, 122].forEach((col, i) => put(`town_house_${((i + 3) % 6) + 1}`, col * T, HOUSES_WEST));

  // Elm Street, south side: the sheriff, the school and more houses.
  const ELM_FRONT = 59 * T;
  const elmRow = row(ELM_FRONT, [
    ['town_sheriff', 54 * T + 8], ['town_school', 67 * T], ['town_house_big', 44 * T + 8],
    ['town_house_1', 24 * T + 8], ['town_house_3', 28 * T + 8], ['town_house_5', 32 * T + 8], ['town_house_2', 36 * T + 8],
    ['town_house_6', 2 * T], ['town_house_4', 6 * T + 8], ['town_house_1', 11 * T], ['town_house_3', 15 * T],
    ['town_house_2', 85 * T], ['town_house_6', 89 * T + 4], ['town_house_big', 94 * T + 8],
    ['town_house_5', 110 * T], ['town_house_4', 114 * T + 4], ['town_barn', 119 * T + 8],
  ]);
  area(54, 59, 5, 1, 'town_sidewalk', 'walk');
  // The school yard: a flag and some hedges.
  put('town_hedge', 67 * T, ELM_FRONT + 14, { keepClear: false }); put('town_hedge', 74 * T, ELM_FRONT + 14, { keepClear: false });

  // The park.
  for (let x = pond.x * T - 4; x < (pond.x + pond.w) * T; x += 30) put('town_duck_pond_reeds', x + (rnd.next() * 8), (pond.y + pond.h) * T + 6, { keepClear: false });
  put('town_bench', 58 * T, 68 * T + 2, { keepClear: false });
  put('town_bench', 68 * T, 68 * T + 2, { keepClear: false });
  put('town_flowerbed', 70 * T, 64 * T, { keepClear: false });
  put('town_bridge_rail', 46 * T, (RIVER.top) * T + 4, { keepClear: false });
  put('town_bridge_rail', 72 * T, (RIVER.top) * T + 4, { keepClear: false });
  for (const x of [(MAIN_X - 1) * T + 4, (MAIN_X + 3) * T + 4]) { put('town_lamp', x, RIVER.top * T - 2, { keepClear: false }); put('town_lamp', x, (RIVER.bottom + 1) * T + 12, { keepClear: false }); }

  // Between the river and Route 9: the gas station, the motel, a diner of
  // and the last houses and farms.
  const ROUTE_FRONT = (ROUTE9 - 1) * T;
  const gas = put('town_gas_station', 52 * T, ROUTE_FRONT - 20);
  for (const dx of [6, 28, 50]) put('town_gas_pump', 52 * T + dx, ROUTE_FRONT - 2, { keepClear: false });
  const motel = put('town_motel', 68 * T - 4, 82 * T);
  put('town_motel_sign', 76 * T + 4, ROUTE_FRONT);
  // The motel office, just past the rooms (chapter 1, sequence 2).
  const office = put('town_motel_office', 78 * T + 2, 82 * T);
  row(ROUTE_FRONT, [
    ['town_house_4', 26 * T], ['town_house_6', 30 * T + 4], ['town_house_2', 34 * T + 8],
    ['town_house_1', 3 * T], ['town_house_5', 8 * T], ['town_house_3', 13 * T],
    ['town_house_big', 86 * T], ['town_house_1', 92 * T], ['town_house_3', 96 * T + 4],
    ['town_barn', 112 * T], ['town_silo', 117 * T + 2],
  ]);
  // The WELCOME sign, out on the road into town.
  const welcome = put('town_welcome_sign', (MAIN_X + 4) * T, 93 * T);

  // --- Trees: on plain grass that nothing else is standing on ------------------
  const TREES = ['town_tree', 'town_tree', 'town_tree_light', 'town_tree_autumn', 'town_pine', 'town_bush'];
  const free = (x0, y0, w, h) => {
    const box = { x0, x1: x0 + w, y0: y0 + h - 12, y1: y0 + h };   // only the trunk end has to be clear
    if (taken.some((t) => box.x0 < t.x1 && box.x1 > t.x0 && box.y0 < t.y1 && box.y1 > t.y0)) return false;
    for (let ty = Math.floor(box.y0 / T); ty <= Math.floor((box.y1 - 1) / T); ty++) {
      for (let tx = Math.floor(box.x0 / T); tx <= Math.floor((box.x1 - 1) / T); tx++) {
        const k = at(tx, ty);
        if (k !== 'grass' && k !== 'park') return false;
      }
    }
    return true;
  };
  for (let gy = 2 * T; gy < H * T; gy += 26) {
    for (let gx = 0; gx < W * T; gx += 30) {
      if (rnd.next() < 0.45) continue;
      const name = rnd.pick(TREES), p = prop(name);
      const x = Math.round(gx + rnd.next() * 14 - 7), bottom = Math.round(gy + rnd.next() * 10);
      if (x < -8 || x + p.w > W * T + 8) continue;
      if (!free(x, bottom - p.h, p.w, p.h)) continue;
      put(name, x, bottom);
    }
  }

  // --- Street lamps along the main streets --------------------------------------
  for (let x = 24; x < W * T; x += 160) {
    for (const r of [STATION_ROAD, ELM, ROUTE9]) {
      const y = (r + 3) * T + 14;
      if (free(x, y - 30, 8, 30) || at(Math.floor(x / T), r + 3) === 'walk') put('town_lamp', x, y, { keepClear: false });
    }
  }

  // ------------------------------------------------------------------------------
  // For the intro scene (IntroScene): where traffic runs and where the camera looks
  // ------------------------------------------------------------------------------
  // Car lanes: y of the westbound lane (upper) and eastbound lane (lower).
  for (const [name, r] of [['road_station', STATION_ROAD], ['road_elm', ELM], ['road_route9', ROUTE9]]) {
    m.path(`${name}_west`, [[W * T + 40, r * T + 14], [-40, r * T + 14]]);
    m.path(`${name}_east`, [[-40, (r + 2) * T + 6], [W * T + 40, (r + 2) * T + 6]]);
  }
  m.path('road_main_south', [[(MAIN_X + 2) * T + 2, (ELM + 3) * T], [(MAIN_X + 2) * T + 2, H * T + 40]]);
  m.path('road_main_north', [[MAIN_X * T + 14, H * T + 40], [MAIN_X * T + 14, (ELM + 3) * T]]);
  // People out walking (the sidewalks and the square).
  m.path('walk_station', [[30 * T, (STATION_ROAD + 3) * T + 10], [100 * T, (STATION_ROAD + 3) * T + 10]]);
  m.path('walk_elm', [[90 * T, (ELM - 1) * T + 10], [10 * T, (ELM - 1) * T + 10]]);
  m.path('walk_square', [[46 * T, 41 * T], [80 * T, 41 * T]]);
  m.path('walk_square_b', [[78 * T, 36 * T], [48 * T, 36 * T]]);
  m.path('walk_park', [[46 * T, 66 * T + 10], [82 * T, 66 * T + 10]]);
  m.path('walk_main', [[(MAIN_X - 1) * T + 6, 52 * T], [(MAIN_X - 1) * T + 6, 72 * T]]);
  m.point('train_track', 0, 12 * T + 4);   // the rails (the train runs along here)

  // --- For walking around town (chapter 1, TownScene) --------------------------
  // Nobody walks on the railway.
  m.collision('railway', { x: 0, y: 11 * T, width: W * T, height: 2 * T });
  // The station: off the platform, round the east end of the building.
  m.point('from_station', station.x + station.width + 30, 18 * T);
  // The motel office door (MotelScene), and Room 3's door (MotelRoomScene; the
  // window above door 3 is the dark one). Their E prompts are set up in TownScene.
  m.exit('motel_office', { x: office.x + MOTEL_OFFICE_DOOR.x, y: office.bottom, width: MOTEL_OFFICE_DOOR.w, height: 6 }, 'MotelScene', 'front_door');
  m.point('from_motel_office', office.x + MOTEL_OFFICE_DOOR.x + MOTEL_OFFICE_DOOR.w / 2, office.bottom + 14);
  m.point('room_3_door', motel.x + 44, motel.bottom);
  m.point('from_room_3', motel.x + 44, motel.bottom + 14);
  // The officer (sequence 2): walking along Station Road's sidewalk when Todd
  // comes out of the station; the old lady who stops him comes from the east.
  m.point('officer_start', 40 * T, (STATION_ROAD + 3) * T + 12);
  m.point('officer_walk_to', 76 * T, (STATION_ROAD + 3) * T + 12);
  m.point('interceptor_start', 84 * T, (STATION_ROAD + 3) * T + 12);
  m.point('train_stop', station.x + 64, 0);

  // The officer's tour of town (sequence 2, the next morning). He waits
  // outside Room 3, then walks to each stop in turn and waits there for Todd.
  // (TownScene works out the walking routes between them.) The stops are
  // places already on the map: the park, the bandstand, the town hall, the
  // diner, and last the sheriff's office, where he goes back to work.
  const sheriff = elmRow.find((p) => p.name === 'town_sheriff');
  const hall = squareRow.find((p) => p.name === 'town_hall');
  const diner = squareRow.find((p) => p.name === 'town_diner');
  const sheriffDoorX = sheriff.x + Math.round(sheriff.width / 2 - 4);   // (the door is in the middle)
  m.point('tour_start', motel.x + 64, motel.bottom + 14);
  m.point('tour_1', 67 * T, 66 * T + 10);                                    // the park, on the footpath
  m.point('tour_2', bandstand.x + bandstand.width / 2, bandstand.bottom + 20); // in front of the bandstand
  m.point('tour_3', hall.x + hall.width / 2 - 8, hall.bottom + 28);          // across from the town hall
  m.point('tour_4', diner.x + diner.width / 2, diner.bottom + 28);           // outside the diner
  m.point('tour_5', sheriffDoorX + 14, sheriff.bottom + 20);                 // outside the sheriff's office
  m.point('sheriff_door', sheriffDoorX + 4, sheriff.bottom + 2);
  // The sheriff's office door: the police station inside (sequence 3).
  m.exit('police_station', { x: sheriffDoorX - 2, y: sheriff.bottom, width: 12, height: 6 }, 'PoliceStationScene', 'door');
  m.point('from_police', sheriffDoorX + 4, sheriff.bottom + 16);
  // Back at the motel: anywhere on the forecourt in front of the rooms.
  m.rectObject('interactables', 'motel_grounds', 'zone', { x: motel.x - 12, y: motel.bottom, width: office.x + office.width - motel.x + 24, height: 3 * T });
  // The man outside the station (sequence 3): his car, parked on Main Street
  // just past the sheriff's office facing north (he drives off up the road),
  // and where he gets out, on the sidewalk beside it.
  m.point('stranger_car', MAIN_X * T + 12, sheriff.bottom + 28);
  m.point('stranger_start', (MAIN_X - 1) * T + 8, sheriff.bottom + 26);

  // Camera stops for the intro (the middle of the screen at each moment).
  const cam = (name, x, y) => m.point(name, Math.round(x), Math.round(y));
  cam('shot_fields_a', 18 * T, 10 * T);
  cam('shot_fields_b', 44 * T, 10 * T);
  cam('shot_station_a', station.x + 64, 16 * T);
  cam('shot_station_b', station.x + 64, 17 * T);
  cam('shot_houses_a', 4 * T, 40 * T);
  cam('shot_houses_b', 38 * T, 40 * T);
  cam('shot_train_a', station.x - 120, 12.5 * T);
  cam('shot_train_b', station.x + 140, 15 * T);
  cam('shot_square_a', clock.x + 13, clock.top + 20);
  cam('shot_square_b', 54 * T, 31 * T);
  cam('shot_park_a', 50 * T, 65 * T);
  cam('shot_park_b', 64 * T, 75 * T);
  cam('shot_church_a', church.x + 32, church.top + 30);
  cam('shot_church_b', 98 * T, 42 * T);
  cam('shot_road_a', welcome.x + 35, 95 * T);
  cam('shot_road_b', motel.x + 64, 83 * T);
  cam('shot_final_a', clock.x + 13, 34 * T);
  cam('shot_final_b', clock.x + 13, 40 * T);
  void fountain; void bandstand;

  // Places named on the paper town map (chapter 1; labels in src/data/townMap.js):
  // the middle of each one, in map pixels.
  const middle = (p) => [p.x + p.width / 2, (p.top + p.bottom) / 2];
  const named = (list, name) => list.find((p) => p.name === name);
  const places = {
    station: middle(station),
    diner: middle(named(squareRow, 'town_diner')),
    town_hall: middle(named(squareRow, 'town_hall')),
    square: [clock.x + 13, 40 * T],
    church: middle(church),
    sheriff: middle(named(elmRow, 'town_sheriff')),
    school: middle(named(elmRow, 'town_school')),
    park: [66 * T, 66 * T],
    river: [34 * T, (RIVER.top + RIVER.bottom + 1) / 2 * T],
    gas_station: middle(gas),
    motel: middle(motel),
  };
  void office;
  for (const [name, [x, y]] of Object.entries(places)) m.point(`place_${name}`, Math.round(x), Math.round(y));
  return m.toJSON();
}
