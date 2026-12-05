// A non-player character: customers, the manager, later the mysterious man
// and pedestrians.
//
// An NPC can stand still, walk to a point, or follow a path from the map's
// "npc_paths" layer. It only walks in straight lines along the four
// directions (sideways first, then up/down), like the player.
//
// NPCs don't bump into walls: their paths are drawn around furniture in
// Tiled. They DO watch out for the player: if he is standing in the way,
// they stop, and if he stays put they step around him (brief: "stop or step
// around the player rather than walking through them").

import * as Phaser from 'phaser';

// Same feet-only collision box as the player.
const FEET = { width: 10, height: 6, offsetX: 3, offsetY: 26 };
const DEFAULT_SPEED = 36;                  // pixels per second (the player walks at 60)
const LOOK_AHEAD = 14;                     // how far ahead an NPC checks for the player
const BROWSE_PAUSE_MS = [1500, 3500];      // how long a browser looks at a shelf
const WAIT_BEFORE_DETOUR_MS = 900;         // how long they wait before stepping around the player
const DETOUR_SIDESTEP = 13;                // how far to the side they step to get past

export class NPC extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, sheetKey, { facing = 'down', speed = DEFAULT_SPEED } = {}) {
    super(scene, x, y, sheetKey, 0);
    this.sheetKey = sheetKey;
    this.speed = speed;
    this.route = null;        // the walk in progress, if any
    this.paused = false;      // true while talking to the player
    this.blocker = null;      // a sprite NPCs should not walk into (the player)
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setOrigin(0.5, 1);   // (x, y) is where the feet touch the floor
    this.body.setSize(FEET.width, FEET.height);
    this.body.setOffset(FEET.offsetX, FEET.offsetY);
    this.setImmovable(true);  // the player can't shove NPCs around
    this.setDepth(y);
    this.faceDirection(facing);
  }

  faceDirection(direction) {
    this.facing = direction;
    this.play(`${this.sheetKey}-idle-${direction}`, true);
  }

  // Turns to look at another character (e.g. the player who spoke to him).
  faceTowards(target) {
    const dx = target.x - this.x;
    const dy = target.y - this.y;
    if (Math.abs(dx) > Math.abs(dy)) this.faceDirection(dx > 0 ? 'right' : 'left');
    else this.faceDirection(dy > 0 ? 'down' : 'up');
  }

  // The area the player can interact with: around the NPC's body.
  getInteractRect() {
    return { x: this.x - 10, y: this.y - 24, width: 20, height: 28 };
  }

  // Walks through a list of {x, y} points. Resolves when the last one is
  // reached (never, for a looping path; call stopWalking() to end it).
  //   loop     go back to the first point and repeat
  //   pauseAt  point numbers where he stops and looks at the shelf (faces up)
  //   speed    pixels per second
  walkPath(points, { loop = false, pauseAt = [], speed = this.speed } = {}) {
    this.stopWalking();
    return new Promise((resolve) => {
      // detour: extra points to walk first, to get around the player.
      this.route = { points, loop, pauseAt, speed, index: 0, waitMs: 0, blockedMs: 0, detour: [], resolve };
    });
  }

  // Shortcut for a path from the map: npc.walkMapPath(room.getPath('name')).
  walkMapPath(path, options = {}) {
    if (!path) return Promise.resolve();
    return this.walkPath(path.points, { loop: path.loop, pauseAt: path.pauseAt, ...options });
  }

  walkTo(x, y, options) {
    return this.walkPath([{ x, y }], options);
  }

  stopWalking() {
    if (this.route) {
      const { resolve } = this.route;
      this.route = null;
      resolve();
    }
    this.setVelocity(0, 0);
    this.faceDirection(this.facing);
  }

  // Phaser calls this every frame for sprites in the scene.
  preUpdate(time, delta) {
    super.preUpdate(time, delta);
    if (!this.route || !this.body) return;

    if (this.paused) { this.halt(); return; }
    const route = this.route;
    if (route.waitMs > 0) { route.waitMs -= delta; return; }

    const onDetour = route.detour.length > 0;
    const target = onDetour ? route.detour[0] : route.points[route.index];
    const dx = target.x - this.x;
    const dy = target.y - this.y;

    // Close enough: snap onto the point and move on to the next one.
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) {
      this.setPosition(target.x, target.y);
      this.halt();
      if (onDetour) route.detour.shift();
      else this.arrive(route);
      return;
    }

    // Sideways first, then up/down, so he never walks diagonally.
    const direction = Math.abs(dx) >= 1 ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    if (this.isBlocked(direction)) {
      this.halt();
      this.faceDirection(direction);
      route.blockedMs += delta;
      if (route.blockedMs > WAIT_BEFORE_DETOUR_MS) this.planDetour(route, direction, target);
      return;
    }
    route.blockedMs = 0;
    // Slow down on the last few pixels so he doesn't overshoot the point.
    const distance = Math.abs(direction === 'left' || direction === 'right' ? dx : dy);
    const speed = Math.min(route.speed, distance / Math.max(delta / 1000, 0.001));
    const [vx, vy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[direction];
    this.setVelocity(vx * speed, vy * speed);
    this.facing = direction;
    this.play(`${this.sheetKey}-walk-${direction}`, true);
    this.setDepth(this.y);
  }

  // Reached point number route.index.
  arrive(route) {
    if (route.pauseAt.includes(route.index)) {
      // Browse: look at the shelf for a moment.
      this.faceDirection('up');
      route.waitMs = Phaser.Math.Between(...BROWSE_PAUSE_MS);
    }
    route.index += 1;
    if (route.index >= route.points.length) {
      if (route.loop) {
        route.index = 0;
      } else {
        this.route = null;
        route.resolve();
      }
    }
  }

  // Steps to the side, walks past the player, and steps back onto the path.
  planDetour(route, direction, target) {
    route.blockedMs = 0;
    const other = this.blocker;
    const horizontal = direction === 'left' || direction === 'right';
    const forward = direction === 'right' || direction === 'down' ? 1 : -1;
    if (horizontal) {
      // Go round on whichever side (above/below) is further from him.
      const side = other.y > this.y ? -1 : 1;
      const sideY = this.y + side * DETOUR_SIDESTEP;
      // Get past him, but don't overshoot the point we were heading for.
      const pastX = forward > 0 ? Math.min(other.x + 14, target.x) : Math.max(other.x - 14, target.x);
      route.detour = [{ x: this.x, y: sideY }, { x: pastX, y: sideY }, { x: pastX, y: this.y }];
    } else {
      const side = other.x > this.x ? -1 : 1;
      const sideX = this.x + side * DETOUR_SIDESTEP;
      const pastY = forward > 0 ? Math.min(other.y + 10, target.y) : Math.max(other.y - 10, target.y);
      route.detour = [{ x: sideX, y: this.y }, { x: sideX, y: pastY }, { x: this.x, y: pastY }];
    }
  }

  halt() {
    this.setVelocity(0, 0);
    this.play(`${this.sheetKey}-idle-${this.facing}`, true);
  }

  // True if the player is standing just ahead in that direction.
  isBlocked(direction) {
    const other = this.blocker;
    if (!other || !other.active) return false;
    const [vx, vy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[direction];
    const aheadX = this.x + vx * LOOK_AHEAD;
    const aheadY = this.y + vy * LOOK_AHEAD;
    // Compare against the other's feet box, roughly.
    const closeX = Math.abs(other.x - (vx ? (this.x + aheadX) / 2 : this.x)) < (vx ? LOOK_AHEAD / 2 + 6 : 10);
    const closeY = Math.abs(other.y - (vy ? (this.y + aheadY) / 2 : this.y)) < (vy ? LOOK_AHEAD / 2 + 4 : 6);
    return closeX && closeY;
  }

  // Fades in, e.g. coming through a door.
  appear(durationMs = 300) {
    this.setAlpha(0).setVisible(true);
    return new Promise((resolve) => this.scene.tweens.add({ targets: this, alpha: 1, duration: durationMs, onComplete: resolve }));
  }

  // Fades out and is removed from the scene.
  disappear(durationMs = 300) {
    return new Promise((resolve) => this.scene.tweens.add({
      targets: this, alpha: 0, duration: durationMs,
      onComplete: () => { this.destroy(); resolve(); },
    }));
  }
}
