// Creates the walk/idle/interact animations for a character sprite sheet.
//
// Every character sheet shares one layout (see tools/make-placeholder-assets.mjs):
//   frame 16x32, columns: 0 idle | 1-4 walk | 5 interact
//                rows:    0 down | 1 left | 2 right | 3 up
// Animation keys look like "player-walk-left" or "manager-idle-down".

export const DIRECTIONS = ['down', 'left', 'right', 'up'];
const FRAMES_PER_ROW = 6;
const WALK_FPS = 8;

export function createCharacterAnimations(scene, sheetKey) {
  DIRECTIONS.forEach((direction, row) => {
    const first = row * FRAMES_PER_ROW;
    scene.anims.create({
      key: `${sheetKey}-idle-${direction}`,
      frames: [{ key: sheetKey, frame: first }],
    });
    scene.anims.create({
      key: `${sheetKey}-walk-${direction}`,
      frames: scene.anims.generateFrameNumbers(sheetKey, { start: first + 1, end: first + 4 }),
      frameRate: WALK_FPS,
      repeat: -1,
    });
    scene.anims.create({
      key: `${sheetKey}-interact-${direction}`,
      frames: [{ key: sheetKey, frame: first + 5 }],
      duration: 300,
    });
  });
}
