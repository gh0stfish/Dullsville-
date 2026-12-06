// DETECTIVE STANDING: how well the player investigates (chapter 1 onwards).
// Settings (ranks, events, scales) are in src/data/detectiveStanding.js.
//
//   import { DetectiveStanding } from './DetectiveStanding.js';
//   DetectiveStanding.rank();                       // { id, name, assistance, ... }
//   DetectiveStanding.assistance();                 // 4 (HOLMES) ... 0 (AVERAGE)
//   DetectiveStanding.useHint('stranger_riddle');   // a hint was taken on this puzzle
//   DetectiveStanding.record('deduction_incorrect', { puzzle: 'stranger_riddle' });
//   DetectiveStanding.record('exploration_miss', { keepRank: true });  // points only, never the rank
//   DetectiveStanding.pick('note_look', exists);    // 'note_look_a4' ... or 'note_look'
//
// The state lives in gameState.standing, so it is saved with everything else
// (GameState.toSaveData / fromSaveData; old saves get a fresh standing):
//   { score, history: [{ event, delta, puzzle }], hints: { puzzleId: count } }
//
// record() changes the score: the event's delta, times the rank's
// rewardScale or penaltyScale, and for mistakes also times the hints already
// used on that puzzle. Lose enough points and the rank drops; win enough and
// it rises. With keepRank (e.g. the first riddle, which only introduces the
// system) the points still move, but never below the current rank. It
// returns the change, and tells the UI (a small toast;
// another when the rank changes).

import { gameState } from './GameState.js';
import { touchControls } from './TouchControls.js';
import { STANDING, RANKS, STANDING_EVENTS, HINT_PENALTY_STEP, HINT_PENALTY_CAP, HISTORY_LENGTH } from '../data/detectiveStanding.js';

const state = () => gameState.standing;

export const DetectiveStanding = {
  score: () => state().score,

  // The rank for a score (default: the current one).
  rank(score = state().score) {
    return RANKS.find((r) => score >= r.min) ?? RANKS[RANKS.length - 1];
  },

  // The name to show for a rank.
  rankName(rank = DetectiveStanding.rank()) {
    return rank.name ?? rank.id;
  },

  assistance: () => DetectiveStanding.rank().assistance,

  // Where the score sits inside its rank's band (0-1), for the profile bar.
  progressInRank() {
    const rank = DetectiveStanding.rank();
    const index = RANKS.indexOf(rank);
    const top = index === 0 ? STANDING.MAX : RANKS[index - 1].min;
    return Math.max(0, Math.min(1, (state().score - rank.min) / Math.max(1, top - rank.min)));
  },

  useHint(puzzle) {
    const hints = state().hints;
    hints[puzzle] = (hints[puzzle] ?? 0) + 1;
    gameState.emit('changed');
  },

  hintsUsed: (puzzle) => state().hints[puzzle] ?? 0,

  // Applies an event (see STANDING_EVENTS). Returns the change in score.
  record(event, { puzzle = null, keepRank = false } = {}) {
    const info = STANDING_EVENTS[event];
    if (!info) { console.warn(`Unknown Detective Standing event "${event}".`); return 0; }
    const before = DetectiveStanding.rank();
    let delta;
    if (info.delta >= 0) {
      delta = info.delta * before.rewardScale;
    } else {
      const assisted = puzzle ? Math.min(HINT_PENALTY_CAP, DetectiveStanding.hintsUsed(puzzle) * HINT_PENALTY_STEP) : 0;
      delta = info.delta * before.penaltyScale * (1 + assisted);
    }
    delta = Math.round(delta);   // (a tiny loss at AVERAGE rounds to nothing)
    const s = state();
    const floor = keepRank ? before.min : 0;
    const score = Math.max(floor, Math.min(STANDING.MAX, s.score + delta));
    delta = score - s.score;
    s.score = score;
    s.history.unshift({ event, delta, puzzle });
    s.history.length = Math.min(s.history.length, HISTORY_LENGTH);
    gameState.emit('changed');
    gameState.emit('standing', { event, delta, before, after: DetectiveStanding.rank() });
    return delta;
  },

  // Picks the most helpful version of a dialogue the rank allows:
  // '<id>_a4' at assistance 4, falling back to lower ones, then '<id>'.
  // `exists(id)` says whether a dialogue id exists.
  pick(baseId, exists) {
    for (let level = DetectiveStanding.assistance(); level >= 0; level--) {
      if (exists(`${baseId}_a${level}`)) return `${baseId}_a${level}`;
    }
    return baseId;
  },
};

// Opens the profile over a gameplay scene, which waits (paused) until it
// closes. `intro` shows what it is first (the first time). Resolves on close.
export function openStanding(scene, controls, { intro = false } = {}) {
  return new Promise((resolve) => {
    const wasEnabled = controls.enabled;
    controls.setEnabled(false);
    scene.events.once('resume', () => {
      touchControls.setMode('gameplay');
      controls.setEnabled(wasEnabled);
      resolve();
    });
    scene.scene.launch('StandingScene', { from: scene.sys.settings.key, intro });
    scene.scene.pause();
  });
}
