// The city street at night (milestone 8): building fronts, street furniture
// and cars. The map itself is in streetMap.mjs.
//
// Buildings are big "wall" props (always behind characters). Anything that
// gives off light (lit windows, signs, lamps) is ALSO drawn into a second
// "glow" image. The game draws the glow image above the night darkness, so
// lit windows stay bright while everything else gets dark. (See createProps
// in src/systems/TiledMap.js.)

import { PALETTE as C } from '../../src/data/palette.js';
import { STORY } from '../../src/data/storyConfig.js';
import { GLYPHS } from '../lib/fontGlyphs.mjs';
import { shadowOf, highlightOf } from './shading.mjs';

// ---------------------------------------------------------------------------
// Drawing helpers
// ---------------------------------------------------------------------------

// Draws text in the game font; returns its width in pixels.
export function text(img, str, x, y, colour) {
  let cx = x;
  for (const ch of str) {
    if (ch === ' ') { cx += 3; continue; }
    const rows = GLYPHS[ch].split('|');
    rows.forEach((row, dy) => [...row].forEach((cell, dx) => { if (cell === '#') img.setPixel(cx + dx, y + dy, colour); }));
    cx += rows[0].length + 1;
  }
  return cx - x - 1;
}
export function textWidth(str) {
  return [...str].reduce((w, ch) => w + (ch === ' ' ? 3 : GLYPHS[ch].split('|')[0].length + 1), 0) - 1;
}

// Something that gives off light: drawn in the picture AND the glow image.
export function lit(img, glow, x, y, w, h, colour, glowAlpha = 255) {
  img.fillRect(x, y, w, h, colour);
  glow.fillRect(x, y, w, h, colour, glowAlpha);
}
// Takes a spot back out of the glow image (e.g. a window bar in front of a lit pane).
export function unlit(glow, x, y, w, h) {
  glow.fillRect(x, y, w, h, 0, 0);
}

function bricks(img, x, y, w, h, base, mortar, rng) {
  img.fillRect(x, y, w, h, base);
  for (let row = 0; row * 4 < h; row++) {
    const top = y + row * 4;
    if (top + 3 < y + h) img.hLine(x, top + 3, w, mortar);
    for (let bx = x + (row % 2 ? 4 : 0); bx < x + w; bx += 8) img.vLine(bx, top, Math.min(3, y + h - top), mortar);
  }
  // A few bricks a shade lighter or darker, so the wall isn't a flat pattern.
  for (let i = 0; i < (w * h) / 70; i++) {
    const bx = x + rng.int(0, Math.floor(w / 8) - 1) * 8 + 1;
    const by = y + rng.int(0, Math.floor(h / 4) - 1) * 4;
    img.hLine(bx, by, 6, rng.next() < 0.5 ? highlightOf(base) : shadowOf(base));
  }
}

function plaster(img, x, y, w, h, colour, rng) {
  img.fillRect(x, y, w, h, colour);
  for (let i = 0; i < (w * h) / 40; i++) img.setPixel(x + rng.int(0, w - 1), y + rng.int(0, h - 1), shadowOf(colour));
}

// The ledge along the top of a building.
function cornice(img, w, colour) {
  img.fillRect(0, 0, w, 4, colour);
  img.hLine(0, 0, w, highlightOf(colour));
  img.hLine(0, 4, w, shadowOf(shadowOf(colour)));
  for (let x = 2; x < w; x += 4) img.setPixel(x, 3, shadowOf(colour));   // little teeth under the ledge
}

// A window. state: 'dark' | 'lit' | 'curtain' | 'tv' | 'blind'
function window(img, glow, x, y, w, h, state, { frame = C.silver, bars = true } = {}) {
  img.fillRect(x - 1, y - 1, w + 2, h + 2, shadowOf(frame));
  if (state === 'dark') {
    img.fillRect(x, y, w, h, C.indigo);
    for (let i = 0; i < Math.min(w, h) - 2; i += 1) if (i < 4) img.setPixel(x + w - 2 - i, y + 1 + i, C.navy);   // a glint
    img.setPixel(x + 1, y + h - 2, C.navy);
  } else if (state === 'lit') {
    lit(img, glow, x, y, w, h, C.butter);
    lit(img, glow, x, y + Math.ceil(h / 2), w, Math.floor(h / 2), C.amber);
    lit(img, glow, x + w - 3, y + h - 4, 2, 4, C.tan);        // a plant on the sill inside
    lit(img, glow, x + w - 4, y + h - 6, 4, 2, C.green);
  } else if (state === 'curtain') {
    lit(img, glow, x, y, w, h, C.amber);
    lit(img, glow, x + 2, y, w - 4, h, C.butter);
    lit(img, glow, x, y, 2, h, C.blush); lit(img, glow, x + w - 2, y, 2, h, C.blush);   // curtains, half drawn
  } else if (state === 'tv') {
    lit(img, glow, x, y, w, h, C.navy);
    lit(img, glow, x + 1, y + 1, w - 2, h - 2, C.blue);
    lit(img, glow, x + 2, y + 2, Math.max(1, w - 6), 2, C.cyan);   // the flicker of a screen
  } else if (state === 'blind') {
    lit(img, glow, x, y, w, h, C.amber);
    for (let by = y + 1; by < y + h; by += 2) lit(img, glow, x, by, w, 1, C.tan);
  }
  if (bars) {
    const midX = x + Math.floor(w / 2);
    img.vLine(midX, y, h, frame); unlit(glow, midX, y, 1, h);
    if (h > 10) { const midY = y + Math.floor(h / 2) - 1; img.hLine(x, midY, w, frame); unlit(glow, x, midY, w, 1); }
  }
  img.hLine(x - 2, y + h + 1, w + 4, highlightOf(frame));      // sill
}

function door(img, glow, x, y, w, h, colour, { transom = false, glass = false, litGlass = false } = {}) {
  img.fillRect(x - 1, y - 1, w + 2, h + 1, shadowOf(shadowOf(colour)));
  img.fillRect(x, y, w, h, colour);
  img.vLine(x + w - 1, y, h, shadowOf(colour));
  if (glass) {
    if (litGlass) lit(img, glow, x + 2, y + 2, w - 4, h - 8, C.butter);
    else img.fillRect(x + 2, y + 2, w - 4, h - 8, C.indigo);
  } else {
    img.strokeRect(x + 2, y + 3, w - 4, Math.floor(h / 2) - 3, shadowOf(colour));   // panels
    img.strokeRect(x + 2, y + Math.floor(h / 2) + 2, w - 4, Math.floor(h / 2) - 5, shadowOf(colour));
  }
  img.setPixel(x + w - 4, y + Math.floor(h / 2) + 1, C.butter);     // handle
  if (transom) lit(img, glow, x, y - 4, w, 2, C.amber);              // the light above the door
}

// A wall lamp: a small bright light with a soft halo in the glow image.
function wallLamp(img, glow, x, y) {
  img.fillRect(x, y, 3, 4, C.black);
  lit(img, glow, x + 1, y + 1, 1, 2, C.cream);
  for (const [dx, dy] of [[-1, 1], [3, 1], [1, -1], [1, 4], [-1, 2], [3, 2]]) glow.setPixel(x + dx, y + dy, C.butter, 110);
}

function plinth(img, w, h, colour = C.slate) {
  img.fillRect(0, h - 4, w, 4, colour);
  img.hLine(0, h - 4, w, highlightOf(colour));
}

// ---------------------------------------------------------------------------
// Buildings (left to right along the street)
// ---------------------------------------------------------------------------

const building = (name, w, h, draw) => ({ name, w, h, base: 0, wall: true, glow: true, draw });

export const STREET_PROPS = [
  building('bld_end_left', 32, 96, (img, rng) => {
    bricks(img, 0, 0, 32, 96, C.greyDark, C.slate, rng);
    cornice(img, 32, C.slate);
    img.fillRect(25, 4, 3, 92, C.grey); img.vLine(25, 4, 92, C.silver);    // drainpipe
    for (const y of [20, 50, 80]) img.fillRect(24, y, 5, 2, C.slate);
    plinth(img, 32, 96);
  }),

  // The store, closing up for the night: still lit inside.
  building('bld_store', 144, 80, (img, rng, glow) => {
    plaster(img, 0, 0, 144, 80, C.silver, rng);
    img.fillRect(0, 0, 144, 3, C.grey); img.hLine(0, 3, 144, C.greyDark);
    // The sign, lit from inside.
    img.fillRect(14, 6, 116, 15, C.indigo); img.strokeRect(14, 6, 116, 15, C.teal);
    lit(img, glow, 15, 7, 114, 13, C.navy, 120);
    const name = STORY.storeName.toUpperCase();
    text(img, name, 72 - Math.floor(textWidth(name) / 2), 10, C.butter);
    text(glow, name, 72 - Math.floor(textWidth(name) / 2), 10, C.butter);
    // Teal brand stripe.
    img.fillRect(0, 23, 144, 4, C.teal); img.hLine(0, 26, 144, C.moss);
    // Two big lit windows with shelves inside, and the glass door between.
    const shopWindow = (x0, w) => {
      img.fillRect(x0 - 2, 29, w + 4, 43, C.slate);
      lit(img, glow, x0, 31, w, 39, C.butter);
      lit(img, glow, x0, 31, w, 3, C.cream);                         // ceiling lights
      for (const shelfY of [44, 55, 66]) {
        lit(img, glow, x0, shelfY, w, 1, C.tan);
        for (let px = x0 + 1; px < x0 + w - 3; px += rng.int(4, 6)) {
          const colour = rng.pick([C.red, C.blue, C.green, C.amber, C.orchid, C.teal, C.blush]);
          const h = rng.int(3, 6);
          lit(img, glow, px, shelfY - h, 3, h, colour);
        }
      }
      lit(img, glow, x0 + 3, 34, 9, 7, C.red); lit(img, glow, x0 + 4, 35, 7, 2, C.cream);   // a "sale" poster on the glass
      img.vLine(x0 + Math.floor(w / 2), 31, 39, C.slate); unlit(glow, x0 + Math.floor(w / 2), 31, 1, 39);
    };
    shopWindow(6, 50);
    shopWindow(88, 50);
    door(img, glow, 61, 31, 22, 45, C.slate, { glass: true, litGlass: true });
    img.hLine(63, 50, 18, C.silver); unlit(glow, 63, 50, 18, 1);   // push bar
    plinth(img, 144, 80, C.greyDark);
  }),

  // A gap between buildings: dark, with a faint light far back.
  building('alley', 32, 96, (img, rng, glow) => {
    img.fillRect(0, 0, 32, 96, C.black);
    img.fillRect(6, 0, 20, 70, C.plumDark);
    bricks(img, 0, 0, 6, 96, C.plumDark, C.black, rng);
    bricks(img, 26, 0, 6, 96, C.plumDark, C.black, rng);
    for (let y = 70; y < 96; y++) img.hLine(6 - Math.floor((y - 70) / 4), y, 20 + Math.floor((y - 70) / 2), C.slate);   // ground
    lit(img, glow, 15, 44, 2, 2, C.butter);                      // a bare bulb at the far end
    for (const [dx, dy] of [[-1, 0], [2, 0], [0, -1], [0, 2], [1, 3], [0, 4]]) glow.setPixel(15 + dx, 44 + dy, C.amber, 90);
    img.fillRect(13, 48, 6, 22, C.black);                        // a far door
    for (let y = 8; y < 64; y += 6) img.hLine(1, y, 4, C.slate);  // fire escape rungs
    img.setPixel(18, 86, C.navy); img.setPixel(19, 86, C.navy);  // a puddle
  }),

  building('bld_laundry', 112, 72, (img, rng, glow) => {
    bricks(img, 0, 0, 112, 32, C.mauve, C.plum, rng);
    cornice(img, 112, C.dusk);
    ['dark', 'curtain', 'dark'].forEach((state, i) => window(img, glow, 14 + i * 36, 10, 12, 14, state));
    // Sign, switched off for the night.
    img.fillRect(0, 32, 112, 12, C.slate); img.hLine(0, 32, 112, C.greyDark);
    text(img, 'LAUNDRY', 56 - Math.floor(textWidth('LAUNDRY') / 2), 35, C.grey);
    // The big window: dark, washing machines inside, one tube left on.
    img.fillRect(2, 45, 76, 24, C.slate);
    img.fillRect(4, 47, 72, 21, C.plumDark);
    lit(img, glow, 10, 48, 28, 1, C.mint);
    for (let i = 0; i < 6; i++) {
      const mx = 6 + i * 12;
      img.fillRect(mx, 55, 10, 12, C.greyDark); img.hLine(mx, 55, 10, C.grey);
      img.strokeRect(mx + 2, 58, 6, 6, C.slate); img.fillRect(mx + 3, 59, 4, 4, C.indigo);
      if (i < 3) glow.fillRect(mx, 55, 10, 1, C.mint, 70);       // tube light on the nearest machines
    }
    door(img, glow, 84, 47, 18, 22, C.slate, { glass: true });
    img.fillRect(88, 51, 10, 5, C.cream); img.hLine(89, 53, 8, C.red);   // CLOSED sign
    plinth(img, 112, 72);
  }),

  building('bld_brick_a', 112, 96, (img, rng, glow) => {
    bricks(img, 0, 0, 112, 96, C.brown, C.plumDark, rng);
    cornice(img, 112, C.grey);
    const rows = [['lit', 'dark', 'tv', 'dark', 'curtain'], ['dark', 'blind', 'dark', 'dark', 'lit']];
    rows.forEach((states, r) => states.forEach((state, i) => window(img, glow, 9 + i * 20, 10 + r * 26, 10, 14, state)));
    // Fire escape over the right-hand windows.
    for (const y of [26, 52]) { img.fillRect(64, y, 44, 2, C.black); for (let x = 64; x < 108; x += 3) img.vLine(x, y - 5, 5, C.black); img.hLine(64, y - 5, 44, C.black); }
    for (let i = 0; i < 20; i++) img.setPixel(100 - i, 30 + i, C.black);   // ladder between landings
    img.fillRect(0, 62, 112, 2, C.grey);                              // stone band
    door(img, glow, 18, 70, 16, 26, C.plum, { transom: true });
    ['dark', 'lit', 'dark'].forEach((state, i) => window(img, glow, 48 + i * 20, 70, 12, 14, state));
    plinth(img, 112, 96);
  }),

  building('bld_townhouse', 48, 88, (img, rng, glow) => {
    plaster(img, 0, 0, 48, 88, C.dusk, rng);
    cornice(img, 48, C.mauve);
    window(img, glow, 17, 10, 14, 14, 'curtain', { frame: C.cream });
    window(img, glow, 17, 36, 14, 14, 'dark', { frame: C.cream });
    door(img, glow, 16, 62, 15, 26, C.navy, { transom: true });
    wallLamp(img, glow, 34, 64);
    img.fillRect(12, 84, 24, 4, C.silver); img.hLine(12, 84, 24, C.cream);   // step
  }),

  building('bld_office', 128, 96, (img, rng, glow) => {
    plaster(img, 0, 0, 128, 96, C.grey, rng);
    cornice(img, 128, C.greyDark);
    for (let x = 0; x < 128; x += 21) img.vLine(x, 4, 58, C.greyDark);    // concrete panel joints
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 6; c++) {
        const x = 4 + c * 21, y = 9 + r * 18;
        const state = r === 1 && c === 4 ? 'blind' : 'dark';
        window(img, glow, x, y, 14, 11, state, { frame: C.slate, bars: false });
        if (r === 0 && c === 1) { lit(img, glow, x + 3, y + 6, 4, 3, C.cyan); }   // a screen left on
      }
    }
    // Glass lobby, closed. A desk lamp at the security desk.
    img.fillRect(0, 62, 128, 34, C.slate);
    text(img, 'INSURANCE', 64 - Math.floor(textWidth('INSURANCE') / 2), 64, C.silver);
    img.fillRect(4, 73, 120, 21, C.indigo);
    for (let x = 4; x < 124; x += 15) img.vLine(x, 73, 21, C.slate);
    img.fillRect(30, 86, 20, 8, C.plumDark);                          // the desk
    lit(img, glow, 34, 83, 4, 3, C.butter); glow.fillRect(31, 86, 10, 2, C.amber, 90);
    door(img, glow, 56, 73, 16, 21, C.slate, { glass: true });
    img.fillRect(0, 92, 128, 4, C.greyDark);
  }),

  building('bld_cafe', 112, 64, (img, rng, glow) => {
    plaster(img, 0, 0, 112, 64, C.plum, rng);
    cornice(img, 112, C.mauve);
    text(img, 'CAFE', 56 - Math.floor(textWidth('CAFE') / 2), 7, C.blush);   // neon, switched off
    // Rolled-up awning, striped.
    for (let x = 0; x < 112; x += 1) img.vLine(x, 18, 6, (Math.floor(x / 6) % 2) ? C.cream : C.red);
    img.hLine(0, 24, 112, C.brown);
    // Shutters down for the night.
    for (let y = 26; y < 60; y += 1) img.hLine(4, y, 104, y % 3 === 0 ? C.greyDark : C.grey);
    img.fillRect(4, 26, 104, 1, C.slate);
    img.fillRect(40, 38, 10, 12, C.cream); img.hLine(41, 41, 8, C.slate); img.hLine(41, 44, 6, C.slate);   // a flyer
    img.fillRect(66, 34, 8, 10, C.butter); img.fillRect(67, 36, 6, 4, C.orchid);                           // a gig poster
    plinth(img, 112, 64);
  }),

  building('bld_brick_b', 112, 96, (img, rng, glow) => {
    bricks(img, 0, 0, 112, 96, C.plum, C.plumDark, rng);
    cornice(img, 112, C.silver);
    const rows = [['dark', 'lit', 'dark', 'tv', 'dark'], ['curtain', 'dark', 'dark', 'lit', 'dark']];
    rows.forEach((states, r) => states.forEach((state, i) => {
      const x = 9 + i * 20, y = 10 + r * 26;
      window(img, glow, x, y, 10, 14, state);
      if ((i + r) % 2 === 0) {                                        // flower boxes
        img.fillRect(x - 2, y + 16, 14, 3, C.brown);
        for (let fx = x - 1; fx < x + 11; fx += 2) img.setPixel(fx, y + 15, fx % 4 ? C.green : C.red);
      }
    }));
    img.fillRect(92, 50, 12, 8, C.silver); img.strokeRect(92, 50, 12, 8, C.grey); img.hLine(94, 53, 8, C.grey);   // air conditioner
    img.fillRect(0, 62, 112, 2, C.silver);
    door(img, glow, 48, 70, 16, 26, C.moss, { transom: true });
    window(img, glow, 14, 72, 14, 12, 'dark');
    window(img, glow, 82, 72, 14, 12, 'curtain');
    img.fillRect(68, 76, 6, 8, C.blue); img.hLine(68, 76, 6, C.cyan);   // letterbox
    plinth(img, 112, 96);
  }),

  // A corner shop that never closes, with a neon sign.
  building('bld_kiosk', 96, 72, (img, rng, glow) => {
    plaster(img, 0, 0, 96, 72, C.slate, rng);
    cornice(img, 96, C.greyDark);
    window(img, glow, 14, 8, 14, 12, 'dark');
    window(img, glow, 66, 8, 14, 12, 'tv');
    // Neon: bright letters plus a soft pink halo in the glow image.
    const sign = 'OPEN 24H';
    const sx = 48 - Math.floor(textWidth(sign) / 2);
    img.fillRect(sx - 3, 26, textWidth(sign) + 6, 11, C.black);
    text(img, sign, sx, 28, C.orchid);
    text(glow, sign, sx, 28, C.orchid);
    for (let x = sx - 3; x < sx + textWidth(sign) + 3; x++) { glow.setPixel(x, 26, C.mauve, 90); glow.setPixel(x, 36, C.mauve, 90); }
    // Lit window full of snacks and magazines.
    img.fillRect(2, 39, 60, 31, C.greyDark);
    lit(img, glow, 4, 41, 56, 27, C.cream);
    for (const shelfY of [50, 59, 67]) {
      lit(img, glow, 4, shelfY, 56, 1, C.silver);
      for (let px = 5; px < 58; px += 4) { const h = rng.int(4, 7); lit(img, glow, px, shelfY - h, 3, h, rng.pick([C.red, C.butter, C.blue, C.green, C.orchid, C.amber])); }
    }
    door(img, glow, 68, 41, 20, 29, C.greyDark, { glass: true, litGlass: true });
    plinth(img, 96, 72, C.black);
  }),

  building('bld_townhouse_b', 48, 88, (img, rng, glow) => {
    plaster(img, 0, 0, 48, 88, C.khaki, rng);
    cornice(img, 48, C.sage);
    window(img, glow, 17, 10, 14, 14, 'dark', { frame: C.cream });
    window(img, glow, 17, 36, 14, 14, 'lit', { frame: C.cream });
    door(img, glow, 16, 62, 15, 26, C.red, { transom: true });
    wallLamp(img, glow, 10, 64);
    img.fillRect(12, 84, 24, 4, C.silver); img.hLine(12, 84, 24, C.cream);
  }),

  // Home: an old brick block. His flat is the dark window, second floor.
  building('bld_home', 176, 96, (img, rng, glow) => {
    bricks(img, 0, 0, 176, 96, C.tan, C.brown, rng);
    cornice(img, 176, C.silver);
    const rows = [
      ['lit', 'dark', 'curtain', 'lit', 'dark', 'tv', 'dark', 'lit'],
      ['dark', 'dark', 'lit', 'blind', 'dark', 'dark', 'curtain', 'dark'],
    ];
    rows.forEach((states, r) => states.forEach((state, i) => window(img, glow, 8 + i * 21, 10 + r * 26, 10, 14, state)));
    img.fillRect(0, 60, 176, 2, C.silver);
    // Entrance: stone surround, lit lobby behind glass doors, number plate.
    img.fillRect(70, 62, 36, 34, C.silver); img.fillRect(72, 62, 32, 34, C.grey);
    lit(img, glow, 76, 68, 24, 26, C.amber);
    lit(img, glow, 77, 69, 22, 18, C.butter);
    img.vLine(88, 68, 26, C.slate); unlit(glow, 88, 68, 1, 26);
    img.strokeRect(76, 68, 24, 26, C.slate); unlit(glow, 76, 68, 24, 1); unlit(glow, 76, 68, 1, 26); unlit(glow, 99, 68, 1, 26); unlit(glow, 76, 93, 24, 1);
    img.fillRect(83, 63, 11, 5, C.navy); text(img, '14', 84, 63, C.cream); text(glow, '14', 84, 63, C.cream);
    wallLamp(img, glow, 64, 70); wallLamp(img, glow, 109, 70);
    img.fillRect(108, 80, 4, 7, C.silver); img.setPixel(109, 82, C.cyan); img.setPixel(110, 84, C.cyan);   // intercom
    ['dark', 'lit'].forEach((state, i) => window(img, glow, 22 + i * 22, 72, 12, 12, state));
    ['curtain', 'dark'].forEach((state, i) => window(img, glow, 122 + i * 22, 72, 12, 12, state));
    img.fillRect(66, 92, 44, 4, C.silver); img.hLine(66, 92, 44, C.cream);   // front step
  }),

  building('bld_end_right', 64, 96, (img, rng, glow) => {
    bricks(img, 0, 0, 64, 96, C.greyDark, C.slate, rng);
    cornice(img, 64, C.slate);
    // A boarded-up window and a "missing cat" poster.
    img.fillRect(14, 16, 18, 20, C.black);
    for (const y of [17, 23, 29]) img.fillRect(12, y, 22, 4, C.tan), img.hLine(12, y + 3, 22, C.brown);
    img.fillRect(40, 66, 12, 15, C.cream); img.fillRect(43, 69, 6, 5, C.greyDark); img.setPixel(44, 70, C.butter); img.setPixel(47, 70, C.butter);
    img.hLine(42, 76, 8, C.slate); img.hLine(42, 78, 6, C.slate);
    plinth(img, 64, 96);
  }),

  // --- Street furniture -------------------------------------------------------
  { name: 'streetlight', w: 22, h: 64, base: 3, glow: true, draw: (img, rng, glow) => {
    img.fillRect(3, 58, 5, 6, C.slate); img.hLine(3, 58, 5, C.greyDark);   // base
    img.fillRect(4, 8, 3, 50, C.slate); img.vLine(4, 8, 50, C.greyDark);   // pole
    img.fillRect(5, 5, 12, 2, C.slate); img.fillRect(4, 6, 2, 3, C.slate); // arm
    img.fillRect(12, 6, 9, 4, C.black); img.hLine(12, 6, 9, C.greyDark);   // lamp head
    lit(img, glow, 13, 10, 7, 2, C.cream);
    lit(img, glow, 14, 12, 5, 1, C.butter, 160);
  } },
  { name: 'bench', w: 32, h: 18, base: 6, draw: (img) => {
    img.fillRect(2, 0, 28, 3, C.brown); img.hLine(2, 0, 28, C.tan);         // back rest
    img.fillRect(2, 4, 28, 2, C.brown); img.hLine(2, 4, 28, C.tan);
    img.fillRect(1, 9, 30, 3, C.tan); img.hLine(1, 9, 30, C.amber); img.hLine(1, 11, 30, C.brown);   // seat
    for (const x of [3, 27]) { img.fillRect(x, 0, 2, 18, C.black); }
  } },
  { name: 'street_bin', w: 12, h: 18, base: 5, draw: (img) => {
    img.fillRect(1, 3, 10, 15, C.moss); img.vLine(2, 4, 13, C.teal); img.vLine(9, 4, 13, C.black);
    img.fillRect(0, 1, 12, 3, C.moss); img.hLine(0, 1, 12, C.teal);
    img.fillRect(3, 0, 6, 1, C.greyDark);
    img.setPixel(5, 6, C.cream); img.setPixel(6, 5, C.silver);              // a bit of rubbish sticking out
  } },
  { name: 'bus_shelter', w: 56, h: 44, base: 5, glow: true, draw: (img, rng, glow) => {
    img.fillRect(0, 0, 56, 5, C.slate); img.hLine(0, 0, 56, C.grey); img.hLine(0, 4, 56, C.black);   // roof
    img.fillRect(2, 5, 36, 30, C.indigo); img.strokeRect(2, 5, 36, 30, C.grey);                       // glass back
    for (let i = 0; i < 6; i++) img.setPixel(6 + i, 9 + i, C.navy);
    // The advert panel, lit from inside.
    img.fillRect(39, 5, 15, 30, C.greyDark);
    lit(img, glow, 40, 6, 13, 28, C.cream);
    lit(img, glow, 41, 8, 11, 12, C.cyan); lit(img, glow, 43, 11, 7, 7, C.mint);
    lit(img, glow, 41, 23, 11, 2, C.red); lit(img, glow, 41, 27, 8, 1, C.slate);
    img.fillRect(6, 28, 28, 3, C.greyDark); img.hLine(6, 28, 28, C.grey);                              // seat
    for (const x of [1, 37, 54]) img.fillRect(x, 5, 2, 39, C.slate);
    text(img, 'BUS', 4, 8, C.butter);
  } },
  { name: 'bus_sign', w: 11, h: 40, base: 2, draw: (img) => {
    img.fillRect(5, 9, 2, 31, C.grey);
    img.fillRect(1, 0, 9, 9, C.red); img.fillRect(0, 1, 11, 7, C.red);
    img.fillRect(2, 2, 7, 5, C.cream); img.hLine(3, 4, 5, C.red);
    img.fillRect(3, 12, 6, 8, C.cream); for (const y of [14, 16, 18]) img.hLine(4, y, 4, C.slate);   // timetable
  } },
  { name: 'hydrant', w: 10, h: 14, base: 4, draw: (img) => {
    img.fillRect(2, 3, 6, 10, C.red); img.vLine(2, 3, 10, C.blush); img.vLine(7, 3, 10, C.brown);
    img.fillRect(3, 0, 4, 3, C.red); img.fillRect(0, 6, 10, 3, C.red); img.hLine(0, 6, 10, C.blush);
    img.fillRect(1, 13, 8, 1, C.brown);
  } },
  { name: 'newspaper_box', w: 14, h: 18, base: 5, draw: (img) => {
    img.fillRect(1, 0, 12, 14, C.blue); img.vLine(1, 0, 14, C.cyan); img.vLine(12, 0, 14, C.navy);
    img.fillRect(3, 3, 8, 6, C.cream); img.hLine(4, 4, 6, C.slate); img.hLine(4, 6, 4, C.greyDark);
    img.fillRect(2, 14, 2, 4, C.black); img.fillRect(10, 14, 2, 4, C.black);
  } },
  { name: 'street_tree', w: 32, h: 58, base: 4, draw: (img, rng) => {
    img.fillRect(6, 52, 20, 6, C.black); for (let x = 8; x < 26; x += 3) img.vLine(x, 53, 4, C.greyDark);   // tree grate
    img.fillRect(14, 26, 4, 28, C.brown); img.vLine(14, 26, 28, C.tan);
    const blob = (cx, cy, r, colour) => {
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) img.setPixel(cx + x, cy + y, colour);
    };
    blob(16, 18, 13, C.moss); blob(9, 22, 8, C.moss); blob(23, 22, 8, C.moss);
    blob(14, 14, 8, C.green); blob(21, 18, 5, C.green);
    for (let i = 0; i < 30; i++) img.setPixel(rng.int(5, 27), rng.int(6, 30), rng.pick([C.lime, C.moss, C.black]));
  } },
  { name: 'dumpster', w: 36, h: 24, base: 10, draw: (img) => {
    img.fillRect(1, 6, 34, 15, C.moss); img.hLine(1, 6, 34, C.teal); img.vLine(34, 6, 15, C.black);
    img.fillRect(0, 2, 36, 5, C.black); img.hLine(0, 2, 36, C.slate);   // lid, propped open a crack
    img.setPixel(10, 5, C.cream); img.setPixel(11, 5, C.butter);
    for (const x of [4, 28]) img.fillRect(x, 21, 4, 3, C.black);
    img.fillRect(14, 10, 8, 4, C.greyDark);
  } },
  { name: 'a_board', w: 12, h: 16, base: 3, draw: (img) => {
    img.fillRect(1, 0, 10, 15, C.brown); img.fillRect(2, 1, 8, 12, C.black);
    img.hLine(3, 3, 5, C.cream); img.hLine(3, 6, 6, C.blush); img.hLine(3, 9, 4, C.cream);
    img.fillRect(0, 15, 2, 1, C.brown); img.fillRect(10, 15, 2, 1, C.brown);
  } },
  { name: 'planter', w: 28, h: 16, base: 6, draw: (img, rng) => {
    img.fillRect(0, 8, 28, 8, C.greyDark); img.hLine(0, 8, 28, C.grey);
    for (let i = 0; i < 40; i++) img.setPixel(rng.int(1, 26), rng.int(0, 8), rng.pick([C.moss, C.green, C.moss, C.red]));
  } },
  // Cars drive along the road (not placed in the map: StreetScene sends them).
  ...['car_blue', 'car_red', 'car_cream'].map((name, i) => ({ name, w: 48, h: 20, base: 0, glow: true, draw: (img, rng, glow) => {
    const body = [C.navy, C.brown, C.silver][i];
    img.fillRect(10, 2, 26, 8, shadowOf(body));                     // roof and windows
    img.fillRect(12, 3, 10, 6, C.indigo); img.fillRect(24, 3, 10, 6, C.indigo);
    img.setPixel(14, 4, C.navy); img.setPixel(26, 4, C.navy);
    img.fillRect(1, 9, 46, 7, body); img.hLine(1, 9, 46, highlightOf(body)); img.hLine(1, 15, 46, shadowOf(body));
    img.vLine(23, 10, 5, shadowOf(body));                            // door line
    for (const x of [7, 33]) { img.fillRect(x, 13, 8, 7, C.black); img.fillRect(x + 2, 15, 4, 3, C.grey); }   // wheels
    lit(img, glow, 45, 10, 2, 3, C.cream);                          // headlight (front = right)
    lit(img, glow, 1, 10, 1, 3, C.red);                             // tail light
  } })),
];

