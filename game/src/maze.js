// Labirin Lentera — procedural maze generation.
// One job: build a maze (recursive backtracker), solve it, and place keys,
// locked doors, thorn traps, lantern oil, and secret shortcut walls.
// Everything is derived from the seed, so the same seed is the same maze.

import { makeRng, shuffle, randInt } from './rng.js';

export const WALL_N = 1;
export const WALL_E = 2;
export const WALL_S = 4;
export const WALL_W = 8;

const DIRS = [
  { dx: 0, dy: -1, wall: WALL_N, opposite: WALL_S, name: 'N' },
  { dx: 1, dy: 0, wall: WALL_E, opposite: WALL_W, name: 'E' },
  { dx: 0, dy: 1, wall: WALL_S, opposite: WALL_N, name: 'S' },
  { dx: -1, dy: 0, wall: WALL_W, opposite: WALL_E, name: 'W' },
];

export const cellKey = (x, y) => `${x},${y}`;

/** Canonical key for the wall edge between two adjacent cells. */
export function edgeKey(x, y, dirName) {
  if (dirName === 'E') return `E:${x},${y}`;
  if (dirName === 'S') return `S:${x},${y}`;
  if (dirName === 'W') return `E:${x - 1},${y}`;
  return `S:${x},${y - 1}`; // N
}

/** The two cells an edge key joins, as [[x1,y1],[x2,y2]]. */
export function edgeCells(key) {
  const kind = key[0];
  const [x, y] = key.slice(2).split(',').map(Number);
  return kind === 'E' ? [[x, y], [x + 1, y]] : [[x, y], [x, y + 1]];
}

/**
 * Generate a maze for `level` from `seed`.
 * Returns { cols, rows, walls, start, exit, keys, doors, thorns, oil,
 * secrets, solution } where walls is a Uint8Array of per-cell bitmasks.
 */
export function generateMaze(level, seed, cfg) {
  const rng = makeRng(seed * 7919 + level * 104729 + 13);
  const { cols, rows } = cfg;
  const walls = new Uint8Array(cols * rows).fill(WALL_N | WALL_E | WALL_S | WALL_W);
  const at = (x, y) => walls[y * cols + x];
  const set = (x, y, v) => { walls[y * cols + x] = v; };

  // Recursive backtracker: carve a perfect maze (exactly one route anywhere).
  const visited = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: 0 }];
  visited[0] = 1;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = shuffle(
      rng,
      DIRS.filter((d) => {
        const nx = cur.x + d.dx;
        const ny = cur.y + d.dy;
        return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[ny * cols + nx];
      }),
    );
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const d = options[0];
    const nx = cur.x + d.dx;
    const ny = cur.y + d.dy;
    set(cur.x, cur.y, at(cur.x, cur.y) & ~d.wall);
    set(nx, ny, at(nx, ny) & ~d.opposite);
    visited[ny * cols + nx] = 1;
    stack.push({ x: nx, y: ny });
  }

  const start = { x: 0, y: 0 };
  const exit = { x: cols - 1, y: rows - 1 };
  const maze = {
    cols, rows, walls, start, exit,
    keys: new Set(), doors: new Map(), thorns: new Set(),
    oil: new Set(), secrets: new Map(), solution: [],
  };

  // The one true route, used for placement and for click-to-move checks.
  maze.solution = solveMaze(maze, start, exit);

  // Distance (in steps along the maze) from the start, for placement.
  const dist = bfsDistances(maze, start);

  const path = maze.solution;

  // Locked doors sit ON the solution route, so the keys are never optional:
  // each door guards a stretch of corridor the player must pass. The doors
  // are placed first, because the keys must be reachable WITHOUT opening
  // one — otherwise a key could end up locked behind its own door and the
  // level could never be finished. Doors spread along the route; when the
  // reachable region holds too few key spots, later attempts push the doors
  // further along, widening the region. Any door left without a key is
  // removed, so doors and keys always match.
  let doorIdx = [];
  let keySpots = [];
  for (let attempt = 0; attempt < 6; attempt++) {
    const shift = attempt * 0.08;
    const idxs = [];
    for (let i = 0; i < cfg.doors; i++) {
      const frac = Math.min(
        0.92,
        Math.max(0.2, 0.25 + 0.6 * ((i + 1) / (cfg.doors + 1)) + shift + (rng() - 0.5) * 0.06),
      );
      idxs.push(Math.round(frac * (path.length - 1)));
    }
    idxs.sort((a, b) => a - b);
    doorIdx = [];
    for (const v of idxs) {
      const clamped = Math.max(2, Math.min(path.length - 2, v));
      if (!doorIdx.includes(clamped) && (doorIdx.length === 0 || clamped - doorIdx[doorIdx.length - 1] >= 2)) {
        doorIdx.push(clamped);
      }
    }
    maze.doors.clear();
    for (const i of doorIdx) {
      const a = path[i - 1];
      const b = path[i];
      const dir = dirBetween(a, b);
      if (dir) maze.doors.set(edgeKey(a.x, a.y, dir), { open: false });
    }
    // Cells reachable from the start while every door stays locked.
    const reach = reachableSet(maze, start);
    const deadEnds = [];
    const far = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (!reach.has(cellKey(x, y))) continue;
        if ((x === 0 && y === 0) || (x === exit.x && y === exit.y)) continue;
        if (openDegree(maze, x, y) === 1 && dist[y * cols + x] > (cols + rows) / 2) deadEnds.push({ x, y });
        else if (dist[y * cols + x] > (cols + rows) * 0.7) far.push({ x, y });
      }
    }
    keySpots = shuffle(rng, deadEnds).slice(0, cfg.keys);
    if (keySpots.length < cfg.keys) {
      for (const c of shuffle(rng, far)) {
        if (keySpots.length >= cfg.keys) break;
        if (!keySpots.some((k) => k.x === c.x && k.y === c.y)) keySpots.push(c);
      }
    }
    if (keySpots.length < cfg.keys) {
      // Last resort: any reachable cell but the start and the exit.
      const any = [];
      for (const k of reach) {
        const [x, y] = k.split(',').map(Number);
        if ((x === 0 && y === 0) || (x === exit.x && y === exit.y)) continue;
        any.push({ x, y });
      }
      for (const c of shuffle(rng, any)) {
        if (keySpots.length >= cfg.keys) break;
        if (!keySpots.some((k) => k.x === c.x && k.y === c.y)) keySpots.push(c);
      }
    }
    if (keySpots.length >= cfg.keys) break;
  }
  // Doors without a matching key go away: every door must be openable.
  while (doorIdx.length > keySpots.length) {
    const i = doorIdx.pop();
    const a = path[i - 1];
    const b = path[i];
    const dir = dirBetween(a, b);
    if (dir) maze.doors.delete(edgeKey(a.x, a.y, dir));
  }
  for (const c of keySpots) maze.keys.add(cellKey(c.x, c.y));

  // Thorn traps grow off the solution route: a wrong turn costs time.
  const onPath = new Set(path.map((c) => cellKey(c.x, c.y)));
  const offPath = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const k = cellKey(x, y);
      if (onPath.has(k) || maze.keys.has(k)) continue;
      if (x === 0 && y === 0) continue;
      offPath.push({ x, y });
    }
  }
  for (const c of shuffle(rng, offPath).slice(0, cfg.thorns)) maze.thorns.add(cellKey(c.x, c.y));

  // Lantern oil rests near the route, so a careful player stays lit.
  const nearPath = path.filter((c, i) => i % 5 === 2);
  for (const c of shuffle(rng, nearPath).slice(0, cfg.oil)) {
    if (!maze.keys.has(cellKey(c.x, c.y))) maze.oil.add(cellKey(c.x, c.y));
  }

  // Secret shortcuts: a wall between two route cells far apart along the
  // route. It is passable, but looks like a wall until the player is near.
  const indexOnPath = new Map(path.map((c, i) => [cellKey(c.x, c.y), i]));
  const secretCandidates = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      for (const d of DIRS) {
        if (!(at(x, y) & d.wall)) continue; // only standing walls
        const nx = x + d.dx;
        const ny = y + d.dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const a = indexOnPath.get(cellKey(x, y));
        const b = indexOnPath.get(cellKey(nx, ny));
        if (a === undefined || b === undefined) continue;
        if (Math.abs(a - b) >= 7) secretCandidates.push(edgeKey(x, y, d.name));
      }
    }
  }
  const secretCount = Math.min(2, secretCandidates.length);
  for (const k of shuffle(rng, secretCandidates).slice(0, secretCount)) {
    maze.secrets.set(k, { found: false });
  }
  return maze;
}

/** Number of open (wall-free) sides of a cell. */
function openDegree(maze, x, y) {
  let n = 0;
  for (const d of DIRS) if (!(maze.walls[y * maze.cols + x] & d.wall)) n++;
  return n;
}

/** Direction name from cell a to adjacent cell b, or null when not adjacent. */
function dirBetween(a, b) {
  for (const d of DIRS) if (a.x + d.dx === b.x && a.y + d.dy === b.y) return d.name;
  return null;
}

/** True when the wall edge between two adjacent cells is a locked door. */
export function doorBetween(maze, x, y, dirName) {
  return maze.doors.get(edgeKey(x, y, dirName)) ?? null;
}

/** True when the wall edge between two adjacent cells is a secret passage. */
export function secretBetween(maze, x, y, dirName) {
  return maze.secrets.get(edgeKey(x, y, dirName)) ?? null;
}

/**
 * Can the player step from (x, y) toward dirName?
 * Walls block; a locked door blocks until opened (needs a key);
 * a secret wall is always passable — it only looks solid.
 */
export function canStep(maze, x, y, dirName) {
  const d = DIRS.find((v) => v.name === dirName);
  if (!d) return false;
  const nx = x + d.dx;
  const ny = y + d.dy;
  if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) return false;
  if (!(maze.walls[y * maze.cols + x] & d.wall)) {
    const door = doorBetween(maze, x, y, dirName);
    if (door && !door.open) return false;
    return true;
  }
  // A standing wall is passable only when it is a secret passage.
  return secretBetween(maze, x, y, dirName) !== null;
}

/** All cells reachable in one step from (x, y), with their direction. */
export function stepNeighbors(maze, x, y) {
  const out = [];
  for (const d of DIRS) {
    if (canStep(maze, x, y, d.name)) out.push({ x: x + d.dx, y: y + d.dy, dir: d.name });
  }
  return out;
}

/** Shortest path (list of cells, start inclusive) from `from` to `to`, or []. */
export function solveMaze(maze, from, to) {
  return findPath(maze, from, to, () => true);
}

/**
 * BFS path from `from` to `to`. `passable(x, y, dirName)` may veto a step
 * (used by click-to-move so it never routes through a locked door).
 */
export function findPath(maze, from, to, passable) {
  const { cols, rows } = maze;
  const prev = new Map();
  const queue = [{ x: from.x, y: from.y }];
  prev.set(cellKey(from.x, from.y), null);
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) break;
    for (const nb of stepNeighbors(maze, cur.x, cur.y)) {
      const k = cellKey(nb.x, nb.y);
      if (prev.has(k)) continue;
      if (!passable(cur.x, cur.y, nb.dir)) continue;
      prev.set(k, cur);
      queue.push({ x: nb.x, y: nb.y });
    }
  }
  const target = cellKey(to.x, to.y);
  if (!prev.has(target)) return [];
  const path = [];
  let cur = { x: to.x, y: to.y };
  while (cur) {
    path.unshift(cur);
    cur = prev.get(cellKey(cur.x, cur.y));
  }
  return path;
}

/** Every cell reachable from `from` with the maze as it stands (locked doors block, secrets pass). */
export function reachableSet(maze, from) {
  const seen = new Set([cellKey(from.x, from.y)]);
  const queue = [{ x: from.x, y: from.y }];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const nb of stepNeighbors(maze, cur.x, cur.y)) {
      const k = cellKey(nb.x, nb.y);
      if (!seen.has(k)) {
        seen.add(k);
        queue.push({ x: nb.x, y: nb.y });
      }
    }
  }
  return seen;
}

/** BFS step-distance from `from` to every cell (Infinity when unreachable). */
function bfsDistances(maze, from) {
  const { cols, rows } = maze;
  const dist = new Float64Array(cols * rows).fill(Infinity);
  const queue = [{ x: from.x, y: from.y }];
  dist[from.y * cols + from.x] = 0;
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const nb of stepNeighbors(maze, cur.x, cur.y)) {
      const i = nb.y * cols + nb.x;
      if (dist[i] === Infinity) {
        dist[i] = dist[cur.y * cols + cur.x] + 1;
        queue.push({ x: nb.x, y: nb.y });
      }
    }
  }
  return dist;
}

/** Manhattan distance, used to pick far-apart placements. */
export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}
