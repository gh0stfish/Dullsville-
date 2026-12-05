// The paper map of Dullsville (chapter 1): the folded town map Todd finds on
// a bench at the station, and the picture of it opened out.
//
// The map is drawn FROM the real town map (assets/maps/town.json), so if the
// town changes, the paper map follows: every ground tile becomes a pixel and
// a half of paper (roads, the railway, the river, fields, the park) and every
// building becomes a little block, in faded printer's ink on old paper.
//
// The place names are NOT drawn here: the game writes them on top in its own
// font (src/data/townMap.js), with "you are here" and the destination.

import { PALETTE as C } from '../../src/data/palette.js';
import { PixelImage } from '../lib/PixelImage.mjs';
import { text, textWidth } from './street.mjs';

// Keep in step with src/data/townMap.js.
export const PAPER_MAP = {
  scale: 1.5,               // paper pixels per town tile
  margin: 10,               // plain paper around the printed map
};

// Mixes two colours: t = 0 gives a, t = 1 gives b.
function mix(a, b, t) {
  const ch = (c, s) => (c >> s) & 0xff;
  const m = (s) => Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * t);
  return (m(16) << 16) | (m(8) << 8) | m(0);
}
const hash = (x, y) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 1000 / 1000;

const PAPER = mix(C.cream, C.butter, 0.3);          // old, slightly yellowed paper
const INK = mix(C.slate, C.brown, 0.35);            // faded dark ink
const INK_SOFT = mix(PAPER, INK, 0.55);

// What each ground tile is, from its name in the tileset.
function kindOfTile(name) {
  if (!name) return 'grass';
  if (name === 'town_rail') return 'rail';
  if (name.startsWith('town_water') || name.startsWith('town_bank')) return 'water';
  if (/^town_(road|kerb|crossing|parapet|parking)/.test(name)) return 'road';
  if (/^town_(sidewalk|plaza|platform)/.test(name)) return 'paved';
  if (name.startsWith('town_field')) return 'field';
  if (name === 'town_dirt') return 'path';
  return 'grass';
}

// Small things the map leaves out (or draws as a dot).
const TREES = /^town_(tree|pine|bush)/;
const LEFT_OUT = /^town_(bench|lamp|fence|mailbox|flowerbed|hedge|grave|duck_pond|bridge_rail|gas_pump|motel_sign|welcome_sign)/;
const HOUSES = /^town_house/;

export function makeTownPaperMap(town, { park }) {
  const { scale, margin } = PAPER_MAP;
  const mapW = Math.round(town.width * scale);
  const mapH = Math.round(town.height * scale);
  const W = mapW + margin * 2, H = mapH + margin * 2;
  const img = new PixelImage(W, H);

  // --- Look-up tables from the Tiled file ------------------------------------
  const tileNames = {};
  for (const set of town.tilesets) {
    for (const tile of set.tiles ?? []) {
      const gid = set.firstgid + tile.id;
      const named = tile.properties?.find((p) => p.name === 'name')?.value;
      const fromImage = tile.image?.match(/([a-z0-9_]+)\.png$/)?.[1];
      tileNames[gid] = named ?? fromImage;
    }
  }
  const ground = town.layers.find((l) => l.name === 'ground').data;
  const kind = (tx, ty) => {
    if (tx < 0 || ty < 0 || tx >= town.width || ty >= town.height) return 'edge';
    const k = kindOfTile(tileNames[ground[ty * town.width + tx]]);
    const inPark = tx >= park.x && tx < park.x + park.w && ty >= park.y && ty < park.y + park.h;
    return k === 'grass' && inPark ? 'park' : k;
  };
  // The kind under a paper pixel of the printed map.
  const kindAt = (mx, my) => kind(Math.floor(mx / scale), Math.floor(my / scale));

  // --- Paper -------------------------------------------------------------------
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
    let c = mix(PAPER, C.cream, hash(x, y) < 0.08 ? 0.5 : 0);           // a few lighter flecks
    if (edge < 5) c = mix(c, C.amber, (5 - edge) / 5 * 0.4);              // edges browned with handling
    if (hash(x * 3, y * 7) < 0.012) c = mix(c, C.tan, 0.35);              // the odd brown spot
    img.setPixel(x, y, c);
  }

  // --- The printed map ---------------------------------------------------------
  const colourOf = {
    grass: mix(PAPER, C.green, 0.2),
    park: mix(PAPER, C.green, 0.42),
    field: mix(PAPER, C.sage, 0.3),
    path: mix(PAPER, C.tan, 0.3),
    paved: mix(PAPER, C.silver, 0.32),
    road: mix(C.cream, PAPER, 0.25),
    water: mix(PAPER, C.blue, 0.38),
    rail: mix(PAPER, C.silver, 0.25),
  };
  const put = (mx, my, c) => img.setPixel(margin + mx, margin + my, c);
  for (let my = 0; my < mapH; my++) for (let mx = 0; mx < mapW; mx++) {
    const k = kindAt(mx, my);
    let c = colourOf[k];
    if (k === 'field' && (mx + my) % 3 === 0) c = mix(PAPER, C.khaki, 0.38);   // ploughed rows
    if (k === 'park' && hash(mx, my) < 0.06) c = mix(PAPER, C.green, 0.6);
    // Ink along the edges of roads and water, like a printed map.
    const differs = (dx, dy) => kindAt(mx + dx, my + dy) !== k && kindAt(mx + dx, my + dy) !== 'edge';
    const onEdge = differs(1, 0) || differs(-1, 0) || differs(0, 1) || differs(0, -1);
    if (k === 'road' && onEdge && kindAt(mx, my) === 'road') c = INK_SOFT;
    if (k === 'water' && onEdge) c = mix(PAPER, C.blue, 0.7);
    put(mx, my, c);
  }
  // The railway: a line with sleepers across it.
  const railRows = [];
  for (let my = 0; my < mapH; my++) if (kindAt(1, my) === 'rail') railRows.push(my);
  if (railRows.length) {
    const mid = railRows[Math.floor(railRows.length / 2)];
    for (let mx = 0; mx < mapW; mx++) {
      put(mx, mid, INK);
      if (mx % 3 === 0) { put(mx, mid - 1, INK_SOFT); put(mx, mid + 1, INK_SOFT); }
    }
  }

  // Buildings as blocks, trees as dots.
  const props = town.layers.find((l) => l.name === 'props').objects;
  const toMap = (v) => Math.round((v / town.tilewidth) * scale);
  for (const p of props) {
    const name = tileNames[p.gid] ?? '';
    if (TREES.test(name)) {
      const tx = toMap(p.x + p.width / 2), ty = toMap(p.y - 4);
      const dark = name.includes('pine') ? mix(C.moss, C.teal, 0.4) : mix(C.green, C.moss, 0.55);
      put(tx, ty, dark); put(tx + 1, ty, dark); put(tx, ty - 1, mix(C.green, PAPER, 0.3)); put(tx + 1, ty - 1, dark);
      continue;
    }
    if (LEFT_OUT.test(name)) continue;
    const x0 = toMap(p.x), x1 = Math.max(x0 + 2, toMap(p.x + p.width) - 1);
    const y0 = toMap(p.y - p.height * 0.75), y1 = Math.max(y0 + 2, toMap(p.y) - 1);
    const roof = HOUSES.test(name) ? mix(C.red, PAPER, 0.35) : mix(C.brown, PAPER, 0.22);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const border = x === x0 || x === x1 || y === y0 || y === y1;
      put(x, y, border ? INK : roof);
    }
    // A soft shadow to the right and below, so the blocks stand up off the paper.
    for (let y = y0 + 1; y <= y1 + 1; y++) put(x1 + 1, y, mix(colourOf.grass, INK, 0.25));
    for (let x = x0 + 1; x <= x1; x++) put(x, y1 + 1, mix(colourOf.grass, INK, 0.25));
  }

  // A double rule around the printed map.
  img.strokeRect(margin - 1, margin - 1, mapW + 2, mapH + 2, INK);
  img.strokeRect(margin - 3, margin - 3, mapW + 6, mapH + 6, INK_SOFT);

  // --- The title and the compass -----------------------------------------------
  const title = 'DULLSVILLE';
  const tw = textWidth(title);
  const box = { x: margin + 3, y: margin + 3, w: tw + 8, h: 19 };
  img.fillRect(box.x, box.y, box.w, box.h, PAPER);
  img.strokeRect(box.x, box.y, box.w, box.h, INK);
  img.strokeRect(box.x + 2, box.y + 2, box.w - 4, box.h - 4, INK_SOFT);
  text(img, title, box.x + 4, box.y + 4, mix(C.red, C.brown, 0.5));
  for (let x = box.x + 4; x < box.x + box.w - 4; x += 2) img.setPixel(x, box.y + 13, INK_SOFT);
  // N and an arrow, top right.
  const cx = margin + mapW - 9, cy = margin + 14;
  img.fillRect(cx - 5, cy - 11, 11, 19, PAPER);
  text(img, 'N', cx - 2, cy - 10, INK);
  for (let i = 0; i < 9; i++) img.setPixel(cx, cy - 2 + i, INK);
  img.setPixel(cx - 1, cy - 1, INK); img.setPixel(cx + 1, cy - 1, INK);
  img.setPixel(cx - 2, cy, INK); img.setPixel(cx + 2, cy, INK);
  img.setPixel(cx - 1, cy + 6, INK_SOFT); img.setPixel(cx + 1, cy + 6, INK_SOFT);

  // --- Fold creases (it was folded in four) ------------------------------------
  const foldX = Math.round(W / 2), foldY = Math.round(H / 2);
  const shade = (x, y, colour, t) => {
    const i = (y * W + x) * 4;
    const was = (img.pixels[i] << 16) | (img.pixels[i + 1] << 8) | img.pixels[i + 2];
    img.setPixel(x, y, mix(was, colour, t));
  };
  for (let y = 0; y < H; y++) { shade(foldX, y, C.black, 0.16); shade(foldX + 1, y, C.cream, 0.22); }
  for (let x = 0; x < W; x++) { shade(x, foldY, C.black, 0.16); shade(x, foldY + 1, C.cream, 0.22); }

  // Dog-eared corners.
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [W - 1, 0], [W - 2, 0], [W - 1, 1], [0, H - 1], [0, H - 2], [1, H - 1], [W - 1, H - 1], [W - 2, H - 1], [W - 1, H - 2]]) {
    img.setPixel(x, y, 0, 0);
  }
  return img;
}

// The folded map lying on the bench (a prop): paper folded small, a bit of
// green and blue print showing, and the red title.
export const TOWN_MAP_PROPS = [
  { name: 'town_map_folded', w: 10, h: 7, base: 7, draw: (img) => {
    img.fillRect(0, 1, 10, 6, PAPER);
    img.fillRect(1, 0, 9, 1, mix(PAPER, C.cream, 0.5));
    img.fillRect(1, 2, 3, 2, mix(PAPER, C.green, 0.4));
    img.fillRect(5, 4, 4, 1, mix(PAPER, C.blue, 0.45));
    img.hLine(1, 5, 3, INK_SOFT);
    img.fillRect(5, 2, 4, 1, mix(C.red, C.brown, 0.5));
    img.vLine(4, 1, 6, mix(PAPER, C.black, 0.25));              // the fold
    img.hLine(0, 6, 10, mix(PAPER, C.black, 0.3));              // its shadow edge
  } },
];
