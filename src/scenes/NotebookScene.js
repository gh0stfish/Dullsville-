// The detective notebook screen (brief section 11, first version).
//
// A paper notebook opened over the game: notes about the case first, then
// personal notes (things found in the apartment). Just a list for now; the
// data (src/data/notebook.json) has kinds and tags so a deduction system can
// be added in a later chapter.
//
// Opened with N or Tab (or the notebook button on phones) through
// openNotebook() in src/systems/Notebook.js; the game waits underneath.

import * as Phaser from 'phaser';
import { PALETTE } from '../data/palette.js';
import { fillPlaceholders } from '../data/storyConfig.js';
import { gameState } from '../systems/GameState.js';
import { touchControls } from '../systems/TouchControls.js';
import { Sfx } from '../systems/Sfx.js';
import { addText } from '../ui/text.js';

const BOOK = { width: 252, height: 164, top: 8 };
const MARGIN_X = 26;            // where writing starts (right of the red margin line)
const LINE_GAP = 10;            // ruled lines, and the height of one line of writing
const FIRST_LINE_Y = 26;
const SECTIONS = [
  { kind: 'case', title: 'THE CASE', colour: PALETTE.red },
  { kind: 'personal', title: 'PERSONAL', colour: PALETTE.navy },
];

export class NotebookScene extends Phaser.Scene {
  constructor() {
    super('NotebookScene');
  }

  create(data = {}) {
    this.from = data.from;
    this.pageIndex = 0;
    this.closing = false;                // (Phaser reuses this scene object: reset every time)
    touchControls.setMode('menu');
    Sfx.notebookOpen();

    this.root = this.add.container(0, 0);
    this.build();
    this.scale.on('resize', this.build, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.build, this));

    const keyboard = this.input.keyboard;
    for (const key of ['N', 'TAB', 'ESC', 'E', 'SPACE', 'ENTER']) keyboard.on(`keydown-${key}`, () => this.close());
    for (const key of ['RIGHT', 'D', 'DOWN', 'S']) keyboard.on(`keydown-${key}`, () => this.turnPage(1));
    for (const key of ['LEFT', 'A', 'UP', 'W']) keyboard.on(`keydown-${key}`, () => this.turnPage(-1));

    this.root.setAlpha(0);
    this.tweens.add({ targets: this.root, alpha: 1, duration: 150 });
  }

  // Draws everything for the current screen width and page.
  build() {
    this.root.removeAll(true);
    const add = (obj) => { this.root.add(obj); return obj; };
    const screenWidth = this.scale.width;
    const x0 = Math.round((screenWidth - BOOK.width) / 2);
    const y0 = BOOK.top;

    // Dim the game; tapping outside the book closes it.
    add(this.add.rectangle(0, 0, screenWidth, 180, PALETTE.black, 0.7).setOrigin(0))
      .setInteractive().on('pointerdown', () => this.close());

    // Cover, page, ruled lines, red margin, and the spiral binding.
    add(this.add.rectangle(x0 - 4, y0 - 3, BOOK.width + 8, BOOK.height + 6, PALETTE.brown).setOrigin(0));
    add(this.add.rectangle(x0, y0, BOOK.width, BOOK.height, PALETTE.cream).setOrigin(0).setInteractive());   // taps on the page don't close it
    const lines = add(this.add.graphics());
    lines.fillStyle(PALETTE.mint, 0.55);
    for (let y = y0 + FIRST_LINE_Y + LINE_GAP - 1; y < y0 + BOOK.height - 6; y += LINE_GAP) lines.fillRect(x0 + 2, y, BOOK.width - 4, 1);
    lines.fillStyle(PALETTE.blush, 1).fillRect(x0 + MARGIN_X - 5, y0, 1, BOOK.height);
    lines.fillStyle(PALETTE.greyDark, 1);
    for (let y = y0 + 6; y < y0 + BOOK.height - 4; y += 12) lines.fillRect(x0 - 6, y, 9, 3);
    lines.fillStyle(PALETTE.silver, 1);
    for (let y = y0 + 6; y < y0 + BOOK.height - 4; y += 12) lines.fillRect(x0 - 6, y, 9, 1);

    add(addText(this, x0 + MARGIN_X, y0 + 8, 'NOTEBOOK', { colour: PALETTE.brown }));
    const closeButton = add(addText(this, x0 + BOOK.width - 8, y0 + 8, 'X', { origin: [1, 0], colour: PALETTE.brown }));
    add(this.add.rectangle(x0 + BOOK.width - 20, y0 + 2, 20, 18, 0x000000, 0.001).setOrigin(0).setInteractive({ useHandCursor: true }))
      .on('pointerdown', () => this.close());

    // The notes, laid out page by page.
    const pages = this.layoutPages(BOOK.width - MARGIN_X - 10, BOOK.height - FIRST_LINE_Y - 16);
    this.pageCount = pages.length;
    this.pageIndex = Phaser.Math.Clamp(this.pageIndex, 0, pages.length - 1);
    for (const item of pages[this.pageIndex]) {
      const text = add(addText(this, x0 + MARGIN_X + item.indent, y0 + FIRST_LINE_Y + item.y, item.text, { colour: item.colour }));
      if (item.wrap) text.setMaxWidth(item.wrap);
    }

    // Footer: how to close, and page arrows when there's more than one page.
    const hint = touchControls.isTouchDevice ? 'Tap outside to close' : 'N / Tab: close';
    add(addText(this, x0 + MARGIN_X, y0 + BOOK.height - 11, hint, { colour: PALETTE.grey }));
    if (pages.length > 1) {
      const right = x0 + BOOK.width - 8;
      add(addText(this, right - 18, y0 + BOOK.height - 11, `${this.pageIndex + 1}/${pages.length}`, { origin: [1, 0], colour: PALETTE.grey }));
      const arrow = (label, x, step) => {
        add(addText(this, x, y0 + BOOK.height - 11, label, { origin: [1, 0], colour: PALETTE.brown }));
        add(this.add.rectangle(x - 10, y0 + BOOK.height - 16, 14, 16, 0x000000, 0.001).setOrigin(0).setInteractive({ useHandCursor: true }))
          .on('pointerdown', () => this.turnPage(step));
      };
      arrow('<', right - 50, -1);
      arrow('>', right, 1);
    }
    closeButton.setDepth(1);
  }

  // Splits the notes into pages. Each item: { text, y, indent, colour, wrap }.
  layoutPages(maxWidth, pageHeight) {
    const entries = this.cache.json.get('notebook');
    const found = gameState.notebook.map((id) => ({ id, ...entries[id] })).filter((e) => e.text);
    const pages = [[]];
    let y = 0;
    const place = (item, lineCount) => {
      const height = lineCount * LINE_GAP;
      if (y + height > pageHeight && pages.at(-1).length) { pages.push([]); y = 0; }
      pages.at(-1).push({ ...item, y });
      y += height;
    };

    if (found.length === 0) place({ text: 'Nothing yet.', indent: 0, colour: PALETTE.grey }, 1);
    for (const section of SECTIONS) {
      const notes = found.filter((e) => (e.kind ?? 'case') === section.kind);
      if (notes.length === 0) continue;
      if (y > 0) y += 4;
      place({ text: section.title, indent: 0, colour: section.colour }, 1);
      for (const note of notes) {
        const text = fillPlaceholders(note.text);
        place({ text, indent: 8, colour: PALETTE.slate, wrap: maxWidth - 8 }, this.countLines(text, maxWidth - 8));
      }
    }
    // A dash in front of each note (added after layout so it doesn't affect wrapping).
    for (const page of pages) {
      for (const item of [...page]) if (item.indent) page.push({ text: '-', y: item.y, indent: 1, colour: PALETTE.grey });
    }
    return pages;
  }

  // How many lines a note takes once wrapped.
  countLines(text, maxWidth) {
    const probe = addText(this, 0, 0, text).setMaxWidth(maxWidth).setVisible(false);
    const wrapped = probe.getTextBounds(false).wrappedText || text;
    probe.destroy();
    return wrapped.split('\n').length;
  }

  turnPage(step) {
    const next = Phaser.Math.Clamp(this.pageIndex + step, 0, this.pageCount - 1);
    if (next === this.pageIndex) return;
    this.pageIndex = next;
    Sfx.pageTurn();
    this.build();
  }

  close() {
    if (this.closing) return;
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
