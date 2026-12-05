// Close-up pictures for the ending of the prologue (milestone 10): the
// cereal box (closed and open), the train ticket, the card with the
// initials, the flashback silhouette, and the big DULLSVILLE title.
//
// Words that come from src/data/storyConfig.js (the city's name, the
// initials) are NOT drawn here: the game writes them on top, so changing
// the config changes them with no need to re-make the pictures.

import { PixelImage } from '../lib/PixelImage.mjs';
import { PALETTE as C } from '../../src/data/palette.js';
import { text, textWidth } from './street.mjs';
import { shadowOf, highlightOf } from './shading.mjs';
import { makeRandom } from './random.mjs';

// A seeded random generator with a chance() helper.
function makeRng(seed) {
  const r = makeRandom(seed);
  return { ...r, chance: (p) => r.next() < p };
}

// Text at double size (each font pixel becomes 2x2).
function bigText(img, str, x, y, colour) {
  const tmp = new PixelImage(textWidth(str) + 2, 8);
  text(tmp, str, 0, 0, colour);
  for (let py = 0; py < tmp.height; py++) for (let px = 0; px < tmp.width; px++) {
    if (tmp.isFilled(px, py)) img.fillRect(x + px * 2, y + py * 2, 2, 2, colour);
  }
  return textWidth(str) * 2;
}

// Fills a polygon (list of [x, y]) using the even-odd rule.
function fillPolygon(img, points, colour) {
  const ys = points.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    const xs = [];
    for (let i = 0; i < points.length; i++) {
      const [x1, y1] = points[i], [x2, y2] = points[(i + 1) % points.length];
      if ((y1 <= y + 0.5 && y2 > y + 0.5) || (y2 <= y + 0.5 && y1 > y + 0.5)) xs.push(x1 + ((y + 0.5 - y1) / (y2 - y1)) * (x2 - x1));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) img.fillRect(Math.round(xs[k]), y, Math.round(xs[k + 1]) - Math.round(xs[k]), 1, colour);
  }
}

// ---------------------------------------------------------------------------
// The cereal box: HONEY OATS, brown packaging, red band, a sun on the front.
// The label is stuck on at a slant (the clue in the store's CCTV footage).
// ---------------------------------------------------------------------------

const BOX = { w: 60, h: 92, side: 10, top: 8, room: 18 };   // room = space above for open flaps

function drawBoxBody(img, oy) {
  const { w, h, side, top } = BOX;
  // Right side (in shadow) and front.
  fillPolygon(img, [[w, oy + top], [w + side, oy], [w + side, oy + h], [w, oy + h + top]], shadowOf(C.brown));
  img.fillRect(0, oy + top, w, h, C.brown);
  // Side panel: the small print.
  for (let y = oy + 16; y < oy + 60; y += 3) img.hLine(w + 2, y - Math.round((y - oy - 16) * 0), 6, C.plum);
  img.fillRect(w + 2, oy + 64, 6, 10, C.cream); for (let x = w + 3; x < w + 7; x += 2) img.vLine(x, oy + 65, 8, C.black);   // barcode
  // Front: red band with the brand name.
  img.fillRect(0, oy + top, w, 16, C.red);
  img.hLine(0, oy + top, w, highlightOf(C.red));
  img.hLine(0, oy + top + 16, w, shadowOf(C.red));
  text(img, 'HONEY', Math.round((w - textWidth('HONEY')) / 2), oy + top + 4, C.butter);
  // Faint diagonal stripes on the brown, so it reads as printed card.
  for (let y = oy + top + 17; y < oy + top + h; y++) for (let x = (y % 6); x < w; x += 6) img.setPixel(x, y, highlightOf(C.brown));
  // The label: a cream oval, tilted (stuck on crooked).
  const cx = 31, cy = oy + top + 35, rx = 28, ry = 13, tilt = -0.12;
  for (let y = cy - 20; y <= cy + 20; y++) for (let x = 2; x < w - 2; x++) {
    const dx = x - cx, dy = y - cy;
    const u = dx * Math.cos(tilt) + dy * Math.sin(tilt), v = -dx * Math.sin(tilt) + dy * Math.cos(tilt);
    const d = (u / rx) ** 2 + (v / ry) ** 2;
    if (d <= 1) img.setPixel(x, y, d > 0.82 ? C.amber : C.cream);
  }
  bigText(img, 'OATS', cx - textWidth('OATS') + 2, cy - 6, C.brown);
  text(img, 'whole grain', cx - Math.round(textWidth('whole grain') / 2), oy + top + 52, C.butter);
  // The sun, smiling, bottom left.
  const sx = 14, sy = oy + top + 71;
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2;
    for (let r = 8; r < 11; r++) img.setPixel(Math.round(sx + Math.cos(ang) * r), Math.round(sy + Math.sin(ang) * r), C.amber);
  }
  for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (x * x + y * y <= 38) img.setPixel(sx + x, sy + y, x + y < -4 ? C.cream : C.butter);
  img.setPixel(sx - 2, sy - 1, C.black); img.setPixel(sx + 2, sy - 1, C.black);
  img.hLine(sx - 2, sy + 2, 5, C.brown); img.setPixel(sx - 3, sy + 1, C.brown); img.setPixel(sx + 3, sy + 1, C.brown);
  // A bowl of cereal, bottom right.
  const bx = 33, by = oy + top + 69;
  fillPolygon(img, [[bx, by], [bx + 22, by], [bx + 18, by + 9], [bx + 4, by + 9]], C.cream);
  img.hLine(bx + 2, by + 3, 18, C.cyan);
  const rng = makeRng(4);
  for (let k = 0; k < 14; k++) { const x = bx + 2 + rng.int(0, 17), y = by - 1 - rng.int(0, 3); img.setPixel(x, y, C.tan); img.setPixel(x + 1, y, C.amber); }
  img.hLine(bx + 1, by + 1, 20, C.silver);
  text(img, '12 OZ', w - 4 - textWidth('12 OZ'), oy + top + h - 10, C.tan);
  img.vLine(w - 1, oy + top, h, shadowOf(C.brown));   // front edge in shade
}

export function makeBoxClosed() {
  const img = new PixelImage(BOX.w + BOX.side + 2, BOX.h + BOX.top + BOX.room + 2);
  const oy = BOX.room;
  drawBoxBody(img, oy);
  // Top: flaps shut, a seam down the middle, a strip of glue.
  fillPolygon(img, [[0, oy + BOX.top], [BOX.side, oy], [BOX.w + BOX.side, oy], [BOX.w, oy + BOX.top]], C.tan);
  for (let i = 0; i <= BOX.top; i++) img.setPixel(Math.round(BOX.w / 2 + BOX.side - i * (BOX.side / BOX.top)), oy + i, C.brown);
  img.hLine(BOX.side + 2, oy + 1, BOX.w - 6, C.amber);
  img.outline(0, 0, img.width, img.height, C.black);
  return img;
}

export function makeBoxOpen() {
  const img = new PixelImage(BOX.w + BOX.side + 2, BOX.h + BOX.top + BOX.room + 2);
  const oy = BOX.room;
  // Back flap, leaning back.
  fillPolygon(img, [[BOX.side, oy], [BOX.w + BOX.side, oy], [BOX.w + BOX.side + 2, oy - 12], [BOX.side + 4, oy - 12]], shadowOf(C.tan));
  drawBoxBody(img, oy);
  // Inside: dark, with the edge of something cream sticking up.
  fillPolygon(img, [[0, oy + BOX.top], [BOX.side, oy], [BOX.w + BOX.side, oy], [BOX.w, oy + BOX.top]], C.black);
  img.fillRect(24, oy - 2, 18, 7, C.cream); img.hLine(24, oy - 2, 18, C.red); img.vLine(41, oy - 2, 7, C.silver);
  // The front flap, torn off; the side flap sticking out.
  for (let x = 0; x < BOX.w; x += 3) img.setPixel(x + 1, oy + BOX.top, C.tan);
  fillPolygon(img, [[BOX.w, oy + BOX.top], [BOX.w + BOX.side, oy], [BOX.w + BOX.side + 1, oy - 9], [BOX.w + 2, oy - 2]], C.amber);
  img.outline(0, 0, img.width, img.height, C.black);
  return img;
}

// ---------------------------------------------------------------------------
// The train ticket. FROM (the city) is written by the game.
// ---------------------------------------------------------------------------

export const TICKET = { w: 180, h: 78, stub: 38, fromX: 46, fromY: 34 };

export function makeTicket() {
  const { w, h, stub } = TICKET;
  const img = new PixelImage(w, h);
  const rng = makeRng(17);
  img.fillRect(0, 0, w, h, C.cream);
  // Old paper: fibres and faint yellowing at the edges.
  for (let i = 0; i < 260; i++) img.setPixel(rng.int(0, w - 1), rng.int(0, h - 1), rng.chance(0.7) ? C.blush : C.silver);
  for (let x = 0; x < w; x++) { if (rng.chance(0.5)) img.setPixel(x, 0, C.blush); if (rng.chance(0.5)) img.setPixel(x, h - 1, C.blush); }
  // Clipped corners.
  for (const [x, y] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]]) img.setPixel(x, y, 0, 0);
  // Perforation between the stub and the ticket.
  for (let y = 1; y < h - 1; y += 3) img.setPixel(stub, y, 0, 0);
  for (let y = 0; y < h; y += 3) img.setPixel(stub + 1, y, C.silver);

  // Header band.
  img.fillRect(stub + 2, 3, w - stub - 5, 13, C.red);
  img.hLine(stub + 2, 3, w - stub - 5, highlightOf(C.red));
  text(img, 'REGIONAL RAIL', stub + 6, 6, C.cream);
  text(img, 'No 0417', w - 6 - textWidth('No 0417'), 6, C.butter);
  text(img, 'ADMIT ONE', stub + 6, 19, C.grey);
  text(img, '2ND CLASS', w - 6 - textWidth('2ND CLASS'), 19, C.grey);
  img.hLine(stub + 6, 28, w - stub - 12, C.silver);

  // FROM ... (the city, written by the game) -> TO DULLSVILLE.
  text(img, 'FROM', TICKET.fromX, TICKET.fromY - 3, C.grey);
  text(img, 'TO', 116, TICKET.fromY - 3, C.grey);
  // A little train between them.
  const tx = 98, ty = 42;
  img.fillRect(tx, ty, 12, 5, C.slate); img.fillRect(tx + 8, ty - 3, 4, 3, C.slate); img.fillRect(tx + 1, ty - 2, 2, 2, C.slate);
  img.setPixel(tx + 3, ty + 1, C.butter); img.setPixel(tx + 6, ty + 1, C.butter);
  img.setPixel(tx + 2, ty + 5, C.black); img.setPixel(tx + 9, ty + 5, C.black);
  img.hLine(tx - 3, ty + 6, 18, C.grey);
  text(img, 'DULLSVILLE', 116, TICKET.fromY + 5, C.black);
  img.hLine(116, TICKET.fromY + 13, textWidth('DULLSVILLE'), C.red);

  // Bottom row: ONE WAY (boxed), departure, and the small print.
  img.strokeRect(stub + 6, 54, textWidth('ONE WAY') + 6, 11, C.red);
  text(img, 'ONE WAY', stub + 9, 56, C.red);
  text(img, 'DEP 06:10', stub + 52, 56, C.slate);
  text(img, 'PLAT 1', w - 6 - textWidth('PLAT 1'), 56, C.slate);
  text(img, 'valid for one journey only', stub + 6, 66, C.silver);

  // A faded purple station stamp, half missed.
  const sx = 156, sy = 62;
  for (let a = 0; a < 64; a++) {
    const ang = (a / 64) * Math.PI * 2;
    if (rng.chance(0.25)) continue;
    img.setPixel(Math.round(sx + Math.cos(ang) * 12), Math.round(sy + Math.sin(ang) * 8), C.mauve);
  }

  // The stub: coach and seat, a punched hole.
  img.fillRect(2, 3, stub - 4, 13, C.red);
  text(img, 'RR', 5, 6, C.cream);
  text(img, 'COACH', 4, 21, C.grey);
  bigText(img, 'B', 6, 30, C.slate);
  text(img, 'SEAT', 4, 48, C.grey);
  text(img, '14', 6, 57, C.slate);
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x * x + y * y <= 4) img.setPixel(29 + x, 66 + y, 0, 0);   // punched
  return img;
}

// ---------------------------------------------------------------------------
// The card the initials are written on (the game writes them).
// ---------------------------------------------------------------------------

export const CARD = { w: 100, h: 62 };

export function makeCard() {
  const { w, h } = CARD;
  const img = new PixelImage(w, h);
  const rng = makeRng(29);
  img.fillRect(0, 0, w, h, C.cream);
  img.hLine(0, 8, w, C.blush);                    // red top rule
  for (let y = 16; y < h - 3; y += 8) img.hLine(2, y, w - 4, C.mint);
  for (let i = 0; i < 90; i++) img.setPixel(rng.int(0, w - 1), rng.int(0, h - 1), C.silver);
  // Bent corner, and a coffee ring someone left on it.
  img.setPixel(w - 1, 0, 0, 0); img.setPixel(w - 2, 0, 0, 0); img.setPixel(w - 1, 1, 0, 0);
  img.setPixel(w - 3, 0, C.silver); img.setPixel(w - 2, 1, C.silver); img.setPixel(w - 1, 2, C.silver);
  for (let a = 0; a < 80; a++) {
    const ang = (a / 80) * Math.PI * 2;
    if (rng.chance(0.3)) continue;
    img.setPixel(Math.round(78 + Math.cos(ang) * 11), Math.round(44 + Math.sin(ang) * 10), C.blush);
  }
  img.strokeRect(0, 0, w, h, C.silver);
  return img;
}

// ---------------------------------------------------------------------------
// The flashback: a figure, back-lit, too bright to see clearly.
// ---------------------------------------------------------------------------

export function makeSilhouette() {
  const img = new PixelImage(30, 64);
  const fill = (x, y, w, h) => img.fillRect(x, y, w, h, C.black);
  // Head (turned, looking back over the shoulder) and hair.
  for (let y = -5; y <= 5; y++) for (let x = -4; x <= 4; x++) if (x * x / 16 + y * y / 25 <= 1) img.setPixel(15 + x, 7 + y, C.black);
  img.setPixel(12, 2, C.black); img.setPixel(18, 2, C.black); img.setPixel(19, 4, C.black);   // messy hair
  fill(13, 12, 5, 3);                                      // neck
  // Coat: shoulders, then wider at the hem, collar up.
  for (let y = 14; y < 44; y++) {
    const half = y < 18 ? 6 + (y - 14) * 1.2 : 10 + (y - 18) * 0.12;
    fill(Math.round(15 - half), y, Math.round(half * 2), 1);
  }
  fill(11, 13, 3, 3); fill(17, 13, 3, 3);
  // Legs and shoes.
  fill(10, 44, 4, 17); fill(17, 44, 4, 17);
  fill(9, 60, 6, 2); fill(16, 60, 6, 2);
  // A rim of light along one side, from behind.
  for (let y = 0; y < 62; y++) {
    for (let x = 29; x >= 0; x--) if (img.isFilled(x, y)) { img.setPixel(x, y, C.dusk); break; }
  }
  return img;
}

// ---------------------------------------------------------------------------
// The title: big chunky DULLSVILLE letters, warm like a streetlight, with depth.
// ---------------------------------------------------------------------------

const LETTERS = {
  D: ['######.', '##..###', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##..###', '######.'],
  U: ['##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '###.###', '.#####.'],
  L: ['##.....', '##.....', '##.....', '##.....', '##.....', '##.....', '##.....', '##.....', '##.....', '##.....', '#######'],
  S: ['.#####.', '##...##', '##.....', '##.....', '.#####.', '.....##', '.....##', '.....##', '##...##', '##...##', '.#####.'],
  V: ['##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '.##.##.', '.##.##.', '.##.##.', '..###..', '...#...'],
  I: ['######', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..', '######'],
  E: ['#######', '##.....', '##.....', '##.....', '######.', '##.....', '##.....', '##.....', '##.....', '##.....', '#######'],
};

export function makeTitleLogo(word = 'DULLSVILLE') {
  const GAP = 2, DEPTH_PX = 2;
  const width = [...word].reduce((sum, ch) => sum + LETTERS[ch][0].length + GAP, -GAP);
  const img = new PixelImage(width + DEPTH_PX + 2, 11 + DEPTH_PX + 2);
  const face = new PixelImage(img.width, img.height);
  let x0 = 1;
  for (const ch of word) {
    LETTERS[ch].forEach((row, y) => [...row].forEach((cell, x) => {
      if (cell !== '#') return;
      const colour = y < 3 ? C.butter : y < 8 ? C.amber : C.tan;
      face.setPixel(x0 + x, 1 + y, colour);
    }));
    x0 += LETTERS[ch][0].length + GAP;
  }
  // Depth: the letters' sides, going down and right.
  for (let d = DEPTH_PX; d >= 1; d--) {
    for (let y = 0; y < face.height; y++) for (let x = 0; x < face.width; x++) {
      if (face.isFilled(x, y)) img.setPixel(x + d, y + d, d === 1 ? C.brown : C.plumDark);
    }
  }
  img.blit(face, 0, 0, face.width, face.height, 0, 0);
  // A glint on the top-left of each stroke.
  for (let y = 0; y < face.height; y++) for (let x = 0; x < face.width; x++) {
    if (face.isFilled(x, y) && !face.isFilled(x - 1, y) && !face.isFilled(x, y - 1)) img.setPixel(x, y, C.cream);
  }
  img.outline(0, 0, img.width, img.height, C.black);
  return img;
}

export const CLOSEUP_IMAGES = {
  closeup_box: makeBoxClosed,
  closeup_box_open: makeBoxOpen,
  ticket: makeTicket,
  initials_card: makeCard,
  flash_silhouette: makeSilhouette,
  title_logo: () => makeTitleLogo(),
};
