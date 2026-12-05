// The protagonist's apartment (milestone 9): furniture and the objects that
// tell his story. The map is in apartmentMap.mjs.
//
// Small, clean and organised: everything has its place, nothing is on the
// walls that he'd have to look at. Things that give off light (the city in
// the windows, lamps, the TV's standby light) also go into the glow image.

import { PALETTE as C } from '../../src/data/palette.js';
import { shadowOf, highlightOf } from './shading.mjs';
import { lit, text } from './street.mjs';

const blob = (img, cx, cy, r, colour) => {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) img.setPixel(cx + x, cy + y, colour);
};

// Wood with a little grain.
function wood(img, x, y, w, h, colour = C.tan) {
  img.fillRect(x, y, w, h, colour);
  img.hLine(x, y, w, highlightOf(colour));
  for (let gy = y + 2; gy < y + h - 1; gy += 3) img.hLine(x + ((gy * 7) % 5), gy, Math.max(1, w - 6), shadowOf(colour));
}

export const APARTMENT_PROPS = [
  // The city at night through the window: skyline with lit windows, a moon.
  { name: 'apt_window', w: 40, h: 32, base: 0, wall: true, glow: true, draw: (img, rng, glow) => {
    img.fillRect(0, 0, 40, 30, C.cream); img.fillRect(1, 1, 38, 28, C.silver);   // frame
    img.fillRect(3, 3, 34, 24, C.plumDark);                                       // night sky
    lit(img, glow, 30, 5, 3, 3, C.cream, 200); glow.setPixel(29, 6, C.silver, 90); glow.setPixel(33, 6, C.silver, 90);   // moon
    for (const [sx, sy] of [[6, 5], [14, 7], [22, 4], [26, 9]]) img.setPixel(sx, sy, C.grey);
    const towers = [[3, 14, 6], [9, 10, 5], [14, 16, 7], [21, 8, 5], [26, 13, 6], [32, 17, 5]];
    for (const [tx, top, tw] of towers) {
      img.fillRect(tx, top, tw, 27 - top, C.indigo);
      for (let wy = top + 2; wy < 26; wy += 3) {
        for (let wx = tx + 1; wx < tx + tw - 1; wx += 2) {
          if (rng.next() < 0.35) lit(img, glow, wx, wy, 1, 1, rng.pick([C.butter, C.amber, C.butter, C.cyan]));
        }
      }
    }
    img.vLine(19, 3, 24, C.silver); img.vLine(20, 3, 24, C.cream);              // window bars
    img.hLine(3, 14, 34, C.silver);
    img.fillRect(-1 + 1, 28, 40, 4, C.cream); img.hLine(0, 31, 40, C.silver);    // sill
    // Curtains tied back at the sides.
    img.fillRect(0, 0, 4, 30, C.mauve); img.vLine(3, 0, 30, C.plum);
    img.fillRect(36, 0, 4, 30, C.mauve); img.vLine(36, 0, 30, C.plum);
  } },
  { name: 'radiator', w: 28, h: 12, base: 0, wall: true, draw: (img) => {
    img.fillRect(0, 1, 28, 11, C.silver);
    for (let x = 1; x < 28; x += 3) img.vLine(x, 2, 9, C.cream);
    img.hLine(0, 1, 28, C.cream); img.hLine(0, 11, 28, C.grey);
  } },
  { name: 'kitchen_counter', w: 52, h: 28, base: 12, draw: (img) => {
    img.fillRect(0, 10, 52, 18, C.cream);                                   // cupboards
    img.fillRect(0, 7, 52, 4, C.grey); img.hLine(0, 7, 52, C.silver);      // worktop
    for (let x = 0; x < 52; x += 13) { img.vLine(x, 11, 17, C.silver); img.fillRect(x + 9, 16, 1, 4, C.greyDark); }
    img.hLine(0, 27, 52, C.silver);
    img.fillRect(16, 7, 14, 3, C.greyDark); img.fillRect(17, 8, 12, 1, C.slate);   // sink
    img.fillRect(22, 2, 2, 6, C.silver); img.fillRect(22, 2, 5, 1, C.silver);       // tap
    // Drying rack: one plate, one bowl, one spoon.
    img.fillRect(34, 4, 12, 4, C.greyDark);
    img.fillRect(36, 0, 1, 6, C.cream); img.fillRect(37, 1, 1, 5, C.silver);
    img.fillRect(40, 3, 4, 3, C.cyan); img.hLine(40, 3, 4, C.mint);
    img.vLine(45, 1, 5, C.silver);
    // Kettle.
    img.fillRect(4, 2, 6, 6, C.slate); img.hLine(4, 2, 6, C.greyDark); img.setPixel(10, 4, C.slate);
  } },
  { name: 'wall_cupboards', w: 52, h: 14, base: 0, wall: true, glow: true, draw: (img, rng, glow) => {
    img.fillRect(0, 0, 52, 12, C.cream); img.hLine(0, 11, 52, C.silver);
    for (let x = 0; x < 52; x += 13) { img.vLine(x, 0, 12, C.silver); img.fillRect(x + 9, 7, 1, 3, C.greyDark); }
    lit(img, glow, 2, 12, 48, 1, C.butter);                                 // the light under the cupboards
    lit(img, glow, 4, 13, 44, 1, C.amber, 120);
  } },
  { name: 'stove', w: 18, h: 28, base: 12, draw: (img) => {
    img.fillRect(0, 7, 18, 21, C.silver); img.hLine(0, 7, 18, C.cream);
    for (const [x, y] of [[3, 8], [10, 8]]) { img.fillRect(x, y, 5, 2, C.slate); img.setPixel(x + 2, y, C.greyDark); }
    img.fillRect(2, 14, 14, 10, C.slate); img.fillRect(3, 15, 12, 8, C.indigo); img.hLine(3, 13, 12, C.grey);   // oven door
    for (let x = 3; x < 16; x += 3) img.setPixel(x, 11, C.black);   // knobs
  } },
  // The fridge, with the newspaper clipping held on by a magnet.
  { name: 'apt_fridge', w: 20, h: 40, base: 12, draw: (img) => {
    img.fillRect(0, 0, 20, 40, C.cream); img.vLine(19, 0, 40, C.silver); img.hLine(0, 0, 20, C.cream);
    img.hLine(0, 14, 20, C.silver); img.fillRect(16, 4, 1, 7, C.grey); img.fillRect(16, 18, 1, 9, C.grey);
    img.fillRect(3, 18, 10, 12, C.skin); img.hLine(4, 19, 8, C.slate); img.hLine(4, 21, 6, C.greyDark);   // the clipping
    img.fillRect(4, 23, 4, 4, C.grey); for (const y of [23, 25, 27]) img.hLine(9, y, 3, C.greyDark);
    img.fillRect(7, 17, 2, 2, C.red);                                                                      // magnet
    img.fillRect(4, 4, 3, 3, C.blue); img.fillRect(9, 6, 3, 2, C.green);                                  // more magnets
    img.hLine(0, 39, 20, C.grey);
  } },
  { name: 'bathroom_door', w: 20, h: 34, base: 0, wall: true, draw: (img) => {
    img.fillRect(0, 0, 20, 34, C.silver); img.fillRect(2, 2, 16, 32, C.cream);
    img.strokeRect(4, 5, 12, 11, C.silver); img.strokeRect(4, 19, 12, 12, C.silver);
    img.fillRect(14, 18, 2, 1, C.grey);
  } },
  { name: 'dining_table', w: 34, h: 22, base: 10, draw: (img) => {
    wood(img, 0, 0, 34, 12, C.tan);
    img.hLine(0, 11, 34, C.brown);
    for (const x of [2, 30]) img.fillRect(x, 12, 2, 10, C.brown);
    // His mug. Only ever one.
    img.fillRect(5, 2, 3, 4, C.cream); img.setPixel(8, 3, C.cream); img.hLine(5, 2, 3, C.silver);
  } },
  { name: 'chair_left', w: 12, h: 20, base: 5, draw: (img) => {
    wood(img, 0, 0, 3, 18, C.brown); wood(img, 0, 9, 11, 3, C.tan);
    img.fillRect(0, 12, 1, 8, C.brown); img.fillRect(10, 12, 1, 8, C.brown);
  } },
  { name: 'chair_right', w: 12, h: 20, base: 5, draw: (img) => {
    wood(img, 9, 0, 3, 18, C.brown); wood(img, 1, 9, 11, 3, C.tan);
    img.fillRect(1, 12, 1, 8, C.brown); img.fillRect(11, 12, 1, 8, C.brown);
  } },
  // The cereal box, sitting on the table (placed by ApartmentScene).
  // The cereal box, sitting on the table (placed by ApartmentScene). The same
  // brown HONEY OATS box he took from the shelf, crooked label and all.
  { name: 'cereal_on_table', w: 8, h: 11, base: 0, draw: (img) => {
    img.fillRect(0, 0, 7, 11, C.brown); img.vLine(6, 0, 11, shadowOf(C.brown));
    img.fillRect(0, 0, 6, 3, C.red); img.hLine(0, 0, 6, C.blush);
    img.fillRect(1, 4, 4, 3, C.cream); img.setPixel(4, 4, C.brown); img.setPixel(1, 7, C.cream);   // the crooked label
    img.setPixel(1, 9, C.butter);
  } },
  // TV on a low unit, switched off: just the red standby light.
  { name: 'tv_unit', w: 44, h: 30, base: 9, glow: true, draw: (img, rng, glow) => {
    img.fillRect(4, 0, 36, 20, C.black); img.fillRect(5, 1, 34, 17, C.indigo);
    for (let i = 0; i < 6; i++) img.setPixel(30 - i, 3 + i, C.navy);           // reflection on the dark screen
    img.fillRect(20, 19, 4, 2, C.slate);
    lit(img, glow, 37, 18, 1, 1, C.red);
    wood(img, 0, 21, 44, 9, C.brown);
    img.vLine(22, 22, 8, shadowOf(C.brown));
    img.fillRect(6, 24, 8, 4, C.slate); img.setPixel(12, 25, C.cyan);           // a games console, dusty
  } },
  { name: 'bookshelf', w: 32, h: 40, base: 10, draw: (img, rng) => {
    img.fillRect(0, 0, 32, 40, C.brown); img.fillRect(2, 2, 28, 37, shadowOf(C.brown));
    for (const y of [12, 24, 36]) img.fillRect(2, y, 28, 2, C.tan);
    // Books, neat rows.
    for (const shelfY of [24, 36]) {
      for (let x = 3; x < 29; x += 3) {
        const h = rng.int(6, 9);
        img.fillRect(x, shelfY - h, 2, h, rng.pick([C.red, C.navy, C.teal, C.khaki, C.mauve, C.cream, C.moss]));
      }
    }
    // Top shelf: the photo of him and his trainee (glare over one face), and a plant.
    img.fillRect(5, 3, 12, 9, C.amber); img.fillRect(6, 4, 10, 7, C.silver);
    img.fillRect(7, 6, 3, 5, C.slate); img.fillRect(7, 5, 3, 2, C.skin);          // him
    img.fillRect(12, 6, 3, 5, C.teal);                                           // the trainee...
    img.fillRect(11, 4, 5, 4, C.cream); img.setPixel(13, 8, C.cream);            // ...face lost in the glare
    img.fillRect(22, 7, 5, 5, C.brown); blob(img, 24, 5, 3, C.green); img.setPixel(23, 3, C.lime);
  } },
  { name: 'sofa_back', w: 52, h: 24, base: 12, draw: (img) => {
    img.fillRect(0, 4, 52, 20, C.teal);
    img.fillRect(0, 2, 6, 22, C.teal); img.fillRect(46, 2, 6, 22, C.teal);       // arms
    img.hLine(0, 2, 6, C.mint); img.hLine(46, 2, 6, C.mint); img.hLine(6, 4, 40, C.mint);
    img.vLine(26, 5, 18, C.moss);
    img.hLine(0, 23, 52, C.moss);
    img.fillRect(8, 0, 10, 5, C.butter); img.hLine(8, 0, 10, C.cream);          // a cushion
    img.fillRect(30, 1, 12, 4, C.cream);                                        // a folded blanket
  } },
  { name: 'coffee_table', w: 30, h: 14, base: 6, draw: (img) => {
    wood(img, 0, 0, 30, 8, C.tan); img.hLine(0, 7, 30, C.brown);
    for (const x of [1, 27]) img.fillRect(x, 8, 2, 6, C.brown);
    img.fillRect(4, 2, 6, 2, C.slate); img.setPixel(5, 2, C.red);                // remote
    img.fillRect(18, 1, 8, 5, C.cream); img.hLine(19, 2, 6, C.greyDark); img.hLine(19, 4, 4, C.greyDark);   // a crossword, half done
  } },
  { name: 'rug', w: 64, h: 34, base: 0, wall: true, draw: (img) => {
    img.fillRect(0, 0, 64, 34, C.plum); img.strokeRect(0, 0, 64, 34, C.mauve);
    img.strokeRect(3, 3, 58, 28, C.dusk);
    for (let x = 8; x < 58; x += 8) img.fillRect(x, 15, 3, 3, C.mauve);
  } },
  { name: 'floor_lamp', w: 12, h: 40, base: 3, glow: true, draw: (img, rng, glow) => {
    img.fillRect(3, 37, 6, 3, C.slate); img.vLine(6, 10, 28, C.slate);
    img.fillRect(1, 0, 10, 10, C.cream); img.fillRect(2, 0, 8, 10, C.butter);
    lit(img, glow, 2, 2, 8, 8, C.butter, 230); lit(img, glow, 3, 9, 6, 1, C.cream);
  } },
  { name: 'coat_rack', w: 14, h: 36, base: 3, draw: (img) => {
    img.fillRect(3, 34, 8, 2, C.brown); img.vLine(7, 2, 32, C.brown);
    img.hLine(3, 3, 9, C.brown);
    img.fillRect(2, 4, 5, 15, C.navy); img.vLine(6, 4, 15, C.indigo);            // his good coat
    img.fillRect(8, 4, 3, 6, C.amber);                                           // a scarf
  } },
  // A narrow table by the door: keys, wallet, and his old badge.
  { name: 'hall_table', w: 22, h: 18, base: 6, draw: (img) => {
    wood(img, 0, 4, 22, 5, C.brown); for (const x of [1, 19]) img.fillRect(x, 9, 2, 9, shadowOf(C.brown));
    img.fillRect(3, 2, 7, 3, C.slate); img.hLine(3, 2, 7, C.grey);               // key dish
    img.setPixel(5, 1, C.butter); img.setPixel(7, 1, C.silver);
    img.fillRect(12, 2, 4, 3, C.brown);                                          // wallet
    img.fillRect(17, 1, 3, 4, C.butter); img.setPixel(18, 2, C.amber);           // the badge
  } },
  { name: 'bed', w: 38, h: 46, base: 34, draw: (img) => {
    wood(img, 0, 0, 38, 12, C.brown);                                            // headboard
    img.fillRect(1, 10, 36, 34, C.cream);                                        // sheet
    img.fillRect(4, 12, 13, 7, C.silver); img.fillRect(21, 12, 13, 7, C.silver); // two pillows...
    img.hLine(4, 12, 13, C.cream); img.hLine(21, 12, 13, C.cream);
    img.fillRect(1, 22, 36, 22, C.navy); img.hLine(1, 22, 36, C.blue);           // ...duvet, neatly made
    img.vLine(19, 23, 20, C.indigo);
    img.fillRect(0, 44, 38, 2, C.brown);
  } },
  // Bedside table: a lamp, and a photo frame lying face down.
  { name: 'nightstand', w: 16, h: 24, base: 8, glow: true, draw: (img, rng, glow) => {
    wood(img, 0, 10, 16, 14, C.tan); img.hLine(1, 16, 14, C.brown); img.setPixel(8, 19, C.amber);
    img.fillRect(2, 8, 6, 2, C.amber); img.hLine(2, 8, 6, C.butter);             // the frame, face down
    img.fillRect(11, 6, 2, 4, C.slate);
    img.fillRect(9, 0, 6, 6, C.skin); lit(img, glow, 10, 1, 4, 4, C.butter, 200);   // little lamp
  } },
  { name: 'desk', w: 34, h: 24, base: 10, draw: (img) => {
    wood(img, 0, 6, 34, 6, C.brown);
    img.fillRect(20, 12, 14, 9, shadowOf(C.brown)); img.hLine(21, 16, 12, C.brown); img.fillRect(26, 14, 2, 1, C.amber);   // drawers
    img.fillRect(1, 12, 2, 12, shadowOf(C.brown));
    // The old case file, taped shut, stamped CLOSED.
    img.fillRect(3, 1, 13, 7, C.khaki); img.hLine(3, 1, 13, C.sage);
    img.fillRect(3, 4, 13, 1, C.cream);                                         // tape
    img.fillRect(6, 2, 6, 1, C.red);
    img.fillRect(22, 3, 6, 4, C.slate); img.fillRect(23, 2, 4, 1, C.greyDark);  // a pen pot
    img.setPixel(24, 1, C.blue); img.setPixel(26, 1, C.red);
  } },
  { name: 'wardrobe', w: 30, h: 44, base: 12, draw: (img) => {
    wood(img, 0, 0, 30, 44, C.brown);
    img.fillRect(2, 2, 12, 40, C.tan); img.fillRect(16, 2, 12, 40, C.tan);
    img.vLine(15, 2, 40, shadowOf(C.brown));
    img.fillRect(12, 20, 1, 4, C.butter); img.fillRect(17, 20, 1, 4, C.butter);
    img.fillRect(4, 0, 22, 1, shadowOf(C.brown));
  } },
  { name: 'shoe_mat', w: 32, h: 10, base: 0, wall: true, draw: (img) => {
    img.fillRect(0, 2, 32, 8, C.khaki); img.strokeRect(0, 2, 32, 8, C.moss);
    img.fillRect(4, 3, 4, 5, C.black); img.fillRect(9, 4, 4, 5, C.black);      // his work shoes, side by side
  } },
  { name: 'framed_print', w: 22, h: 16, base: 0, wall: true, draw: (img) => {
    img.fillRect(0, 0, 22, 16, C.black); img.fillRect(2, 2, 18, 12, C.sage);
    img.fillRect(2, 9, 18, 5, C.teal); blob(img, 15, 6, 2, C.butter);          // a calm sea; came with the flat
  } },
  { name: 'rug_small', w: 40, h: 22, base: 0, wall: true, draw: (img) => {
    img.fillRect(0, 0, 40, 22, C.teal); img.strokeRect(0, 0, 40, 22, C.moss);
    for (let x = 4; x < 36; x += 4) img.vLine(x, 3, 16, C.mint);
  } },
  { name: 'book_stack', w: 14, h: 12, base: 4, draw: (img) => {
    img.fillRect(1, 8, 12, 4, C.red); img.hLine(1, 8, 12, C.blush);
    img.fillRect(2, 4, 10, 4, C.navy); img.hLine(2, 4, 10, C.blue);
    img.fillRect(0, 0, 11, 4, C.khaki); img.hLine(0, 0, 11, C.sage);
  } },
  { name: 'laundry_basket', w: 16, h: 14, base: 6, draw: (img) => {
    img.fillRect(1, 3, 14, 11, C.sage); for (let y = 5; y < 14; y += 2) img.hLine(1, y, 14, C.khaki);
    img.fillRect(3, 0, 10, 4, C.silver); img.setPixel(5, 1, C.cream); img.fillRect(9, 1, 3, 2, C.navy);   // folded shirts
  } },
];

// Chapter 1 additions. Kept in their own list (added at the END of all the
// props) so the prologue maps keep their tile numbers.
export const APARTMENT_CHAPTER1_PROPS = [
  // The same bed with him asleep in it (chapter 1's flashback): his head on
  // the left pillow, the duvet pulled up. Same size as 'bed' so it can swap in.
  { name: 'bed_sleeping', w: 38, h: 46, base: 34, draw: (img) => {
    wood(img, 0, 0, 38, 12, C.brown);
    img.fillRect(1, 10, 36, 34, C.cream);
    img.fillRect(4, 12, 13, 7, C.silver); img.fillRect(21, 12, 13, 7, C.silver);
    img.hLine(4, 12, 13, C.cream); img.hLine(21, 12, 13, C.cream);
    // His head: dark hair going grey, turned to the side.
    img.fillRect(7, 13, 7, 6, C.slate); img.fillRect(8, 12, 5, 1, C.slate);
    img.setPixel(9, 13, C.silver); img.setPixel(12, 14, C.silver);
    img.fillRect(9, 16, 4, 3, C.skin); img.hLine(9, 18, 4, shadowOf(C.skin));
    // The duvet, pulled up over a shoulder.
    img.fillRect(1, 19, 36, 25, C.navy); img.hLine(1, 19, 36, C.blue);
    img.fillRect(4, 19, 14, 3, C.navy); img.hLine(4, 19, 14, C.blue); img.hLine(5, 18, 12, C.blue);
    for (let x = 6; x < 32; x += 7) img.hLine(x, 27 + (x % 3), 4, C.indigo);
    img.vLine(19, 23, 20, C.indigo);
    img.fillRect(0, 44, 38, 2, C.brown);
  } },
];
