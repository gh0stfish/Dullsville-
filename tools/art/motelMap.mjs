// Chapter 1, sequence 2: the motel's maps. The pictures are in motel.mjs.
//
// motel.json       the office: the reception on the left, and through a
//                  door in the dividing wall (locked until the receptionist
//                  lets him in) the electrical room on the right.
// motel_room.json  Room 3: bed, window, TV, bathroom, phone. The door is in
//                  the bottom wall.
//
// Things that need the scene's own logic (the receptionist, the breaker
// panel, the junction box, the toolbox, the locked door) are points here and
// are set up in code. Plain things to look at are "examine" objects.

import { T } from './tiles.mjs';
import { MapBuilder } from './mapBuilder.mjs';

export function makeMotelMap() {
  const W = 24, H = 12;
  const m = new MapBuilder(W, H);
  const LEFT = 1, RIGHT = 22;          // inside
  const DIVIDER = 15;                  // wall between reception and the electrical room
  const DIVIDER_DOOR = [7, 8];         // rows of the doorway in it
  const FRONT_DOOR = [6, 7];           // columns of the front door (bottom wall)
  const WALL = 3 * T;                  // the foot of the back wall

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const inside = x >= LEFT && x <= RIGHT;
      const electrical = x > DIVIDER;
      m.tile('ground', x, y, electrical ? 'floor_backroom' : ((x + y) % 2 ? 'floor_apartment_b' : 'floor_apartment'));
      const upper = electrical ? 'wall_back_upper' : 'wall_apt_upper';
      const lower = electrical ? 'wall_back_lower' : 'wall_apt_lower';
      if (!inside || y === 0) m.tile('walls', x, y, 'wall_top');
      else if (x === DIVIDER && y < 6) m.tile('walls', x, y, 'wall_top');
      else if (x === DIVIDER && y === 6) m.tile('walls', x, y, 'wall_apt_lower');
      else if (x === DIVIDER && y > 8) m.tile('walls', x, y, 'wall_top');
      else if (y === 1) m.tile('walls', x, y, upper);
      else if (y === 2) m.tile('walls', x, y, lower);
      else if (y === H - 1 && !FRONT_DOOR.includes(x)) m.tile('walls', x, y, 'wall_top');
    }
  }
  for (const x of FRONT_DOOR) m.tile('ground', x, H - 1, 'floor_mat');
  for (const y of DIVIDER_DOOR) m.tile('ground', DIVIDER, y, 'floor_apartment');

  // --- The reception -----------------------------------------------------------
  m.place('motel_key_rack', 40, WALL - 8);
  m.place('motel_poster', 120, WALL - 8);
  m.place('clock', 90, 26);
  const desk = m.place('motel_desk', 30, 6 * T);
  m.point('receptionist', desk.x + 40, desk.top + 8);         // behind the counter, at the computer
  m.point('at_desk', desk.x + 40, desk.bottom + 16);         // where you stand to talk to her
  m.point('phone_on_desk', desk.x + 26, desk.top + 12);
  m.examineWall('key_rack', 'motel_key_rack', { x: 40, width: 30, top: WALL - 26 }, WALL);
  m.examineProp('vending', 'motel_vending', m.place('motel_vending', 200, WALL + 12));
  m.examineProp('chairs', 'motel_chairs', m.place('motel_chairs', 150, 9 * T + 2));
  m.examineProp('leaflets', 'motel_leaflets', m.place('motel_leaflets', 128, WALL + 14));
  m.examineWall('poster', 'motel_poster', { x: 120, width: 22, top: WALL - 36 }, WALL);
  m.place('plant', 20, 10 * T);
  m.place('plant', 214, 10 * T + 4);
  m.place('trash_bin', 136, 9 * T + 2);

  // The door to the electrical room (the scene opens it), and its sign.
  m.place('motel_sign_electrical', DIVIDER * T, 6 * T - 2);
  m.point('side_door', DIVIDER * T, (DIVIDER_DOOR[1] + 1) * T);

  // --- The electrical room --------------------------------------------------------
  m.place('motel_breaker_panel', 18 * T, WALL - 4);
  m.point('breaker_panel', 18 * T + 10, WALL);
  m.place('motel_junction_box', 21 * T - 4, WALL - 2);
  m.point('junction_box', 21 * T + 7, WALL);
  m.place('motel_workbench', 17 * T, 10 * T);
  m.point('workbench', 17 * T + 22, 10 * T);
  m.examineProp('water_heater', 'motel_water_heater', m.place('motel_water_heater', 21 * T + 2, 10 * T + 4));
  m.examineProp('shelf', 'motel_shelf', m.place('motel_shelf', 16 * T + 4, WALL + 12));
  m.point('light_bulb', 19 * T, 4 * T);
  m.point('electrical', 18 * T + 10, 6 * T);          // (checkpoint: power restored)

  m.exit('front_door', { x: FRONT_DOOR[0] * T, y: H * T - 6, width: 2 * T, height: 6 }, 'TownScene', 'from_motel_office');
  m.point('front_door', FRONT_DOOR[0] * T + T, H * T - 14);
  return m.toJSON();
}

export function makeMotelRoomMap() {
  const W = 16, H = 11;
  const m = new MapBuilder(W, H);
  const LEFT = 1, RIGHT = 14;
  const DOOR = [7, 8];
  const BATHROOM = { x: 11 * T + 8 };
  const WALL = 3 * T;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const inside = x >= LEFT && x <= RIGHT;
      // Tired carpet, in two shades.
      m.tile('ground', x, y, (x * 3 + y * 5) % 7 < 2 ? 'floor_apartment_b' : 'floor_apartment');
      if (!inside || y === 0) m.tile('walls', x, y, 'wall_top');
      else if (y === 1) m.tile('walls', x, y, 'wall_apt_upper');
      else if (y === 2) m.tile('walls', x, y, 'wall_apt_lower');
      else if (y === H - 1 && !DOOR.includes(x)) m.tile('walls', x, y, 'wall_top');
    }
  }
  for (const x of DOOR) m.tile('ground', x, H - 1, 'floor_mat');
  // Something solid in the doorway (it's a closed door until the officer knocks).
  m.collision('door', { x: DOOR[0] * T, y: H * T - 6, width: 2 * T, height: 6 });

  m.place('motel_painting', 40, 30);
  m.examineProp('room3_bed', 'motel_room_bed', m.place('motel_bed', 30, WALL + 42));
  m.examineProp('room3_phone', 'motel_room_phone', m.place('motel_nightstand', 80, WALL + 20));
  m.examineWall('room3_window', 'motel_room_window', m.place('motel_room_window', 104, WALL - 2), WALL);
  m.examineProp('room3_tv', 'motel_room_tv', m.place('motel_tv', 152, WALL + 16));
  m.examineWall('room3_bathroom', 'motel_room_bathroom', m.place('bathroom_door', BATHROOM.x, WALL), WALL);
  m.place('motel_armchair', 170, 8 * T + 6);
  m.place('trash_bin', 30, 9 * T + 4);

  m.point('door', DOOR[0] * T + T, H * T - 12);            // where he comes in
  m.point('answer_door', DOOR[0] * T + T, H * T - 18);     // where he stands to open it
  m.point('officer', DOOR[0] * T + T, H * T + 10);          // the officer, outside
  m.point('door_frame', DOOR[0] * T - 4, H * T);           // where the door picture goes
  m.point('light_lamp', 96, WALL + 6);
  return m.toJSON();
}
