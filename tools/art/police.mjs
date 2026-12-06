// Chapter 1, sequence 3: the police station (inside the sheriff's office on
// Elm Street), and the stranger's car. The map is in policeMap.mjs.
//
// A small-town station: a front counter, a couple of desks, filing cabinets,
// a notice board. Same tired browns and greys as the rest of the town.

import { PALETTE as C } from '../../src/data/palette.js';
import { shadowOf, highlightOf } from './shading.mjs';
import { lit, text, textWidth } from './street.mjs';

function wood(img, x, y, w, h, colour = C.tan) {
  img.fillRect(x, y, w, h, colour);
  img.hLine(x, y, w, highlightOf(colour));
  for (let gy = y + 2; gy < y + h - 1; gy += 3) img.hLine(x + ((gy * 7) % 5), gy, Math.max(1, w - 6), shadowOf(colour));
}
function metal(img, x, y, w, h, colour = C.silver) {
  img.fillRect(x, y, w, h, colour);
  img.strokeRect(x, y, w, h, shadowOf(colour));
  img.hLine(x + 1, y + 1, w - 2, highlightOf(colour));
}
const centred = (img, str, cx, y, colour) => text(img, str, Math.round(cx - textWidth(str) / 2), y, colour);

// The front counter: the desk sergeant stands behind it.
const counter = { name: 'police_counter', w: 84, h: 30, base: 12, glow: true, draw: (img, rng, glow) => {
  // On top: a computer (facing him), a bell, a tray of forms, a phone.
  img.fillRect(54, 0, 18, 12, C.slate); img.fillRect(55, 1, 16, 9, C.greyDark);
  img.fillRect(61, 12, 4, 2, C.slate);
  lit(img, glow, 56, 2, 3, 1, C.cyan, 90);
  img.fillRect(10, 9, 6, 4, C.amber); img.fillRect(12, 7, 2, 2, C.amber); img.hLine(10, 9, 6, C.butter);   // the bell
  img.fillRect(22, 9, 14, 4, C.greyDark); img.fillRect(23, 8, 12, 2, C.cream); img.hLine(24, 8, 8, C.silver); // forms
  img.fillRect(40, 9, 8, 4, C.black); img.fillRect(41, 8, 6, 1, C.black);   // the phone
  // The counter: dark wood top, panelled front, a brass nameplate.
  wood(img, 0, 13, 84, 4, C.brown);
  img.fillRect(0, 17, 84, 13, shadowOf(C.brown));
  for (let x = 3; x < 82; x += 13) img.strokeRect(x, 19, 10, 8, C.brown);
  img.fillRect(32, 20, 20, 5, C.amber); img.hLine(32, 20, 20, C.butter);
  img.hLine(0, 29, 84, C.black);
} };

// An officer's desk: papers, a mug, a desk lamp.
const desk = { name: 'police_desk', w: 44, h: 26, base: 10, draw: (img) => {
  img.fillRect(30, 0, 2, 8, C.greyDark); img.fillRect(26, 0, 8, 3, C.green);   // the lamp
  img.fillRect(4, 6, 12, 5, C.cream); img.fillRect(6, 5, 12, 5, highlightOf(C.cream)); img.hLine(8, 7, 7, C.silver);   // papers
  img.fillRect(20, 6, 4, 5, C.red); img.setPixel(24, 8, C.red);   // a mug
  wood(img, 0, 11, 44, 4, C.tan);
  img.fillRect(1, 15, 42, 9, shadowOf(C.tan));
  img.fillRect(3, 17, 12, 6, C.tan); img.hLine(7, 19, 4, C.brown);   // a drawer
  img.fillRect(1, 24, 3, 2, C.brown); img.fillRect(40, 24, 3, 2, C.brown);
} };

// A grey filing cabinet, four drawers.
const cabinet = { name: 'police_cabinet', w: 18, h: 36, base: 10, draw: (img) => {
  metal(img, 0, 0, 18, 36, C.grey);
  for (let y = 2; y < 34; y += 8) { img.strokeRect(2, y, 14, 7, shadowOf(C.grey)); img.fillRect(7, y + 3, 4, 1, C.slate); img.fillRect(6, y + 1, 6, 1, C.cream); }
} };

// The notice board on the back wall: notices, pinned (nothing readable).
const board = { name: 'police_board', w: 38, h: 24, base: 0, wall: true, draw: (img, rng) => {
  wood(img, 0, 0, 38, 24, C.brown);
  img.fillRect(2, 2, 34, 20, C.tan);
  for (let i = 0; i < 40; i++) img.setPixel(rng.int(2, 35), rng.int(2, 21), shadowOf(C.tan));
  const notes = [[4, 4, 8, 10, C.cream], [14, 3, 9, 7, C.butter], [25, 5, 9, 11, C.cream], [14, 12, 8, 8, C.blush], [5, 15, 7, 5, C.mint]];
  for (const [x, y, w, h, colour] of notes) {
    img.fillRect(x, y, w, h, colour);
    for (let ly = y + 2; ly < y + h - 1; ly += 2) img.hLine(x + 1, ly, w - 3, C.silver);
    img.setPixel(x + Math.floor(w / 2), y, C.red);   // the pin
  }
} };

// The sign over the counter.
const sign = { name: 'police_sign', w: 70, h: 11, base: 0, wall: true, draw: (img) => {
  img.fillRect(0, 0, 70, 11, C.navy); img.strokeRect(0, 0, 70, 11, C.black);
  img.hLine(1, 1, 68, C.blue);
  centred(img, 'POLICE', 35, 3, C.butter);
} };

// The stranger's car (sequence 3), seen from behind: it is parked on Main
// Street facing north and drives away up the road. Dark, anonymous.
const carRear = { name: 'car_dark_rear', w: 26, h: 24, base: 0, glow: true, draw: (img, rng, glow) => {
  const body = C.plumDark;
  img.fillRect(5, 1, 16, 8, shadowOf(body)); img.hLine(5, 1, 16, C.slate);     // roof
  img.fillRect(6, 3, 14, 5, C.indigo); img.setPixel(8, 4, C.navy);              // rear window
  img.fillRect(1, 9, 24, 10, body); img.hLine(1, 9, 24, C.slate);               // the boot and bumper
  img.fillRect(0, 12, 26, 4, body);
  lit(img, glow, 1, 12, 3, 2, C.red); lit(img, glow, 22, 12, 3, 2, C.red);      // tail lights
  img.fillRect(9, 14, 8, 3, C.greyDark); img.hLine(10, 15, 6, C.silver);        // number plate (blank)
  img.hLine(1, 18, 24, C.black);
  img.fillRect(2, 19, 5, 5, C.black); img.fillRect(19, 19, 5, 5, C.black);      // wheels
} };

export const POLICE_PROPS = [counter, desk, cabinet, board, sign, carRear];
