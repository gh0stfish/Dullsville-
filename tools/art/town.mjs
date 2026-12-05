// Dullsville: the small town at the end of the line. Buildings, trees,
// the station, the water tower, the train... seen from above at an angle
// (roof at the top of each picture, front wall below it), like the rest of
// the game. The map itself is in townMap.mjs.
//
// Most buildings come from one generator, building(), with different roofs,
// walls, windows, awnings and signs, so the town has lots of variety from a
// little code. The landmarks (station, clock tower, church...) are drawn by hand.

import { PALETTE as C } from '../../src/data/palette.js';
import { text, textWidth } from './street.mjs';
import { shadowOf, highlightOf } from './shading.mjs';

// ---------------------------------------------------------------------------
// Drawing helpers
// ---------------------------------------------------------------------------

const ellipse = (img, cx, cy, rx, ry, colour) => {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) img.setPixel(x, y, colour);
    }
  }
};

function triangle(img, x0, y0, x1, y1, apexX, apexY, colour) {
  // A triangle with a flat bottom from (x0,y0) to (x1,y1) and its tip at (apexX, apexY).
  const height = y0 - apexY;
  for (let i = 0; i <= height; i++) {
    const t = i / height;
    const left = Math.round(apexX + (x0 - apexX) * t);
    const right = Math.round(apexX + (x1 - apexX) * t);
    img.hLine(left, apexY + i, right - left + 1, colour);
  }
}

// A wall surface with its material.
function wall(img, x, y, w, h, colour, material, rng) {
  img.fillRect(x, y, w, h, colour);
  const dark = shadowOf(colour);
  if (material === 'brick') {
    for (let row = 0; row * 3 < h; row++) {
      const top = y + row * 3;
      img.hLine(x, top + 2, w, dark);
      for (let bx = x + (row % 2 ? 3 : 0); bx < x + w; bx += 6) img.setPixel(bx, top, dark), img.setPixel(bx, top + 1, dark);
    }
  } else if (material === 'siding') {
    for (let sy = y + 2; sy < y + h; sy += 3) img.hLine(x, sy, w, dark);
  } else if (material === 'stone') {
    for (let row = 0; row * 5 < h; row++) {
      const top = y + row * 5;
      img.hLine(x, top + 4, w, dark);
      for (let bx = x + (row % 2 ? 5 : 0); bx < x + w; bx += 10) img.vLine(bx, top, Math.min(4, y + h - top), dark);
    }
  } else {
    for (let i = 0; i < (w * h) / 30; i++) img.setPixel(x + rng.int(0, w - 1), y + rng.int(0, h - 1), dark);
  }
}

// A roof seen from above and a little in front.
//   shingle: rows of tiles;  flat: a parapet round grey tar;  gable: ridge down the middle
function roof(img, x, y, w, h, colour, style, rng) {
  const dark = shadowOf(colour), light = highlightOf(colour);
  if (style === 'flat') {
    img.fillRect(x, y, w, h, C.greyDark);
    for (let i = 0; i < (w * h) / 18; i++) img.setPixel(x + rng.int(2, w - 3), y + rng.int(2, h - 3), C.slate);
    img.strokeRect(x, y, w, h, colour); img.strokeRect(x + 1, y + 1, w - 2, h - 2, light);
    img.hLine(x, y + h - 1, w, dark);
    // Vents and an air-conditioning box.
    if (w > 30) { img.fillRect(x + 6, y + 4, 8, 5, C.silver); img.hLine(x + 6, y + 8, 8, C.grey); img.fillRect(x + w - 12, y + 5, 4, 3, C.silver); }
    return;
  }
  img.fillRect(x, y, w, h, colour);
  if (style === 'gable') {
    // Two slopes meeting at a ridge in the middle; the right one in shade.
    img.fillRect(x + Math.floor(w / 2), y, Math.ceil(w / 2), h, dark);
    for (let ry = y + 2; ry < y + h; ry += 3) { img.hLine(x, ry, Math.floor(w / 2), dark); img.hLine(x + Math.floor(w / 2), ry, Math.ceil(w / 2), shadowOf(dark)); }
    img.vLine(x + Math.floor(w / 2) - 1, y, h, light);
  } else {
    for (let ry = y + 3; ry < y + h; ry += 3) {
      img.hLine(x, ry, w, dark);
      for (let tx = x + ((ry / 3) % 2 ? 2 : 0); tx < x + w; tx += 4) img.setPixel(tx, ry - 1, dark);
    }
    img.hLine(x, y, w, light); img.hLine(x, y + 1, w, light);
  }
  img.hLine(x, y + h - 1, w, shadowOf(dark));   // the eave
}

function windowPane(img, x, y, w, h, { frame = C.cream, glass = C.navy, curtain = null, arch = false } = {}) {
  img.fillRect(x - 1, y - 1, w + 2, h + 2, frame);
  img.fillRect(x, y, w, h, glass);
  if (arch) { img.setPixel(x - 1, y - 1, 0, 0); img.setPixel(x + w, y - 1, 0, 0); img.setPixel(x, y, frame); img.setPixel(x + w - 1, y, frame); }
  // Reflection.
  for (let i = 0; i < Math.min(w, h) - 1 && i < 3; i++) img.setPixel(x + w - 2 - i, y + 1 + i, highlightOf(glass));
  if (curtain) { img.fillRect(x, y, 2, h, curtain); img.fillRect(x + w - 2, y, 2, h, curtain); }
  if (w >= 6) img.vLine(x + Math.floor(w / 2), y, h, frame);
  img.hLine(x - 1, y + h + 1, w + 2, shadowOf(frame));   // sill
}

function door(img, x, bottom, w, h, colour, { glass = false, double = false } = {}) {
  img.fillRect(x - 1, bottom - h - 1, w + 2, h + 1, shadowOf(colour));
  img.fillRect(x, bottom - h, w, h, colour);
  if (glass) img.fillRect(x + 1, bottom - h + 2, w - 2, Math.floor(h / 2), C.navy);
  if (double) img.vLine(x + Math.floor(w / 2), bottom - h, h, shadowOf(colour));
  img.setPixel(x + w - 2, bottom - Math.floor(h / 2), C.butter);
  img.hLine(x - 2, bottom, w + 4, C.grey);   // step
}

function awning(img, x, y, w, h, a, b) {
  for (let i = 0; i < w; i++) img.vLine(x + i, y, h, Math.floor(i / 3) % 2 ? a : b);
  for (let i = 0; i < w; i += 3) img.setPixel(x + i + 1, y + h, Math.floor(i / 3) % 2 ? a : b);   // scalloped edge
  img.hLine(x, y, w, shadowOf(a));
}

// A sign board with text, centred on cx.
function sign(img, cx, y, str, { bg = C.cream, fg = C.black, border = C.brown, pad = 3 } = {}) {
  const w = textWidth(str) + pad * 2;
  const x = Math.round(cx - w / 2);
  img.fillRect(x - 1, y - 1, w + 2, 11, border);
  img.fillRect(x, y, w, 9, bg);
  text(img, str, x + pad, y + 1, fg);
  return { x, w };
}

// ---------------------------------------------------------------------------
// The building generator
// ---------------------------------------------------------------------------
//
// spec: roofH, roof (colour), roofStyle, wall (colour), material,
//       floors (1 or 2), windows per floor, door {x, colour}, awning, sign,
//       chimney, porch

function building(spec) {
  return (img, rng) => {
    const { width: w, height: h } = img;
    const roofH = spec.roofH;
    const wallH = h - roofH;
    wall(img, 1, roofH, w - 2, wallH, spec.wall, spec.material, rng);
    img.fillRect(1, roofH, w - 2, 2, shadowOf(spec.wall));             // shadow under the eaves
    if (spec.chimney) { img.fillRect(spec.chimney, 0, 6, 8, C.brown); img.hLine(spec.chimney - 1, 0, 8, C.greyDark); }
    roof(img, 0, spec.chimney ? 4 : 0, w, roofH - (spec.chimney ? 4 : 0), spec.roof, spec.roofStyle ?? 'shingle', rng);
    if (spec.chimney) { img.fillRect(spec.chimney, 0, 6, 5, C.brown); img.hLine(spec.chimney - 1, 0, 8, C.greyDark); }

    const floors = spec.floors ?? 1;
    const floorH = Math.floor((wallH - 2) / floors);
    const doorW = spec.door?.w ?? 8, doorH = Math.min(14, floorH - 2);
    const doorX = spec.door?.x ?? Math.round(w / 2 - doorW / 2);
    // Windows: evenly spaced along each floor, avoiding the door.
    for (let f = 0; f < floors; f++) {
      const top = roofH + 4 + f * floorH;
      const count = spec.windows ?? Math.max(1, Math.floor(w / 16));
      const ww = spec.windowW ?? 6, wh = Math.min(spec.windowH ?? 7, floorH - 6);
      for (let i = 0; i < count; i++) {
        const x = Math.round(((i + 0.5) / count) * w - ww / 2);
        const isGround = f === floors - 1;
        if (isGround && x + ww > doorX - 3 && x < doorX + doorW + 3) continue;
        if (isGround && spec.shopWindow) continue;
        windowPane(img, x, top, ww, wh, { curtain: spec.curtains && rng.next() < 0.6 ? spec.curtains : null, glass: spec.glass ?? C.navy, arch: spec.arch });
      }
    }
    // Big shop windows either side of the door.
    if (spec.shopWindow) {
      const top = h - doorH - 2;
      windowPane(img, 4, top, doorX - 9, doorH - 3, { glass: spec.glass ?? C.navy, frame: spec.frame ?? C.cream });
      windowPane(img, doorX + doorW + 5, top, w - (doorX + doorW + 5) - 5, doorH - 3, { glass: spec.glass ?? C.navy, frame: spec.frame ?? C.cream });
    }
    if (spec.awning) awning(img, 2, h - doorH - 8, w - 4, 4, spec.awning[0], spec.awning[1]);
    if (spec.porch) {
      img.fillRect(doorX - 6, h - doorH - 5, doorW + 12, 2, spec.roof);
      img.vLine(doorX - 5, h - doorH - 3, doorH + 2, C.cream); img.vLine(doorX + doorW + 4, h - doorH - 3, doorH + 2, C.cream);
    }
    door(img, doorX, h - 1, doorW, doorH, spec.door?.colour ?? C.brown, { glass: spec.door?.glass, double: doorW >= 12 });
    if (spec.sign) sign(img, Math.round(w / 2), spec.signY ?? roofH + 2, spec.sign, spec.signStyle);
    if (spec.extra) spec.extra(img, rng, { w, h, roofH, doorX, doorW, doorH });
    img.hLine(0, h - 1, w, shadowOf(shadowOf(spec.wall)));
  };
}

const bld = (name, w, h, spec, base) => ({ name, w, h, base: base ?? h - Math.floor(spec.roofH * 0.6), draw: building(spec) });

// ---------------------------------------------------------------------------
// Landmarks
// ---------------------------------------------------------------------------

function station(img, rng) {
  const w = img.width, h = img.height;
  wall(img, 1, 30, w - 2, h - 30, C.red, 'brick', rng);
  roof(img, 0, 6, w, 26, C.slate, 'shingle', rng);
  // Central gable with the clock.
  triangle(img, 44, 32, 84, 32, 64, 6, C.red);
  triangle(img, 46, 32, 82, 32, 64, 9, highlightOf(C.red));
  ellipse(img, 64, 22, 7, 7, C.cream); ellipse(img, 64, 22, 5, 5, C.cream);
  img.strokeRect(57, 15, 15, 15, C.brown);
  img.vLine(64, 17, 5, C.black); img.hLine(64, 22, 4, C.black);   // ten past six (roughly)
  img.fillRect(1, 32, w - 2, 2, shadowOf(C.red));
  // Name board.
  sign(img, 64, 36, 'DULLSVILLE', { bg: C.navy, fg: C.cream, border: C.black });
  // Arched windows and the double doors.
  for (const x of [8, 22, 36, 86, 100, 114]) windowPane(img, x, 52, 7, 12, { arch: true, frame: C.cream });
  door(img, 57, h - 1, 14, 18, C.teal, { glass: true, double: true });
  // Canopy edge over the platform side.
  awning(img, 2, h - 26, 40, 3, C.teal, C.cream);
  awning(img, w - 42, h - 26, 40, 3, C.teal, C.cream);
  img.hLine(0, h - 1, w, C.plumDark);
}

function waterTower(img) {
  const w = img.width, h = img.height;
  // Legs and braces.
  for (const x of [10, 24, 40, 54]) img.fillRect(x, 34, 2, h - 36, C.greyDark);
  for (let y = 44; y < h - 8; y += 14) { for (let i = 0; i < 14; i++) { img.setPixel(11 + i, y + i, C.grey); img.setPixel(25 + i, y + 14 - i, C.grey); img.setPixel(41 + i, y + i, C.grey); } }
  img.fillRect(4, h - 4, w - 8, 3, C.greyDark);
  // Tank with its name.
  img.fillRect(2, 12, w - 4, 24, C.silver);
  img.fillRect(2, 12, 6, 24, C.cream); img.fillRect(w - 10, 12, 8, 24, C.grey);
  img.hLine(2, 35, w - 4, C.greyDark); img.hLine(2, 12, w - 4, C.cream);
  triangle(img, 0, 12, w - 1, 12, Math.floor(w / 2), 0, C.grey);
  triangle(img, 4, 12, Math.floor(w / 2), 12, Math.floor(w / 2), 2, C.silver);
  img.fillRect(Math.floor(w / 2) - 1, 0, 2, 2, C.slate);
  text(img, 'DULLSVILLE', Math.round((w - textWidth('DULLSVILLE')) / 2), 20, C.navy);
  img.hLine(4, 30, w - 8, C.grey);
  // Ladder.
  img.vLine(46, 36, h - 40, C.slate); img.vLine(49, 36, h - 40, C.slate);
  for (let y = 38; y < h - 4; y += 3) img.hLine(46, y, 4, C.slate);
}

function clockTower(img, rng) {
  const w = img.width, h = img.height;
  // Copper spire, gone green.
  triangle(img, 2, 26, w - 3, 26, Math.floor(w / 2), 0, C.teal);
  triangle(img, 2, 26, Math.floor(w / 2), 26, Math.floor(w / 2), 2, C.mint);
  img.fillRect(Math.floor(w / 2), 0, 1, 2, C.butter);
  // Belfry and clock.
  wall(img, 3, 26, w - 6, h - 26, C.silver, 'stone', rng);
  img.fillRect(3, 26, w - 6, 2, C.grey);
  img.fillRect(9, 30, w - 18, 10, C.black); img.vLine(Math.floor(w / 2), 30, 10, C.slate);
  ellipse(img, w / 2, 50, 8, 8, C.slate); ellipse(img, w / 2, 50, 7, 7, C.cream);
  img.vLine(Math.floor(w / 2), 45, 5, C.black); img.hLine(Math.floor(w / 2), 50, 4, C.black);
  for (const [dx, dy] of [[0, -6], [6, 0], [0, 6], [-6, 0]]) img.setPixel(Math.floor(w / 2) + dx, 50 + dy, C.slate);
  // Base: wider, with a door.
  img.fillRect(1, h - 22, w - 2, 21, C.silver); wall(img, 1, h - 22, w - 2, 21, C.silver, 'stone', rng);
  img.hLine(1, h - 22, w - 2, C.cream);
  door(img, Math.floor(w / 2) - 4, h - 1, 8, 12, C.brown);
}

function fountain(img) {
  const w = img.width, h = img.height;
  ellipse(img, w / 2, h - 9, w / 2, 8.5, C.grey);
  ellipse(img, w / 2, h - 10, w / 2 - 2, 6.5, C.silver);
  ellipse(img, w / 2, h - 10, w / 2 - 4, 5, C.blue);
  img.hLine(8, h - 12, 6, C.cyan); img.hLine(w - 14, h - 8, 5, C.cyan);
  img.fillRect(w / 2 - 2, 6, 4, h - 16, C.silver); img.vLine(w / 2 - 2, 6, h - 16, C.cream);
  ellipse(img, w / 2, 7, 5, 2.5, C.grey);
  // Water arcing out.
  for (let i = 0; i < 6; i++) { img.setPixel(w / 2 - 4 - i, 4 + i, C.cyan); img.setPixel(w / 2 + 3 + i, 4 + i, C.cyan); }
  img.setPixel(w / 2, 2, C.cream); img.setPixel(w / 2 - 1, 3, C.mint);
}

function bandstand(img) {
  const w = img.width, h = img.height;
  ellipse(img, w / 2, h - 6, w / 2, 6, C.tan);
  for (const x of [3, 13, w - 14, w - 4]) img.fillRect(x, 14, 2, h - 18, C.cream);
  img.hLine(2, h - 12, w - 4, C.cream);
  // A striped, pointed roof.
  triangle(img, 0, 16, w - 1, 16, Math.floor(w / 2), 0, C.red);
  for (let x = 0; x < w; x += 6) for (let y = 0; y < 16; y++) { const lx = Math.round(w / 2 + (x - w / 2) * (y / 16)); img.setPixel(lx, y, C.cream); }
  img.hLine(0, 16, w, C.brown);
  img.fillRect(Math.floor(w / 2), 0, 1, 2, C.butter);
}

function townHall(img, rng) {
  const w = img.width, h = img.height;
  wall(img, 1, 34, w - 2, h - 34, C.silver, 'stone', rng);
  roof(img, 0, 22, w, 14, C.slate, 'shingle', rng);
  // Cupola with a dome and a flag.
  img.fillRect(w / 2 - 9, 10, 18, 14, C.cream); img.fillRect(w / 2 - 6, 13, 3, 7, C.navy); img.fillRect(w / 2 + 3, 13, 3, 7, C.navy);
  ellipse(img, w / 2, 10, 10, 6, C.teal); ellipse(img, w / 2 - 2, 8, 5, 3, C.mint);
  img.vLine(w / 2, 0, 6, C.slate); img.fillRect(w / 2 + 1, 0, 7, 4, C.red); img.hLine(w / 2 + 1, 1, 7, C.cream);
  // Pediment and columns.
  triangle(img, 24, 46, w - 25, 46, Math.floor(w / 2), 34, C.cream);
  img.hLine(24, 46, w - 48, C.silver);
  sign(img, Math.floor(w / 2), 48, 'TOWN HALL', { bg: C.cream, fg: C.slate, border: C.silver });
  for (let x = 28; x < w - 28; x += 12) { img.fillRect(x, 60, 4, h - 64, C.cream); img.vLine(x + 3, 60, h - 64, C.silver); }
  door(img, Math.floor(w / 2) - 6, h - 4, 12, 16, C.brown, { double: true });
  for (const x of [6, 14, w - 20, w - 12]) windowPane(img, x, 50, 5, 10, { arch: true });
  for (let i = 0; i < 3; i++) img.hLine(20 - i * 2, h - 3 + i, w - 40 + i * 4, i % 2 ? C.grey : C.silver);   // steps
}

function church(img, rng) {
  const w = img.width, h = img.height;
  // Steeple.
  const cx = Math.floor(w / 2);
  triangle(img, cx - 8, 30, cx + 8, 30, cx, 0, C.slate);
  triangle(img, cx - 6, 30, cx, 30, cx, 3, C.greyDark);
  img.vLine(cx, 0, 2, C.butter); img.hLine(cx - 1, 1, 3, C.butter);
  wall(img, cx - 9, 30, 18, 26, C.cream, 'siding', rng);
  img.fillRect(cx - 4, 34, 8, 9, C.black); img.vLine(cx, 34, 9, C.slate); ellipse(img, cx, 37, 2, 2, C.amber);   // the bell
  // The nave: a big gable roof and white walls.
  roof(img, 0, 50, w, 26, C.slate, 'gable', rng);
  wall(img, 1, 76, w - 2, h - 76, C.cream, 'siding', rng);
  img.fillRect(1, 76, w - 2, 2, C.silver);
  ellipse(img, cx, 84, 5, 5, C.orchid); ellipse(img, cx, 84, 3, 3, C.butter); img.setPixel(cx, 84, C.red);   // rose window
  door(img, cx - 6, h - 1, 12, 16, C.red, { double: true });
  for (const x of [6, 16, w - 22, w - 12]) windowPane(img, x, 82, 5, 14, { arch: true, glass: C.blue });
}

function motelSign(img) {
  const w = img.width, h = img.height;
  img.fillRect(Math.floor(w / 2) - 1, 40, 3, h - 40, C.greyDark);
  img.fillRect(2, 0, w - 4, 42, C.red); img.strokeRect(2, 0, w - 4, 42, C.butter);
  'MOTEL'.split('').forEach((ch, i) => text(img, ch, Math.floor(w / 2) - 2, 3 + i * 8, C.cream));
  img.fillRect(0, 44, w, 9, C.cream); img.strokeRect(0, 44, w, 9, C.slate);
  text(img, 'VACANCY', Math.round((w - textWidth('VACANCY')) / 2), 45, C.red);
}

function welcomeSign(img) {
  const w = img.width, h = img.height;
  img.fillRect(8, 20, 3, h - 20, C.brown); img.fillRect(w - 11, 20, 3, h - 20, C.brown);
  img.fillRect(0, 0, w, 32, C.brown); img.fillRect(2, 2, w - 4, 28, C.cream);
  text(img, 'WELCOME TO', Math.round((w - textWidth('WELCOME TO')) / 2), 4, C.slate);
  text(img, 'DULLSVILLE', Math.round((w - textWidth('DULLSVILLE')) / 2), 13, C.red);
  img.hLine(10, 21, w - 20, C.silver);
  text(img, 'POP. 3,118', Math.round((w - textWidth('POP. 3,118')) / 2), 23, C.grey);
  // Flowers at its feet.
  for (let x = 4; x < w - 4; x += 3) { img.setPixel(x, h - 2, C.moss); img.setPixel(x, h - 3, [C.orchid, C.butter, C.cream][x % 3]); }
}

function tree(img, rng, { canopy = C.green, trunkH = 8 } = {}) {
  const w = img.width, h = img.height;
  ellipse(img, w / 2, h - 3, w / 2 - 2, 3, C.moss);   // shadow on the grass
  img.fillRect(Math.floor(w / 2) - 2, h - trunkH - 4, 4, trunkH + 2, C.brown);
  img.vLine(Math.floor(w / 2) - 2, h - trunkH - 4, trunkH + 2, C.tan);
  const cy = (h - trunkH - 2) / 2;
  const blobs = [[w / 2, cy, w / 2 - 1, cy], [w / 2 - w / 5, cy + 3, w / 3, cy - 3], [w / 2 + w / 5, cy + 2, w / 3, cy - 4]];
  for (const [x, y, rx, ry] of blobs) ellipse(img, x, y, rx, ry, shadowOf(canopy));
  for (const [x, y, rx, ry] of blobs) ellipse(img, x - 1, y - 2, rx - 2, ry - 2, canopy);
  ellipse(img, w / 2 - w / 6, cy - cy / 3, w / 6, cy / 4, highlightOf(canopy));
  for (let i = 0; i < w; i++) { const x = rng.int(2, w - 3), y = rng.int(2, h - trunkH - 6); if (img.isFilled(x, y)) img.setPixel(x, y, shadowOf(canopy)); }
}

function pine(img, rng) {
  const w = img.width, h = img.height;
  ellipse(img, w / 2, h - 3, w / 2 - 3, 2.5, C.moss);
  img.fillRect(Math.floor(w / 2) - 1, h - 9, 3, 7, C.brown);
  for (let k = 0; k < 4; k++) {
    const top = k * 8, bottom = top + 16;
    const half = 4 + k * 2.5;
    triangle(img, Math.round(w / 2 - half), bottom, Math.round(w / 2 + half), bottom, Math.floor(w / 2), top, C.teal);
    triangle(img, Math.round(w / 2 - half), bottom, Math.floor(w / 2), bottom, Math.floor(w / 2), top + 2, C.moss);
  }
  for (let i = 0; i < 10; i++) { const x = rng.int(3, w - 4), y = rng.int(4, h - 12); if (img.isFilled(x, y)) img.setPixel(x, y, C.mint); }
}

// Side-on train: locomotive and carriages, the same angle as the cars.
function locomotive(img) {
  const w = img.width, h = img.height;
  img.fillRect(2, 8, w - 4, h - 16, C.navy);
  img.fillRect(2, 8, w - 4, 2, C.blue);
  img.fillRect(w - 20, 2, 16, 8, C.navy);                                 // the cab
  img.fillRect(w - 17, 4, 10, 5, C.cyan); img.setPixel(w - 9, 5, C.cream);
  img.fillRect(2, h - 14, w - 4, 3, C.butter);                           // yellow stripe
  img.fillRect(w - 4, 12, 3, 10, C.butter);                              // nose
  img.setPixel(w - 2, 14, C.cream); img.setPixel(w - 2, 15, C.cream);   // headlight
  for (let x = 8; x < w - 24; x += 10) img.fillRect(x, 13, 6, 4, C.indigo);
  img.fillRect(8, 3, 6, 5, C.slate);                                    // exhaust
  img.fillRect(0, h - 8, w, 2, C.black);
  for (const x of [6, 16, w - 22, w - 12]) { ellipse(img, x, h - 4, 4, 4, C.black); ellipse(img, x, h - 4, 2, 2, C.grey); }
}

function carriage(img) {
  const w = img.width, h = img.height;
  img.fillRect(1, 6, w - 2, h - 14, C.teal);
  img.fillRect(1, 4, w - 2, 3, C.silver); img.hLine(1, 4, w - 2, C.cream);
  for (let x = 5; x < w - 6; x += 9) { img.fillRect(x, 10, 6, 6, C.navy); img.setPixel(x + 4, 11, C.cyan); }
  img.fillRect(1, h - 12, w - 2, 2, C.cream);
  img.fillRect(0, h - 8, w, 2, C.black);
  for (const x of [6, 14, w - 15, w - 7]) { ellipse(img, x, h - 4, 3.5, 3.5, C.black); ellipse(img, x, h - 4, 1.5, 1.5, C.grey); }
}

// ---------------------------------------------------------------------------
// The list
// ---------------------------------------------------------------------------

const HOUSE_STYLES = [
  { roof: C.red, wall: C.cream, curtains: C.blush },
  { roof: C.navy, wall: C.sage, curtains: C.cream },
  { roof: C.teal, wall: C.butter, curtains: C.red },
  { roof: C.brown, wall: C.mint, curtains: C.cream },
  { roof: C.plum, wall: C.blush, curtains: C.cream },
  { roof: C.khaki, wall: C.silver, curtains: C.amber },
];

export const TOWN_PROPS = [
  { name: 'town_station', w: 128, h: 82, base: 50, draw: station },
  { name: 'town_water_tower', w: 66, h: 100, base: 6, draw: waterTower },
  { name: 'town_clock_tower', w: 26, h: 96, base: 18, draw: clockTower },
  { name: 'town_fountain', w: 40, h: 30, base: 14, draw: fountain },
  { name: 'town_bandstand', w: 44, h: 42, base: 12, draw: bandstand },
  { name: 'town_hall', w: 112, h: 92, base: 54, draw: townHall },
  { name: 'town_church', w: 64, h: 116, base: 36, draw: church },
  bld('town_diner', 80, 56, {
    roofH: 18, roof: C.silver, roofStyle: 'flat', wall: C.cyan, material: 'plain', shopWindow: true, glass: C.blue,
    door: { colour: C.red, glass: true }, sign: "MAE'S DINER", signY: 2, signStyle: { bg: C.cream, fg: C.red, border: C.red },
    extra: (img) => { img.hLine(1, 30, 78, C.silver); img.hLine(1, 31, 78, C.cream); img.hLine(1, 47, 78, C.red); },
  }),
  bld('town_cinema', 72, 72, {
    roofH: 20, roof: C.plum, roofStyle: 'flat', wall: C.red, material: 'brick', floors: 2, windows: 3,
    door: { colour: C.brown, glass: true, w: 12 },
    extra: (img, rng, { w, h }) => {
      // The marquee and the tall ROXY sign.
      img.fillRect(6, h - 30, w - 12, 12, C.butter); img.fillRect(8, h - 28, w - 16, 8, C.cream);
      text(img, 'NOW SHOWING', Math.round((w - textWidth('NOW SHOWING')) / 2), h - 28, C.red);
      for (let x = 7; x < w - 7; x += 3) img.setPixel(x, h - 30, C.cream);
      img.fillRect(w / 2 - 6, 2, 12, 40, C.red); img.strokeRect(w / 2 - 6, 2, 12, 40, C.butter);
      'ROXY'.split('').forEach((ch, i) => text(img, ch, w / 2 - 2, 5 + i * 9, C.butter));
      img.fillRect(6, h - 16, 8, 12, C.navy); img.fillRect(w - 14, h - 16, 8, 12, C.navy);   // posters
      img.fillRect(7, h - 15, 6, 4, C.orchid); img.fillRect(w - 13, h - 15, 6, 4, C.lime);
    },
  }),
  bld('town_bank', 64, 64, {
    roofH: 20, roof: C.slate, wall: C.silver, material: 'stone', windows: 2, windowW: 6, windowH: 12, arch: true,
    door: { colour: C.brown, w: 12 }, sign: 'BANK', signStyle: { bg: C.cream, fg: C.slate, border: C.grey },
    extra: (img, rng, { w, h }) => { for (const x of [18, 42]) { img.fillRect(x, 36, 4, h - 37, C.cream); img.vLine(x + 3, 36, h - 37, C.silver); } },
  }),
  bld('town_post_office', 76, 58, {
    roofH: 20, roof: C.navy, wall: C.brown, material: 'brick', windows: 4, door: { colour: C.navy, glass: true },
    sign: 'POST OFFICE', signStyle: { bg: C.cream, fg: C.navy, border: C.navy },
    extra: (img, rng, { w, h }) => { img.vLine(w - 4, 0, 24, C.slate); img.fillRect(w - 3, 0, 3, 3, C.red); img.fillRect(w - 3, 3, 3, 2, C.blue); },
  }),
  bld('town_sheriff', 72, 58, {
    roofH: 20, roof: C.navy, wall: C.cream, material: 'siding', windows: 4, door: { colour: C.blue, glass: true },
    sign: 'SHERIFF', signStyle: { bg: C.navy, fg: C.butter, border: C.black },
    extra: (img, rng, { w }) => {
      // The star badge.
      const cx = w - 10, cy = 30;
      for (const [dx, dy] of [[0, -3], [-1, -2], [1, -2], [-3, -1], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1], [3, -1], [-1, 0], [0, 0], [1, 0], [-2, 1], [-1, 1], [1, 1], [2, 1], [-2, 2], [2, 2]]) img.setPixel(cx + dx, cy + dy, C.butter);
    },
  }),
  bld('town_hardware', 64, 54, {
    roofH: 18, roof: C.brown, wall: C.tan, material: 'siding', shopWindow: true, door: { colour: C.moss, glass: true },
    awning: [C.green, C.cream], sign: 'HARDWARE', signStyle: { bg: C.moss, fg: C.cream, border: C.black },
    extra: (img, rng, { w, h }) => { for (let y = h - 20; y < h - 2; y += 3) img.hLine(w - 6, y, 4, C.amber); img.vLine(w - 6, h - 20, 18, C.amber); img.vLine(w - 3, h - 20, 18, C.amber); },
  }),
  bld('town_barber', 44, 54, {
    roofH: 18, roof: C.red, wall: C.blush, material: 'plain', shopWindow: true, door: { colour: C.cream, glass: true, w: 8 },
    sign: 'BARBER', signStyle: { bg: C.cream, fg: C.red, border: C.red },
    extra: (img, rng, { w, h }) => { for (let y = h - 18; y < h - 4; y++) img.fillRect(2, y, 2, 1, [C.red, C.cream, C.blue][Math.floor(y / 2) % 3]); img.fillRect(1, h - 19, 4, 1, C.silver); },
  }),
  bld('town_pharmacy', 56, 54, {
    roofH: 18, roof: C.teal, wall: C.mint, material: 'plain', shopWindow: true, door: { colour: C.teal, glass: true },
    awning: [C.teal, C.cream], sign: 'DRUGS', signStyle: { bg: C.cream, fg: C.teal, border: C.teal },
  }),
  bld('town_grocery', 72, 54, {
    roofH: 18, roof: C.khaki, wall: C.butter, material: 'siding', shopWindow: true, door: { colour: C.brown, glass: true },
    awning: [C.red, C.cream], sign: 'GROCERY', signStyle: { bg: C.cream, fg: C.brown, border: C.brown },
    extra: (img, rng, { h }) => { for (let x = 4; x < 20; x += 5) { img.fillRect(x, h - 6, 4, 4, C.tan); img.setPixel(x + 1, h - 7, C.red); img.setPixel(x + 2, h - 7, C.lime); } },
  }),
  bld('town_library', 76, 62, {
    roofH: 20, roof: C.moss, wall: C.brown, material: 'brick', windows: 4, windowW: 6, windowH: 14, arch: true, door: { colour: C.teal, w: 10 },
    sign: 'LIBRARY', signStyle: { bg: C.cream, fg: C.moss, border: C.moss },
  }),
  bld('town_school', 112, 64, {
    roofH: 22, roof: C.slate, wall: C.red, material: 'brick', floors: 2, windows: 7, door: { colour: C.navy, w: 12 },
    sign: 'SCHOOL', signStyle: { bg: C.cream, fg: C.red, border: C.brown },
    extra: (img, rng, { w }) => { img.fillRect(w / 2 - 5, 0, 10, 10, C.cream); img.fillRect(w / 2 - 3, 3, 6, 5, C.black); ellipse(img, w / 2, 6, 2, 2, C.amber); },
  }),
  bld('town_motel', 128, 50, {
    roofH: 16, roof: C.teal, roofStyle: 'flat', wall: C.blush, material: 'plain', windows: 7, windowW: 6, windowH: 6, curtains: C.amber,
    door: { colour: C.teal, x: 4 },
    extra: (img, rng, { h }) => {
      for (let i = 0; i < 7; i++) { const x = 6 + i * 17; door(img, x, h - 1, 7, 13, C.teal); text(img, String(i + 1), x + 2, h - 22, C.slate); }
      img.hLine(1, h - 1, 126, C.silver);
    },
  }),
  bld('town_gas_station', 72, 50, {
    roofH: 14, roof: C.red, roofStyle: 'flat', wall: C.cream, material: 'plain', shopWindow: true, door: { colour: C.red, glass: true },
    sign: 'GAS', signY: 2, signStyle: { bg: C.butter, fg: C.red, border: C.red },
  }),
  { name: 'town_gas_pump', w: 10, h: 20, base: 4, draw: (img) => {
    img.fillRect(1, 2, 8, 17, C.red); img.fillRect(2, 4, 6, 5, C.cream); img.fillRect(3, 5, 4, 2, C.black);
    img.vLine(9, 8, 8, C.black); img.fillRect(0, 18, 10, 2, C.greyDark); img.hLine(1, 2, 8, C.blush);
  } },
  { name: 'town_motel_sign', w: 22, h: 72, base: 4, draw: motelSign },
  { name: 'town_welcome_sign', w: 70, h: 44, base: 6, draw: welcomeSign },
  ...HOUSE_STYLES.map((style, i) => bld(`town_house_${i + 1}`, 48, 56, {
    roofH: 26, roof: style.roof, roofStyle: i % 2 ? 'gable' : 'shingle', wall: style.wall, material: 'siding', windows: 2, windowH: 8,
    curtains: style.curtains, door: { colour: [C.red, C.navy, C.teal, C.brown, C.moss, C.plum][i] }, porch: i % 3 === 0, chimney: i % 2 ? 34 : 8,
  })),
  bld('town_house_big', 72, 64, {
    roofH: 28, roof: C.slate, roofStyle: 'gable', wall: C.cream, material: 'siding', floors: 2, windows: 4, curtains: C.red,
    door: { colour: C.red }, porch: true, chimney: 58,
  }),
  bld('town_barn', 64, 62, {
    roofH: 26, roof: C.greyDark, roofStyle: 'gable', wall: C.red, material: 'siding', windows: 0, door: { colour: C.brown, w: 22 },
    extra: (img, rng, { h }) => {
      img.strokeRect(20, h - 22, 24, 21, C.cream);
      for (let i = 0; i < 20; i++) { img.setPixel(21 + i * 1.1, h - 21 + i, C.cream); img.setPixel(43 - i * 1.1, h - 21 + i, C.cream); }
      img.fillRect(28, 30, 8, 6, C.cream); img.fillRect(29, 31, 6, 4, C.brown);
    },
  }),
  { name: 'town_silo', w: 20, h: 66, base: 10, draw: (img) => {
    img.fillRect(1, 8, 18, 56, C.silver); img.fillRect(1, 8, 5, 56, C.cream); img.fillRect(14, 8, 5, 56, C.grey);
    for (let y = 14; y < 64; y += 8) img.hLine(1, y, 18, C.grey);
    ellipse(img, 10, 8, 9, 7, C.teal); ellipse(img, 8, 6, 5, 3, C.mint);
  } },
  { name: 'town_tree', w: 32, h: 40, base: 6, draw: (img, rng) => tree(img, rng) },
  { name: 'town_tree_light', w: 28, h: 36, base: 6, draw: (img, rng) => tree(img, rng, { canopy: C.lime, trunkH: 7 }) },
  { name: 'town_tree_autumn', w: 30, h: 38, base: 6, draw: (img, rng) => tree(img, rng, { canopy: C.amber }) },
  { name: 'town_pine', w: 24, h: 46, base: 6, draw: pine },
  { name: 'town_bush', w: 18, h: 14, base: 6, draw: (img, rng) => {
    ellipse(img, 9, 8, 8.5, 5.5, C.moss); ellipse(img, 8, 6, 7, 4.5, C.green); ellipse(img, 6, 5, 3, 2, C.lime);
    for (let i = 0; i < 4; i++) img.setPixel(rng.int(3, 14), rng.int(4, 10), [C.orchid, C.butter][i % 2]);
  } },
  { name: 'town_hedge', w: 32, h: 14, base: 8, draw: (img, rng) => {
    img.fillRect(0, 3, 32, 10, C.moss); img.fillRect(0, 2, 32, 6, C.green);
    for (let x = 0; x < 32; x += 4) img.setPixel(x + 1, 2, C.lime);
    for (let i = 0; i < 16; i++) img.setPixel(rng.int(0, 31), rng.int(3, 11), C.moss);
  } },
  { name: 'town_fence', w: 32, h: 12, base: 3, draw: (img) => {
    img.hLine(0, 4, 32, C.cream); img.hLine(0, 8, 32, C.cream);
    for (let x = 1; x < 32; x += 4) { img.fillRect(x, 1, 2, 10, C.cream); img.setPixel(x, 0, C.cream); img.vLine(x + 1, 2, 9, C.silver); }
  } },
  { name: 'town_lamp', w: 8, h: 30, base: 3, draw: (img) => {
    img.fillRect(3, 6, 2, 23, C.slate); img.fillRect(1, 28, 6, 2, C.slate);
    img.fillRect(1, 1, 6, 5, C.black); img.fillRect(2, 2, 4, 3, C.butter); img.hLine(0, 0, 8, C.slate);
  } },
  { name: 'town_bench', w: 20, h: 14, base: 4, draw: (img) => {
    img.fillRect(0, 2, 20, 3, C.tan); img.hLine(0, 2, 20, C.amber); img.fillRect(0, 7, 20, 3, C.tan); img.hLine(0, 7, 20, C.amber);
    img.fillRect(1, 5, 2, 9, C.black); img.fillRect(17, 5, 2, 9, C.black);
  } },
  { name: 'town_mailbox', w: 8, h: 16, base: 3, draw: (img) => {
    img.fillRect(3, 7, 2, 9, C.brown); img.fillRect(0, 1, 8, 7, C.navy); img.hLine(0, 1, 8, C.blue); img.fillRect(7, 2, 1, 3, C.red);
  } },
  { name: 'town_grave', w: 10, h: 13, base: 3, draw: (img) => {
    img.fillRect(1, 3, 8, 9, C.grey); img.fillRect(2, 1, 6, 2, C.grey); img.fillRect(1, 3, 2, 9, C.silver);
    img.hLine(3, 6, 4, C.greyDark); img.hLine(3, 8, 3, C.greyDark); img.hLine(0, 12, 10, C.moss);
  } },
  { name: 'town_grave_cross', w: 10, h: 15, base: 3, draw: (img) => {
    img.fillRect(4, 1, 2, 13, C.silver); img.fillRect(1, 4, 8, 2, C.silver); img.vLine(5, 1, 13, C.grey); img.hLine(0, 14, 10, C.moss);
  } },
  { name: 'town_bridge_rail', w: 64, h: 10, base: 3, draw: (img) => {
    img.fillRect(0, 0, 64, 3, C.silver); img.hLine(0, 0, 64, C.cream);
    for (let x = 2; x < 64; x += 6) img.fillRect(x, 3, 3, 5, C.grey);
    img.fillRect(0, 8, 64, 2, C.grey);
  } },
  { name: 'town_flowerbed', w: 32, h: 10, base: 4, draw: (img, rng) => {
    img.fillRect(0, 3, 32, 7, C.brown); img.strokeRect(0, 3, 32, 7, C.grey);
    for (let i = 0; i < 24; i++) { const x = rng.int(1, 30), y = rng.int(1, 6); img.setPixel(x, y + 1, C.green); img.setPixel(x, y, [C.red, C.butter, C.orchid, C.cream][i % 4]); }
  } },
  { name: 'town_duck_pond_reeds', w: 16, h: 14, base: 0, draw: (img) => {
    for (let x = 1; x < 16; x += 2) { img.vLine(x, 3 + (x % 3), 11 - (x % 3), C.khaki); img.setPixel(x, 2 + (x % 3), C.brown); }
  } },
  { name: 'train_loco', w: 64, h: 32, base: 0, draw: locomotive },
  { name: 'train_car', w: 60, h: 30, base: 0, draw: carriage },
];
