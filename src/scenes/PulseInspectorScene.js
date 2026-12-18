// THE PULSE INSPECTOR: a developer panel for testing PULSE. It shows, for
// each PULSE NPC, what PULSE thinks right now: their personality, how they
// feel about Todd, their mood, what they believe about him, what they mean to
// do, what they remember, and the latest things PULSE did (the log).
//
// Open it with F9 while playing, or Pause -> PULSE inspector.
//   Left/Right (A/D): the previous/next NPC   Up/Down (W/S): scroll the log
//   F9, Esc or a tap: close

import * as Phaser from 'phaser';
import { PALETTE } from '../data/palette.js';
import { addText } from '../ui/text.js';
import { touchControls } from '../systems/TouchControls.js';
import { Sfx } from '../systems/Sfx.js';
import { PulseWorld } from '../systems/PulseWorld.js';
import { GameClock } from '../systems/GameClock.js';

const MARGIN = 6;
const CHAR_WIDTH = 6;
const LINE = 9;

export class PulseInspectorScene extends Phaser.Scene {
  constructor() {
    super('PulseInspectorScene');
  }

  create(data = {}) {
    this.from = data.from;
    this.leaving = false;
    this.scroll = 0;
    touchControls.setMode('menu');
    this.scene.bringToTop();
    // Everyone PULSE runs: the story cast first, then the sandbox townsfolk.
    this.ids = PulseWorld.pulse.npcIds();
    this.index = Math.max(0, this.ids.indexOf(PulseWorld.lastTalkedTo));   // (whoever Todd last talked to)

    const w = this.scale.width, h = this.scale.height;
    this.maxChars = Math.floor((w - MARGIN * 2 - 4) / CHAR_WIDTH);
    this.maxLines = Math.floor((h - MARGIN * 2 - 14) / LINE);
    this.add.rectangle(0, 0, w, h, PALETTE.black, 0.92).setOrigin(0).setInteractive().on('pointerup', () => this.close());
    this.header = addText(this, MARGIN, MARGIN, '', { colour: PALETTE.amber });
    this.body = Array.from({ length: this.maxLines }, (_, i) => addText(this, MARGIN, MARGIN + 13 + i * LINE, ''));

    const keyboard = this.input.keyboard;
    for (const key of ['ESC', 'F9']) keyboard.on(`keydown-${key}`, () => this.close());
    for (const key of ['LEFT', 'A']) keyboard.on(`keydown-${key}`, () => this.pick(-1));
    for (const key of ['RIGHT', 'D']) keyboard.on(`keydown-${key}`, () => this.pick(1));
    for (const key of ['UP', 'W']) keyboard.on(`keydown-${key}`, () => { this.scroll = Math.max(0, this.scroll - 1); this.draw(); });
    for (const key of ['DOWN', 'S']) keyboard.on(`keydown-${key}`, () => { this.scroll += 1; this.draw(); });
    this.draw();
    Sfx.uiSelect();
  }

  pick(step) {
    this.index = (this.index + step + this.ids.length) % this.ids.length;
    this.scroll = 0;
    Sfx.uiMove();
    this.draw();
  }

  draw() {
    const id = this.ids[this.index];
    const info = PulseWorld.inspect(id);
    const { npc, opinion, emotion } = info;
    const p = npc.profile;
    this.header.setText(this.fit(`PULSE  ${GameClock.timeText()}  < ${npc.name} ${this.index + 1}/${this.ids.length} >`));

    // Each line: [text, colour].
    const lines = [];
    const add = (text, colour = PALETTE.cream) => lines.push([this.fit(text), colour]);
    const heading = (text) => add(text, PALETTE.butter);
    add(`${p.presetId}: ${p.traits.join(', ')}`, PALETTE.silver);
    add(`Todd: ${opinion.label} ${Math.round(opinion.value)}, trust ${Math.round(opinion.trust)}   mood: ${emotion.label} (${emotion.mode})`);
    heading('Believes about Todd');
    if (!info.beliefs.length) add('  (nothing yet)', PALETTE.grey);
    for (const b of info.beliefs) add(`  ${b.negated ? 'not ' : ''}${b.relation} ${b.object ?? ''} (${Math.round(b.confidence * 100)}%${b.from ? ', from ' + PulseWorld.name(b.from) : ''})`);
    heading('Means to');
    if (!info.intentions.length) add('  (nothing)', PALETTE.grey);
    for (const it of info.intentions.slice(0, 2)) add(`  ${it.action}${it.to ? ' -> ' + PulseWorld.name(it.to) : ''}${it.dueAt != null ? ' (due ' + it.dueAt.toFixed(1) + 'h)' : ''}`);
    heading('Remembers');
    if (!info.memories.length) add('  (nothing yet)', PALETTE.grey);
    for (const m of info.memories) add(`  ${m.summary}`);
    heading('Log (this NPC)');
    const log = PulseWorld.log.filter((e) => e.npcId === id);
    if (!log.length) add('  (nothing yet)', PALETTE.grey);
    for (const e of log) add(`  ${e.at.replace(/^Day \d+, /, '')} ${e.kind}: ${e.text}`, PALETTE.silver);

    const top = Math.min(this.scroll, Math.max(0, lines.length - this.maxLines));
    this.scroll = top;
    this.body.forEach((text, i) => {
      const line = lines[top + i];
      text.setText(line ? line[0] : '').setTint(line ? line[1] : PALETTE.cream);
    });
  }

  fit(text) {
    const plain = String(text).replace(/[^\x20-\x7E]/g, '?');
    return plain.length > this.maxChars ? plain.slice(0, this.maxChars - 3) + '...' : plain;
  }

  close() {
    if (this.leaving) return;
    this.leaving = true;
    Sfx.uiBack();
    this.scene.stop();
    this.scene.resume(this.from);
  }
}

// From any gameplay scene (or the pause menu): open the inspector over it.
export function openPulseInspector(scene) {
  if (!PulseWorld.pulse) return;
  scene.scene.launch('PulseInspectorScene', { from: scene.scene.key });
  scene.scene.pause();
}
