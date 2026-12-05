// Named sound effects, so game code reads `Sfx.doorChime()` instead of file
// names. Each one plays a file from assets/audio through Audio.sfx().

import { Audio } from './Audio.js';

const play = (key, options) => () => Audio.sfx(key, options);

export const Sfx = {
  // Soft blip for each few letters of dialogue. Thoughts sound lower and softer.
  blip: (isThought = false) => Audio.sfx(isThought ? 'blip_thought' : 'blip', {
    volume: isThought ? 0.18 : 0.22, detune: (Math.random() - 0.5) * 120,
  }),
  interact: play('interact', { volume: 0.45 }),
  advance: play('advance', { volume: 0.25 }),
  toast: play('toast', { volume: 0.4 }),

  // Menus
  uiMove: play('ui_move', { volume: 0.3 }),
  uiSelect: play('ui_select', { volume: 0.5 }),
  uiBack: play('ui_back', { volume: 0.45 }),
  uiToggle: play('ui_toggle', { volume: 0.3 }),
  transition: play('transition', { volume: 0.35 }),

  // The store
  doorChime: play('door_chime', { volume: 0.55 }),
  register: play('register', { volume: 0.6 }),
  shelf: play('shelf', { volume: 0.6 }),
  door: play('door_open', { volume: 0.6 }),
  doorClose: play('door_close', { volume: 0.55 }),
  boxPickup: play('box_pickup', { volume: 0.7 }),

  // The CCTV desk
  cctvClick: play('cctv_click', { volume: 0.6 }),
  cctvRewind: play('cctv_rewind', { volume: 0.45 }),
  cctvStatic: play('cctv_static', { volume: 0.35 }),
  cctvMark: play('cctv_mark', { volume: 0.5 }),

  // The notebook
  notebookOpen: play('notebook_open', { volume: 0.6 }),
  pageTurn: play('page_turn', { volume: 0.6 }),

  // The ticket
  boxOpen: play('box_open', { volume: 0.8 }),
  paper: play('paper', { volume: 0.6 }),
  ticket: play('ticket', { volume: 0.7 }),
  heartbeat: play('heartbeat', { volume: 0.9 }),
  lowTone: play('low_tone', { volume: 0.75 }),
  flash: play('flash', { volume: 0.6 }),

  // The street
  lampFlicker: play('lamp_flicker', { volume: 0.5 }),
  carPass: (pan = 0, volume = 0.5) => Audio.sfx('car_pass', { volume, pan }),

  splash: play('splash_chime', { volume: 0.6 }),

  // Closing time in the store
  mop: () => Audio.sfx('mop', { volume: 0.7, detune: (Math.random() - 0.5) * 300 }),
  coins: play('coins', { volume: 0.6 }),
  blinds: play('blinds', { volume: 0.7 }),
  coffeeOff: play('coffee_off', { volume: 0.6 }),
  lightSwitch: play('light_switch', { volume: 0.8 }),

  // Dullsville (the intro)
  trainHorn: play('train_horn', { volume: 0.45 }),
  clockBell: play('clock_bell', { volume: 0.5 }),

  // Chapter 1: the train
  trainHornNear: play('train_horn', { volume: 0.7 }),
  paChime: play('pa_chime', { volume: 0.7 }),
  trainBrake: play('train_brake', { volume: 0.75 }),
  trainDoor: play('train_door', { volume: 0.7 }),

  // Chapter 1: the motel
  knock: play('knock', { volume: 0.8 }),
  breaker: play('breaker', { volume: 0.8 }),
  spark: play('spark', { volume: 0.7 }),
  phoneBleeps: play('phone_bleeps', { volume: 0.5 }),
  phoneLose: play('phone_lose', { volume: 0.55 }),
  keyJingle: play('key_jingle', { volume: 0.7 }),
  typing: play('typing', { volume: 0.6 }),
  screwdriver: play('screwdriver', { volume: 0.6 }),
};
