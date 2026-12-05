// Branding pictures: the studio logo for the splash screen, and the app icons
// used when the game is installed ("Add to Home Screen").
//
// The icon is drawn at 32x32 and then enlarged by whole numbers, so it stays
// crisp pixel art at every size.

import { PixelImage } from '../lib/PixelImage.mjs';
import { PALETTE as C } from '../../src/data/palette.js';

// The studio logo: a little ghost fish (wavy ghost tail instead of fins).
export function makeStudioLogo() {
  const img = new PixelImage(22, 16);
  img.drawPattern(0, 0, [
    '.......######.........',
    '.....##########.......',
    '...#############....#.',
    '..###############..##.',
    '.#################.###',
    '.###KK############.###',
    '.###KK################',
    '.#################.###',
    '..###############..##.',
    '...#############....#.',
    '....############......',
    '....############......',
    '....##.###.###.#......',
    '....#...#...#...#.....',
  ], { '#': C.cream, K: C.black });
  // Shading on the underside, and a rosy cheek.
  for (let x = 2; x < 18; x++) if (img.isFilled(x, 9)) img.setPixel(x, 9, C.silver);
  for (let x = 4; x < 16; x++) if (img.isFilled(x, 11)) img.setPixel(x, 11, C.silver);
  img.setPixel(4, 8, C.blush);
  img.setPixel(7, 2, C.cream); img.setPixel(8, 2, C.cream);
  return img;
}

// The game icon: a figure in a coat under a streetlight, at night.
function makeIconArt() {
  const img = new PixelImage(32, 32);
  img.fillRect(0, 0, 32, 32, C.plumDark);
  img.fillRect(0, 22, 32, 10, C.indigo);
  // Distant buildings with a few lit windows.
  for (const [x, top, w] of [[0, 14, 6], [6, 10, 5], [20, 12, 6], [26, 16, 6]]) {
    img.fillRect(x, top, w, 22 - top, C.indigo);
    for (let y = top + 2; y < 21; y += 3) img.setPixel(x + 2, y, (x + y) % 4 ? C.navy : C.amber);
  }
  img.setPixel(24, 4, C.cream); img.setPixel(25, 4, C.silver); img.setPixel(24, 5, C.silver);   // moon
  // Streetlight: a cone of light down to a pool on the pavement.
  for (let y = 8; y < 27; y++) {
    const half = Math.floor((y - 8) / 2);
    img.hLine(9 - half, y, 3 + half * 2, y > 24 ? C.mauve : C.dusk);
  }
  img.vLine(4, 6, 22, C.slate); img.vLine(5, 6, 22, C.greyDark);
  img.fillRect(4, 5, 7, 1, C.slate); img.fillRect(8, 6, 5, 2, C.black); img.hLine(8, 8, 5, C.butter);
  // The figure, just outside the light: cap, coat, mustard scarf.
  img.drawPattern(20, 12, [
    '.CCC..',
    'CCCCC.',
    '.KKK..',
    '.SSS..',
    'BBBBB.',
    'BBBBB.',
    'BBBBB.',
    'BBBBB.',
    'BBBBB.',
    'BBBBB.',
    'BBBBB.',
    '.B.B..',
    '.B.B..',
    '.B.B..',
  ], { C: C.slate, K: C.black, S: C.amber, B: C.black });
  img.vLine(20, 16, 7, C.slate);                                  // light catching the edge of the coat
  img.fillRect(0, 31, 32, 1, C.black);
  return img;
}

// Enlarges a picture by a whole number, with an optional border of `background`.
function enlarge(source, factor, size, background) {
  const img = new PixelImage(size, size);
  img.fillRect(0, 0, size, size, background);
  const offset = Math.floor((size - source.width * factor) / 2);
  for (let y = 0; y < source.height; y++) {
    for (let x = 0; x < source.width; x++) {
      const i = (y * source.width + x) * 4;
      if (source.pixels[i + 3] === 0) continue;
      const colour = (source.pixels[i] << 16) | (source.pixels[i + 1] << 8) | source.pixels[i + 2];
      img.fillRect(offset + x * factor, offset + y * factor, factor, factor, colour);
    }
  }
  return img;
}

// Icon sizes browsers ask for. 180 is the iPhone home-screen size.
export function makeIcons() {
  const art = makeIconArt();
  return {
    'icon-192.png': enlarge(art, 6, 192, C.plumDark),
    'icon-512.png': enlarge(art, 16, 512, C.plumDark),
    'apple-touch-icon.png': enlarge(art, 5, 180, C.plumDark),
    'favicon-32.png': enlarge(art, 1, 32, C.plumDark),
  };
}
