// The Detective Standing profile (chapter 1, sequence 3 onwards).
//
// Shows the five classifications, best at the top, with Todd's current one
// marked, how secure he is inside it (a bar), what his rank means for the help
// he gets, and the most recent changes. Opened from the pause menu once it has
// been introduced; the first time it opens by itself (intro: true) with a few
// lines saying what it is.
//
//   openStanding(scene, controls, { intro: true })   (src/systems/DetectiveStanding.js)
//   or from PauseScene: this.scene.launch('StandingScene', { from: 'PauseScene' })

import * as Phaser from 'phaser';
import { PALETTE } from '../data/palette.js';
import { fillPlaceholders } from '../data/storyConfig.js';
import { RANKS, STANDING_EVENTS } from '../data/detectiveStanding.js';
import { DetectiveStanding } from '../systems/DetectiveStanding.js';
import { gameState } from '../systems/GameState.js';
import { touchControls } from '../systems/TouchControls.js';
import { Sfx } from '../systems/Sfx.js';
import { addText } from '../ui/text.js';

const CARD = { width: 268, height: 166, top: 7 };

// What each assistance level means, in plain words (for the profile).
const HELP = [
  'No help: you are on your own.',
  'A little help with the hardest puzzles.',
  'Some help: hints and observations.',
  'More help: stronger hints, extra options.',
  'The most help, and the highest expectations.',
];

// The intro, shown the first time. (Explains the system, not the story.)
// Each paragraph is wrapped to fit the card.
const INTRO = [
  { text: 'Your DETECTIVE STANDING shows how sharp your reasoning is. You start at the top. Keep it there.', colour: PALETTE.red },
  { text: 'Careful, supported deductions keep or raise it. Being certain without good reason, or ignoring evidence, lowers it.', colour: PALETTE.slate },
  { text: 'The higher it is, the more help you get, and the more a mistake costs. The story can always be finished.', colour: PALETTE.slate },
  { text: 'Find it in the pause menu.', colour: PALETTE.grey },
];

export class StandingScene extends Phaser.Scene {
  constructor() {
    super('StandingScene');
  }

  create(data = {}) {
    this.from = data.from;
    this.intro = data.intro === true;
    this.page = this.intro ? 'intro' : 'profile';
    this.closing = false;                // (Phaser reuses this scene object: reset every time)
    touchControls.setMode('menu');
    this.scene.bringToTop();
    Sfx.notebookOpen();

    this.root = this.add.container(0, 0);
    this.build();
    this.scale.on('resize', this.build, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.build, this));

    for (const key of ['ESC', 'E', 'SPACE', 'ENTER', 'P']) this.input.keyboard.on(`keydown-${key}`, () => this.next());
    this.root.setAlpha(0);
    this.tweens.add({ targets: this.root, alpha: 1, duration: 150 });
  }

  build() {
    this.root.removeAll(true);
    const add = (obj) => { this.root.add(obj); return obj; };
    const w = this.scale.width;
    const x0 = Math.round((w - CARD.width) / 2), y0 = CARD.top;

    // Dim the game; a tap anywhere moves on / closes.
    add(this.add.rectangle(0, 0, w, 180, PALETTE.black, 0.7).setOrigin(0)).setInteractive().on('pointerdown', () => this.next());
    // A case-file card.
    add(this.add.rectangle(x0 - 3, y0 - 3, CARD.width + 6, CARD.height + 6, PALETTE.brown).setOrigin(0));
    add(this.add.rectangle(x0, y0, CARD.width, CARD.height, PALETTE.cream).setOrigin(0));
    add(this.add.rectangle(x0, y0, CARD.width, 18, PALETTE.butter).setOrigin(0));
    add(addText(this, x0 + 8, y0 + 5, 'DETECTIVE STANDING', { colour: PALETTE.brown }));
    add(addText(this, x0 + CARD.width - 8, y0 + 5, fillPlaceholders('{protagonistName}').toUpperCase(), { origin: [1, 0], colour: PALETTE.brown }));

    if (this.page === 'intro') this.buildIntro(add, x0, y0);
    else this.buildProfile(add, x0, y0);

    const hint = touchControls.isTouchDevice ? 'Tap to ' : 'E: ';
    const action = this.page === 'intro' ? 'continue' : 'close';
    add(addText(this, x0 + CARD.width - 8, y0 + CARD.height - 11, hint + action, { origin: [1, 0], colour: PALETTE.grey }));
  }

  buildIntro(add, x0, y0) {
    let y = y0 + 28;
    for (const { text, colour } of INTRO) {
      const t = add(addText(this, x0 + 10, y, text, { colour })).setMaxWidth(CARD.width - 20);
      y += Math.ceil(t.height) + 7;
    }
  }

  buildProfile(add, x0, y0) {
    const current = DetectiveStanding.rank();
    // The ladder: five rows, best first.
    const ladderX = x0 + 10, ladderY = y0 + 26, rowH = 14, ladderW = 108;
    RANKS.forEach((rank, i) => {
      const y = ladderY + i * rowH;
      const here = rank === current;
      if (here) add(this.add.rectangle(ladderX - 2, y - 2, ladderW, rowH - 1, PALETTE.amber).setOrigin(0));
      else add(this.add.rectangle(ladderX - 2, y - 2, ladderW, rowH - 1, PALETTE.silver, 0.25).setOrigin(0));
      add(addText(this, ladderX + 2, y + 1, `${RANKS.length - i}`, { colour: here ? PALETTE.plumDark : PALETTE.grey }));
      add(addText(this, ladderX + 12, y + 1, DetectiveStanding.rankName(rank), { colour: here ? PALETTE.plumDark : PALETTE.slate }));
      if (here) add(addText(this, ladderX + ladderW - 6, y + 1, '<', { origin: [1, 0], colour: PALETTE.plumDark }));
    });

    // Right column: the current rank, how secure it is, what it means.
    const rx = x0 + 130, rw = CARD.width - 140;
    add(addText(this, rx, y0 + 26, 'CURRENT', { colour: PALETTE.grey }));
    add(addText(this, rx, y0 + 37, DetectiveStanding.rankName(current), { colour: PALETTE.red }));
    // The bar: how far into this rank (full = close to the next one up).
    const barY = y0 + 51;
    add(this.add.rectangle(rx, barY, rw, 6, PALETTE.silver).setOrigin(0));
    add(this.add.rectangle(rx, barY, Math.max(1, Math.round(rw * DetectiveStanding.progressInRank())), 6, PALETTE.amber).setOrigin(0));
    add(addText(this, rx, barY + 9, current === RANKS[0] ? 'Hold on to it.' : 'Reason well to climb.', { colour: PALETTE.grey }));
    add(addText(this, rx, y0 + 74, HELP[current.assistance] ?? '', { colour: PALETTE.slate })).setMaxWidth(rw);

    // Recent changes (the last three).
    const hy = ladderY + RANKS.length * rowH + 6;
    add(addText(this, ladderX, hy, 'RECENT', { colour: PALETTE.grey }));
    const recent = gameState.standing.history.slice(0, 3);
    if (recent.length === 0) add(addText(this, ladderX, hy + 11, 'Nothing yet.', { colour: PALETTE.grey }));
    recent.forEach((h, i) => {
      const sign = h.delta > 0 ? `+${h.delta}` : h.delta < 0 ? `${h.delta}` : '0';
      const colour = h.delta > 0 ? PALETTE.green : h.delta < 0 ? PALETTE.red : PALETTE.grey;
      add(addText(this, ladderX, hy + 11 + i * 10, sign, { colour }));
      add(addText(this, ladderX + 20, hy + 11 + i * 10, STANDING_EVENTS[h.event]?.label ?? h.event, { colour: PALETTE.slate }));
    });
  }

  // Intro: on to the profile. Profile: close.
  next() {
    if (this.closing) return;
    if (this.page === 'intro') {
      this.page = 'profile';
      Sfx.pageTurn();
      this.build();
      return;
    }
    this.closing = true;
    Sfx.advance();
    this.tweens.add({
      targets: this.root, alpha: 0, duration: 120,
      onComplete: () => {
        this.scene.stop();
        if (this.from) this.scene.resume(this.from);
      },
    });
  }
}
