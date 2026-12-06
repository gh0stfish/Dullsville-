// Dialogue portraits, 48x48 (brief section 4), one PNG per character + expression:
//   assets/portraits/<speaker>_<expression>.png   e.g. protagonist_thinking.png
//
// Each portrait is painted from a few shapes (head, hair, shoulders) and an
// EXPRESSION made of brows, eyes and mouth, so new expressions are cheap.

import { PixelImage } from '../lib/PixelImage.mjs';
import { PALETTE as C } from '../../src/data/palette.js';
import { shadowOf, highlightOf } from './shading.mjs';

const SIZE = 48;
const CX = 23.5;          // centre line of the face
const HEAD_Y = 21;        // centre of the head
const HEAD_RX = 10;
const HEAD_RY = 12.5;
const OUTLINE = C.black;

// Half-width of the head at row y (narrower towards the chin), or 0 outside it.
function headHalfWidth(y) {
  const t = (y - HEAD_Y) / HEAD_RY;
  if (Math.abs(t) > 1) return 0;
  let half = HEAD_RX * Math.sqrt(1 - t * t);
  if (y > HEAD_Y + 5) half = Math.min(half, HEAD_RX - (y - HEAD_Y - 5) * 0.45);   // jaw
  return half;
}
const inHead = (x, y) => Math.abs(x + 0.5 - CX - 0.5) <= headHalfWidth(y);

function drawShoulders(img, look) {
  for (let y = 37; y < SIZE; y++) {
    const half = Math.min(23, 12 + (y - 37) * 1.3);
    for (let x = Math.ceil(CX - half); x <= Math.floor(CX + half); x++) {
      const right = x > CX + half * 0.55;
      img.setPixel(x, y, right ? shadowOf(look.top) : look.top);
    }
  }
  // Collar points either side of the neck.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) img.setPixel(Math.round(CX + side * (4 + i * 0.5)), 37 + i, highlightOf(look.top));
  }
  if (look.tie) {
    img.fillRect(22, 38, 4, 2, look.tie);
    img.fillRect(23, 40, 2, 8, look.tie); img.vLine(24, 40, 8, shadowOf(look.tie));
  }
  if (look.apron) {
    img.fillRect(16, 42, 16, 6, look.apron);                    // apron bib
    img.fillRect(12, 38, 3, 10, look.apron); img.fillRect(33, 38, 3, 10, look.apron); // straps
    img.hLine(16, 42, 16, highlightOf(look.apron));
    img.fillRect(18, 44, 5, 2, C.cream);                        // name tag
  }
}

function drawNeckAndHead(img, look) {
  const skinShadow = shadowOf(look.skin);
  img.fillRect(20, 31, 8, 8, skinShadow);                       // neck, in shadow under the chin
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    if (!inHead(x, y)) continue;
    const shaded = x > CX + headHalfWidth(y) * 0.5 || y > HEAD_Y + 10;
    img.setPixel(x, y, shaded ? skinShadow : look.skin);
  }
  // Ears.
  img.fillRect(13, 20, 2, 5, look.skin); img.setPixel(14, 22, skinShadow);
  img.fillRect(33, 20, 2, 5, skinShadow);
  // Nose: a shadow down the right side and under the tip.
  img.vLine(25, 23, 3, skinShadow); img.hLine(23, 26, 3, skinShadow);
}

function drawHair(img, look) {
  const hair = look.hair, dark = shadowOf(hair), light = look.hairHighlight ?? highlightOf(hair);
  const fill = (x, y, colour = hair) => img.setPixel(x, y, colour);
  // Top of the head: the head shape made one pixel bigger.
  for (let y = 8; y <= 15; y++) for (let x = 12; x <= 35; x++) {
    const half = headHalfWidth(Math.max(y, 11)) + 1.5;   // flat-ish top, a neat haircut
    if (Math.abs(x + 0.5 - CX - 0.5) <= half && y < 15) fill(x, y, x > CX + 5 ? dark : hair);
  }
  // Fringe: a jagged edge over the forehead.
  for (let x = 15; x <= 32; x++) if (x % 3 !== 0) fill(x, 15, x > CX + 5 ? dark : hair);
  if (look.parting) { for (let x = 19; x <= 31; x++) fill(x, 16, hair); img.vLine(19, 8, 7, dark); }
  // Sides of the head.
  const sideBottom = look.longHair ? 33 : 21;
  for (let y = 15; y <= sideBottom; y++) {
    fill(13, y); fill(14, y); fill(33, y, dark); fill(34, y, dark);
    if (look.longHair && y > 21) { fill(12, y); fill(35, y, dark); }
  }
  // A shine on the top, or grey hair coming in at the temples.
  for (let x = 18; x <= 22; x++) fill(x, 9, light);
  if (look.greyTemples) { for (let y = 16; y <= 21; y++) { fill(13, y, C.silver); fill(34, y, C.grey); } fill(16, 10, C.silver); fill(26, 9, C.silver); }
}

// --- Expressions -----------------------------------------------------------

function drawBrows(img, look, style) {
  const c = shadowOf(look.hair);
  const L = [17, 18, 19, 20], R = [27, 28, 29, 30];
  if (style === 'flat') { L.forEach((x) => img.setPixel(x, 19, c)); R.forEach((x) => img.setPixel(x, 19, c)); }
  if (style === 'raised') { L.forEach((x, i) => img.setPixel(x, i === 0 || i === 3 ? 18 : 17, c)); R.forEach((x, i) => img.setPixel(x, i === 0 || i === 3 ? 18 : 17, c)); }
  if (style === 'worried') { L.forEach((x, i) => img.setPixel(x, 19 - Math.floor(i / 2), c)); R.forEach((x, i) => img.setPixel(x, 18 + Math.floor(i / 2), c)); }
  if (style === 'raisedLeft') { L.forEach((x, i) => img.setPixel(x, 17 + (i > 1 ? 0 : 1), c)); R.forEach((x) => img.setPixel(x, 20, c)); }
  if (style === 'frown') { L.forEach((x, i) => img.setPixel(x, 18 + Math.floor(i / 2), c)); R.forEach((x, i) => img.setPixel(x, 19 - Math.floor(i / 2), c)); }
}

function drawEyes(img, look, style) {
  const skinShadow = shadowOf(look.skin);
  // In the shadow of a cap's peak: a dark band, no eyes at all.
  if (style === 'hidden') { img.fillRect(15, 16, 18, 9, shadowOf(skinShadow)); img.hLine(15, 25, 18, skinShadow); return; }
  for (const left of [18, 27]) {
    if (style === 'wide') {
      img.fillRect(left, 21, 3, 3, C.cream); img.setPixel(left + 1, 22, C.black);
    } else {
      img.fillRect(left, 22, 3, 2, C.cream);
      const pupil = style === 'side' || style === 'sideTired' ? left + 2 : left + 1;
      img.vLine(pupil, 22, 2, C.black);
      if (style === 'tired' || style === 'sideTired') img.hLine(left, 21, 3, skinShadow);  // heavy eyelids
    }
    if (look.eyeBags) img.hLine(left, 25, 3, skinShadow);
  }
}

function drawMouth(img, look, style) {
  const lip = shadowOf(shadowOf(look.skin));
  if (style === 'flat') img.hLine(22, 29, 4, lip);
  if (style === 'hmm') { img.hLine(24, 29, 3, lip); img.setPixel(27, 28, lip); }
  if (style === 'open') { img.fillRect(22, 28, 4, 3, C.plumDark); img.hLine(22, 28, 4, lip); }
  if (style === 'frown') { img.hLine(22, 29, 4, lip); img.setPixel(21, 30, lip); img.setPixel(26, 30, lip); }
  if (style === 'grin') { img.fillRect(21, 28, 6, 2, C.cream); img.hLine(21, 30, 6, lip); img.setPixel(20, 28, lip); img.setPixel(27, 28, lip); }
  if (style === 'wavy') { img.setPixel(22, 29, lip); img.setPixel(23, 28, lip); img.setPixel(24, 29, lip); img.setPixel(25, 28, lip); }
  if (style === 'smile') { img.hLine(22, 29, 4, lip); img.setPixel(21, 28, lip); img.setPixel(26, 28, lip); }
}

// A peaked police cap over the hair.
function drawCap(img, look) {
  const cap = look.cap, dark = shadowOf(cap);
  for (let y = 6; y <= 14; y++) for (let x = 12; x <= 35; x++) {
    const half = headHalfWidth(Math.max(y, 11)) + 2;
    if (Math.abs(x + 0.5 - CX - 0.5) <= half) img.setPixel(x, y, x > CX + 6 ? dark : cap);
  }
  img.hLine(12, 14, 24, C.black);                       // the band
  for (let x = 13; x <= 34; x++) img.setPixel(x, 15, dark);   // the peak
  if (!look.plainCap) img.fillRect(22, 9, 3, 3, C.butter);   // the badge on the front (police caps only)
}

function drawStubble(img, look) {
  const dot = shadowOf(look.skin);
  for (const [x, y] of [[18, 30], [20, 31], [27, 30], [29, 29], [23, 32], [25, 31], [19, 28], [28, 32]]) img.setPixel(x, y, dot);
}

// A hand raised to the chin, for the "thinking" pose.
function drawHand(img, look) {
  const skin = look.skin, shade = shadowOf(look.skin);
  const fist = [[26, 33, 8, 6]];
  for (const [x, y, w, h] of fist) { img.fillRect(x - 1, y - 1, w + 2, h + 2, OUTLINE); img.fillRect(x, y, w, h, skin); }
  img.hLine(27, 35, 6, shade); img.hLine(27, 37, 6, shade);
  img.fillRect(30, 28, 3, 6, OUTLINE); img.fillRect(31, 28, 1, 5, skin);   // finger along the jaw
  img.fillRect(25, 39, 9, 9, look.top); img.vLine(33, 39, 9, shadowOf(look.top));  // sleeve
}

const EXPRESSIONS = {
  neutral:  { brows: 'flat', eyes: 'tired', mouth: 'flat' },
  thinking: { brows: 'raisedLeft', eyes: 'side', mouth: 'hmm', hand: true },
  shocked:  { brows: 'raised', eyes: 'wide', mouth: 'open' },
  annoyed:  { brows: 'frown', eyes: 'normal', mouth: 'frown' },
  friendly: { brows: 'flat', eyes: 'normal', mouth: 'smile' },
  // Chapter 1, sequence 2.
  confused: { brows: 'worried', eyes: 'normal', mouth: 'wavy' },
  excited:  { brows: 'raised', eyes: 'wide', mouth: 'grin' },
  bored:    { brows: 'flat', eyes: 'sideTired', mouth: 'flat' },   // eyes on her phone
  // Chapter 1, sequence 3.
  shadowed: { brows: 'none', eyes: 'hidden', mouth: 'flat' },     // a cap pulled low: no eyes to read
};

const LOOKS = {
  protagonist: { skin: C.skin, hair: C.slate, greyTemples: true, top: C.cream, apron: C.teal, eyeBags: true },
  // Chapter 1: the same face, in his navy coat instead of the store apron.
  protagonist_coat: { skin: C.skin, hair: C.slate, greyTemples: true, top: C.navy, eyeBags: true },
  manager: { skin: C.amber, hair: C.brown, parting: true, top: C.butter, tie: C.red },
  customer: { skin: C.skin, hair: C.amber, longHair: true, top: C.mauve },
  // Chapter 1, sequence 2: the motel receptionist and the town's police officer.
  receptionist: { skin: C.skin, hair: C.orchid, longHair: true, top: C.red },
  officer: { skin: C.amber, hair: C.brown, top: C.blue, tie: C.navy, cap: C.navy },
  // Chapter 1, sequence 3: the desk sergeant, and the man outside the station.
  sergeant: { skin: C.tan, hair: C.silver, top: C.blue, tie: C.navy, stubble: true },
  anon_man: { skin: C.skin, hair: C.black, top: C.moss, cap: C.greyDark, plainCap: true, stubble: true },
};

// Which expressions each character needs (brief: protagonist needs at least 3).
export const PORTRAITS = {
  protagonist: ['neutral', 'thinking', 'shocked'],
  protagonist_coat: ['neutral', 'thinking', 'shocked', 'confused'],
  manager: ['neutral', 'annoyed'],
  customer: ['friendly'],
  receptionist: ['bored', 'annoyed', 'shocked', 'friendly'],
  officer: ['neutral', 'excited'],
  sergeant: ['neutral', 'annoyed'],
  anon_man: ['shadowed'],
};

export function makePortrait(speaker, expressionName) {
  const look = LOOKS[speaker];
  const expression = EXPRESSIONS[expressionName];
  const img = new PixelImage(SIZE, SIZE);
  drawShoulders(img, look);
  drawNeckAndHead(img, look);
  drawHair(img, look);
  if (look.cap) drawCap(img, look);
  drawBrows(img, look, expression.brows);
  drawEyes(img, look, look.eyeBags && expression.eyes === 'normal' ? 'tired' : expression.eyes);
  drawMouth(img, look, expression.mouth);
  if (look.stubble) drawStubble(img, look);
  img.outline(0, 0, SIZE, SIZE, OUTLINE);
  if (expression.hand) drawHand(img, look);
  return img;
}
