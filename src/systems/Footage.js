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
