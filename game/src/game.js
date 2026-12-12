// Labirin Lentera — game state and rules.
// One job: own the run (mode, timer, steps, keys, oil, explored map) and
// decide what every move means. It draws nothing and reads no input.

import { levelConfig, levelScore, lightRadiusCells } from './config.js';
import {
  generateMaze, canStep, doorBetween, secretBetween, edgeKey,
  stepNeighbors, findPath, cellKey,
} from './maze.js';

const MAX_LEVEL = 5;
const MOVE_CELLS_PER_SECOND = 6.5;
const THORN_TIME_COST = 5;
const OIL_DRAIN_PER_SECOND = 1.1;
const OIL_PICKUP = 45;

/** Pixel centre of a cell, given the maze layout. */
function cellCentre(layout, x, y) {
  return {
    x: layout.ox + (x + 0.5) * layout.cell,
    y: layout.oy + (y + 0.5) * layout.cell,
  };
}

export function createGame(audio, layoutFor) {
  const game = {
    mode: 'title', // title | play | level-clear | win | lose
    level: 1,
    seed: 7,
    maze: null,
    layout: null,
    player: { cx: 0, cy: 0, px: 0, py: 0, target: null, alternate: false },
    queue: [], // auto-walk cells from click-to-move
    keysHeld: 0,
    keysTotal: 0,
    steps: 0,
    elapsed: 0,
    oil: 100,
    explored: new Set(),
    thornHits: 0,
    score: 0,
    lastLevelScore: 0,
    message: null,
    flash: 0, // red flash strength after a thorn bite, 0..1
    muted: false,
    timeLimit: 300,
  };

  function say(text, seconds = 2.6) {
    game.message = { text, until: game.elapsed + seconds };
  }

  function revealAround(x, y) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < game.maze.cols && ny < game.maze.rows) {
          game.explored.add(cellKey(nx, ny));
        }
      }
    }
    // A secret wall next to the player whispers: it is a passage.
    for (const nb of stepNeighbors(game.maze, x, y)) {
      const dir = dirFrom({ x, y }, nb);
      if (!dir) continue;
      const secret = secretBetween(game.maze, x, y, dir);
      if (secret && !secret.found) {
        secret.found = true;
        audio.secret();
        say('Dinding retak — jalan pintas rahasia!');
      }
    }
  }

  function dirFrom(a, b) {
    if (b.x === a.x && b.y === a.y - 1) return 'N';
    if (b.x === a.x + 1 && b.y === a.y) return 'E';
    if (b.x === a.x && b.y === a.y + 1) return 'S';
    if (b.x === a.x - 1 && b.y === a.y) return 'W';
    return null;
  }

  function startLevel(level, seed) {
    const cfg = levelConfig(level);
    game.level = level;
    game.seed = seed;
    game.maze = generateMaze(level, seed, cfg);
    game.layout = layoutFor(game.maze);
    game.timeLimit = cfg.seconds;
    game.keysTotal = game.maze.keys.size; // doors and keys always match
    game.keysHeld = 0;
    game.steps = 0;
    game.elapsed = 0;
    game.oil = 100;
    game.explored = new Set();
    game.thornHits = 0;
    game.queue = [];
    game.message = null;
    game.flash = 0;
    game.lastLevelScore = 0;
    const c = cellCentre(game.layout, 0, 0);
    game.player = { cx: 0, cy: 0, px: c.x, py: c.y, target: null, alternate: false };
    revealAround(0, 0);
    game.mode = 'play';
  }

  /** Begin a fresh campaign from level 1. */
  function startRun(seed) {
    game.score = 0;
    startLevel(1, seed);
  }

  /** Step onto a cell: pickups, traps, and the exit gate. */
  function arrive(x, y) {
    const key = cellKey(x, y);
    revealAround(x, y);
    if (game.maze.keys.has(key)) {
      game.maze.keys.delete(key);
      game.keysHeld++;
      audio.key();
      say(`Kunci ditemukan! ${game.keysHeld}/${game.keysTotal} kunci di tangan.`);
    }
    if (game.maze.thorns.has(key)) {
      game.maze.thorns.delete(key);
      game.thornHits++;
      game.elapsed += THORN_TIME_COST;
      game.flash = 1;
      audio.thorn();
      say(`Duri! +${THORN_TIME_COST} detik. Jalan yang salah ada harganya.`);
    }
    if (game.maze.oil.has(key)) {
      game.maze.oil.delete(key);
      game.oil = Math.min(100, game.oil + OIL_PICKUP);
      audio.oil();
      say('Minyak lentera +45 — cahaya kembali terang.');
    }
    if (x === game.maze.exit.x && y === game.maze.exit.y) {
      const gained = levelScore(game.level, game.elapsed, game.steps, game.thornHits);
      game.lastLevelScore = gained;
      game.score += gained;
      audio.win();
      if (game.level >= MAX_LEVEL) {
        game.mode = 'win';
      } else {
        game.mode = 'level-clear';
      }
    }
  }

  /**
   * Try to step one cell in `dir`. Returns true when the player starts moving.
   * A locked door opens when the player holds a key (the key is spent);
   * without a key the door refuses with a knock.
   */
  function tryStep(dir) {
    if (game.mode !== 'play' || game.player.target) return false;
    const { cx, cy } = game.player;
    const door = doorBetween(game.maze, cx, cy, dir);
    if (door && !door.open) {
      if (game.keysHeld > 0) {
        door.open = true;
        game.keysHeld--;
        audio.door();
        say('Pintu terkunci terbuka — satu kunci terpakai.');
      } else {
        audio.locked();
        say('Pintu terkunci! Cari kunci dulu.');
        return false;
      }
    }
    if (!canStep(game.maze, cx, cy, dir)) return false;
    const d = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[dir];
    const nx = cx + d[0];
    const ny = cy + d[1];
    game.player.target = { x: nx, y: ny };
    game.steps++;
    game.oil = Math.max(0, game.oil - 0.15);
    game.player.alternate = !game.player.alternate;
    audio.step(game.player.alternate);
    return true;
  }

  /** Click-to-move: queue the shortest walkable route to a tile. */
  function clickTile(x, y) {
    if (game.mode !== 'play') return;
    // A locked door is only part of the route when the player holds a key
    // to open it; without one the route stops at the door instead of
    // queuing steps the player can never take.
    const passable = (fx, fy, dir) => {
      const door = doorBetween(game.maze, fx, fy, dir);
      return !door || door.open || game.keysHeld > 0;
    };
    const path = findPath(game.maze, { x: game.player.cx, y: game.player.cy }, { x, y }, passable);
    if (path.length > 1) {
      game.queue = path.slice(1);
    }
  }

  /** Advance the run by dt seconds; heldDir is the currently held key. */
  function update(dt, heldDir) {
    if (game.mode !== 'play') {
      game.flash = Math.max(0, game.flash - dt * 2);
      return;
    }
    game.elapsed += dt;
    game.oil = Math.max(0, game.oil - dt * OIL_DRAIN_PER_SECOND);
    game.flash = Math.max(0, game.flash - dt * 2);
    if (game.elapsed >= game.timeLimit) {
      game.mode = 'lose';
      audio.lose();
      return;
    }
    const p = game.player;
    if (p.target) {
      const c = cellCentre(game.layout, p.target.x, p.target.y);
      const speed = MOVE_CELLS_PER_SECOND * game.layout.cell * dt;
      const dx = c.x - p.px;
      const dy = c.y - p.py;
      const dist = Math.hypot(dx, dy);
      if (dist <= speed) {
        p.px = c.x;
        p.py = c.y;
        p.cx = p.target.x;
        p.cy = p.target.y;
        p.target = null;
        arrive(p.cx, p.cy);
      } else {
        p.px += (dx / dist) * speed;
        p.py += (dy / dist) * speed;
      }
      return;
    }
    // Idle: follow the click-to-move queue, else the held key.
    if (game.queue.length > 0) {
      const next = game.queue[0];
      const dir = dirFrom({ x: p.cx, y: p.cy }, next);
      if (dir && tryStep(dir)) {
        game.queue.shift();
      } else {
        game.queue = [];
      }
      return;
    }
    if (heldDir) tryStep(heldDir);
  }

  /** Enter / click on a screen button. */
  function confirm() {
    audio.unlock();
    audio.click();
    if (game.mode === 'title') {
      startRun(game.seed);
    } else if (game.mode === 'level-clear') {
      startLevel(game.level + 1, game.seed + game.level * 31);
    } else if (game.mode === 'win' || game.mode === 'lose') {
      startRun(game.seed);
    }
  }

  function restart() {
    audio.click();
    startRun(game.seed);
  }

  function toggleMute() {
    game.muted = audio.toggleMute();
    return game.muted;
  }

  function lightRadiusPx() {
    return lightRadiusCells(game.oil) * game.layout.cell;
  }

  function exploredCount() {
    return game.explored.size;
  }

  function totalCells() {
    return game.maze.cols * game.maze.rows;
  }

  /** Reveal the whole maze (title-screen preview behind the overlay). */
  function revealAll() {
    for (let y = 0; y < game.maze.rows; y++) {
      for (let x = 0; x < game.maze.cols; x++) game.explored.add(cellKey(x, y));
    }
  }

  // ---- deterministic screenshot states ------------------------------------
  // A shot pins the run to a fixed, readable state: no wall clock, no input.
  function setupShot(shot, seed) {
    startRun(seed);
    const path = game.maze.solution;
    if (shot === 'start') {
      game.mode = 'title';
      game.elapsed = 0;
      game.steps = 0;
      revealAll(); // the whole maze shows behind the title overlay
      return;
    }
    if (shot === 'play') {
      const stop = Math.floor(path.length * 0.42);
      walkPathTo(stop);
      game.keysHeld = 1;
      game.maze.keys.delete(firstKey());
      game.steps = 37;
      game.elapsed = 42.3;
      game.oil = 72;
      game.mode = 'play';
      return;
    }
    if (shot === 'near-exit') {
      const stop = path.length - 4;
      walkPathTo(stop);
      revealAround(game.maze.exit.x, game.maze.exit.y); // the gate glows, visible
      for (const k of [...game.maze.keys]) game.maze.keys.delete(k);
      game.keysHeld = game.keysTotal;
      for (const door of game.maze.doors.values()) door.open = true;
      game.steps = 118;
      game.elapsed = 131.6;
      game.oil = 58;
      game.mode = 'play';
      say('Gerbang keluar sudah di depan mata!');
      return;
    }
    if (shot === 'win') {
      const stop = path.length - 1;
      walkPathTo(stop);
      for (const k of [...game.maze.keys]) game.maze.keys.delete(k);
      game.keysHeld = game.keysTotal;
      for (const door of game.maze.doors.values()) door.open = true;
      game.steps = 128;
      game.elapsed = 96.4;
      game.oil = 64;
      game.lastLevelScore = levelScore(1, 96.4, 128, 1);
      game.score = game.lastLevelScore;
      game.thornHits = 1;
      game.mode = 'level-clear';
    }
  }

  function firstKey() {
    for (const k of game.maze.keys) return k;
    return null;
  }

  /** Teleport the player along the solution path, revealing as it goes. */
  function walkPathTo(index) {
    const path = game.maze.solution;
    const clamped = Math.max(0, Math.min(index, path.length - 1));
    for (let i = 0; i <= clamped; i++) {
      const c = path[i];
      game.player.cx = c.x;
      game.player.cy = c.y;
      const centre = cellCentre(game.layout, c.x, c.y);
      game.player.px = centre.x;
      game.player.py = centre.y;
      revealAround(c.x, c.y);
    }
    // The route so far is explored; the rest stays dark on the minimap.
  }

  return {
    state: game,
    startRun, startLevel, tryStep, clickTile, update, confirm, restart,
    toggleMute, setupShot, revealAll, lightRadiusPx, exploredCount, totalCells,
    get mode() { return game.mode; },
    get level() { return game.level; },
  };
}
