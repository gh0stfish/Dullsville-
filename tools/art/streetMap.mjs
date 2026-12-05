// The street map (milestone 8). The pictures are in street.mjs.

import { T } from './tiles.mjs';
import { MapBuilder } from './mapBuilder.mjs';

// ---------------------------------------------------------------------------
// The street map
// ---------------------------------------------------------------------------
// 80 x 12 tiles (1280 x 192 px), four screens wide. From the top:
//   rows 0-5   night sky, distant skyline, and the building fronts on top
//   rows 6-8   the pavement (where people walk)
//   rows 9-11  the road (cars only: an invisible wall keeps people off it)

export const STREET = {
  FACADE_BOTTOM: 6 * T,     // 96: where buildings meet the pavement
  KERB_Y: 9 * T,            // 144: where the pavement meets the road
};

export function makeStreetMap() {
  const W = 80, H = 12;
  const m = new MapBuilder(W, H);
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < 2; y++) m.tile('ground', x, y, (x * 7 + y * 3) % 5 === 0 ? 'sky_night_b' : 'sky_night_a');
    m.tile('ground', x, 2, 'skyline_top');
    for (let y = 3; y < 6; y++) m.tile('ground', x, y, 'skyline');
    m.tile('ground', x, 6, 'pavement_wall');
    m.tile('ground', x, 7, x % 11 === 4 ? 'pavement_crack' : 'pavement');
    m.tile('ground', x, 8, 'pavement_kerb');
    m.tile('ground', x, 9, x % 9 === 5 ? 'road_drain' : 'road_gutter');
    m.tile('ground', x, 10, x % 2 === 0 ? 'road_line' : 'road');
    m.tile('ground', x, 11, x % 17 === 8 ? 'road_manhole' : 'road');
  }

  // Building fronts, left to right. Each returns where it is, for doors.
  const bottom = STREET.FACADE_BOTTOM;
  let x = 0;
  const put = (name, width) => { const p = m.place(name, x, bottom); x += width; return p; };
  put('bld_end_left', 32);
  const store = put('bld_store', 144);
  const alley1 = put('alley', 32);
  const laundry = put('bld_laundry', 112);
  const brickA = put('bld_brick_a', 112);
  const townhouse = put('bld_townhouse', 48);
  const office = put('bld_office', 128);
  const alley2 = put('alley', 32);
  const cafe = put('bld_cafe', 112);
  const brickB = put('bld_brick_b', 112);
  const kiosk = put('bld_kiosk', 96);
  const townhouseB = put('bld_townhouse_b', 48);
  const alley3 = put('alley', 32);
  const home = put('bld_home', 176);
  const endRight = put('bld_end_right', 64);

  // Doors and shop fronts: reach them from the pavement just below
  // (the rectangles reach up into the wall, where the player looks).
  // (promptY: where the "E" shows, near the top of the door.)
  const doorAt = (name, dialogue, left, width, promptY, extra) =>
    m.examine(name, dialogue, { x: left, y: bottom - 12, width, height: 16 }, promptY, extra);
  doorAt('store_door', 'street_store_door', store.x + 58, 28, bottom - 46);
  doorAt('alley_1', 'street_alley', alley1.x + 4, 24, bottom - 30);
  doorAt('laundry_door', 'street_laundry_door', laundry.x + 80, 26, bottom - 26);
  doorAt('brick_a_door', 'street_door_generic', brickA.x + 14, 24, bottom - 28);
  doorAt('townhouse_door', 'street_townhouse_door', townhouse.x + 12, 24, bottom - 28);
  doorAt('office_door', 'street_office_door', office.x + 50, 28, bottom - 24);
  doorAt('alley_2', 'street_alley', alley2.x + 4, 24, bottom - 30);
  doorAt('cafe_shutter', 'street_cafe', cafe.x + 30, 52, bottom - 30);
  doorAt('brick_b_door', 'street_door_generic', brickB.x + 44, 24, bottom - 28);
  doorAt('kiosk_door', 'street_kiosk_door', kiosk.x + 64, 28, bottom - 32);
  doorAt('townhouse_b_door', 'street_townhouse_door', townhouseB.x + 12, 24, bottom - 28);
  doorAt('alley_3', 'street_alley', alley3.x + 4, 24, bottom - 30);
  doorAt('missing_cat', 'street_missing_cat', endRight.x + 34, 24, bottom - 32);
  // His own front door: StreetScene handles this one (go inside).
  m.rectObject('interactables', 'home_door', 'home_door', { x: home.x + 72, y: bottom - 12, width: 32, height: 16 }, { promptY: bottom - 30 });

  // Street furniture. Against the buildings (back of the pavement)...
  const back = bottom + 10;
  m.examineProp('bench', 'street_bench', m.place('bench', brickA.x + 68, back + 2));
  m.place('street_bin', store.x + 130, back + 2);
  m.place('dumpster', alley1.x - 2, back);
  m.place('dumpster', alley3.x - 2, back);
  m.place('planter', townhouse.x + 40, back);
  m.examineProp('bus_stop', 'street_bus_stop', m.place('bus_shelter', office.x + 70, back + 4));
  m.place('a_board', cafe.x + 16, back + 2);
  m.examineProp('newspapers', 'street_newspaper', m.place('newspaper_box', kiosk.x + 4, back + 2));
  m.place('street_bin', brickB.x + 24, back + 2);
  m.place('planter', home.x + 30, back);
  m.place('planter', home.x + 118, back);
  // ...and along the kerb.
  const kerb = STREET.KERB_Y - 2;
  for (const lx of [166, 330, 560, 780, 1000, 1160]) {
    m.place('streetlight', lx, kerb);
    m.point(`lamp_${lx}`, lx + 16, kerb - 14);          // StreetScene puts a pool of light here
  }
  m.place('street_tree', 230, kerb + 2);
  m.place('street_tree', 690, kerb + 2);
  m.place('street_tree', 1194, kerb + 2);
  m.place('hydrant', 420, kerb);
  m.place('bus_sign', office.x + 60, kerb);
  m.place('hydrant', 930, kerb);
  m.place('street_bin', 1060, kerb);

  // Warm light spilling out of lit shop fronts onto the pavement.
  m.point('glow_store', store.x + 72, bottom + 14);
  m.point('glow_kiosk', kiosk.x + 40, bottom + 14);
  m.point('glow_home', home.x + 88, bottom + 12);

  // People stay on the pavement: walls along the building fronts and the kerb.
  m.collision('buildings', { x: 0, y: 0, width: W * T, height: bottom + 4 });
  m.collision('road', { x: 0, y: STREET.KERB_Y - 4, width: W * T, height: H * T - STREET.KERB_Y + 4 });

  m.point('from_store', store.x + 72, bottom + 16);
  m.point('glance_trigger', 640, 0);                    // where he feels watched
  m.point('figure_spot', 346, bottom + 30);             // under a streetlight, far behind him
  return m.toJSON();
}
