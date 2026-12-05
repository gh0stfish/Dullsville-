// SCENE 2: THE CCTV BACK ROOM (brief sections 7, 10 and 14).
//
// A small, dim staff room behind the store. No music, no store noise: it
// should feel suddenly quiet (audio arrives in milestone 13). The player walks
// to the security desk and opens the footage (FootageScene) to find the swap.
// Afterwards he heads back out to take the box.

import * as Phaser from 'phaser';
import { CAMERA_LERP, DEPTH } from '../config.js';
import { PALETTE } from '../data/palette.js';
import { Player } from '../objects/Player.js';
import { Controls } from '../systems/Controls.js';
import { InteractionSystem } from '../systems/InteractionSystem.js';
import { touchControls } from '../systems/TouchControls.js';
import { gameState } from '../systems/GameState.js';
import { buildTiledMap } from '../systems/TiledMap.js';
import { addExits } from '../systems/Exits.js';
import { openNotebook } from '../systems/Notebook.js';
import { fadeIn } from '../systems/SceneTransition.js';
import { Audio } from '../systems/Audio.js';
import { openPause } from '../systems/Pause.js';
import { settings } from '../systems/Settings.js';
import { addText } from '../ui/text.js';

export class CCTVScene extends Phaser.Scene {
  constructor() {
    super('CCTVScene');
  }

  create(data = {}) {
    gameState.currentScene = 'CCTVScene';
    fadeIn(this);
    // No music, no hum: the moment the door shuts, silence (brief section 12:
    // this is the one sudden cut, on purpose).
    Audio.cut();
    this.footstepSurface = 'tile';
    this.ui = this.scene.get('UIScene');

    const room = buildTiledMap(this, 'backroom');
    this.addLighting(room);
    const start = room.getSpawnPoint(data.spawn ?? 'from_store');
    this.player = new Player(this, start.x, start.y);
    this.player.faceDirection('up');
    room.addColliders(this.player);

    this.controls = new Controls(this);
    this.controls.on('pause', () => openPause(this, this.controls));
    this.controls.on('notebook', () => openNotebook(this, this.controls));
    this.interactions = new InteractionSystem(this, this.player, this.controls);
    this.interactions.addFromMap(room);
    this.addMonitors(room);
    addExits(this, room, this.player);
    this.addDoorway(room);

    this.cameras.main.startFollow(this.player, true, CAMERA_LERP, CAMERA_LERP);
    this.cameras.main.setFollowOffset(0, 16);

    // Coming back from the footage viewer.
    this.events.on('resume', () => {
      touchControls.setMode('gameplay');
      this.controls.setEnabled(true);
    });

    this.firstVisit();
  }

  async firstVisit() {
    if (!gameState.getFlag('strangerLeft') || gameState.getFlag('footageMarked')) return;
    gameState.setObjective('watch_footage');
    if (gameState.hasExamined('backroom_entered')) return;
    gameState.markExamined('backroom_entered');
    this.controls.setEnabled(false);
    await new Promise((resolve) => this.time.delayedCall(900, resolve));   // a moment of silence
    await this.ui.playDialogue('thought_backroom_enter');
    this.controls.setEnabled(true);
  }

  addMonitors(room) {
    const obj = room.getObjects('interactables').find((o) => o.type === 'monitors');
    const promptY = obj.properties?.find((p) => p.name === 'promptY')?.value ?? obj.y;
    this.interactions.add({
      x: obj.x, y: obj.y, width: obj.width, height: obj.height, promptY,
      onInteract: () => this.openFootage(),
    });
  }

  async openFootage() {
    if (!gameState.getFlag('strangerLeft')) { await this.interactions.say('examine_monitors_idle'); return; }
    if (gameState.getFlag('footageMarked')) { await this.interactions.say('examine_monitors_done'); return; }
    this.controls.setEnabled(false);
    this.player.stop();
    this.cameras.main.fadeOut(200, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.launch('FootageScene');
      this.scene.pause();
      this.cameras.main.fadeIn(200, 0, 0, 0);
    });
  }

  // A dim room lit by one tired ceiling light and the glow of the monitors.
  // The way back to the store is a gap in the bottom wall, right at the edge
  // of the screen, so it needs help to be seen: the store's bright light
  // spilling in through it, a door frame, a lit EXIT sign, and (once the
  // footage is marked and it's time to go) a bouncing marker.
  addDoorway(room) {
    const exit = room.getObjects('interactables').find((o) => o.name === 'to_store');
    if (!exit) return;
    const left = exit.x, right = exit.x + exit.width, cx = (left + right) / 2;
    const wallTop = room.map.heightInPixels - 16;   // the bottom wall's row

    const light = this.add.graphics().setDepth(DEPTH.overlay - 1).setBlendMode(Phaser.BlendModes.ADD);
    light.fillStyle(PALETTE.cream, 0.32);                       // the opening itself, bright
    light.fillRect(left, wallTop, right - left, 16);
    light.fillStyle(PALETTE.butter, 0.09);                      // light falling into the room
    light.fillPoints([{ x: left, y: wallTop }, { x: right, y: wallTop }, { x: right + 22, y: wallTop - 52 }, { x: left - 22, y: wallTop - 52 }], true);
    light.fillStyle(PALETTE.butter, 0.07);
    light.fillPoints([{ x: left + 4, y: wallTop }, { x: right - 4, y: wallTop }, { x: right + 8, y: wallTop - 34 }, { x: left - 8, y: wallTop - 34 }], true);
    this.tweens.add({ targets: light, alpha: 0.75, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // Door frame posts either side of the gap.
    const frame = this.add.graphics().setDepth(room.map.heightInPixels);
    for (const x of [left - 3, right]) {
      frame.fillStyle(PALETTE.slate); frame.fillRect(x, wallTop - 6, 3, 22);
      frame.fillStyle(PALETTE.grey); frame.fillRect(x, wallTop - 6, 1, 22);
    }

    // A green EXIT sign above the doorway, glowing in the gloom.
    const sign = this.add.container(cx, wallTop - 11).setDepth(DEPTH.overlay);
    const glow = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    glow.fillStyle(PALETTE.green, 0.18); glow.fillEllipse(0, 0, 44, 18);
    const plate = this.add.rectangle(0, 0, 22, 9, PALETTE.green).setStrokeStyle(1, PALETTE.moss);
    const label = addText(this, 0, 0, 'EXIT', { origin: 0.5, colour: PALETTE.cream });
    sign.add([glow, plate, label]);

    // The marker: only when there is somewhere to be (the box, on aisle 2).
    const marker = this.add.container(cx, wallTop - 30).setDepth(DEPTH.overlay + 1).setVisible(false);
    const arrow = this.add.graphics();
    arrow.fillStyle(PALETTE.butter);
    arrow.fillTriangle(-5, 0, 5, 0, 0, 6);
    arrow.fillStyle(PALETTE.black, 0.5);
    arrow.fillRect(-5, -1, 10, 1);
    const text = addText(this, 0, -8, 'Back to the store', { origin: 0.5, colour: PALETTE.butter });
    const backing = this.add.rectangle(0, -8, Math.ceil(text.width) + 8, 10, PALETTE.black, 0.55);
    marker.add([backing, text, arrow]);
    this.tweens.add({ targets: marker, y: marker.y + 3, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const refresh = () => marker.setVisible(settings.showMarker && gameState.getFlag('footageMarked') && !gameState.getFlag('tookBox'));
    refresh();
    gameState.on('changed', refresh);
    this.events.once('shutdown', () => gameState.off('changed', refresh));
  }

  addLighting(room) {
    const w = room.map.widthInPixels;
    const h = room.map.heightInPixels;
    this.add.rectangle(0, 0, w, h, PALETTE.black, 0.42).setOrigin(0).setDepth(DEPTH.overlay - 2);
    const light = this.add.graphics().setDepth(DEPTH.overlay - 1).setBlendMode(Phaser.BlendModes.ADD);
    light.fillStyle(PALETTE.cream, 0.07);                      // ceiling light over the middle of the room
    light.fillEllipse(208, 112, 220, 110);
    light.fillEllipse(208, 112, 120, 60);
    light.fillStyle(PALETTE.mint, 0.12);                       // monitors
    light.fillEllipse(208, 52, 90, 36);
    light.fillEllipse(208, 52, 50, 20);
  }

  update(time) {
    this.player.move(this.controls.getDirection());
    this.interactions.update(time);
  }
}
