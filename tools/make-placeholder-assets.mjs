// Generates every placeholder asset the game loads: pixel font, character
// sprite sheets, tileset, props (furniture), the store map and palette files.
//
//   Run with:  npm run assets      (or: node tools/make-placeholder-assets.mjs)
//
// Why generate files instead of drawing shapes in the game at runtime?
// Because the game then loads ordinary PNGs from /assets. When the final art is
// ready, an artist overwrites a PNG with one that has the same layout and the
// game picks it up with no code changes (milestone 14).
//
// The drawing code lives in tools/art/:
//   characters.mjs  people (hand-made pixel templates + per-character colours)
//   tiles.mjs       floors and walls
//   props.mjs       shelves, fridges, counter, posters...
//   maps.mjs        Tiled maps
//   portraits.mjs   48x48 dialogue portraits with expressions
//   ui.mjs          interface bits (interaction prompt, dialogue arrow)
//   font.mjs        the pixel font
//
// WARNING: running this overwrites the files it writes. Once a file has been
// replaced with real art, remove it from this script.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PixelImage } from './lib/PixelImage.mjs';
import { PALETTE } from '../src/data/palette.js';
import { makeFont } from './art/font.mjs';
import { CHARACTERS, makeCharacterSheet, SEATED_CHARACTERS, makeSeatedSheet } from './art/characters.mjs';
import { makeTileset } from './art/tiles.mjs';
import { PROPS, makeProp } from './art/props.mjs';
import { makeStoreMap } from './art/maps.mjs';
import { makeBackroomMap } from './art/backroom.mjs';
import { makeStreetMap } from './art/streetMap.mjs';
import { makeApartmentMap } from './art/apartmentMap.mjs';
import { makeTownMap, PARK } from './art/townMap.mjs';
import { makeTownPaperMap } from './art/townPaperMap.mjs';
import { PORTRAITS, makePortrait } from './art/portraits.mjs';
import { UI_IMAGES } from './art/ui.mjs';
import { makeStudioLogo, makeIcons } from './art/branding.mjs';
import { CLOSEUP_IMAGES } from './art/closeup.mjs';
import { MOTEL_UI_IMAGES } from './art/motel.mjs';
import { makeMotelMap, makeMotelRoomMap } from './art/motelMap.mjs';
import { makePoliceMap } from './art/policeMap.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = (relativePath) => {
  const full = join(ROOT, relativePath);
  mkdirSync(dirname(full), { recursive: true });
  return full;
};

function makePaletteFiles() {
  const entries = Object.entries(PALETTE);
  const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
  const gpl = ['GIMP Palette', 'Name: Dullsville (CC-29 by Alpha6)', 'Columns: 8', '#']
    .concat(entries.map(([name, c]) => `${rgb(c).map((v) => String(v).padStart(3)).join(' ')}\t${name}`))
    .join('\n') + '\n';
  writeFileSync(out('assets/palette/dullsville.gpl'), gpl);
  writeFileSync(out('assets/palette/dullsville.hex'), entries.map(([, c]) => c.toString(16).padStart(6, '0')).join('\n') + '\n');
  // One pixel per colour: any image editor can pick colours from it.
  const strip = new PixelImage(entries.length, 1);
  entries.forEach(([, c], i) => strip.setPixel(i, 0, c));
  strip.save(out('assets/palette/dullsville-1x.png'));
}

makeFont(out);
for (const [name, spec] of Object.entries(CHARACTERS)) makeCharacterSheet(spec).save(out(`assets/sprites/${name}.png`));
// Sitting poses (chapter 1, the train): assets/sprites/<name>_seated.png.
for (const name of SEATED_CHARACTERS) makeSeatedSheet(CHARACTERS[name]).save(out(`assets/sprites/${name}_seated.png`));
makeTileset().save(out('assets/tilesets/placeholder-tiles.png'));

// Props, plus a small list the game reads to know their sizes and footprints.
// Props with lights also get <name>_glow.png (see tools/art/street.mjs).
for (const prop of PROPS) {
  const { img, glow } = makeProp(prop);
  img.save(out(`assets/props/${prop.name}.png`));
  if (glow) glow.save(out(`assets/props/${prop.name}_glow.png`));
}
const manifest = PROPS.map(({ name, w, h, base, wall, glow }) => ({ name, width: w, height: h, base, wall: !!wall, glow: !!glow }));
writeFileSync(out('assets/props/props.json'), JSON.stringify(manifest, null, 1) + '\n');

for (const [speaker, expressions] of Object.entries(PORTRAITS)) {
  for (const expression of expressions) makePortrait(speaker, expression).save(out(`assets/portraits/${speaker}_${expression}.png`));
}
for (const [name, make] of Object.entries(UI_IMAGES)) make().save(out(`assets/ui/${name}.png`));
makeStudioLogo().save(out('assets/ui/studio_logo.png'));
// The ending: box, ticket, card, flashback figure and the title (tools/art/closeup.mjs).
for (const [name, make] of Object.entries(CLOSEUP_IMAGES)) make().save(out(`assets/ui/${name}.png`));
// Chapter 1: the receptionist's phone game (tools/art/motel.mjs).
for (const [name, make] of Object.entries(MOTEL_UI_IMAGES)) make().save(out(`assets/ui/${name}.png`));
// App icons for "Add to Home Screen" / installing the game (see manifest.webmanifest).
for (const [file, img] of Object.entries(makeIcons())) img.save(out(`assets/icons/${file}`));

writeFileSync(out('assets/maps/store.json'), JSON.stringify(makeStoreMap(), null, 1));
writeFileSync(out('assets/maps/backroom.json'), JSON.stringify(makeBackroomMap(), null, 1));
writeFileSync(out('assets/maps/street.json'), JSON.stringify(makeStreetMap(), null, 1));
writeFileSync(out('assets/maps/apartment.json'), JSON.stringify(makeApartmentMap(), null, 1));
writeFileSync(out('assets/maps/motel.json'), JSON.stringify(makeMotelMap(), null, 1));
writeFileSync(out('assets/maps/motel_room.json'), JSON.stringify(makeMotelRoomMap(), null, 1));
writeFileSync(out('assets/maps/police.json'), JSON.stringify(makePoliceMap(), null, 1));
const town = makeTownMap();
writeFileSync(out('assets/maps/town.json'), JSON.stringify(town));   // big: no indenting
// The paper map of the town (chapter 1), drawn from the town map itself.
makeTownPaperMap(town, { park: PARK }).save(out('assets/ui/town_map_paper.png'));
makePaletteFiles();
console.log('Placeholder assets written to /assets.');
