// The floor and wall tileset: 16x16 tiles, 8 per row.
//
// Only ADD new tiles at the END of this list: maps refer to tiles by their
// position, so inserting one in the middle would shift every tile after it.
// `collides: true` becomes a tile property the game uses for collisions.
//
// Furniture is NOT in here: tall things (shelves, fridges...) are separate
// images ("props", see props.mjs) so characters can walk behind them.

import { PixelImage } from '../lib/PixelImage.mjs';
import { PALETTE as C } from '../../src/data/palette.js';
import { makeRandom } from './random.mjs';

export const T = 16;
export const TILESET_COLUMNS = 8;

export const TILES = [
  // Store: large warm floor tiles with thin grout lines and a little wear.
  { name: 'floor_store', draw: (d) => {
    d.fill(C.skin);
    d.speckle(C.blush, 5, 11);
    d.rect(0, 15, 16, 1, C.silver); d.rect(15, 0, 1, 16, C.silver);
  } },
  { name: 'floor_mat', draw: (d) => {
    d.fill(C.slate); d.speckle(C.greyDark, 18, 1);
    d.rect(0, 0, 16, 1, C.greyDark); d.rect(0, 15, 16, 1, C.black);
  } },
  { name: 'wall_top', collides: true, draw: (d) => {
    d.fill(C.slate); d.rect(0, 0, 16, 1, C.greyDark); d.rect(0, 15, 16, 1, C.black);
  } },
  // The store's back wall, two tiles tall: painted plaster with a teal brand stripe...
  { name: 'wall_store_upper', collides: true, draw: (d) => {
    d.fill(C.silver); d.speckle(C.grey, 6, 2);
    d.rect(0, 0, 16, 2, C.grey);           // shadow under the ceiling edge
    d.rect(0, 10, 16, 3, C.teal); d.rect(0, 13, 16, 1, C.moss);
  } },
  // ...and the lower half with a dark skirting board.
  { name: 'wall_store_lower', collides: true, draw: (d) => {
    d.fill(C.silver); d.speckle(C.grey, 6, 3);
    d.rect(0, 12, 16, 3, C.slate); d.rect(0, 12, 16, 1, C.greyDark); d.rect(0, 15, 16, 1, C.black);
  } },
  { name: 'floor_backroom', draw: (d) => {
    d.fill(C.greyDark); d.speckle(C.grey, 10, 4); d.speckle(C.slate, 10, 5);
  } },
  // Wooden floorboards: two long boards per tile, joints far apart, a little grain.
  { name: 'floor_apartment', draw: (d) => {
    d.fill(C.tan);
    d.rect(0, 8, 16, 7, C.amber); d.speckle(C.tan, 10, 6);
    d.rect(0, 7, 16, 1, C.brown); d.rect(0, 15, 16, 1, C.brown);    // gaps between boards
    d.rect(11, 0, 1, 7, C.brown); d.rect(4, 8, 1, 7, C.brown);      // board ends
    d.rect(2, 3, 5, 1, C.amber); d.rect(13, 11, 2, 1, C.tan); d.rect(7, 12, 3, 1, C.tan);   // grain
  } },
  { name: 'pavement', draw: (d) => {
    d.fill(C.grey); d.rect(0, 7, 16, 1, C.greyDark); d.rect(0, 15, 16, 1, C.greyDark);
    d.rect(7, 0, 1, 7, C.greyDark); d.rect(15, 8, 1, 7, C.greyDark); d.speckle(C.silver, 6, 7);
  } },
  { name: 'road', draw: (d) => { d.fill(C.slate); d.speckle(C.greyDark, 12, 8); } },
  { name: 'road_line', draw: (d) => { d.fill(C.slate); d.speckle(C.greyDark, 12, 9); d.rect(1, 7, 10, 2, C.butter); } },
  { name: 'void', collides: true, draw: (d) => { d.fill(C.black); } },

  // --- Back room (milestone 7): bare painted concrete, a pipe along the top ---
  { name: 'wall_back_upper', collides: true, draw: (d) => {
    d.fill(C.teal); d.speckle(C.moss, 10, 31); d.speckle(C.dusk, 4, 32);
    d.rect(0, 0, 16, 2, C.moss);
    d.rect(0, 4, 16, 3, C.grey); d.rect(0, 4, 16, 1, C.silver); d.rect(0, 6, 16, 1, C.greyDark);   // pipe
    d.rect(12, 3, 2, 5, C.greyDark);                                                               // pipe bracket
  } },
  { name: 'wall_back_lower', collides: true, draw: (d) => {
    d.fill(C.teal); d.speckle(C.moss, 10, 33);
    d.rect(0, 9, 16, 1, C.moss);                                       // paint line
    d.rect(0, 10, 16, 6, C.moss); d.speckle(C.greyDark, 6, 34);
    d.rect(0, 15, 16, 1, C.black);
  } },

  // --- City street at night (milestone 8) -----------------------------------
  // Night sky: deep indigo with a few stars (two variants so it doesn't repeat).
  { name: 'sky_night_a', draw: (d) => {
    d.fill(C.plumDark); d.speckle(C.indigo, 10, 41);
    d.rect(3, 4, 1, 1, C.silver); d.rect(11, 10, 1, 1, C.grey);
  } },
  { name: 'sky_night_b', draw: (d) => {
    d.fill(C.plumDark); d.speckle(C.indigo, 10, 42);
    d.rect(8, 2, 1, 1, C.cream); d.rect(14, 12, 1, 1, C.grey); d.rect(2, 13, 1, 1, C.grey);
  } },
  // Distant buildings behind the street: the top edge of the skyline...
  { name: 'skyline_top', draw: (d) => {
    d.fill(C.plumDark); d.speckle(C.indigo, 6, 43);
    d.rect(0, 9, 5, 7, C.indigo); d.rect(5, 5, 6, 11, C.indigo); d.rect(11, 11, 5, 5, C.indigo);
    d.rect(7, 3, 1, 2, C.indigo);                       // an aerial
    d.rect(7, 8, 1, 1, C.amber); d.rect(2, 12, 1, 1, C.butter);
  } },
  // ...and their bodies, with the odd tiny lit window.
  { name: 'skyline', draw: (d) => {
    d.fill(C.indigo); d.speckle(C.plumDark, 8, 44);
    d.rect(2, 3, 1, 1, C.amber); d.rect(9, 6, 1, 1, C.butter); d.rect(13, 11, 1, 1, C.amber); d.rect(5, 13, 1, 1, C.navy);
  } },
  // Pavement right under the buildings: a shadow line where it meets the wall.
  { name: 'pavement_wall', draw: (d) => {
    d.fill(C.grey); d.rect(0, 0, 16, 2, C.slate); d.rect(0, 2, 16, 1, C.greyDark);
    d.rect(0, 15, 16, 1, C.greyDark); d.rect(7, 3, 1, 12, C.greyDark); d.speckle(C.silver, 5, 45);
  } },
  // The kerb: the pavement's front edge, a step down to the road.
  { name: 'pavement_kerb', draw: (d) => {
    d.fill(C.grey); d.rect(0, 7, 16, 1, C.greyDark); d.rect(7, 0, 1, 7, C.greyDark); d.speckle(C.silver, 5, 46);
    d.rect(0, 11, 16, 2, C.silver); d.rect(0, 13, 16, 2, C.greyDark); d.rect(0, 15, 16, 1, C.black);
    d.rect(5, 11, 1, 4, C.grey);
  } },
  { name: 'pavement_crack', draw: (d) => {
    d.fill(C.grey); d.rect(0, 7, 16, 1, C.greyDark); d.rect(0, 15, 16, 1, C.greyDark);
    d.rect(7, 0, 1, 7, C.greyDark); d.rect(15, 8, 1, 7, C.greyDark); d.speckle(C.silver, 6, 47);
    d.rect(2, 9, 2, 1, C.slate); d.rect(4, 10, 1, 2, C.slate); d.rect(5, 12, 3, 1, C.slate);   // a crack
  } },
  // Road by the kerb: a darker gutter line, and a drain now and then.
  { name: 'road_gutter', draw: (d) => {
    d.fill(C.slate); d.speckle(C.greyDark, 12, 48); d.rect(0, 0, 16, 2, C.black);
  } },
  { name: 'road_drain', draw: (d) => {
    d.fill(C.slate); d.speckle(C.greyDark, 12, 49); d.rect(0, 0, 16, 2, C.black);
    d.rect(3, 2, 10, 5, C.black); for (const x of [4, 6, 8, 10]) d.rect(x, 3, 1, 3, C.greyDark);
  } },
  { name: 'road_manhole', draw: (d) => {
    d.fill(C.slate); d.speckle(C.greyDark, 12, 50);
    d.rect(4, 4, 8, 8, C.greyDark); d.rect(3, 5, 10, 6, C.greyDark); d.rect(5, 5, 6, 6, C.slate);
    d.rect(5, 7, 6, 1, C.greyDark); d.rect(5, 9, 6, 1, C.greyDark);
  } },

  // --- The apartment (milestone 9): cool blue-grey walls, a little worn ---
  { name: 'wall_apt_upper', collides: true, draw: (d) => {
    d.fill(C.navy); d.speckle(C.indigo, 14, 51);
    d.rect(0, 0, 16, 2, C.indigo);                                     // shadow under the ceiling
    d.rect(3, 4, 1, 1, C.indigo); d.rect(11, 8, 1, 1, C.indigo); d.rect(7, 12, 1, 1, C.indigo);   // faint wallpaper dots
  } },
  { name: 'wall_apt_lower', collides: true, draw: (d) => {
    d.fill(C.navy); d.speckle(C.indigo, 10, 52);
    d.rect(0, 5, 16, 1, C.cream); d.rect(0, 6, 16, 1, C.silver);      // dado rail
    d.rect(0, 7, 16, 6, C.dusk); d.rect(0, 7, 16, 1, C.mauve); d.speckle(C.plum, 4, 53);
    d.rect(0, 13, 16, 2, C.cream); d.rect(0, 15, 16, 1, C.silver);    // skirting board
  } },
  { name: 'floor_kitchen', draw: (d) => {
    d.fill(C.silver); d.rect(0, 0, 8, 8, C.grey); d.rect(8, 8, 8, 8, C.grey);   // chequered lino
    d.speckle(C.cream, 4, 54); d.speckle(C.greyDark, 3, 55);
  } },
  // A second floorboard tile with the board ends elsewhere, mixed in so the
  // floor doesn't look like a brick pattern.
  { name: 'floor_apartment_b', draw: (d) => {
    d.fill(C.tan);
    d.rect(0, 8, 16, 7, C.amber); d.speckle(C.tan, 10, 56);
    d.rect(0, 7, 16, 1, C.brown); d.rect(0, 15, 16, 1, C.brown);
    d.rect(14, 8, 1, 7, C.brown);
    d.rect(6, 2, 4, 1, C.amber); d.rect(1, 11, 3, 1, C.tan);
  } },

  // --- Dullsville, the town (seen from above; the intro flies over it) ---
  { name: 'town_grass', draw: (d) => {
    d.fill(C.green); d.speckle(C.lime, 7, 60); d.speckle(C.moss, 6, 61);
    d.rect(3, 4, 1, 2, C.moss); d.rect(11, 10, 1, 2, C.moss); d.rect(7, 13, 1, 1, C.lime);
  } },
  { name: 'town_grass_b', draw: (d) => {
    d.fill(C.green); d.speckle(C.lime, 4, 62); d.speckle(C.moss, 9, 63);
    d.rect(5, 9, 3, 1, C.moss); d.rect(12, 3, 2, 1, C.lime);
  } },
  { name: 'town_grass_flowers', draw: (d) => {
    d.fill(C.green); d.speckle(C.moss, 6, 64);
    for (const [x, y, c] of [[3, 3, C.butter], [10, 5, C.cream], [6, 11, C.orchid], [13, 12, C.butter], [1, 9, C.cream]]) { d.rect(x, y, 1, 1, c); d.rect(x, y + 1, 1, 1, C.moss); }
  } },
  { name: 'town_dirt', draw: (d) => { d.fill(C.tan); d.speckle(C.amber, 8, 65); d.speckle(C.brown, 6, 66); } },
  { name: 'town_sidewalk', draw: (d) => {
    d.fill(C.silver); d.speckle(C.cream, 5, 67); d.speckle(C.grey, 4, 68);
    d.rect(0, 15, 16, 1, C.grey); d.rect(15, 0, 1, 16, C.grey); d.rect(0, 7, 16, 1, C.grey);
  } },
  { name: 'town_road', draw: (d) => { d.fill(C.slate); d.speckle(C.greyDark, 14, 69); d.speckle(C.indigo, 4, 70); } },
  { name: 'town_road_dash_h', draw: (d) => { d.fill(C.slate); d.speckle(C.greyDark, 14, 71); d.rect(2, 7, 9, 2, C.butter); } },
  { name: 'town_road_dash_v', draw: (d) => { d.fill(C.slate); d.speckle(C.greyDark, 14, 72); d.rect(7, 2, 2, 9, C.butter); } },
  { name: 'town_kerb_n', draw: (d) => { d.fill(C.slate); d.speckle(C.greyDark, 12, 73); d.rect(0, 0, 16, 2, C.grey); d.rect(0, 2, 16, 1, C.black); } },
  { name: 'town_kerb_s', draw: (d) => { d.fill(C.slate); d.speckle(C.greyDark, 12, 74); d.rect(0, 14, 16, 2, C.grey); d.rect(0, 13, 16, 1, C.greyDark); } },
  { name: 'town_kerb_w', draw: (d) => { d.fill(C.slate); d.speckle(C.greyDark, 12, 75); d.rect(0, 0, 2, 16, C.grey); d.rect(2, 0, 1, 16, C.black); } },
  { name: 'town_kerb_e', draw: (d) => { d.fill(C.slate); d.speckle(C.greyDark, 12, 76); d.rect(14, 0, 2, 16, C.grey); d.rect(13, 0, 1, 16, C.greyDark); } },
  { name: 'town_crossing_h', draw: (d) => { d.fill(C.slate); for (let x = 1; x < 16; x += 4) d.rect(x, 1, 2, 14, C.cream); } },
  { name: 'town_crossing_v', draw: (d) => { d.fill(C.slate); for (let y = 1; y < 16; y += 4) d.rect(1, y, 14, 2, C.cream); } },
  { name: 'town_plaza', draw: (d) => {
    d.fill(C.skin);
    for (let y = 0; y < 16; y += 4) for (let x = (y % 8 ? 2 : 0); x < 16; x += 4) { d.rect(x, y + 3, 4, 1, C.blush); d.rect(x + 3, y, 1, 3, C.blush); }
    d.speckle(C.cream, 5, 77); d.speckle(C.tan, 3, 78);
  } },
  { name: 'town_water', collides: true, draw: (d) => {
    d.fill(C.blue); d.speckle(C.navy, 6, 79);
    d.rect(2, 4, 4, 1, C.cyan); d.rect(9, 10, 5, 1, C.cyan); d.rect(12, 3, 2, 1, C.mint);
  } },
  { name: 'town_water_b', collides: true, draw: (d) => {
    d.fill(C.blue); d.speckle(C.navy, 6, 80);
    d.rect(6, 7, 5, 1, C.cyan); d.rect(1, 13, 3, 1, C.cyan); d.rect(13, 12, 2, 1, C.mint);
  } },
  // River banks: grass above the water, and below it.
  { name: 'town_bank_n', collides: true, draw: (d) => {
    d.fill(C.blue); d.rect(0, 0, 16, 6, C.green); d.speckle(C.moss, 3, 81);
    d.rect(0, 6, 16, 2, C.khaki); d.rect(0, 8, 16, 1, C.navy); d.rect(3, 11, 4, 1, C.cyan);
  } },
  { name: 'town_bank_s', collides: true, draw: (d) => {
    d.fill(C.blue); d.rect(0, 10, 16, 6, C.green); d.speckle(C.cyan, 2, 82);
    d.rect(0, 9, 16, 1, C.khaki); d.rect(0, 8, 16, 1, C.mint); d.rect(9, 4, 4, 1, C.cyan);
  } },
  // The railway: two rails on sleepers and gravel.
  { name: 'town_rail', draw: (d) => {
    d.fill(C.grey); d.speckle(C.greyDark, 18, 83); d.speckle(C.silver, 8, 84);
    for (let x = 1; x < 16; x += 5) d.rect(x, 2, 3, 12, C.brown);
    d.rect(0, 4, 16, 1, C.cream); d.rect(0, 5, 16, 1, C.greyDark);
    d.rect(0, 10, 16, 1, C.cream); d.rect(0, 11, 16, 1, C.greyDark);
  } },
  { name: 'town_platform', draw: (d) => {
    d.fill(C.silver); d.speckle(C.grey, 6, 85); d.rect(0, 0, 16, 1, C.grey); d.rect(15, 0, 1, 12, C.grey);
    d.rect(0, 12, 16, 2, C.butter); d.rect(0, 14, 16, 2, C.greyDark);
  } },
  // Fields: rows of crops, and ripe wheat.
  { name: 'town_field', draw: (d) => {
    d.fill(C.brown);
    for (let y = 0; y < 16; y += 4) { d.rect(0, y, 16, 2, C.green); d.rect(0, y + 1, 16, 1, C.moss); }
    d.speckle(C.lime, 6, 86);
  } },
  { name: 'town_field_b', draw: (d) => {
    d.fill(C.amber); d.speckle(C.butter, 22, 87); d.speckle(C.tan, 14, 88);
    for (let x = 0; x < 16; x += 3) d.rect(x, (x * 5) % 16, 1, 3, C.khaki);
  } },
  { name: 'town_parking', draw: (d) => { d.fill(C.slate); d.speckle(C.greyDark, 12, 89); d.rect(0, 0, 1, 16, C.cream); } },
  { name: 'town_bridge', draw: (d) => {
    d.fill(C.grey); d.speckle(C.silver, 8, 90); d.rect(0, 0, 16, 1, C.greyDark); d.rect(7, 0, 1, 16, C.greyDark);
  } },
  // The stone walls along each side of a bridge (the walkway, then the parapet).
  { name: 'town_parapet_w', draw: (d) => {
    d.fill(C.silver); d.speckle(C.grey, 5, 91); d.rect(0, 0, 5, 16, C.grey); d.rect(0, 0, 4, 16, C.cream);
    for (let y = 1; y < 16; y += 4) d.rect(0, y, 4, 1, C.grey);
    d.rect(4, 0, 1, 16, C.greyDark); d.rect(15, 0, 1, 16, C.grey);
  } },
  { name: 'town_parapet_e', draw: (d) => {
    d.fill(C.silver); d.speckle(C.grey, 5, 92); d.rect(12, 0, 4, 16, C.cream);
    for (let y = 3; y < 16; y += 4) d.rect(12, y, 4, 1, C.grey);
    d.rect(11, 0, 1, 16, C.greyDark); d.rect(0, 0, 1, 16, C.grey);
  } },
];

function tileDrawer(img, ox, oy) {
  const d = {
    rect: (x, y, w, h, colour) => img.fillRect(ox + x, oy + y, w, h, colour),
    fill: (colour) => d.rect(0, 0, T, T, colour),
    // Scattered single pixels for texture; the seed keeps them the same every run.
    speckle: (colour, count, seed) => {
      const rng = makeRandom(seed * 977);
      for (let i = 0; i < count; i++) d.rect(rng.int(0, 15), rng.int(0, 15), 1, 1, colour);
    },
  };
  return d;
}

export const tileId = (name) => {
  const id = TILES.findIndex((t) => t.name === name);
  if (id < 0) throw new Error(`No tile named ${name}`);
  return id;
};

export function makeTileset() {
  const rows = Math.ceil(TILES.length / TILESET_COLUMNS);
  const img = new PixelImage(TILESET_COLUMNS * T, rows * T);
  TILES.forEach((tile, i) => tile.draw(tileDrawer(img, (i % TILESET_COLUMNS) * T, Math.floor(i / TILESET_COLUMNS) * T)));
  return img;
}

// The tileset as Tiled describes it, embedded in each map (Phaser can't read .tsx files).
export function tiledTilesetJson() {
  return {
    firstgid: 1,
    name: 'placeholder-tiles',   // the game matches tilesets by this name
    image: '../tilesets/placeholder-tiles.png',
    imagewidth: TILESET_COLUMNS * T,
    imageheight: Math.ceil(TILES.length / TILESET_COLUMNS) * T,
    columns: TILESET_COLUMNS,
    tilecount: TILES.length,
    tilewidth: T, tileheight: T, margin: 0, spacing: 0,
    tiles: TILES.map((tile, id) => ({
      id,
      properties: [
        { name: 'name', type: 'string', value: tile.name },
        { name: 'collides', type: 'bool', value: !!tile.collides },
      ],
    })),
  };
}
