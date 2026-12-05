// Small helpers for drawing text with the game's one pixel font.

import { FONT_KEY, FONT_LINE_HEIGHT } from '../config.js';
import { PALETTE } from '../data/palette.js';

// Adds a line (or lines, with \n) of pixel text.
// origin 0.5 centres the text on (x, y); 0 puts its top-left corner there.
export function addText(scene, x, y, text, { colour = PALETTE.white, origin = 0, align = 0 } = {}) {
  // Size = the font's native size, so each font pixel is exactly one game pixel.
  return scene.add.bitmapText(x, y, FONT_KEY, text, FONT_LINE_HEIGHT, align)
    .setOrigin(origin)
    .setTint(colour);
}
