// Chapter 1, sequence 3: inside the sheriff's office (the police station).
// The pictures are in police.mjs.
//
// One room: the front door in the bottom wall, the counter with the desk
// sergeant behind it facing the door, the officers' desks to the side, filing
// cabinets and a notice board. The people are points; the scene adds them.

import { T } from './tiles.mjs';
import { MapBuilder } from './mapBuilder.mjs';

export function makePoliceMap() {
  const W = 20, H = 11;
  const m = new MapBuilder(W, H);
  const LEFT = 1, RIGHT = 18;
  const DOOR = [9, 10];
  const WALL = 3 * T;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const inside = x >= LEFT && x <= RIGHT;
      m.tile('ground', x, y, 'floor_store');
      if (!inside || y === 0) m.tile('walls', x, y, 'wall_top');
      else if (y === 1) m.tile('walls', x, y, 'wall_back_upper');
      else if (y === 2) m.tile('walls', x, y, 'wall_back_lower');
      else if (y === H - 1 && !DOOR.includes(x)) m.tile('walls', x, y, 'wall_top');
    }
  }
  for (const x of DOOR) m.tile('ground', x, H - 1, 'floor_mat');

  // The counter, across from the door, with the sign above it.
  m.place('police_sign', 124, 26);
  const counter = m.place('police_counter', 118, 6 * T + 4);
  m.point('sergeant', counter.x + 42, counter.top + 6);      // behind it
  m.point('at_counter', counter.x + 42, counter.bottom + 14); // where you stand to talk to him
  m.place('clock', 214, 22);
  // The officers' desks, on the left. Officer Hayes stands by his.
  const hayesDesk = m.place('police_desk', 28, 5 * T + 6);
  m.point('hayes', hayesDesk.x + 56, hayesDesk.bottom - 2);
  m.place('police_desk', 28, 8 * T + 10);
  // The right: filing cabinets and the notice board.
  m.examineWall('police_board', 'police_board', m.place('police_board', 230, WALL - 6), WALL);
  m.examineProp('police_cabinets', 'police_cabinets', m.place('police_cabinet', 262, WALL + 18));
  m.place('police_cabinet', 282, WALL + 18);
  // By the door: chairs to wait on, a plant, a bin.
  m.place('motel_chairs', 222, 9 * T + 6);
  m.place('plant', 200, 9 * T + 8);
  m.place('trash_bin', 104, 9 * T + 8);

  m.exit('front_door', { x: DOOR[0] * T, y: H * T - 6, width: 2 * T, height: 6 }, 'TownScene', 'from_police');
  m.point('door', DOOR[0] * T + T, H * T - 14);
  return m.toJSON();
}
