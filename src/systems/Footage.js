// Security-camera footage of the mysterious man's visit (brief section 10).
//
// While he is in the store, StoreScene records where every person is, ten
// times a second, including which animation frame they show. The CCTV room
// (milestone 7) replays exactly that, so the footage really is what happened,
// including the player wandering about.
//
// Recording format:
//   {
//     duration: 41200,                  // milliseconds
//     swapAt: 30500,                    // when the box swap happened
//     frames: [ { t: 0, actors: [ { id, sheet, frame, x, y, originX, originY, depth }, ... ] }, ... ]
//   }
// "actors" are people and also small things that move or appear (the boxes
// in his hands, the swapped box on the shelf): anything with a `sheetKey`.
//
// The recording lives in memory only. If there is none (e.g. the game was
// reloaded, or the debug menu jumped straight to the CCTV room), the CCTV
// room builds a scripted replay from the map's paths instead.

export const SAMPLE_EVERY_MS = 100;

let lastRecording = null;

export function getRecording() {
  return lastRecording;
}

export class FootageRecorder {
  // getActors() returns the sprites to record (NPCs and the player).
  constructor(scene, getActors) {
    this.scene = scene;
    this.getActors = getActors;
    this.recording = null;
  }

  start() {
    this.startedAt = this.scene.time.now;
    this.recording = { duration: 0, swapAt: null, frames: [] };
    this.sample();
    this.timer = this.scene.time.addEvent({ delay: SAMPLE_EVERY_MS, loop: true, callback: () => this.sample() });
  }

  // Notes the moment of the swap (the player has to find it in the footage).
  markSwap() {
    if (this.recording) this.recording.swapAt = this.elapsed();
  }

  stop() {
    if (!this.recording) return;
    this.timer.remove();
    this.sample();
    this.recording.duration = this.elapsed();
    lastRecording = this.recording;
    this.recording = null;
  }

  elapsed() {
    return Math.round(this.scene.time.now - this.startedAt);
  }

  sample() {
    const actors = this.getActors()
      .filter((sprite) => sprite.active && sprite.visible && sprite.alpha > 0.5)
      .map((sprite) => ({
        id: sprite.footageId ?? sprite.sheetKey,
        sheet: sprite.sheetKey,
        x: Math.round(sprite.x),
        y: Math.round(sprite.y),
        frame: sprite.frame.name,
        originX: sprite.originX,
        originY: sprite.originY,
        depth: sprite.depth,
      }));
    this.recording.frames.push({ t: this.elapsed(), actors });
  }
}

// --- Scripted replay ---------------------------------------------------------
// Used when there is no recording: rebuilds the mysterious man's visit from
// the store map's paths (the same paths he really walks), at his real speed.

const STRANGER_SPEED = 24;                 // keep in step with StoreScene
const DIRECTION_ROWS = { down: 0, left: 1, right: 2, up: 3 };
const FRAMES_PER_ROW = 6;

export function buildScriptedRecording(room) {
  const timeline = [];                     // { t, x, y, frame } for the stranger
  let t = 0;
  let pos = null;
  const push = (frame) => timeline.push({ t, x: Math.round(pos.x), y: Math.round(pos.y), frame });
  const standStill = (ms, direction, interact = false) => {
    const frame = DIRECTION_ROWS[direction] * FRAMES_PER_ROW + (interact ? 5 : 0);
    for (let elapsed = 0; elapsed < ms; elapsed += SAMPLE_EVERY_MS) { push(frame); t += SAMPLE_EVERY_MS; }
  };
  const walk = (path, pauses = {}) => {
    path.points.forEach((point, index) => {
      if (!pos) { pos = { ...point }; return; }
      // Sideways first, then up/down, like the real walk.
      for (const axis of ['x', 'y']) {
        while (Math.abs(point[axis] - pos[axis]) >= 1) {
          const step = Math.sign(point[axis] - pos[axis]) * Math.min(Math.abs(point[axis] - pos[axis]), STRANGER_SPEED * SAMPLE_EVERY_MS / 1000);
          pos[axis] += step;
          const direction = axis === 'x' ? (step > 0 ? 'right' : 'left') : (step > 0 ? 'down' : 'up');
          push(DIRECTION_ROWS[direction] * FRAMES_PER_ROW + 1 + (Math.floor(t / 125) % 4));
          t += SAMPLE_EVERY_MS;
        }
      }
      if (pauses[index]) standStill(pauses[index], 'up');
    });
  };

  walk(room.getPath('stranger_loop'), { 5: 2500 });
  standStill(700, 'up');
  const swapAt = t + 320;
  standStill(1000, 'up', true);
  const swapEnd = t;
  walk(room.getPath('stranger_exit'));
  const duration = t + 1000;

  const spot = room.getSpawnPoint('swap_box');
  const post = room.getPath('manager_to_post').points.at(-1);
  const frames = [];
  for (let ft = 0, i = 0; ft <= duration; ft += SAMPLE_EVERY_MS) {
    while (i < timeline.length - 1 && timeline[i + 1].t <= ft) i += 1;
    const actors = [{ id: 'manager', sheet: 'manager', x: post.x, y: post.y, frame: 0, originX: 0.5, originY: 1 }];
    if (ft <= timeline.at(-1).t) {
      const s = timeline[i];
      actors.push({ id: 'stranger', sheet: 'stranger', x: s.x, y: s.y, frame: s.frame, originX: 0.5, originY: 1 });
    }
    if (ft >= swapAt) {
      actors.push({ id: 'swapped_box', sheet: 'prop_cereal_swapped', x: spot.x, y: spot.y, frame: '__BASE', originX: 0, originY: 1, depth: 152.5 });
    }
    if (ft >= swapAt - 320 && ft < swapEnd && ft < swapAt) {
      actors.push({ id: 'box_new', sheet: 'prop_box_in_hand_new', x: spot.x + 3, y: spot.y - 3, frame: '__BASE', originX: 0.5, originY: 0.5, depth: 999 });
    }
    frames.push({ t: ft, actors });
  }
  return { duration, swapAt, frames, scripted: true };
}
