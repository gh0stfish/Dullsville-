// Which palette colour to use as the shadow (or highlight) of another.
// Keeping this as a lookup means every material is shaded consistently.

import { PALETTE as C } from '../../src/data/palette.js';

const SHADOW = new Map([
  [C.cream, C.silver], [C.silver, C.grey], [C.grey, C.greyDark], [C.greyDark, C.slate],
  [C.slate, C.black], [C.indigo, C.plumDark], [C.black, C.black], [C.plumDark, C.black],
  [C.navy, C.indigo], [C.blue, C.navy], [C.cyan, C.teal], [C.mint, C.teal],
  [C.butter, C.amber], [C.amber, C.tan], [C.red, C.brown], [C.mauve, C.plum],
  [C.plum, C.plumDark], [C.brown, C.plumDark], [C.tan, C.brown], [C.skin, C.amber],
  [C.lime, C.green], [C.green, C.moss], [C.teal, C.moss], [C.moss, C.black],
  [C.khaki, C.moss], [C.sage, C.khaki], [C.blush, C.tan], [C.orchid, C.mauve], [C.dusk, C.plum],
]);

const HIGHLIGHT = new Map([
  [C.silver, C.cream], [C.grey, C.silver], [C.greyDark, C.grey], [C.slate, C.greyDark],
  [C.black, C.slate], [C.indigo, C.navy], [C.plumDark, C.plum], [C.navy, C.blue],
  [C.blue, C.cyan], [C.cyan, C.mint], [C.teal, C.mint], [C.amber, C.butter], [C.tan, C.amber],
  [C.red, C.blush], [C.plum, C.mauve], [C.mauve, C.orchid], [C.brown, C.tan], [C.moss, C.teal],
  [C.green, C.lime], [C.khaki, C.sage], [C.dusk, C.mauve], [C.butter, C.cream], [C.skin, C.cream],
]);

export const shadowOf = (colour) => SHADOW.get(colour) ?? colour;
export const highlightOf = (colour) => HIGHLIGHT.get(colour) ?? colour;
