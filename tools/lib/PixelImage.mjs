// A very small drawing surface for making placeholder pixel art in Node.
// Colours are 0xRRGGBB numbers (the same format as src/data/palette.js).

import { writeFileSync } from 'node:fs';
import { encodePng } from './png.mjs';

export class PixelImage {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.pixels = new Uint8Array(width * height * 4); // starts fully transparent
  }

  setPixel(x, y, colour, alpha = 255) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const i = (y * this.width + x) * 4;
    this.pixels[i] = (colour >> 16) & 0xff;
    this.pixels[i + 1] = (colour >> 8) & 0xff;
    this.pixels[i + 2] = colour & 0xff;
    this.pixels[i + 3] = alpha;
  }

  isFilled(x, y) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false;
    return this.pixels[(y * this.width + x) * 4 + 3] > 0;
  }

  fillRect(x, y, w, h, colour, alpha = 255) {
    for (let py = y; py < y + h; py++) {
      for (let px = x; px < x + w; px++) this.setPixel(px, py, colour, alpha);
    }
  }

  // Draws a 1px border around the inside edge of a rectangle.
  strokeRect(x, y, w, h, colour) {
    this.fillRect(x, y, w, 1, colour);
    this.fillRect(x, y + h - 1, w, 1, colour);
    this.fillRect(x, y, 1, h, colour);
    this.fillRect(x + w - 1, y, 1, h, colour);
  }

  // Gives every shape inside the area a 1px dark outline, which keeps small
  // sprites readable against any background.
  outline(areaX, areaY, areaW, areaH, colour) {
    // Only look inside the area, so a sprite frame never bleeds into its neighbour.
    const inside = (x, y) => x >= areaX && y >= areaY && x < areaX + areaW && y < areaY + areaH;
    const filled = (x, y) => inside(x, y) && this.isFilled(x, y);
    const toPaint = [];
    for (let y = areaY; y < areaY + areaH; y++) {
      for (let x = areaX; x < areaX + areaW; x++) {
        if (filled(x, y)) continue;
        if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) {
          toPaint.push([x, y]);
        }
      }
    }
    for (const [x, y] of toPaint) this.setPixel(x, y, colour);
  }

  save(path) {
    writeFileSync(path, encodePng(this.width, this.height, this.pixels));
  }
}
