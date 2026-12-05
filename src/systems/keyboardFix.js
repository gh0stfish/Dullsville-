// A small fix for how Phaser handles key presses.
//
// Phaser keeps every key press from the current frame in a list, and each time
// a new key is pressed it goes through the WHOLE list again. So if two keys
// arrive in the same frame (a quick player, or a slow phone), the first key
// can count twice: "Down, Enter" on the pause menu became "Down, Down, Enter,
// Down, Enter" and picked "Quit to Main Menu" instead of "Settings".
//
// This makes each scene see each key press once, and only key presses that
// happened after the scene started (so the Enter that opens a menu can't also
// choose something in it).
//
// Imported once, at the top of main.js, before any scene starts.

import * as Phaser from 'phaser';

const KeyboardPlugin = Phaser.Input.Keyboard.KeyboardPlugin;
const originalStart = KeyboardPlugin.prototype.start;
const originalUpdate = KeyboardPlugin.prototype.update;

KeyboardPlugin.prototype.start = function () {
  this.startedAt = performance.now();
  this.seenEvents = new WeakSet();
  return originalStart.call(this);
};

KeyboardPlugin.prototype.update = function () {
  const all = this.manager.queue;
  const seen = this.seenEvents ?? (this.seenEvents = new WeakSet());
  const startedAt = this.startedAt ?? 0;
  const fresh = [];
  for (const event of all) {
    if (seen.has(event)) continue;
    seen.add(event);
    if (event.timeStamp >= startedAt) fresh.push(event);
  }
  if (fresh.length === 0) return;
  // Let Phaser handle just the new key presses, then put the list back.
  this.manager.queue = fresh;
  try {
    originalUpdate.call(this);
  } finally {
    this.manager.queue = all;
  }
};
