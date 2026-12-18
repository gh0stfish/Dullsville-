// PULSE IN DULLSVILLE: the NPC brains.
//
// PULSE (github.com/gh0stfish/PULSE, copied into lib/pulse/) decides how each
// NPC feels about Todd and what they say. This file is the only place the
// game talks to it, so every call is logged for the PULSE inspector (F9, or
// Pause -> PULSE inspector). The rule is PULSE's own: PULSE decides, the game
// acts. Nothing here moves NPCs or changes the story.
//
//   PulseWorld.observe('Todd fixed the power', { actor: 'player', act: 'fixed_motel_power', ... }, ['receptionist']);
//   PulseWorld.interact('hayes', 'compliment')         -> { text, outcome, ... }
//   PulseWorld.topics('hayes'), .startConversation('hayes', threadId), .choose('hayes', optionId)
//   PulseWorld.record('hayes', { type: 'shared_activity', activity: 'tour', enjoyment: 40 })
//
// Time: PULSE runs on the game clock (src/systems/GameClock.js). Once per game
// hour it runs tickAll(), which is when NPCs' intentions fall due. Saved with
// the game (gameState part 'pulse').

import { Pulse } from 'pulse';
import { gameState } from './GameState.js';
import { GameClock } from './GameClock.js';
import { WORLD, PACK, CAST, TIES } from '../data/pulseWorld.js';
import { TOWNSFOLK_COUNT, FIRST_NAMES, LAST_NAMES, TOWNSFOLK_SHEETS, TOWNSFOLK_TIES } from '../data/townsfolk.js';

const SEED = 'dullsville';
const LOG_LENGTH = 40;

export const PulseWorld = {
  pulse: null,
  log: [],              // newest first: { at, npcId, kind, text }
  townsfolk: [],        // the sandbox's people: { id, name, sheet } (their minds are in PULSE)
  lastTalkedTo: null,   // (the inspector opens on them)
  lastTickHour: 0,

  // --- Setting up -----------------------------------------------------------

  create(saved = null) {
    this.pulse = new Pulse({ seed: SEED, packs: [PACK], world: WORLD, time: { hoursPerDay: 24 } });
    if (saved) this.pulse.importState(saved);
    // Everyone in the cast (a save from before someone was added gets them now).
    for (const person of CAST) {
      if (!this.pulse.hasNpc(person.id)) this.pulse.registerNpc({ ...person, now: this.now() });
    }
    for (const [a, b, trust, closeness, tie] of TIES) this.pulse.setPerson(a, b, { trust, closeness, tie });
    this.lastTickHour = Math.floor(this.now());
  },

  now() {
    return GameClock.hours;
  },

  // --- The sandbox townsfolk ------------------------------------------------------

  // Rolls the townsfolk the first time the sandbox opens (after that they come
  // from the save). Math.random on purpose: every playthrough meets a different
  // town. PULSE then keeps each one's personality fixed.
  ensureTownsfolk() {
    if (this.townsfolk.length) return this.townsfolk;
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    const between = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
    const firsts = [...FIRST_NAMES].sort(() => Math.random() - 0.5);
    for (let i = 0; i < TOWNSFOLK_COUNT; i++) {
      const person = { id: `townsfolk_${i + 1}`, name: `${firsts[i]} ${pick(LAST_NAMES)}`, sheet: pick(TOWNSFOLK_SHEETS) };
      // No presetId: PULSE picks a random preset from the seed and varies it.
      this.pulse.registerNpc({ id: person.id, name: person.name, seed: `${Date.now()}-${Math.random()}`, relationship: between(35, 55), now: this.now() });
      this.townsfolk.push(person);
      this.note(person.id, 'rolled', `${person.name}: ${this.pulse.getNpc(person.id).profile.presetId}`);
    }
    // Each knows two others (both ways round, a little differently).
    for (const a of this.townsfolk) {
      const others = this.townsfolk.filter((b) => b !== a).sort(() => Math.random() - 0.5).slice(0, 2);
      for (const b of others) {
        const tie = pick(TOWNSFOLK_TIES), trust = tie === 'rival' ? between(15, 35) : between(40, 75);
        this.pulse.setPerson(a.id, b.id, { trust, closeness: between(20, 60), tie });
        this.pulse.setPerson(b.id, a.id, { trust: Math.max(0, trust + between(-15, 10)), closeness: between(20, 60), tie });
      }
    }
    return this.townsfolk;
  },

  // --- Names -------------------------------------------------------------------------

  name(npcId) {
    return this.pulse.getNpc(npcId)?.name ?? npcId;
  },

  // --- Time -----------------------------------------------------------------

  // Called every frame while the game is being played (UIScene.update).
  update(deltaMs) {
    GameClock.update(deltaMs);
    const hour = Math.floor(this.now());
    if (hour > this.lastTickHour) {
      this.lastTickHour = hour;
      this.pulse.tickAll({ now: this.now() });
      this.collectEvents();
    }
  },

  // --- The game reports what happened ----------------------------------------

  // Something NPCs might see (PULSE 3.0 observe): each witness may notice it,
  // remember it, believe things from it, react, and mean to do something.
  observe(text, facts, witnesses) {
    const result = this.pulse.observe({ text, facts, witnesses }, { now: this.now() });
    for (const w of result.witnesses) {
      if (!w.noticed) { this.note(w.npcId, 'observe', `didn't notice: ${text}`); continue; }
      const intention = w.intention ? `; means to ${w.intention.action}${w.intention.to ? ' ' + this.name(w.intention.to) : ''}` : '';
      this.note(w.npcId, 'observe', `saw: ${text} -> ${w.reaction?.reaction ?? 'no reaction'}${intention}`);
    }
    this.collectEvents();
    return result;
  },

  // What townsfolk standing nearby see Todd do to someone in the sandbox.
  //   nearby: [{ id, distance }] (in pixels; PULSE uses distance for who notices)
  witnessTalk(npcId, intent, nearby) {
    const act = { compliment: 'was_nice_to_someone', apologise: 'was_nice_to_someone', tease: 'teased_someone' }[intent];
    if (!act || !nearby.length) return null;
    const witnesses = nearby.map((w) => ({ id: w.id, distance: Math.round(w.distance / 8) }));   // (pixels -> about a metre each)
    return this.observe(`Todd ${intent === 'tease' ? 'teased' : 'was nice to'} ${this.name(npcId)}`,
      { actor: 'player', act, target: npcId, place: 'street', tags: [] }, witnesses);
  },

  // Something that happened between Todd and one NPC (a gift, a shared outing...).
  record(npcId, event) {
    const result = this.pulse.recordEvent(npcId, event, { now: this.now() });
    this.note(npcId, 'event', `${event.type}${event.activity ? ' (' + event.activity + ')' : ''}`);
    this.collectEvents();
    return result;
  },

  // --- Talking (used by PulseTalkScene) -------------------------------------------

  interact(npcId, intent, opts = {}) {
    this.lastTalkedTo = npcId;
    const reply = this.pulse.interact(npcId, intent, { now: this.now(), ...opts });
    reply.text = this.clean(reply.text, npcId);
    this.note(npcId, 'interact', `${intent} -> ${reply.outcome}: "${reply.text}"`);
    this.collectEvents();
    return reply;
  },

  topics(npcId) {
    return this.pulse.topics(npcId, { now: this.now() }).filter((t) => t.ok);
  },

  startConversation(npcId, threadId) {
    this.lastTalkedTo = npcId;
    const view = this.pulse.startConversation(npcId, { now: this.now(), threadId });
    if (view.ok === false) { this.note(npcId, 'talk', `couldn't start ${threadId}: ${view.reason}`); return view; }
    this.cleanView(view, npcId);
    this.note(npcId, 'talk', `${view.threadId}: "${view.npcText}"`);
    return view;
  },

  choose(npcId, optionId) {
    const step = this.pulse.chooseOption(npcId, optionId, { now: this.now() });
    if (step.ended) {
      step.closingText = this.clean(step.closingText, npcId);
      this.note(npcId, 'talk', `ended ${step.result}: "${step.closingText}"`);
    } else {
      this.cleanView(step.view, npcId);
      this.note(npcId, 'talk', `${step.choice?.reaction ?? ''} -> "${step.view.npcText}"`);
    }
    this.collectEvents();
    return step;
  },

  endConversation(npcId) {
    if (this.pulse.currentConversation(npcId)) {
      this.pulse.endConversation(npcId, { now: this.now() });
      this.note(npcId, 'talk', 'Todd walked away');
      this.collectEvents();
    }
  },

  // --- For the inspector ----------------------------------------------------------

  inspect(npcId) {
    const now = this.now();
    const p = this.pulse;
    return {
      npc: p.getNpc(npcId),
      opinion: p.opinionOf(npcId, { now }),
      emotion: p.getEmotion(npcId, { now }),
      beliefs: p.beliefs(npcId, { subject: 'player', minConfidence: 0.2 }).slice(0, 4),
      intentions: p.intentions(npcId),
      memories: p.recall(npcId, { now, limit: 3 }),
    };
  },

  // --- Helpers --------------------------------------------------------------------

  // PULSE's events (gossip passed on, promises expired...): into the log.
  collectEvents() {
    for (const e of this.pulse.drainEvents()) {
      const extra = e.action ? ` ${e.action}${e.to ? ' -> ' + this.name(e.to) : ''}` : e.threadId ? ` ${e.threadId}` : '';
      this.note(e.npcId, 'pulse', `${e.type}${extra}`);
    }
  },

  note(npcId, kind, text) {
    this.log.unshift({ at: GameClock.timeText(), npcId, kind, text });
    this.log.length = Math.min(this.log.length, LOG_LENGTH);
  },

  // The pixel font only has plain ASCII. PULSE's lines can contain emoji and
  // curly quotes: those are swapped or dropped, and noted in the log, so the
  // inspector shows what PULSE really said.
  clean(text, npcId) {
    if (!text) return text;
    const swapped = text.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\u2026/g, '...').replace(/[\u2013\u2014]/g, '-');
    const plain = swapped.replace(/[^\x20-\x7E\n]/gu, '').replace(/ {2,}/g, ' ').trim();
    if (plain !== swapped.trim()) this.note(npcId, 'font', `dropped characters the font can't draw from: "${text}"`);
    return plain;
  },

  cleanView(view, npcId) {
    view.npcText = this.clean(view.npcText, npcId);
    view.remark = this.clean(view.remark, npcId);
    view.playerLine = this.clean(view.playerLine, npcId);
    for (const o of view.options ?? []) o.text = this.clean(o.text, npcId);
  },
};

// In the save, next to everything else. A new game (or an old save without
// PULSE data) starts everyone fresh.
gameState.addSavePart('pulse', {
  save: () => ({ state: PulseWorld.pulse.exportState(), townsfolk: PulseWorld.townsfolk, log: PulseWorld.log.slice(0, 15) }),
  load: (data) => {
    try {
      PulseWorld.create(data?.state ?? null);
      PulseWorld.log = Array.isArray(data?.log) ? data.log : [];
      PulseWorld.townsfolk = Array.isArray(data?.townsfolk) ? data.townsfolk.filter((t) => PulseWorld.pulse.hasNpc(t.id)) : [];
    } catch (error) {
      // (A save PULSE can't read, e.g. after a big PULSE update: start fresh rather than break the game.)
      console.warn('PULSE: could not load the saved NPC state, starting fresh.', error);
      PulseWorld.create();
      PulseWorld.townsfolk = [];
      PulseWorld.note('pulse', 'save', `couldn't load saved state (${error.message}); started fresh`);
    }
  },
  reset: () => { PulseWorld.create(); PulseWorld.log = []; PulseWorld.townsfolk = []; },
});
