// Chapter 1, sequence 2: the motel. The office building in town, the
// reception, the electrical room behind it, and Room 3. The maps are in
// motelMap.mjs.
//
// A tired roadside motel, kept just about going: brown wood, faded pink and
// teal, carpet that has seen things. Lights and screens also go into the glow
// image (see street.mjs).

import { PALETTE as C } from '../../src/data/palette.js';
import { shadowOf, highlightOf } from './shading.mjs';
import { lit, text, textWidth } from './street.mjs';
import { PixelImage } from '../lib/PixelImage.mjs';

// Wood with a little grain (as in the apartment).
function wood(img, x, y, w, h, colour = C.tan) {
  img.fillRect(x, y, w, h, colour);
  img.hLine(x, y, w, highlightOf(colour));
  for (let gy = y + 2; gy < y + h - 1; gy += 3) img.hLine(x + ((gy * 7) % 5), gy, Math.max(1, w - 6), shadowOf(colour));
}
// Brushed grey metal.
function metal(img, x, y, w, h, colour = C.silver) {
  img.fillRect(x, y, w, h, colour);
  img.strokeRect(x, y, w, h, shadowOf(colour));
  img.hLine(x + 1, y + 1, w - 2, highlightOf(colour));
}
const centred = (img, str, cx, y, colour) => text(img, str, Math.round(cx - textWidth(str) / 2), y, colour);

// --- In town ------------------------------------------------------------------

// The motel office, next to the rooms: a little flat-roofed box with a big
// window, an OFFICE sign and a glass door (the door is at x 22-33).
export const MOTEL_OFFICE_DOOR = { x: 22, w: 12 };
const townOffice = { name: 'town_motel_office', w: 56, h: 46, base: 22, glow: true, draw: (img, rng, glow) => {
  // Flat roof, the same teal trim as the rooms.
  img.fillRect(0, 0, 56, 10, C.slate); img.hLine(0, 0, 56, C.grey);
  for (let i = 0; i < 18; i++) img.setPixel(rng.int(1, 54), rng.int(2, 8), C.greyDark);
  img.fillRect(0, 9, 56, 2, C.mint);
  // Faded pink walls.
  img.fillRect(0, 11, 56, 35, C.blush); img.hLine(0, 45, 56, shadowOf(C.blush));
  for (let i = 0; i < 20; i++) img.setPixel(rng.int(0, 55), rng.int(12, 44), C.amber);
  // OFFICE sign (lit).
  img.fillRect(9, 13, 38, 9, C.plumDark);
  const label = 'OFFICE';
  const lx = 28 - Math.round(textWidth(label) / 2);
  text(img, label, lx, 14, C.orchid); text(glow, label, lx, 14, C.orchid);
  // The big front window: blinds half down, warm light inside.
  img.fillRect(3, 24, 16, 16, C.slate); lit(img, glow, 4, 25, 14, 14, C.butter, 120);
  for (let y = 25; y < 32; y += 2) img.hLine(4, y, 14, C.cream);
  img.fillRect(38, 24, 15, 16, C.slate); lit(img, glow, 39, 25, 13, 14, C.butter, 120);
  for (let y = 25; y < 30; y += 2) img.hLine(39, y, 13, C.cream);
  img.setPixel(44, 34, C.green); img.fillRect(43, 35, 3, 4, C.brown);           // a plant on the sill
  // The glass door, OPEN sign hanging in it.
  const d = MOTEL_OFFICE_DOOR;
  img.fillRect(d.x, 22, d.w, 24, C.teal); img.fillRect(d.x + 2, 24, d.w - 4, 20, C.cyan);
  img.fillRect(d.x + 3, 25, 2, 18, C.mint);
  img.fillRect(d.x + 2, 30, 8, 4, C.cream); img.hLine(d.x + 3, 31, 6, C.red); img.hLine(d.x + 3, 32, 4, C.red);
  img.setPixel(d.x + d.w - 3, 36, C.butter);
  img.fillRect(d.x - 2, 45, d.w + 4, 1, C.grey);                                // the step
} };

// --- The reception -------------------------------------------------------------

const desk = { name: 'motel_desk', w: 76, h: 30, base: 12, glow: true, draw: (img, rng, glow) => {
  // On top: the computer (screen facing her), a bell, a pen pot, a guest book.
  img.fillRect(48, 0, 18, 12, C.slate); img.fillRect(49, 1, 16, 9, C.greyDark);
  img.fillRect(55, 12, 4, 2, C.slate);
  lit(img, glow, 50, 2, 3, 1, C.cyan, 90);                                      // a sliver of screen light
  img.fillRect(14, 9, 6, 4, C.amber); img.fillRect(16, 7, 2, 2, C.amber); img.hLine(14, 9, 6, C.butter);   // the bell
  img.fillRect(26, 10, 12, 4, C.cream); img.vLine(32, 10, 4, C.silver);        // guest book
  img.fillRect(6, 8, 4, 6, C.teal); img.setPixel(7, 6, C.red); img.setPixel(8, 7, C.navy);   // pen pot
  // The counter itself: wood top, panelled front.
  wood(img, 0, 13, 76, 4, C.brown);
  img.fillRect(0, 17, 76, 13, shadowOf(C.brown));
  for (let x = 3; x < 74; x += 12) img.strokeRect(x, 19, 9, 8, C.brown);
  img.hLine(0, 29, 76, C.black);
} };
const keyRack = { name: 'motel_key_rack', w: 30, h: 18, base: 0, wall: true, draw: (img) => {
  wood(img, 0, 0, 30, 18, C.brown);
  img.fillRect(1, 1, 28, 16, C.tan);
  for (let i = 0; i < 7; i++) {
    const x = 3 + (i % 4) * 7, y = 3 + Math.floor(i / 4) * 8;
    img.setPixel(x + 1, y, C.slate);
    // Every hook has its key back on it, except the ones that are out (rooms are full).
    if (i === 2) { img.fillRect(x, y + 1, 3, 4, C.butter); img.setPixel(x + 1, y + 5, C.amber); }   // Room 3: still here
  }
  text(img, '1-7', 19, 11, shadowOf(C.tan));
} };
const vending = { name: 'motel_vending', w: 24, h: 42, base: 10, glow: true, draw: (img, rng, glow) => {
  img.fillRect(0, 0, 24, 42, C.red); img.strokeRect(0, 0, 24, 42, shadowOf(C.red));
  img.fillRect(2, 3, 14, 26, C.slate); lit(img, glow, 3, 4, 12, 24, C.cream, 70);
  for (let y = 5; y < 27; y += 6) for (let x = 4; x < 15; x += 4) img.fillRect(x, y, 2, 4, rng.pick([C.butter, C.blue, C.green, C.orchid, C.amber]));
  img.fillRect(18, 4, 4, 10, C.greyDark); for (let y = 5; y < 13; y += 2) img.hLine(19, y, 2, C.silver);
  img.fillRect(2, 32, 14, 6, C.black);
  img.hLine(0, 41, 24, C.black);
} };
const chairs = { name: 'motel_chairs', w: 36, h: 22, base: 8, draw: (img) => {
  for (const x of [0, 18]) {
    img.fillRect(x + 1, 0, 16, 10, C.teal); img.hLine(x + 1, 0, 16, highlightOf(C.teal));
    img.fillRect(x, 10, 18, 6, C.teal); img.hLine(x, 10, 18, highlightOf(C.teal));
    img.fillRect(x + 2, 16, 2, 6, C.slate); img.fillRect(x + 14, 16, 2, 6, C.slate);
  }
  img.setPixel(7, 12, shadowOf(C.teal)); img.setPixel(25, 13, shadowOf(C.teal)); // worn spots
} };
const leaflets = { name: 'motel_leaflets', w: 14, h: 28, base: 6, draw: (img) => {
  metal(img, 0, 2, 14, 24, C.grey);
  const colours = [C.butter, C.mint, C.blush, C.cyan, C.lime, C.orchid];
  for (let i = 0; i < 6; i++) { const x = 2 + (i % 2) * 6, y = 4 + Math.floor(i / 2) * 7; img.fillRect(x, y, 4, 6, colours[i]); img.hLine(x, y + 2, 4, C.slate); }
  img.fillRect(2, 26, 2, 2, C.slate); img.fillRect(10, 26, 2, 2, C.slate);
} };
const poster = { name: 'motel_poster', w: 22, h: 28, base: 0, wall: true, draw: (img) => {
  img.fillRect(0, 0, 22, 28, C.brown); img.fillRect(1, 1, 20, 26, C.cream);
  img.fillRect(2, 2, 18, 13, C.cyan); img.fillRect(2, 11, 18, 4, C.green);     // a faded view: sky, hills
  img.fillRect(13, 7, 2, 5, C.slate); img.fillRect(11, 5, 6, 2, C.slate);      // the clock tower
  centred(img, 'VISIT', 11, 17, C.red);
} };
// The door into the electrical room, closed: seen edge-on in the doorway of the dividing wall.
const sideDoor = { name: 'motel_side_door', w: 16, h: 40, base: 0, draw: (img) => {
  img.fillRect(5, 0, 6, 40, C.brown); img.vLine(5, 0, 40, highlightOf(C.brown)); img.vLine(10, 0, 40, shadowOf(C.brown));
  img.fillRect(11, 20, 2, 2, C.butter);
} };
const electricalSign = { name: 'motel_sign_electrical', w: 16, h: 12, base: 0, wall: true, draw: (img) => {
  img.fillRect(0, 0, 16, 12, C.butter); img.strokeRect(0, 0, 16, 12, C.black);
  // A lightning bolt.
  for (const [x, y] of [[9, 2], [8, 3], [7, 4], [6, 5], [7, 5], [8, 5], [9, 5], [8, 6], [7, 7], [6, 8], [5, 9]]) img.setPixel(x, y, C.black);
} };

// --- The electrical room ----------------------------------------------------------

// The breaker panel on the wall (its door hangs open). The close-up is
// drawn by BreakerPanelScene; this is just how it looks from the room.
const panel = { name: 'motel_breaker_panel', w: 24, h: 30, base: 0, wall: true, draw: (img) => {
  metal(img, 0, 0, 20, 30, C.grey);
  img.fillRect(2, 2, 16, 26, C.slate);
  for (let r = 0; r < 4; r++) for (const x of [4, 11]) { img.fillRect(x, 4 + r * 6, 5, 4, C.silver); img.fillRect(x + 1, 5 + r * 6, 3, 1, C.black); }
  img.fillRect(11, 17, 5, 4, C.red);                                            // one switch stands out
  img.fillRect(20, 1, 4, 28, C.silver); img.vLine(23, 1, 28, C.grey);          // the open door
  img.fillRect(0, 30 - 2, 20, 2, C.greyDark);
} };
// The junction box for Room 3's circuit: cover off, a wire hanging loose.
function junction(img, fixed) {
  metal(img, 0, 0, 22, 14, C.silver);
  img.fillRect(2, 2, 18, 10, C.slate);
  text(img, 'RM3', 3, 3, C.cream);
  img.fillRect(4, 10, 2, 2, C.butter); img.fillRect(16, 10, 2, 2, C.butter);   // terminals
  if (fixed) {
    img.hLine(5, 11, 12, C.red); img.vLine(10, 12, 4, C.red);
  } else {
    img.vLine(17, 12, 3, C.red); img.setPixel(18, 15, C.black);                // loose, burnt at the end
    img.vLine(5, 12, 4, C.red);
  }
}
const junctionBox = { name: 'motel_junction_box', w: 22, h: 16, base: 0, wall: true, draw: (img) => junction(img, false) };
const junctionFixed = { name: 'motel_junction_box_fixed', w: 22, h: 16, base: 0, wall: true, draw: (img) => junction(img, true) };
const workbench = { name: 'motel_workbench', w: 44, h: 26, base: 10, draw: (img) => {
  // The toolbox (red, lid open), a coil of cable, a mug of old coffee.
  img.fillRect(4, 4, 16, 8, C.red); img.hLine(4, 4, 16, highlightOf(C.red)); img.fillRect(6, 1, 12, 3, shadowOf(C.red));
  img.fillRect(8, 2, 1, 2, C.silver); img.fillRect(11, 1, 1, 3, C.butter); img.fillRect(14, 2, 2, 2, C.greyDark);   // tools sticking out
  for (let i = 0; i < 3; i++) img.strokeRect(25 + i, 5 + i, 9 - i * 2, 7 - i * 2, C.black);
  img.fillRect(37, 6, 4, 5, C.cream); img.setPixel(41, 8, C.cream);
  wood(img, 0, 12, 44, 4, C.tan);
  img.fillRect(2, 16, 3, 10, shadowOf(C.tan)); img.fillRect(39, 16, 3, 10, shadowOf(C.tan));
  img.hLine(5, 22, 34, shadowOf(C.tan));
} };
const heater = { name: 'motel_water_heater', w: 18, h: 36, base: 10, draw: (img) => {
  img.fillRect(1, 2, 16, 32, C.cream); img.fillRect(2, 0, 14, 3, C.silver);
  img.vLine(13, 3, 30, C.silver); img.vLine(16, 3, 30, C.silver);
  img.fillRect(6, 20, 6, 4, C.slate); img.setPixel(8, 21, C.red);
  img.fillRect(4, 0, 2, 2, C.amber); img.fillRect(12, 0, 2, 2, C.blue);
  img.hLine(1, 34, 16, C.grey);
} };
const shelfBoxes = { name: 'motel_shelf', w: 30, h: 36, base: 8, draw: (img, rng) => {
  img.fillRect(0, 0, 2, 36, C.grey); img.fillRect(28, 0, 2, 36, C.grey);
  for (const y of [10, 22, 34]) img.fillRect(0, y, 30, 2, C.silver);
  for (const y of [10, 22, 34]) {
    let x = 2;
    while (x < 26) { const w = rng.int(5, 9), h = rng.int(5, 8); if (x + w > 28) break; img.fillRect(x, y - h, w, h, rng.pick([C.tan, C.amber, C.khaki])); img.hLine(x, y - h, w, C.butter); x += w + 1; }
  }
} };

// --- Room 3 ---------------------------------------------------------------------

const roomBed = { name: 'motel_bed', w: 46, h: 48, base: 36, draw: (img) => {
  wood(img, 0, 0, 46, 12, C.brown);
  img.fillRect(1, 10, 44, 36, C.cream);
  img.fillRect(4, 12, 17, 7, C.silver); img.fillRect(25, 12, 17, 7, C.silver);
  img.hLine(4, 12, 17, C.cream); img.hLine(25, 12, 17, C.cream);
  // An orange-and-brown motel bedspread with a zigzag.
  img.fillRect(1, 22, 44, 24, C.amber); img.hLine(1, 22, 44, C.butter);
  for (let x = 1; x < 45; x++) { const y = 31 + ((x % 6) < 3 ? x % 3 : 3 - (x % 3)); img.setPixel(x, y, C.brown); img.setPixel(x, y + 1, C.brown); }
  img.fillRect(0, 46, 46, 2, C.brown);
} };
const roomNightstand = { name: 'motel_nightstand', w: 18, h: 26, base: 8, glow: true, draw: (img, rng, glow) => {
  wood(img, 0, 12, 18, 14, C.tan); img.hLine(1, 18, 16, C.brown); img.setPixel(9, 21, C.amber);
  // The phone: beige, curly cord, a laminated card of numbers.
  img.fillRect(1, 8, 8, 4, C.skin); img.fillRect(1, 7, 8, 2, highlightOf(C.skin)); img.fillRect(3, 9, 4, 2, C.cream);
  img.setPixel(10, 10, C.skin); img.setPixel(10, 11, C.skin);
  // The lamp.
  img.fillRect(13, 6, 2, 6, C.slate);
  img.fillRect(10, 0, 8, 6, C.cream); lit(img, glow, 11, 1, 6, 4, C.butter, 200);
} };
const roomTv = { name: 'motel_tv', w: 40, h: 34, base: 10, glow: true, draw: (img, rng, glow) => {
  // A boxy old TV with rabbit ears, on a chest of drawers.
  img.fillRect(6, 4, 26, 18, C.greyDark); img.fillRect(8, 6, 18, 14, C.indigo);
  for (let i = 0; i < 5; i++) img.setPixel(22 - i, 8 + i, C.navy);
  img.fillRect(28, 8, 2, 2, C.silver); img.fillRect(28, 12, 2, 2, C.silver);
  img.vLine(14, 0, 4, C.slate); img.vLine(22, 0, 4, C.slate); img.setPixel(13, 0, C.slate); img.setPixel(23, 0, C.slate);
  lit(img, glow, 29, 18, 1, 1, C.red);
  wood(img, 0, 22, 40, 12, C.brown);
  img.hLine(1, 28, 38, shadowOf(C.brown)); img.setPixel(10, 25, C.butter); img.setPixel(30, 25, C.butter); img.setPixel(10, 31, C.butter); img.setPixel(30, 31, C.butter);
} };
const roomWindow = { name: 'motel_room_window', w: 44, h: 30, base: 0, wall: true, glow: true, draw: (img, rng, glow) => {
  img.fillRect(0, 0, 44, 28, C.cream); img.fillRect(3, 2, 38, 24, C.cyan);
  lit(img, glow, 3, 2, 38, 24, C.cyan, 40);
  img.fillRect(3, 18, 38, 8, C.slate); img.hLine(3, 18, 38, C.grey);           // the parking lot
  img.fillRect(10, 20, 10, 4, C.red); img.fillRect(11, 19, 7, 1, C.red);       // a parked car
  img.fillRect(3, 14, 38, 4, C.green);                                          // the verge
  img.vLine(22, 2, 24, C.cream);
  // Curtains, orange like the bedspread, pulled to the sides.
  img.fillRect(0, 0, 8, 28, C.amber); img.fillRect(36, 0, 8, 28, C.amber);
  for (const x of [2, 5, 38, 41]) img.vLine(x, 1, 26, shadowOf(C.amber));
  img.fillRect(0, 28, 44, 2, C.brown);
} };
const roomPainting = { name: 'motel_painting', w: 26, h: 16, base: 0, wall: true, draw: (img) => {
  img.fillRect(0, 0, 26, 16, C.amber); img.fillRect(2, 2, 22, 12, C.blush);
  img.fillRect(2, 9, 22, 5, C.sage); img.fillRect(14, 4, 6, 5, C.butter);      // a sunset over a field. Of course.
} };
const roomArmchair = { name: 'motel_armchair', w: 22, h: 24, base: 8, draw: (img) => {
  img.fillRect(2, 0, 18, 12, C.khaki); img.hLine(2, 0, 18, highlightOf(C.khaki));
  img.fillRect(0, 8, 4, 10, shadowOf(C.khaki)); img.fillRect(18, 8, 4, 10, shadowOf(C.khaki));
  img.fillRect(3, 12, 16, 6, C.khaki); img.hLine(3, 12, 16, highlightOf(C.khaki));
  img.fillRect(2, 18, 2, 6, C.brown); img.fillRect(18, 18, 2, 6, C.brown);
  img.setPixel(10, 14, C.tan); img.setPixel(11, 15, C.tan);                    // a cigarette burn
} };
// The room door from inside, closed and open (when the officer knocks).
const roomDoor = { name: 'motel_room_door', w: 24, h: 16, base: 0, wall: true, draw: (img) => {
  img.fillRect(0, 0, 24, 16, C.teal); img.fillRect(2, 0, 20, 16, highlightOf(C.teal));
  img.fillRect(18, 6, 2, 2, C.butter); img.fillRect(10, 2, 4, 2, C.slate);    // handle, spy hole
} };
const roomDoorOpen = { name: 'motel_room_door_open', w: 24, h: 16, base: 0, wall: true, draw: (img) => {
  img.fillRect(0, 0, 24, 16, C.cream); img.fillRect(0, 10, 24, 6, C.grey);     // daylight, the walkway outside
  img.fillRect(0, 0, 3, 16, C.teal);
} };

export const MOTEL_PROPS = [
  townOffice,
  desk, keyRack, vending, chairs, leaflets, poster, sideDoor, electricalSign,
  panel, junctionBox, junctionFixed, workbench, heater, shelfBoxes,
  roomBed, roomNightstand, roomTv, roomWindow, roomPainting, roomArmchair, roomDoor, roomDoorOpen,
];

// A phone screen with Repercussion on it (the receptionist's game), for the
// close-up inset: the fight, and the moment she loses. 44 x 72.
export function makePhoneGame(lost) {
  const img = new PixelImage(44, 72);
  // The phone: dark case, rounded-ish corners, a speaker slot.
  img.fillRect(1, 0, 42, 72, C.black); img.fillRect(0, 1, 44, 70, C.black);
  img.fillRect(2, 2, 40, 68, C.plumDark);
  img.fillRect(17, 3, 10, 1, C.greyDark);
  // The screen.
  const sx = 4, sy = 6, sw = 36, sh = 60;
  img.fillRect(sx, sy, sw, sh, lost ? C.black : C.plumDark);
  if (!lost) {
    // A red sky, a horned demon looming, a tiny hero with a sword.
    for (let y = 0; y < 26; y++) img.hLine(sx, sy + y, sw, y < 10 ? C.plum : y < 18 ? C.mauve : C.red);
    img.fillRect(sx, sy + 40, sw, 20, C.black);
    const demon = [[14, 12, 10, 20], [11, 16, 16, 10], [12, 10, 2, 4], [24, 10, 2, 4]];
    for (const [x, y, w, h] of demon) img.fillRect(sx + x, sy + y, w, h, C.black);
    img.setPixel(sx + 17, sy + 17, C.butter); img.setPixel(sx + 21, sy + 17, C.butter);   // its eyes
    img.fillRect(sx + 8, sy + 34, 3, 6, C.cyan); img.vLine(sx + 12, sy + 30, 6, C.cream);  // the hero
    // Health bars: hers nearly empty.
    img.fillRect(sx + 2, sy + 44, 32, 3, C.greyDark); img.fillRect(sx + 2, sy + 44, 26, 3, C.red);
    img.fillRect(sx + 2, sy + 49, 32, 3, C.greyDark); img.fillRect(sx + 2, sy + 49, 4, 3, C.green);
    text(img, 'HIT', sx + 2, sy + 53, C.cream);
  } else {
    // DEFEATED, in red, and the demon's eyes in the dark.
    img.setPixel(sx + 15, sy + 14, C.red); img.setPixel(sx + 21, sy + 14, C.red);
    text(img, 'YOU', sx + Math.round((sw - textWidth('YOU')) / 2), sy + 26, C.red);
    text(img, 'LOST', sx + Math.round((sw - textWidth('LOST')) / 2), sy + 34, C.red);
    text(img, 'RETRY?', sx + Math.round((sw - textWidth('RETRY?')) / 2), sy + 50, C.grey);
  }
  // A status bar along the top (the game writes the title beside the phone).
  img.fillRect(sx, sy, sw, 4, C.black); img.fillRect(sx + sw - 6, sy + 1, 4, 2, C.green);
  return img;
}

export const MOTEL_UI_IMAGES = {
  phone_repercussion: () => makePhoneGame(false),
  phone_repercussion_lost: () => makePhoneGame(true),
};
