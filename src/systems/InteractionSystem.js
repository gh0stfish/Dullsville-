// Things the player can interact with, and the small "E" prompt above them
// (brief section 9).
//
// Each frame it looks at the spot just in front of the player's feet. If an
// interactable is there, the prompt appears above it; pressing E (or tapping
// the on-screen E) runs its action.
//
// Interactables come from two places:
//  - the map's "interactables" object layer (rectangles drawn in Tiled), with
//    custom properties:
//      dialogue  id of a dialogue to play, e.g. "examine_fridge"
//      showIf    only available once this story flag is true
//      hideIf    no longer available once this story flag is true
//      setFlag   story flag to switch on after interacting
//      notebook  id of a notebook entry (src/data/notebook.json) to add after it
//      promptY   where to show the "E" (defaults to the top of the rectangle)
//  - code, with add(), for characters and scripted objects.

import { DEPTH } from '../config.js';
import { gameState } from './GameState.js';
import { touchControls } from './TouchControls.js';
import { Sfx } from './Sfx.js';
import { readProperties } from './TiledMap.js';
import { addNotebookEntry } from './Notebook.js';

// How far in front of his feet the player can reach, in pixels.
const REACH = 12;
const DIRECTION_VECTORS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export class InteractionSystem {
  constructor(scene, player, controls) {
    this.scene = scene;
    this.player = player;
    this.controls = controls;
    this.ui = scene.scene.get('UIScene');
    this.items = [];
    this.target = null;

    this.prompt = scene.add.image(0, 0, 'prompt_e').setOrigin(0.5, 1).setDepth(DEPTH.overlay).setVisible(false);
    controls.on('interact', () => this.tryInteract());
    scene.events.once('shutdown', () => { touchControls.setInteractHighlight(false); this.ui.reset(); });
  }

  // item: { getRect() -> {x, y, width, height} } or a fixed { x, y, width, height },
  //       onInteract(), optional isAvailable(), optional promptY / getPromptY(),
//       optional priority (higher wins when two overlap; default 0)
  add(item) {
    this.items.push(item);
    return item;
  }

  // Reads the map's "interactables" layer.
  addFromMap(room) {
    for (const obj of room.getObjects('interactables')) {
      // Only plain "examine" objects; doorways and special objects (like the
      // CCTV monitors) are set up by their scene.
      if (obj.type && obj.type !== 'examine') continue;
      const props = readProperties(obj);
      this.add({
        name: obj.name,
        x: obj.x, y: obj.y, width: obj.width, height: obj.height,
        promptY: props.promptY,
        isAvailable: () =>
          (!props.showIf || gameState.getFlag(props.showIf)) && !(props.hideIf && gameState.getFlag(props.hideIf)),
        onInteract: async () => {
          if (props.dialogue) await this.say(props.dialogue);
          if (props.setFlag) gameState.setFlag(props.setFlag);
          if (props.notebook) addNotebookEntry(this.scene, props.notebook);
          if (obj.name) gameState.markExamined(obj.name);
        },
      });
    }
  }

  // Plays a dialogue with the player's controls switched off meanwhile.
  async say(dialogueId) {
    this.controls.setEnabled(false);
    this.player.stop();
    await this.ui.playDialogue(dialogueId);
    this.controls.setEnabled(true);
  }

  update(time) {
    this.target = this.ui.isBusy() || !this.controls.enabled ? null : this.findTarget();
    touchControls.setInteractHighlight(!!this.target);
    this.prompt.setVisible(!!this.target);
    if (!this.target) return;

    const rect = rectOf(this.target);
    const promptY = this.target.getPromptY ? this.target.getPromptY() : (this.target.promptY ?? rect.y);
    // Bob up and down by one pixel so it catches the eye without being loud.
    this.prompt.setPosition(Math.round(rect.x + rect.width / 2), promptY - 1 - (Math.floor(time / 400) % 2));
  }

  // The available interactable under the player's reach point: highest
  // priority first, then the nearest.
  findTarget() {
    const [dx, dy] = DIRECTION_VECTORS[this.player.facing];
    const reachX = this.player.x + dx * REACH;
    const reachY = this.player.y - 3 + dy * REACH;   // -3: middle of his feet
    let best = null;
    let bestDistance = Infinity;
    for (const item of this.items) {
      if (item.isAvailable && !item.isAvailable()) continue;
      const r = rectOf(item);
      const inside = reachX >= r.x - 2 && reachX <= r.x + r.width + 2 && reachY >= r.y - 2 && reachY <= r.y + r.height + 2;
      if (!inside) continue;
      // Each point of priority counts like being 1000 pixels nearer.
      const distance = Math.hypot(r.x + r.width / 2 - reachX, r.y + r.height / 2 - reachY) - (item.priority ?? 0) * 1000;
      if (distance < bestDistance) { best = item; bestDistance = distance; }
    }
    return best;
  }

  tryInteract() {
    if (!this.target || this.ui.isBusy() || !this.controls.enabled) return;
    Sfx.interact();
    this.target.onInteract();
  }
}

const rectOf = (item) => (item.getRect ? item.getRect() : item);
