// A little speech bubble over a character's head: "?", "!", "..." (chapter 1
// onwards). For reactions seen from a distance, when nobody is talking to the
// player: the officer in town noticing Todd, Todd confused at the desk.
//
//   showBubble(scene, officer, '!');              // gone after a moment
//   await showBubble(scene, todd, '?', 1200);      // (resolves when it's gone)

import { DEPTH } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { addText } from './text.js';

const HEAD = 34;   // from a character's feet to just above their head

export function showBubble(scene, target, text, ms = 1100) {
  const label = addText(scene, 0, 0, text, { colour: PALETTE.black, origin: [0.5, 0] });
  const w = Math.max(9, Math.ceil(label.width) + 6), h = 10;
  const box = scene.add.graphics();
  box.fillStyle(PALETTE.black).fillRect(-w / 2 - 1, -1, w + 2, h + 2);   // outline
  box.fillStyle(PALETTE.cream).fillRect(-w / 2, 0, w, h);
  box.fillStyle(PALETTE.cream).fillRect(-1, h, 3, 2);                   // the little tail
  box.fillStyle(PALETTE.black).fillRect(-2, h + 1, 1, 2).fillRect(2, h + 1, 1, 2).fillRect(-1, h + 2, 3, 1);
  label.setPosition(0, 1);
  const bubble = scene.add.container(0, 0, [box, label]).setDepth(DEPTH.overlay - 5);
  // It follows the character's head while it's up.
  const follow = () => { if (target.active) bubble.setPosition(Math.round(target.x), Math.round(target.y - HEAD - h - 3)); };
  follow();
  scene.events.on('postupdate', follow);
  // Pops in, waits, and goes.
  bubble.setScale(0.4);
  scene.tweens.add({ targets: bubble, scale: 1, duration: 140, ease: 'Back.easeOut' });
  return new Promise((resolve) => {
    scene.time.delayedCall(ms, () => {
      scene.events.off('postupdate', follow);
      bubble.destroy();
      resolve();
    });
    // (If the scene ends first, the timer is thrown away: tidy up anyway.)
    scene.events.once('shutdown', () => scene.events.off('postupdate', follow));
  });
}

// A bubble that stays up (gently bobbing) until it is removed: "come and
// talk to me" over someone who is waiting for the player (the officer at each
// stop of his tour). Returns an object with remove().
//
//   const marker = showMarker(scene, officer, '!');
//   marker.remove();
export function showMarker(scene, target, text) {
  const label = addText(scene, 0, 0, text, { colour: PALETTE.black, origin: [0.5, 0] });
  const w = Math.max(9, Math.ceil(label.width) + 6), h = 10;
  const box = scene.add.graphics();
  box.fillStyle(PALETTE.black).fillRect(-w / 2 - 1, -1, w + 2, h + 2);
  box.fillStyle(PALETTE.butter).fillRect(-w / 2, 0, w, h);
  box.fillStyle(PALETTE.butter).fillRect(-1, h, 3, 2);
  box.fillStyle(PALETTE.black).fillRect(-2, h + 1, 1, 2).fillRect(2, h + 1, 1, 2).fillRect(-1, h + 2, 3, 1);
  label.setPosition(0, 1);
  const marker = scene.add.container(0, 0, [box, label]).setDepth(DEPTH.overlay - 5);
  let bob = 0;
  const follow = (time) => {
    if (!target.active) return;
    bob = Math.round(Math.sin((time ?? 0) / 220) * 1.5);
    marker.setPosition(Math.round(target.x), Math.round(target.y - HEAD - h - 3 + bob));
  };
  follow(scene.time.now);
  scene.events.on('postupdate', follow);
  const remove = () => { scene.events.off('postupdate', follow); marker.destroy(); };
  scene.events.once('shutdown', () => scene.events.off('postupdate', follow));
  return { remove };
}
