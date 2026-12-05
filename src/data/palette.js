// The one colour palette for the whole game.
//
// PROPOSED palette: "Endesga 32" by Endesga (free to use, from lospec.com).
// It still needs to be confirmed (brief section 16). If it changes, update the
// hex values here and re-run `npm run assets` so the placeholder art follows.
//
// The same colours are saved for art tools in /assets/palette/
// (.gpl works in Aseprite, LibreSprite, Krita and GIMP; .hex works in Piskel/Lospec).
//
// Names describe what the colour is used for in placeholders, so code reads
// as `PALETTE.skin` rather than a mystery hex number.

export const PALETTE = {
  brick:       0xbe4a2f,
  rust:        0xd77643,
  paper:       0xead4aa,
  skin:        0xe4a672,
  skinShadow:  0xb86f50,
  brownDark:   0x733e39,
  plum:        0x3e2731,
  redDark:     0xa22633,
  red:         0xe43b44,
  orange:      0xf77622,
  amber:       0xfeae34,
  yellow:      0xfee761,
  green:       0x63c74d,
  greenMid:    0x3e8948,
  greenDark:   0x265c42,
  teal:        0x193c3e,
  blueDark:    0x124e89,
  blue:        0x0099db,
  cyan:        0x2ce8f5,
  white:       0xffffff,
  greyLight:   0xc0cbdc,
  grey:        0x8b9bb4,
  greyDark:    0x5a6988,
  navy:        0x3a4466,
  navyDark:    0x262b44,
  black:       0x181425,
  magenta:     0xff0044,
  purple:      0x68386c,
  pink:        0xb55088,
  salmon:      0xf6757a,
  peach:       0xe8b796,
  tan:         0xc28569,
};

// Turns 0xRRGGBB into "#rrggbb" for places that want a CSS colour string.
export function toCss(colour) {
  return '#' + colour.toString(16).padStart(6, '0');
}
