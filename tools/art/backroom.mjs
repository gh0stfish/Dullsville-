// The back room / CCTV room (milestone 7), behind the store's STAFF ONLY door.
//
// A small, cluttered staff room: stock on metal racks, lockers, the safe, and
// the security desk with the camera monitors. The doorway back to the store
// is a gap in the bottom wall.

import { T } from './tiles.mjs';
import { MapBuilder } from './mapBuilder.mjs';

export function makeBackroomMap() {
  const W = 26, H = 12;
  const m = new MapBuilder(W, H);
  // The room itself is columns 4-21; the rest is solid wall, so wide screens
  // show wall around it rather than empty black.
  const LEFT = 4, RIGHT = 21, DOOR = [6, 7];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const inside = x >= LEFT && x <= RIGHT;
    m.tile('ground', x, y, 'floor_backroom');
    if (!inside || y === 0) m.tile('walls', x, y, 'wall_top');
    else if (y === 1) m.tile('walls', x, y, 'wall_back_upper');
    else if (y === 2) m.tile('walls', x, y, 'wall_back_lower');
    else if (y === H - 1 && !DOOR.includes(x)) m.tile('walls', x, y, 'wall_top');
  }
  for (const x of DOOR) m.tile('ground', x, H - 1, 'floor_mat');

  const WALL_BOTTOM = 3 * T;
  // Along the back wall: stock racks, notice board, the security desk, lockers.
  m.examineProp('stock', 'examine_backroom_stock', { ...m.place('metal_rack', LEFT * T + 2, WALL_BOTTOM + 10), width: 66 });
  m.place('metal_rack', LEFT * T + 36, WALL_BOTTOM + 10);
  m.examineWall('notice_board', 'examine_notice_board', m.place('notice_board', 9 * T - 2, WALL_BOTTOM - 8), WALL_BOTTOM);
  const desk = m.place('cctv_desk', 11 * T, WALL_BOTTOM + 16);
  // The monitors are handled in code (CCTVScene), not by a dialogue.
  m.rectObject('interactables', 'monitors', 'monitors', { x: desk.x, y: desk.bottom - desk.base, width: desk.width, height: desk.base }, { promptY: desk.top + 1 });
  m.place('office_chair', 11 * T + 8, WALL_BOTTOM + 30);
  m.examineWall('calendar', 'examine_backroom_calendar', m.place('wall_calendar', 15 * T + 6, WALL_BOTTOM - 10), WALL_BOTTOM);
  m.place('trash_bin', 15 * T + 6, WALL_BOTTOM + 20);
  m.examineProp('lockers', 'examine_lockers', m.place('lockers', 17 * T + 8, WALL_BOTTOM + 10));
  m.examineProp('filing_cabinet', 'examine_filing_cabinet', m.place('filing_cabinet', 19 * T + 12, WALL_BOTTOM + 12));
  // Odds and ends around the room.
  m.examineProp('safe', 'examine_safe', m.place('safe', RIGHT * T - 2, 6 * T + 4));
  m.place('boxes_stack', LEFT * T + 2, 9 * T);
  m.place('boxes_stack', LEFT * T + 14, 10 * T + 6);
  m.examineProp('mop', 'examine_mop', m.place('mop_bucket', RIGHT * T - 2, 10 * T + 8));

  // Back to the store through the doorway in the bottom wall.
  m.exit('to_store', { x: DOOR[0] * T, y: H * T - 10, width: 2 * T, height: 10 }, 'StoreScene', 'from_backroom');
  m.point('from_store', DOOR[0] * T + T, H * T - 18);

  return m.toJSON();
}
