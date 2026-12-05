// Small interface graphics: assets/ui/*.png

import { PixelImage } from '../lib/PixelImage.mjs';
import { PALETTE as C } from '../../src/data/palette.js';

// The "E" key shown above things you can interact with (brief section 9).
function promptKey() {
  const img = new PixelImage(11, 12);
  img.fillRect(1, 0, 9, 11, C.cream);       // key cap
  img.hLine(1, 10, 9, C.silver);            // its lower edge, so it looks pressable
  img.fillRect(0, 1, 11, 9, C.cream);
  img.fillRect(0, 9, 11, 1, C.silver);
  // The letter E.
  img.vLine(4, 3, 5, C.black);
  img.hLine(4, 3, 3, C.black); img.hLine(4, 5, 2, C.black); img.hLine(4, 7, 3, C.black);
  img.outline(0, 0, 11, 12, C.black);
  return img;
}

// Little triangle that blinks when a dialogue line has finished typing.
function nextArrow() {
  const img = new PixelImage(7, 5);
  img.drawPattern(0, 0, ['#######', '.#####.', '..###..', '...#...'], { '#': C.cream });
  return img;
}

export const UI_IMAGES = { prompt_e: promptKey, next_arrow: nextArrow };
