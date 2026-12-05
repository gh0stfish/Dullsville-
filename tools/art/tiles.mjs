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
  { name: 'floor_apartment', draw: (d) => {
    d.fill(C.tan);
    for (const y of [3, 7, 11, 15]) d.rect(0, y, 16, 1, C.brown);
    d.rect(5, 0, 1, 3, C.brown); d.rect(12, 4, 1, 3, C.brown); d.rect(2, 8, 1, 3, C.brown); d.rect(9, 12, 1, 3, C.brown);
    d.speckle(C.amber, 8, 6);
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
