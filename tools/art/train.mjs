// Chapter 1, sequence 1 ("The Train"): the inside of the carriage, and what
// goes past its windows. Seen side-on, like a cross-section: the back wall
// with its windows, seats in profile, the aisle floor along the bottom.
//
// Drawn at character scale (TrainInteriorScene shows it at 2x zoom), in the
// same palette and style as the rest of the game. The windows are holes, so
// the scrolling countryside (train_view_*) can be drawn behind the wall.
//
//   train_interior        the carriage: 4 bays of seats, a door at the right end
//   train_door            the sliding door panel (slides away behind the wall)
//   train_view_far        distant hills and farms (scrolls slowly, tiles sideways)
//   train_view_near       the embankment, telegraph poles and bushes (scrolls fast)
//   train_view_platform   Dullsville station's platform, seen from the train

import { PALETTE as C } from '../../src/data/palette.js';
import { shadowOf, highlightOf } from './shading.mjs';
import { text, textWidth } from './street.mjs';

// Measurements. TrainInteriorScene uses the same numbers (CAR, WINDOWS, DOOR
// at the top of src/scenes/chapter1/TrainInteriorScene.js): keep them in step.
export const TRAIN = {
  width: 360, height: 96,
  bay: 84,                       // seats + table + seats, repeated 4 times
  window: { x: 11, y: 17, w: 62, h: 35 },   // inside each bay (wide enough for the station sign)
  floor: 84,                     // top of the aisle floor
  door: { x: 340, y: 40, w: 14, h: 44 },
};

const blob = (img, cx, cy, r, colour) => {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) img.setPixel(cx + x, cy + y, colour);
};

// A seat seen from the side. facing 'right': backrest on the left.
function seat(img, x, facing) {
  const back = facing === 'right' ? x : x + 16;          // the backrest's left edge
  const cushionX = facing === 'right' ? x + 5 : x;
  img.fillRect(back, 48, 6, 32, C.teal);                  // backrest
  img.vLine(facing === 'right' ? back + 5 : back, 48, 32, shadowOf(C.teal));
  img.vLine(facing === 'right' ? back : back + 5, 49, 30, highlightOf(C.teal));
  img.fillRect(back, 47, 6, 6, C.cream);                  // headrest cover
  img.hLine(back, 52, 6, C.silver);
  img.fillRect(cushionX, 75, 17, 5, C.teal);              // cushion
  img.hLine(cushionX, 75, 17, highlightOf(C.teal));
  img.fillRect(cushionX + 1, 80, 15, 4, C.slate);         // under the seat
  img.fillRect(back + 1, 80, 4, 4, C.slate);
}

function drawInterior(img) {
  const { width: W, bay, window: WIN, floor, door } = TRAIN;
  // Ceiling with a strip of lights.
  img.fillRect(0, 0, W, 6, C.silver);
  img.fillRect(0, 2, W, 2, C.cream);
  for (let x = 6; x < W; x += 28) img.vLine(x, 2, 2, C.silver);
  img.hLine(0, 6, W, C.grey);
  // The wall.
  img.fillRect(0, 7, W, 51, C.cream);
  img.hLine(0, 7, W, C.silver);
  // Luggage rack: two rails on brackets, a few bags.
  img.hLine(0, 9, W, C.grey); img.hLine(0, 12, W, C.greyDark);
  for (let x = 10; x < W - 24; x += 42) img.fillRect(x, 9, 1, 5, C.greyDark);
  const bags = [[30, 18, C.navy], [118, 14, C.khaki], [205, 20, C.red], [290, 12, C.brown]];
  for (const [x, w, colour] of bags) {
    img.fillRect(x, 3, w, 6, colour); img.hLine(x, 3, w, highlightOf(colour));
    img.fillRect(x + w / 2 - 2, 2, 4, 1, shadowOf(colour));
  }
  // Lower wall below the window line, and the rail along it.
  img.fillRect(0, 58, W, 26, C.sage);
  img.hLine(0, 58, W, C.grey); img.hLine(0, 59, W, C.silver); img.hLine(0, 60, W, shadowOf(C.sage));
  for (let x = 0; x < W; x += 12) img.vLine(x, 61, 23, shadowOf(C.sage));
  // Floor (the aisle).
  img.fillRect(0, floor, W, TRAIN.height - floor, C.indigo);
  img.hLine(0, floor, W, C.navy);
  for (let x = 0; x < W; x += 6) img.setPixel(x + ((x / 6) % 2) * 3, floor + 5, C.navy);
  img.hLine(0, TRAIN.height - 3, W, shadowOf(C.indigo));

  for (let b = 0; b < 4; b++) {
    const bx = b * bay;
    // The window: a rounded frame around a hole.
    const wx = bx + WIN.x;
    img.fillRect(wx - 3, WIN.y - 3, WIN.w + 6, WIN.h + 6, C.grey);
    img.strokeRect(wx - 3, WIN.y - 3, WIN.w + 6, WIN.h + 6, C.greyDark);
    img.fillRect(wx - 1, WIN.y + WIN.h + 1, WIN.w + 2, 2, C.silver);   // the sill
    img.fillRect(wx, WIN.y, WIN.w, WIN.h, 0, 0);
    // Rounded corners.
    for (const [cx, cy] of [[wx, WIN.y], [wx + WIN.w - 1, WIN.y], [wx, WIN.y + WIN.h - 1], [wx + WIN.w - 1, WIN.y + WIN.h - 1]]) img.setPixel(cx, cy, C.grey);
    // A blind, rolled up at the top.
    img.fillRect(wx, WIN.y, WIN.w, 2, C.khaki); img.hLine(wx, WIN.y + 2, WIN.w, shadowOf(C.khaki));
    // Seats facing each other, and the table between them.
    seat(img, bx, 'right');
    seat(img, bx + 62, 'left');
    img.fillRect(bx + 30, 62, 26, 2, C.tan); img.hLine(bx + 30, 62, 26, highlightOf(C.tan));
    img.fillRect(bx + 42, 64, 2, 20, C.greyDark);
    img.fillRect(bx + 39, 82, 8, 2, C.greyDark);
  }
  // A paper cup on one table, a folded newspaper on another.
  img.fillRect(48, 58, 3, 4, C.cream); img.hLine(48, 58, 3, C.silver);
  img.fillRect(206, 60, 9, 2, C.silver); img.hLine(206, 60, 9, C.cream);

  // The end of the carriage: a partition with the sliding door.
  const end = 4 * bay;
  img.fillRect(end, 7, W - end, floor - 7, C.silver);
  img.vLine(end, 7, floor - 7, C.grey);
  img.fillRect(door.x - 2, door.y - 2, door.w + 4, door.h + 2, C.greyDark);
  img.fillRect(door.x, door.y, door.w, door.h, 0, 0);          // hole: the door panel slides in here
  // EXIT sign over the door.
  img.fillRect(door.x - 1, 30, door.w + 2, 7, C.green);
  text(img, 'EXIT', door.x + Math.floor((door.w - textWidth('EXIT')) / 2), 30, C.cream);
}

function drawDoor(img) {
  const { w, h } = TRAIN.door;
  img.fillRect(0, 0, w, h, C.grey);
  img.strokeRect(0, 0, w, h, C.greyDark);
  img.fillRect(3, 6, w - 6, 14, C.cyan); img.fillRect(3, 6, w - 6, 3, C.mint);   // its window
  img.fillRect(w - 4, 22, 2, 6, C.slate);                                       // handle
  img.hLine(1, h - 2, w - 2, C.greyDark);
}

// Distant hills, fields and a farm, in the hazy colours of morning.
function drawFar(img) {
  const W = img.width;
  for (let x = 0; x < W; x++) {
    const hill = Math.round(16 + 4 * Math.sin((x / W) * Math.PI * 2) + 2 * Math.sin((x / W) * Math.PI * 6));
    for (let y = hill; y < 36; y++) img.setPixel(x, y, y < hill + 3 ? C.sage : C.green);
    if (x % 9 === 0) img.setPixel(x, hill + 6, C.khaki);
  }
  // Field stripes, a farm, a silo and a few trees on the hills.
  for (let x = 0; x < W; x += 2) img.setPixel(x, 28, C.lime);
  img.fillRect(60, 17, 10, 7, C.red); img.fillRect(59, 15, 12, 2, C.brown);
  img.fillRect(72, 12, 4, 12, C.silver); img.fillRect(72, 11, 4, 1, C.grey);
  for (const [x, y] of [[20, 20], [24, 19], [110, 18], [140, 21], [146, 21]]) { blob(img, x, y, 2, C.teal); img.vLine(x, y + 2, 2, C.brown); }
}

// The embankment, telegraph poles and bushes rushing past.
function drawNear(img) {
  const W = img.width;
  img.fillRect(0, 26, W, 10, C.green);
  img.hLine(0, 26, W, C.lime);
  for (let x = 0; x < W; x += 3) img.setPixel(x, 27 + (x % 2), C.moss);
  // One pole, with its wires sagging off both edges (so the tile joins up).
  const px = 40;
  img.fillRect(px, 0, 2, 27, C.brown); img.fillRect(px - 5, 3, 12, 1, C.brown);
  for (let x = 0; x < W; x++) {
    const t = ((x - px + W) % W) / W;
    const sag = Math.round(4 * Math.sin(t * Math.PI));
    img.setPixel(x, 4 + sag, C.slate);
  }
  for (const [x, r] of [[90, 4], [98, 3], [150, 5], [160, 3]]) blob(img, x, 27, r, C.teal);
  for (const [x, r] of [[92, 2], [152, 3]]) blob(img, x - 1, 26 - r, 1, highlightOf(C.teal));
}

// Dullsville station from the train: the platform edge in front, the brick
// station building and its sign behind (the same building as town_station).
function drawPlatform(img) {
  const W = img.width;
  img.fillRect(0, 0, W, 28, C.red);                        // brick wall
  for (let y = 2; y < 28; y += 3) for (let x = (y % 2) * 3; x < W; x += 6) img.fillRect(x, y, 4, 2, shadowOf(C.red));
  img.fillRect(0, 0, W, 2, C.slate);                       // the canopy edge
  for (const x of [20, 60, 200, 240, 280]) {
    img.fillRect(x, 8, 10, 12, C.cream); img.fillRect(x + 1, 9, 8, 10, C.navy); img.vLine(x + 5, 9, 10, C.cream);
  }
  // The sign, in the middle.
  const label = 'DULLSVILLE';
  const w = textWidth(label) + 4;
  const sx = Math.floor((W - w) / 2);
  img.fillRect(sx, 6, w, 11, C.cream); img.fillRect(sx + 1, 7, w - 2, 9, C.navy);
  text(img, label, sx + 2, 8, C.cream);
  // Platform: paving, the yellow safety line, the edge.
  img.fillRect(0, 28, W, 8, C.silver);
  for (let x = 0; x < W; x += 8) img.vLine(x, 29, 6, C.grey);
  img.hLine(0, 33, W, C.butter);
  img.hLine(0, 35, W, C.greyDark);
  // A bench and a lamp post.
  img.fillRect(110, 22, 18, 3, C.brown); img.fillRect(111, 25, 2, 3, C.slate); img.fillRect(125, 25, 2, 3, C.slate);
  img.fillRect(226, 0, 2, 28, C.slate); img.fillRect(223, 2, 8, 3, C.slate); img.fillRect(224, 5, 6, 1, C.butter);
}

export const TRAIN_PROPS = [
  { name: 'train_interior', w: TRAIN.width, h: TRAIN.height, base: 0, wall: true, draw: drawInterior },
  { name: 'train_door', w: TRAIN.door.w, h: TRAIN.door.h, base: 0, wall: true, draw: drawDoor },
  { name: 'train_view_far', w: 160, h: 36, base: 0, wall: true, draw: drawFar },
  { name: 'train_view_near', w: 192, h: 36, base: 0, wall: true, draw: drawNear },
  { name: 'train_view_platform', w: 320, h: 36, base: 0, wall: true, draw: drawPlatform },
];
