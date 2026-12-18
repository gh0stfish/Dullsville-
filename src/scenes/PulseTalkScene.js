// TALKING TO A PULSE NPC: the test menu for PULSE's interactions and
// conversations. Opened over a gameplay scene by openPulseTalk(); the scene
// underneath waits, frozen, until it closes.
//
//   main page     quick interactions (greet, compliment, tease...) and
//                 "Talk about..." (PULSE's conversation topics)
//   topics page   the topics this NPC is up for right now
//   conversation  what they say, and Todd's possible answers
//
// What PULSE said, and why, also goes to the PULSE inspector's log (F9).

import * as Phaser from 'phaser';
import { PALETTE } from '../data/palette.js';
import { addText } from '../ui/text.js';
import { MenuList } from '../ui/MenuList.js';
import { touchControls } from '../systems/TouchControls.js';
import { Sfx } from '../systems/Sfx.js';
import { PulseWorld } from '../systems/PulseWorld.js';

const MARGIN = 8;
const CHAR_WIDTH = 6;          // the pixel font: 5 pixels a letter + 1 between
const QUICK = [
  ['greet', 'Say hello'], ['check_in', 'Ask how they are'], ['compliment', 'Pay a compliment'],
  ['tease', 'Tease them'], ['ask_advice', 'Ask for advice'], ['apologise', 'Apologise'],
];

// From a gameplay scene: talk to `npcId`. `nearby` (optional): townsfolk close
// enough to see what Todd does, as [{ id, distance }]. `onClose` runs after.
export function openPulseTalk(scene, npcId, { nearby = [], onClose } = {}) {
  scene.scene.launch('PulseTalkScene', { from: scene.scene.key, npcId, nearby });
  scene.scene.pause();
  if (onClose) scene.events.once('resume', onClose);
}

export class PulseTalkScene extends Phaser.Scene {
  constructor() {
    super('PulseTalkScene');
  }

  create(data) {
    this.from = data.from;
    this.npcId = data.npcId;
    this.nearby = data.nearby ?? [];
    this.leaving = false;
    touchControls.setMode('menu');
    this.scene.bringToTop();

    const w = this.scale.width, h = this.scale.height;
    this.panelWidth = w - MARGIN * 2;
    this.add.rectangle(0, 0, w, h, PALETTE.black, 0.55).setOrigin(0);
    this.add.rectangle(MARGIN, MARGIN, this.panelWidth, h - MARGIN * 2, PALETTE.plumDark).setOrigin(0).setStrokeStyle(1, PALETTE.slate);
    this.nameText = addText(this, MARGIN + 6, MARGIN + 5, PulseWorld.name(this.npcId), { colour: PALETTE.amber });
    this.statusText = addText(this, w - MARGIN - 6, MARGIN + 5, '', { origin: [1, 0], colour: PALETTE.grey });
    // What they said (wraps over a few lines), and what Todd said before it.
    this.toddText = addText(this, MARGIN + 6, MARGIN + 18, '', { colour: PALETTE.silver }).setMaxWidth(this.panelWidth - 12);
    this.npcText = addText(this, MARGIN + 6, MARGIN + 28, '', { colour: PALETTE.cream }).setMaxWidth(this.panelWidth - 12);
    this.menu = null;   // (made with the first page's items)

    this.input.keyboard.on('keydown-ESC', () => this.close());
    this.showMain('', 'What do you say?');
    Sfx.uiSelect();
  }

  // --- Pages -------------------------------------------------------------------

  showMain(toddLine, npcLine) {
    this.say(toddLine, npcLine);
    const items = QUICK.map(([intent, label]) => ({ label, onChoose: () => this.quick(intent, label) }));
    items.push({ label: 'Talk about...', onChoose: () => this.showTopics() });
    items.push({ label: 'Leave', colour: PALETTE.grey, onChoose: () => this.close() });
    this.setMenu(items);
  }

  showTopics() {
    const topics = PulseWorld.topics(this.npcId).slice(0, 6);
    if (!topics.length) { this.showMain('', "(They aren't up for a proper talk right now.)"); return; }
    const items = topics.map((t) => ({ label: this.fit(t.label), onChoose: () => this.startTalk(t.threadId) }));
    items.push({ label: 'Back', colour: PALETTE.grey, onChoose: () => this.showMain('', 'What do you say?') });
    this.say('', 'Talk about what?');
    this.setMenu(items);
  }

  showConversation(view) {
    this.say(view.playerLine ?? '', [view.remark, view.npcText].filter(Boolean).join(' '));
    const items = view.options.map((o) => ({ label: this.fit(o.text), onChoose: () => this.answer(o) }));
    items.push({ label: 'Walk away', colour: PALETTE.grey, onChoose: () => { PulseWorld.endConversation(this.npcId); this.showMain('', '(Todd walks away mid-talk.)'); } });
    this.setMenu(items);
  }

  // --- What Todd does ------------------------------------------------------------

  quick(intent, label) {
    const reply = PulseWorld.interact(this.npcId, intent);
    PulseWorld.witnessTalk(this.npcId, intent, this.nearby);
    this.showMain(`(${label})`, `${reply.text || '...'}  [${reply.outcome}]`);
  }

  startTalk(threadId) {
    const view = PulseWorld.startConversation(this.npcId, threadId);
    if (view.ok === false) { this.showMain('', `(No: ${view.reason})`); return; }
    this.showConversation(view);
  }

  answer(option) {
    const step = PulseWorld.choose(this.npcId, option.id);
    if (step.ended) this.showMain(option.text, `${step.closingText || '...'}  [${step.result ?? 'done'}]`);
    else this.showConversation({ ...step.view, playerLine: option.text });
  }

  // --- Helpers ----------------------------------------------------------------------

  say(toddLine, npcLine) {
    this.toddText.setText(toddLine ? this.fit(`You: ${toddLine}`) : '');
    this.npcText.setText(npcLine);
    const info = PulseWorld.inspect(this.npcId);
    this.statusText.setText(`${info.opinion.label} ${Math.round(info.opinion.value)}  ${info.emotion.label}`);
  }

  setMenu(items) {
    if (!this.menu) { this.menu = new MenuList(this, { x: MARGIN + 4, y: 84, spacing: 11, align: 'left', width: this.panelWidth - 8, items }); return; }
    this.menu.selected = 0;
    this.menu.setItems(items);
  }

  // One line of text that fits the panel (the full text is in the inspector's log).
  fit(text) {
    const max = Math.floor((this.panelWidth - 24) / CHAR_WIDTH);
    return text.length > max ? text.slice(0, max - 3) + '...' : text;
  }

  close() {
    if (this.leaving) return;
    this.leaving = true;
    PulseWorld.endConversation(this.npcId);
    Sfx.uiBack();
    this.scene.stop();
    this.scene.resume(this.from);
  }
}
