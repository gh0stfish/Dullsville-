// Character sprite sheets, drawn from hand-made pixel templates.
//
// Every character shares one body template. Letters in the template are
// MATERIALS, not colours, so each character can colour them differently:
//
//   H/h/L hair (light, shadow, highlight)   S/s skin (light, shadow)   E eye
//   N neck            T/t top (shirt, coat...)   A/a apron area (apron, or the top if none)
//   K/k tie column (tie, or the top/apron)   R apron straps on the back
//   b belt / hem      P/p trousers           F/g shoes (near, far)
//   o inner line (drawn in the outline colour)   . transparent
//
// The outer outline is added automatically afterwards.
//
// Sheet layout (final art must keep it):
//   frame 16x32 | columns: 0 idle, 1-4 walk, 5 interact | rows: down, left, right, up

import { PixelImage } from '../lib/PixelImage.mjs';
import { PALETTE as C } from '../../src/data/palette.js';
import { shadowOf, highlightOf } from './shading.mjs';

export const FRAME_W = 16;
export const FRAME_H = 32;
const OUTLINE = C.black;

// ---------------------------------------------------------------------------
// Body templates (facing down, up and right; left is right mirrored).
// ---------------------------------------------------------------------------

const LEGS_FRONT = [
  '....PPp..pPp....',
  '....PPp..pPp....',
  '....PPp..pPp....',
  '....PPp..pPp....',
  '....FFF..FFF....',
  '....FFg..FFg....',
];

const DOWN = [
  '................',
  '................',
  '................',
  '.....HHHHHH.....',
  '....HHLLHHHH....',
  '....HHHHHHHh....',
  '....HhSSSShh....',
  '....HSSSSSSh....',
  '....SESSSSES....',
  '....SSSSSSSS....',
  '....sSSSSSSs....',
  '.....sSSSSs.....',
  '......NNNN......',
  '....TTTKKTTT....',
  '...TTTTKKTTTt...',
  '..TTTTTKKTTTtt..',
  '..TtoAAkkAAott..',
  '..TtoAAkkAAott..',
  '..TtoAAAAAaott..',
  '..TtoAAAAAaott..',
  '..TtoAAAAAaott..',
  '..SsoAAAAAaoss..',
  '....bbbbbbbb....',
  '....PPPPPPPp....',
  '....PPPPPPPp....',
  ...LEGS_FRONT,
  '................',
];

const UP = [
  '................',
  '................',
  '................',
  '.....HHHHHH.....',
  '....HHHLHHHH....',
  '....HHHHHHHH....',
  '....HHHHHHHh....',
  '....HHHHHHHh....',
  '....HHHHHHHh....',
  '....hHHHHHHh....',
  '....shhhhhhs....',
  '.....sSSSSs.....',
  '......NNNN......',
  '....TTTTTTTT....',
  '...TTTTTTTTTt...',
  '..TTTRTTTTRTtt..',
  '..TtoTRTTRTott..',
  '..TtoTTRRTTott..',
  '..TtoTTRRTTott..',
  '..TtoTTTTTtott..',
  '..TtoTTTTTtott..',
  '..SsoTTTTTtoss..',
  '....bbbbbbbb....',
  '....PPPPPPPp....',
  '....PPPPPPPp....',
  ...LEGS_FRONT,
  '................',
];

const LEGS_SIDE_STAND = [
  '......PPPPp.....',
  '......PPPPp.....',
  '......PPPPp.....',
  '......PPPPp.....',
  '......FFFFFF....',
  '......FFFFFg....',
];
// Near leg forward / near leg back. The far leg is drawn darker.
const LEGS_SIDE_STRIDE_A = [
  '.....pPPPPp.....',
  '....pp..PPp.....',
  '....pp...PPp....',
  '...pp....PPp....',
  '..ggg....FFFFF..',
  '..ggg....FFFFg..',
];
const LEGS_SIDE_STRIDE_B = [
  '.....PPPPpp.....',
  '....PPp..pp.....',
  '....PPp...pp....',
  '...PPp....pp....',
  '..FFFF....ggg...',
  '..FFFg....ggg...',
];

const RIGHT = [
  '................',
  '................',
  '................',
  '.....HHHHH......',
  '....HHHLLHH.....',
  '....HHHHHHHH....',
  '....HHHHHSSS....',
  '....HHHHSSSS....',
  '....hHHSSSES....',
  '....hhSSSSSSS...',
  '.....hSSSSsS....',
  '......sSSSs.....',
  '......NNNN......',
  '.....TTTTTT.....',
  '.....TTTTTTA....',
  '.....TottTAA....',
  '.....TottTAA....',
  '.....TottTAA....',
  '.....TottTAa....',
  '.....TottTAa....',
  '.....TottTAa....',
  '.....ToSsTAa....',
  '.....bbbbbbb....',
  '.....PPPPPPp....',
  '.....PPPPPPp....',
  ...LEGS_SIDE_STAND,
  '................',
];

// "Interact" poses replace part of the body: { firstRow, rows }.
const INTERACT = {
  // Hands held out in front, as if taking something from the counter.
  down: { firstRow: 18, rows: [
    '..ttoAAAAAaott..',
    '...tSSAAAASSt...',
    '....SsAAAAsS....',
    '.....AAAAAa.....',
  ] },
  // Both arms raised, reaching to a high shelf.
  up: { firstRow: 4, rows: [
    '..S.HHHLHHHH.S..',
    '..sTHHHHHHHHTs..',
    '..TtHHHHHHHhtT..',
    '..TtHHHHHHHhtT..',
    '..TtHHHHHHHhtT..',
    '..TthHHHHHHhtT..',
    '..Ttshhhhhhstt..',
    '..Tt.sSSSSs.tt..',
    '..Tt..NNNN..tt..',
    '..TtTTTTTTTTtt..',
    '...TTTTTTTTTt...',
    '....TRTTTTRT....',
    '....TTRTTRTT....',
    '....TTTRRTTT....',
    '....TTTRRTTT....',
    '....TTTTTTTt....',
    '....TTTTTTTt....',
    '....TTTTTTTt....',
  ] },
  // One arm stretched forward.
  right: { firstRow: 15, rows: [
    '.....TTTTTTA....',
    '.....TTTTTTttSs.',
    '.....TTTTTAttts.',
    '.....TTTTTAa....',
    '.....TTTTTAa....',
    '.....TTTTTAa....',
    '.....TTTTTAa....',
  ] },
};

// ---------------------------------------------------------------------------
// Accessories, drawn on top of the body: { firstRow, rows } per direction.
// ---------------------------------------------------------------------------

const ACCESSORIES = {
  cap: {
    down:  { firstRow: 2, rows: ['.....CCCCCC.....', '....CCCCCCCC....', '....CCCCCCCC....', '....cccccccc....', '...cccccccccc...'] },
    up:    { firstRow: 2, rows: ['.....CCCCCC.....', '....CCCCCCCC....', '....CCCCCCCC....', '....CCCCCCCC....', '....cccccccc....'] },
    right: { firstRow: 2, rows: ['.....CCCCC......', '....CCCCCCC.....', '....CCCCCCCC....', '....cccccccc....', '.........ccccc..'] },
  },
  headphones: {
    down:  { firstRow: 2, rows: ['.....JJJJJJ.....', '....J......J....', '................', '................', '...J........J...', '...J........J...', '...J........J...'] },
    up:    { firstRow: 2, rows: ['.....JJJJJJ.....', '....J......J....', '................', '................', '...J........J...', '...J........J...', '...J........J...'] },
    right: { firstRow: 2, rows: ['.....JJJJJ......', '.......J........', '.......J........', '.......J........', '......JJJ.......', '......JJJ.......', '......JJJ.......'] },
  },
  glasses: {
    down:  { firstRow: 8, rows: ['....GEGGGGEG....'] },
    right: { firstRow: 8, rows: ['........GGEG....'] },
  },
  scarf: {
    down:  { firstRow: 12, rows: ['.....XXXXXX.....', '....XxXXXXxX....', '.........Xx.....', '.........Xx.....', '.........xx.....'] },
    up:    { firstRow: 12, rows: ['.....XXXXXX.....', '....XXXXXXXX....'] },
    right: { firstRow: 12, rows: ['.....XXXXXX.....', '.....XXXXXXx....', '..........Xx....', '..........xx....'] },
  },
  longCoat: {
    down:  { firstRow: 22, rows: ['....TTTotTTt....', '....TTTotTTt....', '....TTTotTTt....', '....TTTotTTt....', '....tTTotTtt....', '....tttottt.....'] },
    up:    { firstRow: 22, rows: ['....TTTTTTTt....', '....TTTTTTTt....', '....TTTTTTTt....', '....TTTotTTt....', '....tTTotTtt....', '....tttottt.....'] },
    right: { firstRow: 22, rows: ['.....TTTTTTt....', '.....TTTTTTt....', '.....TTTTTTt....', '....TTTTTTTt....', '....tTTTTTTt....', '....ttttttt.....'] },
  },
  bags: {
    down:  { firstRow: 22, rows: ['.YY..........YY.', 'YYYy........YYYy', 'YYYy........YYYy', 'YYYy........YYYy', 'yyyy........yyyy'] },
    up:    { firstRow: 22, rows: ['.YY..........YY.', 'YYYy........YYYy', 'YYYy........YYYy', 'YYYy........YYYy', 'yyyy........yyyy'] },
    right: { firstRow: 22, rows: ['.......YY.......', '......YYYy......', '......YYYy......', '......YYYy......', '......yyyy......'] },
  },
  clipboard: {
    down:  { firstRow: 16, rows: ['..........WWWW..', '..........WQQW..', '..........WQQW..', '..........WQQW..', '..........WWWW..'] },
    right: { firstRow: 16, rows: ['.........WWWW...', '.........WQQW...', '.........WQQW...', '.........WWWW...'] },
  },
  parcel: {
    down:  { firstRow: 16, rows: ['....WWWWWWWW....', '...SWwWWWWwWS...', '....WWWWWWWW....', '....wwwwwwww....'] },
    right: { firstRow: 15, rows: ['.........WWWWW..', '.........WwWWw..', '.........WWWWW..', '.........wwwww..'] },
  },
  nameTag: {
    down:  { firstRow: 17, rows: ['.....QQ.........'] },
  },
  // Hair down past the shoulders (chapter 1's dream figure).
  longHair: {
    down:  { firstRow: 3, rows: ['.....HHHHHH.....', '....HHLLHHHH....', '...HHHHHHHHhh...', '...HhSSSShhhh...', '...HSSSSSSShh...', '...H........h...', '...H........h...', '...h........h...', '...h........h...', '...h........h...', '..hh........hh..', '..hh........hh..'] },
    up:    { firstRow: 3, rows: ['.....HHHHHH.....', '....HHHLHHHH....', '...HHHHHHHHHh...', '...HHHHHHHHHh...', '...HHHHHHHHHh...', '...HHHHHHHHHh...', '...hHHHHHHHHh...', '...hHHHHHHHHh...', '...hhHHHHHHhh...', '....hHHHHHHh....', '....hhhhhhhh....', '.....hhhhhh.....'] },
    right: { firstRow: 3, rows: ['.....HHHHH......', '...HHHHLLHH.....', '...HHHHHHHHH....', '...HHHHH........', '...HHHH.........', '...HHHH.........', '...hHHh.........', '...hHhh.........', '...hhhh.........', '...hhhh.........', '....hhh.........', '....hh..........'] },
  },
};

// ---------------------------------------------------------------------------

// Overwrites part of a template (array of strings) with another pattern.
// Dots in the overlay leave the template untouched.
function overlay(rows, { firstRow, rows: patch }) {
  const result = rows.map((r) => [...r]);
  patch.forEach((patchRow, i) => [...patchRow].forEach((ch, x) => {
    if (ch !== '.') result[firstRow + i][x] = ch;
  }));
  return result.map((r) => r.join(''));
}

function replaceRows(rows, firstRow, newRows) {
  const result = [...rows];
  newRows.forEach((row, i) => { result[firstRow + i] = row; });
  return result;
}

// Lifts one leg (left = columns 0-7, right = 8-15) by one pixel.
function liftLeg(rows, side) {
  const [from, to] = side === 'left' ? [0, 8] : [8, 16];
  const grid = rows.map((r) => [...r]);
  for (let y = 24; y <= 30; y++) {
    for (let x = from; x < to; x++) grid[y][x] = y < 30 ? grid[y + 1][x] : '.';
  }
  return grid.map((r) => r.join(''));
}

// Moves everything above the hips up one pixel (the bob of a walk cycle).
function bob(rows) {
  const result = [...rows];
  for (let y = 0; y < 24; y++) result[y] = rows[y + 1];
  return result;
}

const mirror = (rows) => rows.map((r) => [...r].reverse().join(''));

// Builds the letter-grid for one frame. dir is down/up/right; column is
// idle | walk1..4 | interact.
function framePattern(spec, dir, column) {
  let rows = { down: DOWN, up: UP, right: RIGHT }[dir];
  if (column === 'interact') rows = overlay(rows, INTERACT[dir]);

  if (dir === 'right') {
    if (column === 'walk1') rows = replaceRows(rows, 25, LEGS_SIDE_STRIDE_A);
    if (column === 'walk3') rows = replaceRows(rows, 25, LEGS_SIDE_STRIDE_B);
  } else {
    if (column === 'walk1') rows = liftLeg(rows, 'left');
    if (column === 'walk3') rows = liftLeg(rows, 'right');
  }

  // Accessories, in the order they should stack.
  const reaching = column === 'interact';
  const wear = ['longCoat', 'longHair', 'scarf', 'cap', 'headphones', 'glasses', 'nameTag', 'bags', 'clipboard', 'parcel']
    .filter((name) => spec[name])
    .filter((name) => !(reaching && ['bags', 'clipboard', 'parcel'].includes(name)));
  for (const name of wear) {
    const patch = ACCESSORIES[name][dir];
    if (patch) rows = overlay(rows, patch);
  }

  if (column === 'walk2' || column === 'walk4') rows = bob(rows);
  return rows;
}

function colourMap(spec) {
  const skinShadow = shadowOf(spec.skin);
  const shoes = spec.shoes ?? C.slate;
  return {
    H: spec.hair, h: shadowOf(spec.hair), L: spec.hairHighlight ?? highlightOf(spec.hair),
    S: spec.skin, s: skinShadow, E: spec.hideEyes ? skinShadow : C.black, N: skinShadow,
    T: spec.top, t: shadowOf(spec.top),
    K: spec.tie ?? spec.top, k: spec.tie ?? spec.apron ?? spec.top,
    A: spec.apron ?? spec.top, a: shadowOf(spec.apron ?? spec.top), R: spec.apron ?? spec.top,
    b: spec.apron ?? spec.belt ?? shadowOf(spec.pants),
    P: spec.pants, p: shadowOf(spec.pants), F: shoes, g: shadowOf(shoes),
    o: OUTLINE,
    C: spec.cap, c: spec.cap && shadowOf(spec.cap),
    J: spec.headphones, G: C.grey,
    X: spec.scarf, x: spec.scarf && shadowOf(spec.scarf),
    Y: spec.bags, y: spec.bags && shadowOf(spec.bags),
    W: spec.clipboard ?? spec.parcel, w: shadowOf(spec.clipboard ?? spec.parcel ?? C.tan),
    Q: C.cream,
  };
}

const DIRECTIONS = ['down', 'left', 'right', 'up'];
const COLUMNS = ['idle', 'walk1', 'walk2', 'walk3', 'walk4', 'interact'];

export function makeCharacterSheet(spec) {
  const img = new PixelImage(FRAME_W * COLUMNS.length, FRAME_H * DIRECTIONS.length);
  const colours = colourMap(spec);
  DIRECTIONS.forEach((dir, row) => COLUMNS.forEach((column, col) => {
    const pattern = dir === 'left' ? mirror(framePattern(spec, 'right', column)) : framePattern(spec, dir, column);
    const ox = col * FRAME_W, oy = row * FRAME_H;
    img.drawPattern(ox, oy, pattern, colours);
    img.outline(ox, oy, FRAME_W, FRAME_H, OUTLINE);
  }));
  return img;
}

// The cast. Each has one or two details that make them easy to tell apart.
export const CHARACTERS = {
  // The protagonist: store apron with name tag, dark hair going grey.
  player: { hair: C.slate, hairHighlight: C.silver, skin: C.skin, top: C.cream, apron: C.teal, nameTag: true, pants: C.indigo, shoes: C.brown },
  // Chapter 1: the same man the next day, in his good navy coat (the one on
  // the coat rack in the apartment) instead of the store apron.
  player_coat: { hair: C.slate, hairHighlight: C.silver, skin: C.skin, top: C.navy, longCoat: true, pants: C.indigo, shoes: C.brown },
  // Chapter 1's dream: a woman seen only as a silhouette. Her face is never
  // drawn (hideEyes) and the game shows her as a dark shape against the light.
  dream_woman: { hair: C.plumDark, skin: C.tan, top: C.plum, longCoat: true, longHair: true, pants: C.plum, shoes: C.plumDark, hideEyes: true },
  // Store manager: pale yellow shirt, red tie, clipboard.
  manager: { hair: C.brown, skin: C.amber, top: C.butter, tie: C.red, pants: C.navy, clipboard: C.tan },
  // The mysterious man: long dark coat, cap shading his eyes, mustard scarf
  // (light enough to stand out once the CCTV footage turns grey).
  stranger: { hair: C.black, skin: C.tan, top: C.slate, longCoat: true, cap: C.plumDark, scarf: C.amber, pants: C.plumDark, shoes: C.black, hideEyes: true },
  // Civilians and store customers.
  civ_office:     { hair: C.black, skin: C.skin, top: C.greyDark, tie: C.blue, pants: C.slate, glasses: true },
  civ_shopper:    { hair: C.brown, skin: C.skin, top: C.red, pants: C.navy, bags: C.cream },
  civ_headphones: { hair: C.plum, skin: C.tan, top: C.green, pants: C.indigo, headphones: C.cyan, shoes: C.cream },
  civ_elderly:    { hair: C.silver, skin: C.blush, top: C.khaki, pants: C.greyDark, glasses: true, shoes: C.brown },
  civ_delivery:   { hair: C.black, skin: C.brown, top: C.amber, cap: C.amber, pants: C.navy, parcel: C.tan },
  civ_pedestrian: { hair: C.amber, skin: C.skin, top: C.mauve, pants: C.navy },
  // More people for the night street (milestone 8), so the crowd isn't clones.
  civ_night_scarf:  { hair: C.brown, skin: C.amber, top: C.navy, scarf: C.red, pants: C.black },
  civ_night_music:  { hair: C.black, skin: C.tan, top: C.teal, pants: C.slate, headphones: C.orchid, shoes: C.cream },
  civ_night_bags:   { hair: C.blush, skin: C.skin, top: C.orchid, pants: C.plumDark, bags: C.amber },
  civ_night_reader: { hair: C.slate, skin: C.brown, top: C.sage, pants: C.indigo, glasses: true, shoes: C.brown },
  civ_jogger:       { hair: C.amber, skin: C.skin, top: C.cyan, pants: C.black, shoes: C.cream },
  // Chapter 1, sequence 2 (the motel).
  // The town's police officer: blue shirt, navy cap and tie, badge.
  police_officer: { hair: C.brown, skin: C.amber, top: C.blue, cap: C.navy, tie: C.navy, nameTag: true, pants: C.navy, shoes: C.black },
  // The motel receptionist: young, purple hair, red motel polo with a name tag.
  receptionist: { hair: C.orchid, skin: C.skin, top: C.red, longHair: true, nameTag: true, pants: C.indigo, shoes: C.cream },
  // Chapter 1, sequence 3 (the first lead).
  // The desk sergeant at the police station: older, grey hair, glasses.
  police_sergeant: { hair: C.silver, skin: C.tan, top: C.blue, tie: C.navy, nameTag: true, glasses: true, pants: C.navy, shoes: C.black },
  // The man outside the station: a plain jacket, a cap pulled down, eyes in
  // shadow. (Deliberately not the colours of anyone seen before.)
  anon_man: { hair: C.black, skin: C.skin, top: C.moss, cap: C.greyDark, pants: C.slate, shoes: C.brown, hideEyes: true },
};

// ---------------------------------------------------------------------------
// Sitting down (chapter 1, the train). Side view, facing right, 16x32 frames:
//   0  sitting, looking ahead        1  sitting, head turned to the window
//      (the window is in the back wall, so we see the back of his head)
// Built from the same body template, so it always matches the walking sheet.
// ---------------------------------------------------------------------------

// Rows 22-31: hips, thighs along the seat (rows 23-24), shins, shoes.
const SEATED_LEGS = [
  '.....bbbbbbb....',
  '.....PPPPPPPPPp.',
  '.....pPPPPPPPPp.',
  '...........PPp..',
  '...........PPp..',
  '...........PPp..',
  '...........PPp..',
  '...........PPp..',
  '...........FFFFF',
  '...........FFFFg',
];

export const SEATED_FRAMES = ['ahead', 'window'];

function seatedPattern(spec, frame) {
  let rows = [...RIGHT.slice(0, 22), ...SEATED_LEGS];
  if (frame === 'window') {
    // The back of the head (from the walking-away template), on the side-on body.
    rows = [...UP.slice(0, 12), ...rows.slice(12)];
  }
  if (spec.longCoat) {
    // The coat's tails fall over the seat behind him.
    rows = overlay(rows, { firstRow: 22, rows: ['.....TTTTTTt....', '....tTT.........', '....tt..........'] });
  }
  return rows;
}

export function makeSeatedSheet(spec) {
  const img = new PixelImage(FRAME_W * SEATED_FRAMES.length, FRAME_H);
  const colours = colourMap(spec);
  SEATED_FRAMES.forEach((frame, col) => {
    img.drawPattern(col * FRAME_W, 0, seatedPattern(spec, frame), colours);
    img.outline(col * FRAME_W, 0, FRAME_W, FRAME_H, OUTLINE);
  });
  return img;
}

// Which characters get a sitting sheet: <name>_seated.png.
export const SEATED_CHARACTERS = ['player_coat', 'civ_elderly'];
