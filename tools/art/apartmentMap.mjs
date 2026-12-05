// The apartment map (milestone 9). The furniture pictures are in apartment.mjs.
//
// One small flat, left to right: kitchen, living room, and (through a doorway
// in the dividing wall) the bedroom. The front door is in the bottom wall.
// Six objects tell his story; each adds a "personal" note to the notebook
// (property `notebook`).

import { T } from './tiles.mjs';
import { MapBuilder } from './mapBuilder.mjs';

export function makeApartmentMap() {
  const W = 28, H = 12;   // short enough that the back wall stays on screen
  const m = new MapBuilder(W, H);
  const LEFT = 2, RIGHT = 25;          // inside the flat
  const KITCHEN_RIGHT = 8;             // the kitchen floor ends here
  const DIVIDER = 17;                  // wall between living room and bedroom
  const DIVIDER_DOOR = [6, 7];         // rows of the doorway in it
  const FRONT_DOOR = [9, 10];          // columns of the front door (bottom wall)

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const inside = x >= LEFT && x <= RIGHT;
      m.tile('ground', x, y, inside && x <= KITCHEN_RIGHT ? 'floor_kitchen' : ((x * 5 + y * 3) % 7 < 3 ? 'floor_apartment_b' : 'floor_apartment'));
      if (!inside || y === 0) m.tile('walls', x, y, 'wall_top');
      else if (x === DIVIDER && y < 5) m.tile('walls', x, y, 'wall_top');
      else if (x === DIVIDER && y === 5) m.tile('walls', x, y, 'wall_apt_lower');      // the end of the dividing wall
      else if (x === DIVIDER && y > 7) m.tile('walls', x, y, 'wall_top');
      else if (y === 1) m.tile('walls', x, y, 'wall_apt_upper');
      else if (y === 2) m.tile('walls', x, y, 'wall_apt_lower');
      else if (y === H - 1 && !FRONT_DOOR.includes(x)) m.tile('walls', x, y, 'wall_top');
    }
  }
  for (const x of FRONT_DOOR) m.tile('ground', x, H - 1, 'floor_mat');
  for (const y of DIVIDER_DOOR) m.tile('ground', DIVIDER, y, 'floor_apartment');

  const WALL = 3 * T;                  // 48: the foot of the back wall
  const notebook = (id) => ({ notebook: id });

  // --- Kitchen ---------------------------------------------------------------
  m.place('wall_cupboards', 34, 30);
  m.examineProp('sink', 'apt_sink', m.place('kitchen_counter', 34, WALL + 10));
  m.examineProp('stove', 'apt_stove', m.place('stove', 86, WALL + 10));
  m.examineProp('clipping', 'apt_clipping', m.place('apt_fridge', 105, WALL + 12), notebook('clipping'));
  m.examineWall('bathroom', 'apt_bathroom', m.place('bathroom_door', 126, WALL), WALL);
  m.examineProp('table', 'apt_table', m.place('dining_table', 56, 7 * T));
  m.place('chair_left', 43, 7 * T);
  m.place('chair_right', 91, 7 * T);
  m.place('plant', 36, 10 * T);
  m.place('trash_bin', 128, WALL + 18);
  m.place('clock', 91, 26);
  m.point('box_spot', 69, 7 * T - 13);           // where the cereal box goes on the table
  m.point('stand_at_table', 73, 7 * T + 13);     // where he stands to put it down

  // --- Living room -----------------------------------------------------------
  m.examineWall('window_living', 'apt_window', m.place('apt_window', 150, WALL - 2), WALL);
  m.place('radiator', 156, WALL + 10);
  m.examineProp('tv', 'apt_tv', m.place('tv_unit', 194, WALL + 12));
  m.examineProp('photo', 'apt_trainee_photo', m.place('bookshelf', 239, WALL + 12), notebook('trainee_photo'));
  m.place('rug', 186, 146);
  m.examineProp('crossword', 'apt_crossword', m.place('coffee_table', 203, 124));
  m.examineProp('sofa', 'apt_sofa', m.place('sofa_back', 192, 160));
  m.place('floor_lamp', 250, 160);
  m.place('book_stack', 170, 158);
  m.place('plant', 256, WALL + 52);
  // By the front door: his coat, and the table with keys, wallet and badge.
  m.examineProp('coat', 'apt_coat', m.place('coat_rack', 126, H * T - 18));
  m.examineProp('badge', 'apt_badge', m.place('hall_table', 180, H * T - 18), notebook('badge'));
  m.place('shoe_mat', 144, H * T - 18);
  m.examine('front_door', 'apt_front_door', { x: FRONT_DOOR[0] * T, y: H * T - 8, width: 2 * T, height: 8 }, H * T - 22);

  // --- Bedroom ---------------------------------------------------------------
  m.examineWall('window_bedroom', 'apt_window', m.place('apt_window', 298, WALL - 2), WALL);
  m.place('radiator', 304, WALL + 10);
  m.examineProp('bed', 'apt_bed', m.place('bed', 346, WALL + 46));
  m.examineProp('frame', 'apt_frame', m.place('nightstand', 386, WALL + 18), notebook('frame'));
  m.examineWall('print', 'apt_print', m.place('framed_print', 390, WALL - 14), WALL);
  m.place('rug_small', 326, 146);
  m.examineProp('wardrobe', 'apt_wardrobe', m.place('wardrobe', 292, 10 * T));
  m.place('laundry_basket', 398, 112);
  // The desk: the case file on the left, the drawer (with the award) on the right.
  const desk = m.place('desk', 368, 10 * T);
  m.examine('case_file', 'apt_case_file', { x: desk.x, y: desk.bottom - 10, width: 18, height: 10 }, desk.top - 1, notebook('case_file'));
  m.examine('award', 'apt_award', { x: desk.x + 18, y: desk.bottom - 10, width: 16, height: 10 }, desk.top + 5, notebook('award'));
  m.place('office_chair', 378, 10 * T + 14);

  // Light sources, for ApartmentScene's lighting.
  m.point('light_lamp', 256, 146);
  m.point('light_cupboards', 60, 52);
  m.point('light_nightstand', 398, 64);

  m.point('from_street', FRONT_DOOR[0] * T + T, H * T - 12);
  return m.toJSON();
}
