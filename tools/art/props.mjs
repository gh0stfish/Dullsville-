// Props: furniture and objects that are separate images rather than tiles.
//
// Each prop becomes assets/props/<name>.png. In the game a prop is drawn in
// front of or behind characters depending on where its bottom edge is, so the
// player can walk behind a shelf and be hidden by it.
//
//   base:  height in pixels of the solid "footprint" at the bottom of the
//          image (0 = can be walked through)
//   wall:  true for things hung on the back wall (posters, windows...):
//          always drawn behind characters, never solid
//
// Final art can replace any PNG; keep the same size, or update w/h/base here.

import { PixelImage } from '../lib/PixelImage.mjs';
import { PALETTE as C } from '../../src/data/palette.js';
import { shadowOf, highlightOf } from './shading.mjs';
import { makeRandom } from './random.mjs';
import { GLYPHS } from '../lib/fontGlyphs.mjs';
import { STREET_PROPS } from './street.mjs';
import { APARTMENT_PROPS, APARTMENT_CHAPTER1_PROPS } from './apartment.mjs';
import { TOWN_PROPS } from './town.mjs';
import { TRAIN_PROPS } from './train.mjs';
import { TOWN_MAP_PROPS } from './townPaperMap.mjs';
import { MOTEL_PROPS } from './motel.mjs';
import { POLICE_PROPS } from './police.mjs';

// Draws one character of the game font (e.g. an aisle number) at (x, y).
function drawGlyph(img, char, x, y, colour) {
  GLYPHS[char].split('|').forEach((row, dy) => {
    [...row].forEach((cell, dx) => { if (cell === '#') img.setPixel(x + dx, y + dy, colour); });
  });
}

// End-of-aisle unit with the aisle number on its card, so aisles are labelled.
function aisleEnd(number) {
  return { name: `shelf_end_${number}`, w: 16, h: 32, base: 12, draw: (img, rng) => {
    gondola(img, 16, 32, rng, [can, smallBox]);
    img.fillRect(2, 3, 12, 10, C.navy); img.strokeRect(2, 3, 12, 10, C.cream);
    const glyphWidth = GLYPHS[number].split('|')[0].length;
    drawGlyph(img, String(number), Math.floor((16 - glyphWidth) / 2), 5, C.cream);   // centred
  } };
}

// Packaging colours: muted, but varied enough to make shelves look busy.
const PRODUCT_COLOURS = [C.red, C.butter, C.blue, C.green, C.amber, C.orchid, C.cream, C.mauve, C.teal, C.blush, C.tan, C.sage];
const CEREAL_COLOURS = [C.red, C.butter, C.amber, C.blue, C.green, C.orchid, C.tan];
const DRINK_COLOURS = [C.red, C.green, C.butter, C.cyan, C.amber, C.orchid, C.blue, C.brown];

// ---------------------------------------------------------------------------
// Product drawing. Each function draws one item standing on `floorY`
// (the y of the shelf board) and returns its width, so items can be packed.
// ---------------------------------------------------------------------------

function cerealBox(img, x, floorY, rng, maxH) {
  const colour = rng.pick(CEREAL_COLOURS);
  const h = Math.min(maxH, rng.int(6, 7));
  const top = floorY - h;
  img.fillRect(x, top, 5, h, colour);
  img.vLine(x + 4, top, h, shadowOf(colour));                 // side in shadow
  img.fillRect(x + 1, top + 2, 2, 2, highlightOf(colour));    // the bowl on the front
  img.hLine(x, top, 4, highlightOf(colour));                   // top edge catching light
  return 5;
}

function snackBag(img, x, floorY, rng, maxH) {
  const colour = rng.pick(PRODUCT_COLOURS);
  const h = Math.min(maxH, 6);
  const top = floorY - h;
  img.fillRect(x, top + 1, 5, h - 1, colour);
  img.hLine(x + 1, top, 3, shadowOf(colour));                  // crimped seal
  img.fillRect(x + 1, top + 2, 3, 2, highlightOf(colour));     // label window
  img.vLine(x + 4, top + 1, h - 1, shadowOf(colour));
  return 5;
}

function can(img, x, floorY, rng, maxH, colour = rng.pick(PRODUCT_COLOURS)) {
  const h = Math.min(maxH, 4);
  const top = floorY - h;
  img.fillRect(x, top, 3, h, colour);
  img.hLine(x, top, 3, C.silver);                               // metal lid
  img.vLine(x, top + 1, h - 1, highlightOf(colour));
  img.vLine(x + 2, top + 1, h - 1, shadowOf(colour));
  return 3;
}

function bottle(img, x, floorY, rng, maxH, colour = rng.pick(DRINK_COLOURS)) {
  const h = Math.min(maxH, 7);
  const top = floorY - h;
  img.fillRect(x, top + 2, 3, h - 2, colour);
  img.vLine(x + 1, top, 2, colour);                             // neck
  img.setPixel(x + 1, top, C.cream);                            // cap
  img.vLine(x, top + 3, h - 4, highlightOf(colour));
  img.hLine(x, top + 4, 3, C.cream);                            // label band
  return 3;
}

function jar(img, x, floorY, rng, maxH) {
  const colour = rng.pick([C.red, C.amber, C.butter, C.brown, C.green]);
  const h = Math.min(maxH, 5);
  const top = floorY - h;
  img.fillRect(x, top + 1, 4, h - 1, colour);
  img.hLine(x, top, 4, rng.pick([C.red, C.cream, C.greyDark]));  // lid
  img.fillRect(x + 1, top + 2, 2, 2, C.cream);                   // label
  return 4;
}

function smallBox(img, x, floorY, rng, maxH) {
  const colour = rng.pick(PRODUCT_COLOURS);
  const w = rng.int(3, 4), h = Math.min(maxH, rng.int(3, 5));
  img.fillRect(x, floorY - h, w, h, colour);
  img.vLine(x + w - 1, floorY - h, h, shadowOf(colour));
  img.hLine(x, floorY - h, w - 1, highlightOf(colour));
  return w;
}

// Fills one shelf level left to right with products (a 1px gap now and then).
function fillLevel(img, x0, x1, floorY, maxH, rng, makers) {
  let x = x0;
  while (x < x1) {
    const make = rng.pick(makers);
    x += make(img, x, floorY, rng, maxH) + (rng.next() < 0.25 ? 1 : 0);
    if (x + 5 > x1) break;   // stop before an item would poke past the upright
  }
}

// ---------------------------------------------------------------------------
// Shelving unit ("gondola") seen from the front, slightly from above.
// ---------------------------------------------------------------------------

function gondola(img, w, h, rng, makers) {
  const frame = C.greyDark;
  // Top surface of the unit.
  img.fillRect(0, 0, w, 4, C.grey);
  img.hLine(0, 0, w, C.silver);
  img.hLine(0, 3, w, C.slate);
  // Dark back panel, which makes the products pop out.
  img.fillRect(0, 4, w, h - 7, C.plumDark);
  // Three shelf boards, with products on each.
  const boards = [12, 20, 28];
  let levelTop = 4;
  for (const by of boards) {
    fillLevel(img, 2, w - 2, by, by - levelTop - 1, rng, makers);
    img.hLine(0, by, w, C.silver);
    img.hLine(0, by + 1, w, C.grey);
    // Tiny price strips on the shelf edge.
    for (let px = 4; px < w - 4; px += 9) img.hLine(px, by + 1, 2, C.cream);
    levelTop = by + 2;
  }
  // Uprights at both ends and the kick plate at the bottom.
  img.fillRect(0, 4, 2, h - 4, frame);
  img.fillRect(w - 2, 4, 2, h - 4, frame);
  img.fillRect(0, h - 2, w, 2, C.slate);
  img.hLine(0, h - 1, w, C.black);
}

// ---------------------------------------------------------------------------
// All props. draw(img, rng) paints into an image of size w x h.
// ---------------------------------------------------------------------------

export const PROPS = [
  // --- Shelving ---
  { name: 'shelf_cereal', w: 48, h: 32, base: 12, draw: (img, rng) => gondola(img, 48, 32, rng, [cerealBox]) },
  { name: 'shelf_breakfast', w: 48, h: 32, base: 12, draw: (img, rng) => gondola(img, 48, 32, rng, [cerealBox, jar, smallBox]) },
  { name: 'shelf_snacks', w: 48, h: 32, base: 12, draw: (img, rng) => gondola(img, 48, 32, rng, [snackBag, snackBag, smallBox]) },
  { name: 'shelf_cans', w: 48, h: 32, base: 12, draw: (img, rng) => gondola(img, 48, 32, rng, [can, can, jar]) },
  { name: 'shelf_household', w: 48, h: 32, base: 12, draw: (img, rng) => gondola(img, 48, 32, rng, [bottle, smallBox, jar]) },
  { name: 'shelf_end', w: 16, h: 32, base: 12, draw: (img, rng) => {
    gondola(img, 16, 32, rng, [can, smallBox]);
    img.fillRect(2, 5, 12, 6, C.red); img.strokeRect(2, 5, 12, 6, C.brown);   // "special offer" card
    img.hLine(4, 7, 8, C.cream); img.hLine(5, 9, 5, C.butter);
  } },

  // --- Fridge with glass doors, against the back wall ---
  { name: 'fridge', w: 32, h: 44, base: 10, draw: (img, rng) => {
    img.fillRect(0, 0, 32, 44, C.grey);
    img.fillRect(0, 0, 32, 6, C.red); img.hLine(0, 5, 32, C.brown);           // lit header
    img.hLine(6, 2, 20, C.cream);
    for (const dx of [1, 16]) {
      img.fillRect(dx + 1, 7, 13, 34, C.moss);                                 // dark, cold interior
      for (const shelfY of [15, 23, 31, 39]) {
        let x = dx + 2;
        while (x + 3 <= dx + 14) { x += bottle(img, x, shelfY, rng, 7, rng.pick(DRINK_COLOURS)); }
        img.hLine(dx + 1, shelfY, 13, C.silver);
      }
      // Reflections on the glass.
      img.setPixel(dx + 3, 9, C.mint); img.setPixel(dx + 2, 10, C.mint);
      img.setPixel(dx + 10, 18, C.mint); img.setPixel(dx + 9, 19, C.mint);
      img.strokeRect(dx, 6, 15, 36, C.greyDark);
      img.vLine(dx + 12, 20, 6, C.silver);                                     // door handle
    }
    img.fillRect(0, 42, 32, 2, C.slate);
  } },

  // --- Checkout counter with cash register, card reader and a sweets rack ---
  { name: 'counter', w: 64, h: 36, base: 16, draw: (img, rng) => {
    // Top surface (seen from above) and front panel in the store's teal.
    img.fillRect(0, 12, 64, 8, C.cream); img.hLine(0, 12, 64, C.silver); img.hLine(0, 19, 64, C.silver);
    img.fillRect(0, 20, 64, 16, C.teal);
    img.hLine(0, 20, 64, C.moss);
    for (let x = 4; x < 60; x += 14) img.strokeRect(x, 23, 10, 9, C.moss);   // panel lines
    img.fillRect(0, 34, 64, 2, C.slate);
    // Cash register: body, screen, keys and the receipt slot.
    img.fillRect(6, 4, 16, 11, C.slate); img.fillRect(6, 4, 16, 2, C.greyDark);
    img.fillRect(9, 0, 10, 5, C.greyDark); img.fillRect(10, 1, 8, 3, C.cyan);    // screen
    for (let ky = 8; ky < 13; ky += 2) for (let kx = 8; kx < 20; kx += 2) img.setPixel(kx, ky, C.silver);
    img.fillRect(6, 15, 16, 3, C.greyDark);                                       // cash drawer
    // Card reader.
    img.fillRect(26, 11, 5, 6, C.black); img.fillRect(27, 12, 3, 2, C.lime);
    // Sweets rack at the customer end.
    img.fillRect(44, 4, 16, 12, C.brown); img.fillRect(45, 5, 14, 10, C.plumDark);
    let x = 46; while (x < 58) { x += smallBox(img, x, 9, rng, 3); }
    x = 46; while (x < 58) { x += smallBox(img, x, 14, rng, 4); }
    // A small pile of newspapers.
    img.fillRect(34, 13, 7, 4, C.cream); img.hLine(35, 14, 5, C.grey); img.hLine(35, 16, 4, C.grey);
  } },

  // --- Ice cream freezer chest ---
  { name: 'freezer', w: 32, h: 22, base: 14, draw: (img, rng) => {
    img.fillRect(0, 0, 32, 10, C.silver); img.strokeRect(0, 0, 32, 10, C.grey);
    img.fillRect(2, 2, 28, 6, C.mint);                                           // glass lid
    for (let x = 3; x < 29; x += 4) img.fillRect(x, 3, 3, 4, rng.pick([C.blush, C.butter, C.amber, C.cream, C.orchid]));
    img.setPixel(5, 2, C.cream); img.setPixel(6, 2, C.cream);
    img.fillRect(0, 10, 32, 12, C.cream); img.hLine(0, 10, 32, C.grey);
    img.fillRect(4, 13, 24, 5, C.blue); img.hLine(6, 15, 20, C.cream);             // brand sticker
    img.fillRect(0, 20, 32, 2, C.slate);
  } },

  // --- Magazine and newspaper rack ---
  { name: 'magazine_rack', w: 32, h: 30, base: 10, draw: (img, rng) => {
    img.fillRect(0, 0, 32, 30, C.brown); img.fillRect(1, 1, 30, 27, C.plumDark);
    for (const y of [2, 11, 20]) {
      for (let x = 2; x < 30; x += 7) {
        const colour = rng.pick(PRODUCT_COLOURS);
        img.fillRect(x, y, 6, 8, colour);
        img.hLine(x, y + 1, 6, C.cream);                       // magazine title
        img.fillRect(x + 1, y + 3, 3, 3, highlightOf(colour)); // cover photo
      }
      img.hLine(1, y + 8, 30, C.tan);
    }
    img.fillRect(0, 28, 32, 2, C.black);
  } },

  // --- Coffee station: small counter with a machine and paper cups ---
  { name: 'coffee_station', w: 32, h: 30, base: 12, draw: (img) => {
    img.fillRect(0, 12, 32, 6, C.cream); img.hLine(0, 12, 32, C.silver);       // worktop
    img.fillRect(0, 18, 32, 12, C.brown); img.hLine(0, 18, 32, C.plumDark);     // cupboard
    img.vLine(16, 19, 10, C.plumDark); img.setPixel(13, 23, C.amber); img.setPixel(18, 23, C.amber);
    img.fillRect(3, 0, 12, 14, C.slate); img.fillRect(4, 1, 10, 3, C.red);     // coffee machine
    img.fillRect(6, 7, 6, 5, C.black); img.fillRect(8, 9, 2, 3, C.cream);      // spout and cup
    img.setPixel(12, 2, C.lime);
    for (let x = 18; x < 30; x += 4) { img.fillRect(x, 6, 3, 7, C.cream); img.hLine(x, 6, 3, C.silver); }  // stacked cups
  } },

  // --- Small things ---
  { name: 'plant', w: 14, h: 24, base: 6, draw: (img) => {
    const leaves = [[6, 0], [3, 3], [9, 2], [1, 7], [11, 6], [5, 5], [8, 8], [2, 11], [10, 11], [6, 10]];
    for (const [x, y] of leaves) { img.fillRect(x, y, 3, 4, C.green); img.setPixel(x, y, C.lime); img.setPixel(x + 2, y + 3, C.moss); }
    img.fillRect(3, 15, 8, 9, C.brown); img.hLine(2, 15, 10, C.tan); img.vLine(9, 16, 8, C.plumDark);
  } },
  { name: 'trash_bin', w: 12, h: 16, base: 6, draw: (img) => {
    img.fillRect(1, 2, 10, 14, C.greyDark); img.fillRect(0, 0, 12, 3, C.grey); img.hLine(0, 0, 12, C.silver);
    img.vLine(3, 4, 10, C.grey); img.vLine(8, 4, 10, C.slate);
  } },
  { name: 'wet_floor_sign', w: 10, h: 16, base: 0, draw: (img) => {
    img.fillRect(2, 1, 6, 14, C.butter); img.fillRect(1, 4, 8, 11, C.butter); img.fillRect(4, 0, 2, 1, C.butter);
    img.fillRect(3, 6, 4, 4, C.black); img.setPixel(4, 7, C.butter);
    img.hLine(1, 15, 8, C.amber);
  } },
  { name: 'boxes_stack', w: 18, h: 22, base: 10, draw: (img) => {
    const box = (x, y, w, h) => { img.fillRect(x, y, w, h, C.amber); img.hLine(x, y, w, C.butter); img.vLine(x + w - 1, y, h, C.tan); img.vLine(x + Math.floor(w / 2), y, 3, C.tan); };
    box(0, 10, 18, 12); box(2, 2, 12, 9);
  } },
  { name: 'basket_stack', w: 14, h: 12, base: 8, draw: (img) => {
    for (let i = 0; i < 3; i++) { img.fillRect(0, 2 + i * 3, 14, 3, C.red); img.hLine(0, 2 + i * 3, 14, C.blush); }
    img.fillRect(2, 0, 2, 3, C.slate); img.fillRect(10, 0, 2, 3, C.slate);
  } },

  // --- On the back wall (never solid, always behind characters) ---
  { name: 'staff_door', w: 22, h: 32, base: 0, wall: true, draw: (img) => {
    img.fillRect(0, 0, 22, 32, C.slate);                          // frame
    img.fillRect(2, 2, 18, 30, C.tan); img.vLine(19, 2, 30, C.brown); img.hLine(2, 2, 18, C.amber);
    img.fillRect(4, 6, 14, 6, C.red); img.strokeRect(4, 6, 14, 6, C.brown);   // STAFF ONLY sign
    img.hLine(6, 8, 10, C.cream); img.hLine(7, 10, 8, C.cream);
    img.fillRect(16, 18, 2, 2, C.butter);                         // handle
  } },
  { name: 'window', w: 48, h: 26, base: 0, wall: true, draw: (img) => {
    img.fillRect(0, 0, 48, 26, C.tan);
    // Late-afternoon sky fading down to the street, with buildings opposite.
    img.fillRect(2, 2, 44, 20, C.butter); img.fillRect(2, 2, 44, 6, C.amber); img.fillRect(2, 2, 44, 2, C.blush);
    const skyline = [[2, 12], [8, 9], [14, 14], [20, 7], [27, 11], [33, 8], [40, 13]];
    for (const [x, top] of skyline) {
      img.fillRect(x, top, 6, 22 - top, C.mauve);
      for (let wy = top + 2; wy < 20; wy += 3) img.setPixel(x + 2, wy, C.dusk);
    }
    img.fillRect(2, 19, 44, 3, C.grey);                           // pavement outside
    img.vLine(23, 2, 20, C.tan); img.vLine(24, 2, 20, C.brown);   // window bars
    img.hLine(0, 22, 48, C.cream); img.fillRect(0, 23, 48, 3, C.silver);  // sill
    img.setPixel(5, 4, C.cream); img.setPixel(6, 5, C.cream); img.setPixel(28, 4, C.cream);
  } },
  { name: 'poster_sale', w: 14, h: 18, base: 0, wall: true, draw: (img) => {
    img.fillRect(0, 0, 14, 18, C.butter); img.strokeRect(0, 0, 14, 18, C.amber);
    img.fillRect(2, 2, 10, 5, C.red); img.hLine(3, 4, 8, C.cream);
    img.fillRect(3, 9, 8, 5, C.cyan); img.fillRect(5, 10, 4, 3, C.cream);   // a picture of a drink
    img.hLine(3, 15, 8, C.red);
  } },
  { name: 'poster_lottery', w: 14, h: 18, base: 0, wall: true, draw: (img) => {
    img.fillRect(0, 0, 14, 18, C.navy); img.strokeRect(0, 0, 14, 18, C.indigo);
    for (const [x, y] of [[3, 3], [8, 4], [5, 8], [9, 10], [3, 12]]) { img.fillRect(x, y, 3, 3, C.butter); img.setPixel(x + 1, y + 1, C.amber); }
    img.hLine(3, 15, 8, C.cream);
  } },
  { name: 'clock', w: 10, h: 10, base: 0, wall: true, draw: (img) => {
    img.fillRect(2, 0, 6, 10, C.slate); img.fillRect(0, 2, 10, 6, C.slate);
    img.fillRect(1, 1, 8, 8, C.slate); img.fillRect(2, 2, 6, 6, C.cream); img.fillRect(1, 3, 8, 4, C.cream); img.fillRect(3, 1, 4, 8, C.cream);
    img.vLine(4, 2, 3, C.black); img.hLine(5, 5, 2, C.red);      // hands at about ten past five
  } },
  { name: 'cctv_camera', w: 12, h: 10, base: 0, wall: true, draw: (img) => {
    img.fillRect(5, 0, 2, 3, C.greyDark);                         // ceiling mount
    img.fillRect(1, 3, 10, 5, C.silver); img.hLine(1, 7, 10, C.grey);
    img.fillRect(0, 4, 2, 3, C.slate); img.setPixel(0, 5, C.black);
    img.setPixel(9, 4, C.red);                                    // recording light
  } },
  { name: 'price_board', w: 30, h: 14, base: 0, wall: true, draw: (img) => {
    img.fillRect(0, 0, 30, 14, C.black); img.strokeRect(0, 0, 30, 14, C.greyDark);
    for (let y = 3; y < 12; y += 3) { img.hLine(3, y, 14, C.cream); img.hLine(21, y, 6, C.butter); }
  } },

  // --- Added for the store scene (milestone 5). New props go at the end. ---
  aisleEnd(1), aisleEnd(2), aisleEnd(3),
  // The swapped cereal box (milestone 6): nearly the same as its neighbours,
  // but a slightly different red and a crooked label, for observant players.
  // Drawn over the shelf where the mysterious man puts it.
  { name: 'cereal_swapped', w: 7, h: 7, base: 0, draw: (img) => {
    img.fillRect(0, 0, 7, 7, C.plumDark);
    img.fillRect(1, 0, 5, 7, C.brown); img.vLine(5, 0, 7, shadowOf(C.brown)); img.hLine(1, 0, 5, C.red);
    img.setPixel(2, 3, C.cream); img.setPixel(3, 3, C.cream); img.setPixel(4, 2, C.cream);   // label, set at a slant
    img.setPixel(2, 5, C.butter);
  } },
  // Small boxes in the mysterious man's hand during the swap.
  { name: 'box_in_hand_new', w: 4, h: 6, base: 0, draw: (img) => {
    img.fillRect(0, 0, 4, 6, C.brown); img.vLine(3, 0, 6, shadowOf(C.brown)); img.setPixel(1, 2, C.cream); img.setPixel(2, 1, C.cream);
  } },
  { name: 'box_in_hand_old', w: 4, h: 6, base: 0, draw: (img) => {
    img.fillRect(0, 0, 4, 6, C.red); img.vLine(3, 0, 6, shadowOf(C.red)); img.hLine(1, 2, 2, C.cream);
  } },
  // --- Back room / CCTV room (milestone 7) ---
  // The security desk: three monitors showing grey-green camera feeds.
  { name: 'cctv_desk', w: 64, h: 40, base: 14, draw: (img) => {
    img.fillRect(0, 24, 64, 6, C.tan); img.hLine(0, 24, 64, highlightOf(C.tan)); img.hLine(0, 29, 64, C.brown);   // desk top
    img.fillRect(0, 30, 64, 10, C.brown); img.fillRect(2, 30, 3, 10, shadowOf(C.brown)); img.fillRect(59, 30, 3, 10, shadowOf(C.brown));
    img.fillRect(40, 31, 16, 7, shadowOf(C.brown)); img.hLine(46, 34, 4, C.tan);                                   // drawer
    for (const [x, y, w, h] of [[3, 6, 18, 14], [23, 2, 18, 18], [43, 6, 18, 14]]) {                              // monitors
      img.fillRect(x, y, w, h, C.black); img.fillRect(x + 1, y + 1, w - 2, h - 3, C.moss);
      for (let ly = y + 2; ly < y + h - 2; ly += 2) img.hLine(x + 1, ly, w - 2, shadowOf(C.moss));                // scan lines
      img.fillRect(x + 4, y + h - 7, 3, 4, C.sage); img.fillRect(x + w - 8, y + 4, 4, 3, C.sage);                // little figures on screen
      img.setPixel(x + w - 3, y + 2, C.red);                                                                     // REC light
      img.fillRect(x + w / 2 - 1, y + h, 2, 4, C.greyDark);                                                     // stand
    }
    img.fillRect(18, 22, 26, 3, C.greyDark); img.hLine(19, 23, 24, C.grey);                                      // keyboard
    img.fillRect(50, 20, 4, 4, C.cream); img.vLine(54, 21, 2, C.cream); img.hLine(50, 20, 4, C.brown);           // mug
    img.fillRect(5, 22, 9, 3, C.cream); img.hLine(6, 23, 6, C.grey);                                             // papers
  } },
  { name: 'office_chair', w: 14, h: 18, base: 5, draw: (img) => {
    img.fillRect(2, 0, 10, 9, C.plum); img.hLine(2, 0, 10, highlightOf(C.plum)); img.fillRect(3, 9, 8, 3, shadowOf(C.plum));
    img.vLine(7, 12, 3, C.greyDark); img.hLine(2, 15, 11, C.greyDark); img.setPixel(1, 16, C.black); img.setPixel(13, 16, C.black); img.setPixel(7, 16, C.black);
  } },
  { name: 'metal_rack', w: 32, h: 42, base: 10, draw: (img, rng) => {
    img.fillRect(0, 0, 2, 42, C.grey); img.fillRect(30, 0, 2, 42, C.grey);
    for (const sy of [10, 22, 34]) {
      img.hLine(0, sy, 32, C.silver); img.hLine(0, sy + 1, 32, C.greyDark);
      let x = 3;
      while (x < 27) {                                                // cardboard boxes on each shelf
        const w = rng.int(6, 10), h = rng.int(5, 9);
        if (x + w > 29) break;
        img.fillRect(x, sy - h, w, h, C.amber); img.vLine(x + w - 1, sy - h, h, C.tan); img.hLine(x, sy - h, w, highlightOf(C.amber));
        img.hLine(x + 1, sy - h + 2, w - 3, C.tan);                    // tape
        x += w + 1;
      }
    }
    img.fillRect(0, 40, 32, 2, C.greyDark);
  } },
  { name: 'lockers', w: 32, h: 38, base: 10, draw: (img) => {
    for (const x of [0, 16]) {
      img.fillRect(x, 0, 16, 38, C.navy); img.strokeRect(x, 0, 16, 38, C.indigo);
      for (const vy of [4, 6, 8]) img.hLine(x + 4, vy, 8, C.indigo);  // vents
      img.fillRect(x + 12, 16, 2, 5, C.silver);                       // handle
      img.hLine(x + 1, 1, 14, highlightOf(C.navy));
    }
    img.fillRect(3, 26, 6, 4, C.cream);                               // name label
  } },
  { name: 'filing_cabinet', w: 16, h: 28, base: 10, draw: (img) => {
    img.fillRect(0, 0, 16, 28, C.grey); img.strokeRect(0, 0, 16, 28, C.greyDark); img.hLine(1, 1, 14, C.silver);
    for (const dy of [3, 11, 19]) { img.strokeRect(2, dy, 12, 7, C.greyDark); img.hLine(6, dy + 3, 4, C.silver); }
  } },
  { name: 'mop_bucket', w: 14, h: 22, base: 6, draw: (img) => {
    img.vLine(9, 0, 14, C.tan); img.vLine(10, 0, 14, C.brown);         // mop handle
    img.fillRect(1, 12, 12, 9, C.butter); img.hLine(1, 12, 12, highlightOf(C.butter)); img.vLine(12, 13, 8, C.amber);
    img.fillRect(3, 13, 8, 2, C.blue);                                 // dirty water
    img.fillRect(8, 9, 5, 4, C.silver);                                // mop head
  } },
  { name: 'safe', w: 16, h: 18, base: 8, draw: (img) => {
    img.fillRect(0, 0, 16, 18, C.greyDark); img.strokeRect(0, 0, 16, 18, C.black); img.hLine(1, 1, 14, C.grey);
    img.fillRect(5, 6, 6, 6, C.slate); img.setPixel(8, 9, C.silver); img.setPixel(7, 8, C.silver); img.vLine(13, 7, 4, C.silver);
  } },
  { name: 'notice_board', w: 30, h: 20, base: 0, wall: true, draw: (img) => {
    img.fillRect(0, 0, 30, 20, C.brown); img.fillRect(1, 1, 28, 18, C.tan);
    img.fillRect(3, 3, 8, 10, C.cream); for (const y of [5, 7, 9, 11]) img.hLine(4, y, 6, C.grey);        // staff rota
    img.fillRect(13, 4, 7, 6, C.butter); img.hLine(14, 6, 5, C.amber);                                     // sticky note
    img.fillRect(21, 3, 6, 8, C.cream); img.fillRect(22, 4, 4, 3, C.blue);                                 // flyer
    img.fillRect(13, 12, 12, 5, C.cream); img.hLine(14, 14, 10, C.red);                                    // "SAFETY FIRST"
    for (const [x, y] of [[6, 3], [16, 4], [24, 3], [19, 12]]) img.setPixel(x, y, C.red);                   // pins
  } },
  { name: 'wall_calendar', w: 12, h: 14, base: 0, wall: true, draw: (img) => {
    img.fillRect(0, 0, 12, 14, C.cream); img.fillRect(0, 0, 12, 4, C.red); img.setPixel(3, 0, C.black); img.setPixel(8, 0, C.black);
    for (let y = 6; y < 13; y += 2) for (let x = 1; x < 11; x += 2) img.setPixel(x, y, C.grey);
    img.setPixel(5, 8, C.red);                                         // today, circled
  } },

  // A messy patch of shelf: products knocked over and pushed to the back.
  // Not placed in the map: StoreScene lays it over a shelf level until the
  // player tidies ("faces") it. Its bottom row sits on the shelf board.
  { name: 'shelf_mess', w: 18, h: 7, base: 0, draw: (img) => {
    img.fillRect(0, 0, 18, 7, C.plumDark);                              // empty gap where products should be
    img.fillRect(0, 0, 18, 1, C.black);                                 // shadow at the back
    // A cereal box knocked flat, a box leaning against the side, a can on its side.
    img.fillRect(1, 4, 9, 3, C.butter); img.hLine(1, 4, 9, highlightOf(C.butter)); img.hLine(3, 5, 4, C.red);
    img.setPixel(11, 6, C.amber); img.setPixel(12, 5, C.amber); img.setPixel(13, 4, C.amber); img.setPixel(12, 6, C.brown); img.setPixel(13, 5, C.brown); img.setPixel(14, 3, C.amber);
    img.fillRect(15, 5, 3, 2, C.blue); img.setPixel(17, 5, highlightOf(C.blue));
  } },
  // --- Closing time (the end of the shift): placed by StoreScene, not the map ---
  // A puddle of spilt fizzy drink by the fridges, with the can it came from.
  { name: 'spill', w: 26, h: 12, base: 0, draw: (img) => {
    const blob = [[3, 4, 18, 5], [1, 6, 22, 3], [6, 2, 10, 2], [16, 3, 6, 3], [5, 9, 12, 2], [19, 8, 5, 2]];
    for (const [x, y, w, h] of blob) img.fillRect(x, y, w, h, C.amber);
    for (const [x, y, w, h] of [[5, 5, 13, 3], [3, 7, 6, 1], [17, 4, 3, 2]]) img.fillRect(x, y, w, h, C.tan);
    img.hLine(7, 3, 6, C.butter); img.hLine(4, 5, 3, C.butter); img.setPixel(18, 4, C.cream); img.setPixel(11, 9, C.butter);
    for (const [x, y] of [[0, 3], [24, 6], [14, 0], [2, 10]]) img.setPixel(x, y, C.amber);   // splashes
    img.fillRect(20, 5, 5, 3, C.red); img.hLine(20, 5, 5, C.blush); img.vLine(24, 5, 3, C.silver);   // the can
  } },
  // Mop and bucket, kept by the staff door.
  { name: 'store_mop_bucket', w: 16, h: 24, base: 6, draw: (img) => {
    img.vLine(9, 0, 17, C.tan); img.vLine(10, 0, 17, C.brown);                 // handle
    img.fillRect(2, 12, 12, 11, C.butter); img.hLine(2, 12, 12, highlightOf(C.butter));
    img.fillRect(3, 13, 10, 2, C.cyan); img.hLine(4, 13, 7, C.mint);           // dirty water
    img.vLine(13, 13, 10, C.amber); img.hLine(2, 22, 12, C.amber);
    img.fillRect(0, 15, 3, 2, C.amber);                                        // wringer handle
    img.fillRect(4, 23, 2, 1, C.black); img.fillRect(11, 23, 2, 1, C.black);  // wheels
  } },
  // The mop in his hands, while he carries it about.
  { name: 'held_mop', w: 8, h: 26, base: 0, draw: (img) => {
    img.vLine(4, 0, 19, C.tan); img.vLine(5, 0, 19, C.brown);
    img.fillRect(2, 18, 6, 2, C.grey);
    for (let x = 1; x < 8; x++) img.vLine(x, 20, 5 + (x % 2), x % 3 ? C.cream : C.silver);
  } },
  // Blinds pulled down over the window: slats, a cord, light leaking between.
  { name: 'window_blinds', w: 48, h: 26, base: 0, wall: true, draw: (img) => {
    img.fillRect(2, 2, 44, 20, C.cream);
    for (let y = 2; y < 22; y += 3) { img.hLine(2, y, 44, C.silver); img.hLine(2, y + 2, 44, highlightOf(C.cream)); }
    img.fillRect(1, 1, 46, 2, C.grey); img.hLine(1, 1, 46, C.silver);          // the rail
    img.vLine(42, 3, 16, C.slate); img.fillRect(41, 19, 3, 2, C.slate);       // the cord
    img.vLine(23, 2, 20, C.silver);
  } },
  // Light switch by the staff door: a plate and two rocker switches.
  { name: 'light_switch', w: 7, h: 10, base: 0, wall: true, draw: (img) => {
    img.fillRect(0, 0, 7, 10, C.cream); img.strokeRect(0, 0, 7, 10, C.silver);
    img.fillRect(2, 2, 3, 2, C.grey); img.fillRect(2, 6, 3, 2, C.grey); img.hLine(2, 2, 3, C.black); img.hLine(2, 6, 3, C.black);
  } },
  // The night street (milestone 8).
  ...STREET_PROPS,
  // The apartment (milestone 9).
  ...APARTMENT_PROPS,
  // --- Dullsville (the intro) ---
  ...TOWN_PROPS,
  // --- Chapter 1: the train ---
  ...TRAIN_PROPS,
  ...APARTMENT_CHAPTER1_PROPS,
  ...TOWN_MAP_PROPS,          // the folded town map on the station bench
  // --- Chapter 1: the motel ---
  ...MOTEL_PROPS,
  // --- Chapter 1: the police station and the stranger's car ---
  ...POLICE_PROPS,
];

// Returns { img, glow }. glow is null unless the prop has lights (glow: true):
// then it is a second picture holding only the parts that give off light.
export function makeProp(prop) {
  const img = new PixelImage(prop.w, prop.h);
  const glow = new PixelImage(prop.w, prop.h);
  prop.draw(img, makeRandom(hashName(prop.name)), glow);
  return { img, glow: prop.glow ? glow : null };
}

// Turns a name into a number, so each prop gets its own (repeatable) random products.
function hashName(name) {
  let h = 2166136261;
  for (const ch of name) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
