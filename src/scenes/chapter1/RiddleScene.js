// CHAPTER 1, SEQUENCE 3: working out the stranger's note.
//
// The note is shown on screen with a short menu:
//   Think it over     a hint. How much it gives away depends on the Detective
//                     Standing (more help at higher ranks; none at AVERAGE).
//                     Taking one costs nothing now, but a later MISTAKE on
//                     this riddle then costs more.
//   Narrow it down    (higher ranks only) fewer places to choose from.
//   It points to...   choose a place, then say how sure you are:
//                       "That's it."          (certain)
//                       "Worth a look."       (a hunch)
//   Put it down       close it, and come back to it later.
//
// Right + certain: solved, standing up. Right + hunch: solved, up a little.
// Wrong + hunch: exploring a possibility (costs very little).
// Wrong + certain: a confident, unsupported deduction (costs more).
// A wrong answer never blocks anything: he just thinks again. (This riddle
// introduces the standing: its points move, but it never costs a rank. See
// RIDDLE.keepRank.)
//
// The riddle, its answer and its hints are in src/data/riddle.js.
//
//   const result = await openRiddle(scene, controls);   // { solved: true/false }

import * as Phaser from 'phaser';
import { GAME_HEIGHT } from '../../config.js';
import { PALETTE } from '../../data/palette.js';
import { RIDDLE } from '../../data/riddle.js';
import { DetectiveStanding } from '../../systems/DetectiveStanding.js';
import { touchControls } from '../../systems/TouchControls.js';
import { Sfx } from '../../systems/Sfx.js';
import { MenuList } from '../../ui/MenuList.js';
import { addText } from '../../ui/text.js';

const PAPER = { width: 250, height: 172, top: 4 };

// What Todd thinks after a wrong guess (shown on the note screen).
const WRONG_HUNCH = "No... that doesn't fit. Think again.";
const WRONG_CERTAIN = 'I was sure. I was wrong. Careful.';
const ALREADY_RULED_OUT = "I've already ruled that out.";
const NO_HINT = 'Just the words on the page. Nothing else comes to mind.';

export function openRiddle(scene, controls) {
  return new Promise((resolve) => {
    const wasEnabled = controls.enabled;
    controls.setEnabled(false);
    let result = { solved: false };
    scene.events.once('resume', () => {
      touchControls.setMode('gameplay');
      controls.setEnabled(wasEnabled);
      resolve(result);
    });
    scene.scene.launch('RiddleScene', { from: scene.sys.settings.key, onResult: (r) => { result = r; } });
    scene.scene.pause();
  });
}

export class RiddleScene extends Phaser.Scene {
  constructor() {
    super('RiddleScene');
  }

  create(data = {}) {
    this.from = data.from;
    this.onResult = data.onResult ?? (() => {});
    // (Phaser reuses this scene object: reset everything.)
    this.closing = false;
    this.page = 'main';
    this.message = null;            // a hint or a thought, shown under the riddle
    this.messageColour = PALETTE.slate;
    this.choice = null;             // the place being considered
    this.narrowed = false;
    this.placesNote = null;         // e.g. "I've already ruled that out." over the list
    this.ruledOut = new Set();      // places already tried and found wrong
    touchControls.setMode('menu');
    this.scene.bringToTop();

    this.root = this.add.container(0, 0);
    this.input.keyboard.on('keydown-ESC', () => this.back());
    this.build();
    this.scale.on('resize', this.build, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.build, this));
    this.root.setAlpha(0);
    this.tweens.add({ targets: this.root, alpha: 1, duration: 150 });
  }

  // Draws the note and the menu for the current page.
  build() {
    this.root.removeAll(true);
    this.menu?.destroy();
    const add = (obj) => { this.root.add(obj); return obj; };
    const w = this.scale.width;
    const x0 = Math.round((w - PAPER.width) / 2), y0 = PAPER.top;
    const cx = x0 + PAPER.width / 2;
    this.layout = { x0, y0, cx };

    add(this.add.rectangle(0, 0, w, GAME_HEIGHT, PALETTE.black, 0.72).setOrigin(0));
    // A torn-off sheet of paper.
    add(this.add.rectangle(x0 + 3, y0 + 3, PAPER.width, PAPER.height, PALETTE.black, 0.45).setOrigin(0));
    add(this.add.rectangle(x0, y0, PAPER.width, PAPER.height, 0xf1ebd0).setOrigin(0));
    const edge = add(this.add.graphics());
    edge.fillStyle(PALETTE.silver, 1);
    for (let x = x0; x < x0 + PAPER.width; x += 6) edge.fillRect(x, y0, 3, 1);

    // The riddle, in the stranger's hand.
    const riddle = add(addText(this, cx, y0 + 10, RIDDLE.text, { origin: [0.5, 0], colour: PALETTE.plumDark, align: 1 }));
    riddle.setMaxWidth(PAPER.width - 24);
    let y = y0 + 12 + Math.ceil(riddle.height) + 6;
    add(this.add.rectangle(x0 + 16, y, PAPER.width - 32, 1, PALETTE.silver).setOrigin(0));
    y += 5;
    // A hint, or what he thinks of his last guess. (Not on the list of places:
    // it's long, and needs the room.)
    if (this.message && this.page !== 'places') {
      const msg = add(addText(this, cx, y, this.message, { origin: [0.5, 0], colour: this.messageColour, align: 1 }));
      msg.setMaxWidth(PAPER.width - 24);
      y += Math.ceil(msg.height) + 5;
    }
    const pages = { main: () => this.mainItems(), places: () => this.placeItems(), sure: () => this.sureItems() };
    const { title, items: list } = pages[this.page]();
    // (MenuList shows the chosen item in cream: on the paper it needs ink.)
    const items = list.map((item) => ({ colour: PALETTE.red, ...item }));
    if (title) { add(addText(this, cx, y, title, { origin: [0.5, 0], colour: PALETTE.brown })); y += 12; }
    const spacing = this.page === 'places' ? 10 : 12;
    // (The list of places is long: two columns.)
    if (this.page === 'places' && items.length > 6) {
      this.menu = this.twoColumnMenu(items, y + 4);
    } else {
      this.menu = new MenuList(this, { x: cx, y: y + 4, spacing, items });
    }
    const hint = touchControls.isTouchDevice ? 'Tap to choose' : 'Arrows + E to choose, Esc: back';
    add(addText(this, cx, y0 + PAPER.height - 10, hint, { origin: [0.5, 0], colour: PALETTE.grey }));
  }

  // MenuList draws one column; the places go in two, side by side. Up/Down
  // runs down the first column and on into the second.
  twoColumnMenu(items, y) {
    const { x0 } = this.layout;
    const half = Math.ceil(items.length / 2);
    const ordered = items.map((item, i) => ({ ...item, column: i < half ? 0 : 1, row: i < half ? i : i - half }));
    const menu = new MenuList(this, { x: x0 + 18, y, spacing: 0, items: ordered, align: 'left', width: 104 });
    // Lay the rows out in two columns.
    menu.texts.forEach((text, i) => {
      const item = ordered[i];
      const tx = x0 + 18 + item.column * 112, ty = y + item.row * 11;
      text.setPosition(tx + 10, ty);
      text.hit.setPosition(tx, ty - 6);
    });
    const refresh = menu.refresh.bind(menu);
    menu.refresh = () => {
      refresh();
      const current = menu.texts[menu.selected];
      if (current) menu.cursor.setPosition(current.x - 6, current.y);
    };
    menu.refresh();
    return menu;
  }

  // --- The pages ------------------------------------------------------------

  mainItems() {
    const assistance = DetectiveStanding.assistance();
    const items = [
      { label: 'Think it over', onChoose: () => this.thinkItOver() },
    ];
    if (!this.narrowed && assistance >= RIDDLE.narrowAtAssistance) items.push({ label: 'Narrow it down', onChoose: () => this.narrowDown() });
    items.push({ label: 'It points to...', onChoose: () => this.goTo('places') });
    items.push({ label: 'Put it down', onChoose: () => this.close() });
    return { title: null, items };
  }

  placeItems() {
    const places = this.narrowed ? RIDDLE.places.filter((p) => RIDDLE.narrowKeep.includes(p.id)) : RIDDLE.places;
    const items = places.map((place) => ({
      label: this.ruledOut.has(place.id) ? `${place.label} (no)` : place.label,
      onChoose: () => this.consider(place),
    }));
    items.push({ label: 'Back', onChoose: () => this.goTo('main') });
    // (A note about the last choice replaces the title for a moment.)
    const title = this.placesNote ?? 'Where does it point?';
    this.placesNote = null;
    return { title, items };
  }

  sureItems() {
    return {
      title: `${this.choice.label}. How sure?`,
      items: [
        { label: "That's it. I'm sure.", onChoose: () => this.answer(true) },
        { label: 'Worth a look. A hunch.', onChoose: () => this.answer(false) },
        { label: 'Back', onChoose: () => this.goTo('places') },
      ],
    };
  }

  // --- Choices --------------------------------------------------------------

  goTo(page) {
    this.page = page;
    Sfx.pageTurn();
    this.build();
  }

  thinkItOver() {
    const hint = RIDDLE.hints[DetectiveStanding.assistance()];
    if (hint) {
      DetectiveStanding.useHint(RIDDLE.id);
      this.say(hint, PALETTE.navy);
    } else {
      this.say(NO_HINT, PALETTE.grey);
    }
  }

  narrowDown() {
    DetectiveStanding.useHint(RIDDLE.id);
    this.narrowed = true;
    this.message = null;
    this.goTo('places');
  }

  consider(place) {
    if (this.ruledOut.has(place.id)) { this.placesNote = ALREADY_RULED_OUT; Sfx.advance(); this.build(); return; }
    this.choice = place;
    this.goTo('sure');
  }

  // He commits to an answer: certain, or just a hunch.
  answer(certain) {
    const place = this.choice;
    if (place.id === RIDDLE.answer) {
      DetectiveStanding.record(certain ? 'riddle_solved' : 'riddle_solved_hunch', { puzzle: RIDDLE.id, keepRank: RIDDLE.keepRank });
      Sfx.uiSelect();
      this.onResult({ solved: true, certain });
      this.close(true);
      return;
    }
    this.ruledOut.add(place.id);
    // Exploring a possibility costs little; being sure without good reason costs more.
    DetectiveStanding.record(certain ? 'deduction_incorrect' : 'exploration_miss', { puzzle: RIDDLE.id, keepRank: RIDDLE.keepRank });
    Sfx.uiBack();
    this.say(certain ? WRONG_CERTAIN : WRONG_HUNCH, PALETTE.red);
  }

  say(text, colour, page = 'main') {
    this.message = text;
    this.messageColour = colour;
    this.page = page;
    Sfx.advance();
    this.build();
  }

  back() {
    if (this.page === 'sure') this.goTo('places');
    else if (this.page === 'places') this.goTo('main');
    else this.close();
  }

  close(solved = false) {
    if (this.closing) return;
    this.closing = true;
    if (!solved) Sfx.paper();
    this.menu.enabled = false;
    this.tweens.add({
      targets: this.root, alpha: 0, duration: 150,
      onComplete: () => {
        this.scene.stop();
        if (this.from) this.scene.resume(this.from);
      },
    });
  }
}
