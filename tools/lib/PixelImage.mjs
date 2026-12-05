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
    x = Math.round(x); y = Math.round(y);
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

  // Draws a picture written as text rows. Each character is looked up in
  // `colours` (e.g. { H: 0x45444f }); characters not in the map are skipped.
  drawPattern(x, y, rows, colours) {
    rows.forEach((row, ry) => [...row].forEach((ch, rx) => {
      if (colours[ch] !== undefined && colours[ch] !== null) this.setPixel(x + rx, y + ry, colours[ch]);
    }));
  }

  hLine(x, y, length, colour) { this.fillRect(x, y, length, 1, colour); }
  vLine(x, y, length, colour) { this.fillRect(x, y, 1, length, colour); }

  // Copies a rectangle from another PixelImage (transparent pixels are skipped).
  blit(source, sx, sy, w, h, dx, dy, { flipX = false } = {}) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const fromX = flipX ? sx + w - 1 - x : sx + x;
      const i = ((sy + y) * source.width + fromX) * 4;
      if (source.pixels[i + 3] === 0) continue;
      const colour = (source.pixels[i] << 16) | (source.pixels[i + 1] << 8) | source.pixels[i + 2];
      this.setPixel(dx + x, dy + y, colour, source.pixels[i + 3]);
    }
  }

  save(path) {
    writeFileSync(path, encodePng(this.width, this.height, this.pixels));
  }
}
