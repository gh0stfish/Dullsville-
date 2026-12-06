// The end-of-sequence card (chapter 1): the letterbox closes like a curtain,
// then "CHAPTER ONE / <title> / To be continued..." on black. A key press or
// tap goes back to the main menu, or, with `next`, straight on into the next
// sequence (next() is called; it starts the next scene).
//
//   await showEndCard(scene, cine, 'The Motel');
//   await showEndCard(scene, cine, 'The Motel', { next: () => fadeToScene(...) });
//
// Save first, then clear the objective (gameState.setObjective(null)) so it
// isn't shown over the card.
//
// (Moved here from TrainExteriorScene, which showed it at the end of
// sequence 1, so every sequence ends the same way.)

import { GAME_HEIGHT, DEPTH } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { Audio } from '../systems/Audio.js';
import { Sfx } from '../systems/Sfx.js';
import { touchControls } from '../systems/TouchControls.js';
import { addText } from './text.js';

export async function showEndCard(scene, cine, title, { next = null } = {}) {
  if (scene.ending) return;
  scene.ending = true;
  cine.letterbox(GAME_HEIGHT / 2 + 1, 1600);
  await cine.wait(1700);
  Audio.music(null, { fade: 3000 });
  Audio.ambience(null, { fade: 3000 });
  // The card is drawn in screen space by a second, still camera.
  const cardCam = scene.cameras.add(0, 0, scene.scale.width, GAME_HEIGHT);
  const cx = Math.round(scene.scale.width / 2);
  const card = scene.add.container(0, 0).setDepth(DEPTH.overlay + 10);
  scene.cameras.main.ignore(card);
  for (const child of scene.children.list) if (child !== card) cardCam.ignore(child);
  card.add(scene.add.rectangle(0, 0, scene.scale.width, GAME_HEIGHT, PALETTE.black).setOrigin(0));
  const lines = [
    [72, 'C H A P T E R   O N E', PALETTE.amber],
    [86, title, PALETTE.silver],
    [118, next ? 'Sequence complete' : 'To be continued...', PALETTE.grey],
    [160, touchControls.isTouchDevice ? `Tap to ${next ? 'continue' : 'return to the menu'}` : `Press any key ${next ? 'to continue' : 'for the menu'}`, PALETTE.greyDark],
  ];
  cine.ui.setLetterbox(0, 0);
  lines.forEach(([y, text, colour], i) => {
    const t = addText(scene, cx, y, text, { origin: 0.5, colour }).setAlpha(0);
    card.add(t);
    scene.tweens.add({ targets: t, alpha: 1, duration: 800, delay: i * 500 });
    if (i === lines.length - 1) scene.tweens.add({ targets: t, alpha: 0.3, duration: 800, yoyo: true, repeat: -1, delay: 2400 });
  });
  await cine.wait(1800);
  const leave = () => {
    if (scene.isTransitioning) return;
    scene.isTransitioning = true;
    Sfx.uiSelect();
    for (const cam of scene.cameras.cameras) cam.fadeOut(600, 0, 0, 0);
    scene.time.delayedCall(650, () => (next ? next() : scene.scene.start('MainMenuScene')));
  };
  scene.input.keyboard.on('keydown', leave);
  scene.input.on('pointerdown', leave);
  touchControls.setMode('menu');
}
