// Labirin Lentera — bootstrap and game loop.
// One job: wire the canvas, the game, the input, and the renderer together,
// and pin the game to a fixed state for deterministic screenshots.

import { CANVAS_WIDTH, CANVAS_HEIGHT } from './config.js';
import { createGame } from './game.js';
import { createAudio } from './audio.js';
import { attachInput } from './input.js';
import { draw, computeLayout, buttonAt } from './render.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;
const ctx = canvas.getContext('2d');

const audio = createAudio();
const game = createGame(audio, (maze) => computeLayout(maze));

// Deterministic screenshot states: ?shot=start|play|near-exit|win&seed=N
// pins the run to one fixed, readable frame (no wall clock, no input).
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number.parseInt(params.get('seed') ?? '7', 10) || 7;
const shotMode = shot === 'start' || shot === 'play' || shot === 'near-exit' || shot === 'win';

if (shotMode) {
  game.setupShot(shot, seed);
  // One still frame: the lantern glow and the toast never move.
  draw(ctx, game, 1.2);
  document.title = `Labirin Lentera — shot ${shot} (seed ${seed})`;
} else {
  game.startRun(7);
  game.revealAll(); // the whole maze shows behind the title overlay
  game.state.mode = 'title';

  // One input attachment only: it feeds both taps and held keys.
  const input = attachInput(canvas, {
    onMove(dir) {
      game.tryStep(dir);
    },
    onConfirm() {
      game.confirm();
    },
    onRestart() {
      game.restart();
    },
    onMute() {
      game.toggleMute();
    },
    onClick(x, y) {
      audio.unlock();
      const button = buttonAt(game, x, y);
      if (button === 'mute') {
        game.toggleMute();
        return;
      }
      if (button === 'primary') {
        game.confirm();
        return;
      }
      if (game.mode !== 'play') return;
      const { layout, maze } = game.state;
      const tx = Math.floor((x - layout.ox) / layout.cell);
      const ty = Math.floor((y - layout.oy) / layout.cell);
      if (tx >= 0 && ty >= 0 && tx < maze.cols && ty < maze.rows) {
        game.clickTile(tx, ty);
      }
    },
  });

  let last = performance.now();
  let time = 0;
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    time += dt;
    game.update(dt, input.heldDir());
    draw(ctx, game, time);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
