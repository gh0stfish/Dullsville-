// Finding a walking route around a map (chapter 1: the officer's town tour).
//
// NPCs don't bump into walls, so a route for one has to go AROUND everything
// solid. Instead of drawing every route by hand in the map, this works one out
// from the same solid things that stop the player: the map's collision tiles,
// its "collisions" rectangles and every prop's footprint.
//
//   const finder = new PathFinder(scene, room);       // once, after the map is built
//   const points = finder.find({ x, y }, { x, y });   // [{x, y}, ...] or null
//   npc.walkPath(points);
//
// The map is split into a grid of CELL x CELL squares. A square is "free" if
// a character's feet (with a little room to spare) fit there. The search then
// looks for the route with the fewest steps AND the fewest turns, because
// people walk in long straight lines, not zigzags. The result is just the
// corners, each one straight along or straight down from the last, which is
// exactly how NPC.walkPath() walks.

const CELL = 8;
const FEET = { halfWidth: 5, height: 6 };   // the same feet box as Player/NPC
const CLEARANCE = 3;                         // keep this far from anything solid
const TURN_COST = 6;                         // a turn "costs" as much as this many steps
const HIDDEN_COST = 3;                       // extra per step behind a building (we'd lose sight of him)
const TALL = 28;                             // props taller than this can hide someone
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export class PathFinder {
  constructor(scene, room) {
    const map = room.map;
    this.cols = Math.ceil(map.widthInPixels / CELL);
    this.rows = Math.ceil(map.heightInPixels / CELL);
    this.blocked = new Uint8Array(this.cols * this.rows);
    this.hidden = new Uint8Array(this.cols * this.rows);   // behind something tall: walkable, but avoided

    // Everything solid, as rectangles.
    const solids = room.blockers.getChildren().map((zone) => zone.body).filter(Boolean)
      .map((b) => ({ x0: b.x, y0: b.y, x1: b.right, y1: b.bottom }));
    for (const layer of room.collisionLayers) {
      layer.forEachTile((tile) => {
        if (tile.collides) solids.push({ x0: tile.pixelX, y0: tile.pixelY, x1: tile.pixelX + tile.width, y1: tile.pixelY + tile.height });
      });
    }
    // A cell is blocked if the feet box, centred on the cell, would touch one.
    const reachX = FEET.halfWidth + CLEARANCE, reachUp = FEET.height + CLEARANCE, reachDown = CLEARANCE;
    for (const s of solids) {
      const c0 = Math.max(0, Math.floor((s.x0 - reachX) / CELL)), c1 = Math.min(this.cols - 1, Math.floor((s.x1 + reachX) / CELL));
      const r0 = Math.max(0, Math.floor((s.y0 - reachDown) / CELL)), r1 = Math.min(this.rows - 1, Math.floor((s.y1 + reachUp) / CELL));
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const x = c * CELL + CELL / 2, y = r * CELL + CELL / 2;
          if (x - reachX < s.x1 && x + reachX > s.x0 && y - reachUp < s.y1 && y + reachDown > s.y0) this.blocked[r * this.cols + c] = 1;
        }
      }
    }
    // Behind a building (its picture is drawn over anyone standing there):
    // fine to walk through if there's no other way, but a route out in the
    // open is better, so the player can see where he's going.
    for (const image of room.props) {
      if (image.height <= TALL) continue;
      const c0 = Math.max(0, Math.floor(image.x / CELL)), c1 = Math.min(this.cols - 1, Math.floor((image.x + image.width) / CELL));
      const r0 = Math.max(0, Math.floor((image.y - image.height) / CELL)), r1 = Math.min(this.rows - 1, Math.floor(image.y / CELL));
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) this.hidden[r * this.cols + c] = 1;
    }
  }

  isFree(c, r) {
    return c >= 0 && r >= 0 && c < this.cols && r < this.rows && !this.blocked[r * this.cols + c];
  }

  // The nearest free cell to a point (the start or end may sit right against something).
  nearestFree(x, y) {
    const c0 = Math.floor(x / CELL), r0 = Math.floor(y / CELL);
    for (let radius = 0; radius < 12; radius++) {
      let best = null;
      for (let r = r0 - radius; r <= r0 + radius; r++) {
        for (let c = c0 - radius; c <= c0 + radius; c++) {
          if (Math.max(Math.abs(c - c0), Math.abs(r - r0)) !== radius || !this.isFree(c, r)) continue;
          const d = Math.abs(c - c0) + Math.abs(r - r0);
          if (!best || d < best.d) best = { c, r, d };
        }
      }
      if (best) return best;
    }
    return null;
  }

  // A route from `from` to `to`: a list of corner points ending exactly at `to`.
  find(from, to) {
    const start = this.nearestFree(from.x, from.y), goal = this.nearestFree(to.x, to.y);
    if (!start || !goal) return null;
    const { cols } = this;
    // Each search state is a cell AND the direction we arrived in (so turns can cost extra).
    const stateCount = this.cols * this.rows * 4;
    const cost = new Float64Array(stateCount).fill(Infinity);
    const came = new Int32Array(stateCount).fill(-1);
    const heap = new MinHeap();
    const startCell = start.r * cols + start.c;
    for (let d = 0; d < 4; d++) { cost[startCell * 4 + d] = 0; heap.push(startCell * 4 + d, 0); }
    const goalCell = goal.r * cols + goal.c;
    const guess = (cell) => Math.abs((cell % cols) - goal.c) + Math.abs(Math.floor(cell / cols) - goal.r);

    let end = -1;
    while (heap.size) {
      const state = heap.pop();
      const cell = state >> 2, dir = state & 3;
      if (cell === goalCell) { end = state; break; }
      const c = cell % cols, r = Math.floor(cell / cols);
      const here = cost[state];
      for (let nd = 0; nd < 4; nd++) {
        const nc = c + DIRS[nd][0], nr = r + DIRS[nd][1];
        if (!this.isFree(nc, nr)) continue;
        const next = ((nr * cols + nc) << 2) | nd;
        const step = here + 1 + (nd !== dir && cell !== startCell ? TURN_COST : 0)   // (no turn on the first step)
          + (this.hidden[nr * cols + nc] ? HIDDEN_COST : 0);
        if (step < cost[next]) {
          cost[next] = step;
          came[next] = state;
          heap.push(next, step + guess(nr * cols + nc));
        }
      }
    }
    if (end < 0) return null;

    // Walk back from the goal, keeping only the cells where the direction changes.
    const cells = [];
    for (let s = end; s >= 0; s = came[s]) cells.unshift(s >> 2);
    const centre = (cell) => ({ x: (cell % cols) * CELL + CELL / 2, y: Math.floor(cell / cols) * CELL + CELL / 2 });
    const points = [centre(cells[0])];
    for (let i = 1; i < cells.length - 1; i++) {
      const a = centre(cells[i - 1]), b = centre(cells[i]), c = centre(cells[i + 1]);
      const turning = (a.x === b.x) !== (b.x === c.x);
      if (turning) points.push(b);
    }
    points.push(centre(cells[cells.length - 1]));
    // From the real start onto the grid, and from the grid to the real end, each
    // in a straight line where possible (the grid cell is at most a few pixels off).
    const first = points[0];
    if (Math.round(from.x) !== first.x || Math.round(from.y) !== first.y) points.unshift({ x: first.x, y: from.y }, first);
    const last = points[points.length - 1];
    points.push({ x: to.x, y: last.y }, { x: to.x, y: to.y });
    return dedupe(points);
  }
}

// Removes repeated points and points in the middle of a straight line.
function dedupe(points) {
  const out = [];
  for (const p of points) {
    const q = { x: Math.round(p.x), y: Math.round(p.y) };
    const prev = out[out.length - 1];
    if (prev && prev.x === q.x && prev.y === q.y) continue;
    const before = out[out.length - 2];
    if (prev && before && ((before.x === prev.x && prev.x === q.x) || (before.y === prev.y && prev.y === q.y))) out[out.length - 1] = q;
    else out.push(q);
  }
  return out;
}

// A small priority queue (lowest priority first).
class MinHeap {
  constructor() { this.items = []; this.priorities = []; }
  get size() { return this.items.length; }
  push(item, priority) {
    const { items, priorities } = this;
    let i = items.length;
    items.push(item); priorities.push(priority);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (priorities[parent] <= priority) break;
      items[i] = items[parent]; priorities[i] = priorities[parent];
      i = parent;
    }
    items[i] = item; priorities[i] = priority;
  }
  pop() {
    const { items, priorities } = this;
    const top = items[0];
    const lastItem = items.pop(), lastPriority = priorities.pop();
    if (items.length) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let smallest = i, sp = lastPriority;
        if (l < items.length && priorities[l] < sp) { smallest = l; sp = priorities[l]; }
        if (r < items.length && priorities[r] < sp) { smallest = r; sp = priorities[r]; }
        if (smallest === i) break;
        items[i] = items[smallest]; priorities[i] = priorities[smallest];
        i = smallest;
      }
      items[i] = lastItem; priorities[i] = lastPriority;
    }
    return top;
  }
}
