// The dialogue box (brief section 6): portrait, speaker name, and text that
// types out letter by letter with a soft blip.
//
// Spoken lines and THOUGHTS (inner monologue) look different:
//   spoken:  dark box, solid border, the speaker's name on a tab
//   thought: bluish see-through box, dotted border, no name, pale green text
//
// It lives in UIScene so it is never moved by the gameplay camera.

import { PALETTE } from '../data/palette.js';
import { SPEAKERS } from '../data/speakers.js';
import { fillPlaceholders } from '../data/storyConfig.js';
import { settings, TEXT_SPEEDS } from '../systems/Settings.js';
import { Sfx } from '../systems/Sfx.js';
import { addText } from './text.js';

const BOX_Y = 124;
const BOX_HEIGHT = 52;
const MAX_BOX_WIDTH = 352;                  // on wide screens, keep lines a comfortable length
const PORTRAIT_SIZE = 48;
const BLIP_EVERY = 3;                       // letters between blips
const PUNCTUATION_PAUSE_MS = { '.': 160, '!': 160, '?': 160, ',': 70 };
// An "interrupt" line (see dialogue.json) is cut off this soon after its last
// letter appears, without waiting for a key press.
const INTERRUPT_HOLD_MS = 160;

const COLOURS = {
  speech: { fill: PALETTE.plumDark, alpha: 0.95, border: PALETTE.cream, text: PALETTE.cream },
  thought: { fill: PALETTE.indigo, alpha: 0.88, border: PALETTE.silver, text: PALETTE.mint },
};

export class DialogueBox {
  constructor(scene) {
    this.scene = scene;
    this.isOpen = false;

    // Everything sits in one container so it can be shown and hidden together.
    this.container = scene.add.container(0, 0).setVisible(false);
    this.background = scene.add.graphics();
    this.portrait = scene.add.image(0, 0, '__DEFAULT').setOrigin(0);
    this.nameTab = scene.add.graphics();
    this.nameText = addText(scene, 0, 0, '');
    this.body = addText(scene, 0, 0, '');
    this.nextArrow = scene.add.image(0, 0, 'next_arrow');
    this.container.add([this.background, this.portrait, this.nameTab, this.nameText, this.body, this.nextArrow]);
    this.layout(scene.scale.width);
  }

  // Sizes the box for a screen `screenWidth` game pixels wide, centred.
  // Called again when the screen size changes (e.g. a phone is rotated).
  layout(screenWidth) {
    const width = Math.min(screenWidth - 8, MAX_BOX_WIDTH);
    this.box = { x: Math.floor((screenWidth - width) / 2), y: BOX_Y, width, height: BOX_HEIGHT };
    this.textY = this.box.y + 6;
    this.portrait.setPosition(this.box.x + 2, this.box.y + 2);
    this.nextArrow.setPosition(this.box.x + this.box.width - 10, this.box.y + this.box.height - 6);
    if (this.isOpen) this.showLine(this.lines[this.lineIndex], { keepProgress: true });
  }

  // Shows every line of a dialogue entry. Resolves once the last line is closed.
  play(entry) {
    this.lines = normaliseLines(entry);
    this.lineIndex = 0;
    this.isOpen = true;
    this.openedAtFrame = this.scene.game.loop.frame;
    this.container.setVisible(true);
    this.showLine(this.lines[0]);
    return new Promise((resolve) => { this.resolve = resolve; });
  }

  // Called when the player presses E / Space / taps.
  // While typing: show the whole line at once. Otherwise: next line, or close.
  advance() {
    if (!this.isOpen) return;
    // Ignore the same key press that opened the box.
    if (this.scene.game.loop.frame === this.openedAtFrame) return;

    if (this.isTyping()) {
      this.finishTyping();
      return;
    }
    if (this.line?.interrupt) return;   // it cuts itself off (see cutOff)
    Sfx.advance();
    this.lineIndex += 1;
    if (this.lineIndex < this.lines.length) this.showLine(this.lines[this.lineIndex]);
    else this.close();
  }

  // notify: false = close without telling whoever is waiting for the dialogue
  // to end (used when a scene ends: its story must not carry on into the next one).
  close({ notify = true } = {}) {
    this.isOpen = false;
    this.cancelCutOff();
    // Remembered so other scenes can ignore the same key press that closed it
    // (their keyboard handlers run in the same frame, after this one).
    this.closedAt = performance.now();
    this.container.setVisible(false);
    const resolve = this.resolve;
    this.resolve = null;
    if (resolve && notify) resolve();
  }

  // keepProgress: redraw (after a resize) without restarting the typing.
  showLine(line, { keepProgress = false } = {}) {
    const BOX = this.box;
    const shownBefore = this.shownLetters;
    const isThought = line.type === 'thought';
    if (!keepProgress) this.cancelCutOff();
    this.line = line;
    const colours = isThought ? COLOURS.thought : COLOURS.speech;
    const speaker = SPEAKERS[line.speaker] ?? { name: line.speaker ?? '', colour: PALETTE.cream };
    this.isThought = isThought;

    this.drawBox(colours, isThought);

    // Portrait (optional).
    const hasPortrait = !!line.portrait && this.scene.textures.exists(line.portrait);
    if (line.portrait && !hasPortrait) console.warn(`Missing portrait "${line.portrait}".`);
    this.portrait.setVisible(hasPortrait);
    if (hasPortrait) this.portrait.setTexture(line.portrait);
    const textX = hasPortrait ? BOX.x + PORTRAIT_SIZE + 8 : BOX.x + 8;

    // Name tab, for spoken lines only.
    const name = fillPlaceholders(speaker.name);
    this.nameTab.clear();
    this.nameText.setVisible(!isThought && name !== '');
    if (!isThought && name !== '') {
      this.nameText.setText(name).setTint(speaker.colour).setPosition(textX, BOX.y - 10);
      const tabWidth = this.nameText.width + 8;
      this.nameTab.fillStyle(colours.fill, colours.alpha).fillRect(textX - 4, BOX.y - 12, tabWidth, 12);
      this.nameTab.lineStyle(1, colours.border).strokeRect(textX - 3.5, BOX.y - 11.5, tabWidth - 1, 12);
    }

    // Work out the line breaks once, for the full text. Typing then reveals
    // that already-wrapped text, so words never jump to the next line halfway.
    const maxWidth = BOX.x + BOX.width - 8 - textX;
    this.body.setPosition(textX, this.textY).setTint(colours.text).setMaxWidth(maxWidth).setText(fillPlaceholders(line.text));
    this.fullText = this.body.getTextBounds(false).wrappedText || this.body.text;
    this.body.setMaxWidth(0).setText('');

    this.shownLetters = 0;
    this.letterProgress = 0;
    this.waitMs = 0;
    this.nextArrow.setVisible(false);
    if (keepProgress) {
      // Re-wrapping can move letters between lines, but the count still matches.
      this.shownLetters = Math.min(shownBefore, this.fullText.length);
      this.body.setText(this.fullText.slice(0, this.shownLetters));
      this.nextArrow.setVisible(!this.isTyping() && !line.interrupt);
    }
    if (TEXT_SPEEDS[settings.textSpeed] === Infinity) this.finishTyping();
  }

  drawBox(colours, dotted) {
    const BOX = this.box;
    const g = this.background.clear();
    g.fillStyle(colours.fill, colours.alpha).fillRect(BOX.x, BOX.y, BOX.width, BOX.height);
    if (dotted) {
      // A dotted border: one pixel on, one off, all the way round.
      g.fillStyle(colours.border, 1);
      for (let x = BOX.x; x < BOX.x + BOX.width; x += 2) { g.fillRect(x, BOX.y, 1, 1); g.fillRect(x, BOX.y + BOX.height - 1, 1, 1); }
      for (let y = BOX.y; y < BOX.y + BOX.height; y += 2) { g.fillRect(BOX.x, y, 1, 1); g.fillRect(BOX.x + BOX.width - 1, y, 1, 1); }
    } else {
      g.lineStyle(1, colours.border).strokeRect(BOX.x + 0.5, BOX.y + 0.5, BOX.width - 1, BOX.height - 1);
      g.lineStyle(1, PALETTE.slate).strokeRect(BOX.x + 1.5, BOX.y + 1.5, BOX.width - 3, BOX.height - 3);
    }
  }

  isTyping() {
    return this.isOpen && this.shownLetters < this.fullText.length;
  }

  finishTyping() {
    this.shownLetters = this.fullText.length;
    this.body.setText(this.fullText);
    this.lineFinished();
  }

  // The whole line is showing: wait for the player, or (an interrupt line)
  // cut it off straight away.
  lineFinished() {
    if (!this.line?.interrupt) { this.nextArrow.setVisible(true); return; }
    this.nextArrow.setVisible(false);
    if (this.cutOffTimer) return;
    this.cutOffTimer = this.scene.time.delayedCall(INTERRUPT_HOLD_MS, () => this.cutOff());
  }

  cutOff() {
    this.cutOffTimer = null;
    if (!this.isOpen) return;
    this.lineIndex += 1;
    if (this.lineIndex < this.lines.length) this.showLine(this.lines[this.lineIndex]);
    else this.close();
  }

  cancelCutOff() {
    this.cutOffTimer?.remove();
    this.cutOffTimer = null;
  }

  // Called every frame by UIScene.
  update(time, delta) {
    if (!this.isOpen) return;
    if (!this.isTyping()) {
      // Gently bob the "next" arrow.
      this.nextArrow.y = this.box.y + this.box.height - 6 + (Math.floor(time / 300) % 2);
      return;
    }

    if (this.waitMs > 0) { this.waitMs -= delta; return; }
    const lettersPerSecond = TEXT_SPEEDS[settings.textSpeed] ?? TEXT_SPEEDS.normal;
    this.letterProgress += (delta / 1000) * lettersPerSecond;

    while (this.letterProgress >= 1 && this.isTyping()) {
      this.letterProgress -= 1;
      const letter = this.fullText[this.shownLetters];
      this.shownLetters += 1;
      if (letter.trim() && this.shownLetters % BLIP_EVERY === 0) Sfx.blip(this.isThought);
      // A short pause after punctuation makes the text read more naturally.
      const pause = PUNCTUATION_PAUSE_MS[letter];
      if (pause && this.fullText[this.shownLetters] === ' ') { this.waitMs = pause; this.letterProgress = 0; break; }
    }
    this.body.setText(this.fullText.slice(0, this.shownLetters));
    if (!this.isTyping()) this.lineFinished();
  }
}

// Turns an entry's lines (strings or objects) into a list of
// { speaker, portrait, type, text }. A line that switches to another speaker
// does not inherit the first speaker's portrait or thought style.
function normaliseLines(entry) {
  return entry.lines.map((line) => {
    if (typeof line === 'string') return { speaker: entry.speaker, portrait: entry.portrait, type: entry.type, text: line };
    const sameSpeaker = !line.speaker || line.speaker === entry.speaker;
    const base = sameSpeaker ? entry : { speaker: line.speaker };
    return { speaker: base.speaker, portrait: base.portrait, type: base.type, ...line };
  });
}
