// A small caption in the top-left corner that fades in and out, to say when
// a scene takes place: "The night before", "The next morning".
//
//   showCaption(scene, 'The next morning');
//   await showCaption(scene, 'The next day');   // (resolves once it has gone)

import { DEPTH } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { addText } from './text.js';

export function showCaption(scene, text) {
  const label = addText(scene, 10, 25, text, { colour: PALETTE.cream });
  const backing = scene.add.rectangle(6, 23, Math.ceil(label.width) + 8, 12, PALETTE.black, 0.6).setOrigin(0);
  const caption = scene.add.container(0, 0, [backing, label]).setScrollFactor(0).setDepth(DEPTH.overlay + 5).setAlpha(0);
  return new Promise((resolve) => scene.tweens.chain({
    targets: caption,
    tweens: [{ alpha: 1, duration: 900 }, { alpha: 1, duration: 2400 }, { alpha: 0, duration: 900 }],
    onComplete: () => { caption.destroy(); resolve(); },
  }));
}
