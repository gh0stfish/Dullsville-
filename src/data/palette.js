// The one colour palette for the whole game.
//
// Palette: "CC-29" by Alpha6 (29 colours, free to use, from lospec.com).
// Chosen because it is muted: warm browns and creams for the store, dusky
// blues and purples for the night street and the apartment. (It replaced the
// brighter Endesga 32.) It still needs final sign-off (brief section 16).
//
// If it changes, update the hex values here and run `npm run assets`.
// The same colours are saved for art tools in /assets/palette/
// (.gpl works in Aseprite, LibreSprite, Krita and GIMP; .hex works in Piskel/Lospec).
//
// Names describe the colour, so code reads `PALETTE.cream` instead of a mystery number.

export const PALETTE = {
  cream:     0xf2f0e5,  // the lightest colour: use instead of pure white
  silver:    0xb8b5b9,
  grey:      0x868188,
  greyDark:  0x646365,
  slate:     0x45444f,
  indigo:    0x3a3858,
  black:     0x212123,  // the darkest colour: outlines, deep shadows
  plumDark:  0x352b42,
  navy:      0x43436a,
  blue:      0x4b80ca,
  cyan:      0x68c2d3,
  mint:      0xa2dcc7,
  butter:    0xede19e,
  amber:     0xd3a068,
  red:       0xb45252,
  mauve:     0x6a536e,
  plum:      0x4b4158,
  brown:     0x80493a,
  tan:       0xa77b5b,
  skin:      0xe5ceb4,
  lime:      0xc2d368,
  green:     0x8ab060,
  teal:      0x567b79,
  moss:      0x4e584a,
  khaki:     0x7b7243,
  sage:      0xb2b47e,
  blush:     0xedc8c4,
  orchid:    0xcf8acb,
  dusk:      0x5f556a,
};

// Turns 0xRRGGBB into "#rrggbb" for places that want a CSS colour string.
export function toCss(colour) {
  return '#' + colour.toString(16).padStart(6, '0');
}
