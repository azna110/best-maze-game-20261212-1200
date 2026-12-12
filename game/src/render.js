// Labirin Lentera — all drawing.
// One job: turn game state into pixels (maze, fog of war, minimap, HUD,
// title / win / lose screens). It changes no state, only reads it.

import {
  CANVAS_WIDTH, CANVAS_HEIGHT, HUD_HEIGHT, SIDEBAR_WIDTH, MAZE_PAD,
  PALETTE, lightRadiusCells,
} from './config.js';
import { WALL_N, WALL_E, WALL_S, WALL_W, cellKey, doorBetween, secretBetween } from './maze.js';

/** Pixel layout of the maze area for this maze size. */
export function computeLayout(maze) {
  const areaX = MAZE_PAD;
  const areaY = HUD_HEIGHT + MAZE_PAD;
  const areaW = CANVAS_WIDTH - SIDEBAR_WIDTH - MAZE_PAD * 2;
  const areaH = CANVAS_HEIGHT - HUD_HEIGHT - MAZE_PAD * 2;
  const cell = Math.max(14, Math.floor(Math.min(areaW / maze.cols, areaH / maze.rows)));
  const w = cell * maze.cols;
  const h = cell * maze.rows;
  return {
    cell,
    ox: areaX + Math.floor((areaW - w) / 2),
    oy: areaY + Math.floor((areaH - h) / 2),
    w, h,
  };
}

function fmtTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawKeyIcon(ctx, x, y, r, color) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.35);
  ctx.beginPath();
  ctx.arc(x - r * 0.25, y, r * 0.45, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + r * 0.2, y);
  ctx.lineTo(x + r, y);
  ctx.moveTo(x + r * 0.7, y);
  ctx.lineTo(x + r * 0.7, y + r * 0.45);
  ctx.moveTo(x + r * 0.95, y);
  ctx.lineTo(x + r * 0.95, y + r * 0.45);
  ctx.stroke();
}

function drawThornIcon(ctx, x, y, r) {
  ctx.fillStyle = PALETTE.thorn;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const x1 = x + Math.cos(a) * r;
    const y1 = y + Math.sin(a) * r;
    const x2 = x + Math.cos(a + 0.5) * r * 0.45;
    const y2 = y + Math.sin(a + 0.5) * r * 0.45;
    const x3 = x + Math.cos(a + 1.0) * r;
    const y3 = y + Math.sin(a + 1.0) * r;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ffd7d7';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

function drawOilIcon(ctx, x, y, r) {
  ctx.fillStyle = PALETTE.oil;
  ctx.beginPath();
  ctx.arc(x, y + r * 0.2, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.55, y - r * 0.1, x, y + r * 0.25);
  ctx.quadraticCurveTo(x - r * 0.55, y - r * 0.1, x, y - r);
  ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.arc(x, y + r * 0.2, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

/** The maze itself: floors, walls, doors, traps, pickups, exit, player. */
function drawMaze(ctx, st, time) {
  const { maze, layout } = st;
  const { cell, ox, oy, w, h } = layout;
  const p = st.player;

  ctx.save();
  ctx.fillStyle = PALETTE.mazeBg;
  ctx.fillRect(ox - 6, oy - 6, w + 12, h + 12);

  // Floors: a quiet checker so corridors read at a glance.
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const explored = st.explored.has(cellKey(x, y));
      ctx.fillStyle = explored
        ? (x + y) % 2 === 0 ? PALETTE.floorSeen : PALETTE.floorB
        : (x + y) % 2 === 0 ? PALETTE.floorA : PALETTE.floorB;
      ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
    }
  }

  // Exit gate: a glowing emerald arch, pulsing so it is findable.
  const ex = maze.exit.x;
  const ey = maze.exit.y;
  const gx = ox + ex * cell;
  const gy = oy + ey * cell;
  const pulse = 0.55 + 0.35 * Math.sin(time * 3);
  const glow = ctx.createRadialGradient(
    gx + cell / 2, gy + cell / 2, cell * 0.1,
    gx + cell / 2, gy + cell / 2, cell * 1.1,
  );
  glow.addColorStop(0, `rgba(55, 224, 138, ${0.55 * pulse + 0.25})`);
  glow.addColorStop(1, 'rgba(55, 224, 138, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(gx - cell, gy - cell, cell * 3, cell * 3);
  ctx.fillStyle = PALETTE.exitCore;
  ctx.fillRect(gx + cell * 0.18, gy + cell * 0.12, cell * 0.64, cell * 0.76);
  ctx.strokeStyle = PALETTE.exitGlow;
  ctx.lineWidth = Math.max(2, cell * 0.08);
  ctx.strokeRect(gx + cell * 0.18, gy + cell * 0.12, cell * 0.64, cell * 0.76);
  if (cell >= 22) {
    ctx.fillStyle = '#0b3d24';
    ctx.font = `bold ${Math.max(9, cell * 0.22)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EXIT', gx + cell / 2, gy + cell / 2);
  }

  // Keys, thorns, oil.
  for (const key of maze.keys) {
    const [x, y] = key.split(',').map(Number);
    drawKeyIcon(ctx, ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, cell * 0.3, PALETTE.key);
  }
  for (const key of maze.thorns) {
    const [x, y] = key.split(',').map(Number);
    drawThornIcon(ctx, ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, cell * 0.32);
  }
  for (const key of maze.oil) {
    const [x, y] = key.split(',').map(Number);
    drawOilIcon(ctx, ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, cell * 0.3);
  }

  // Click-to-move route, as a dotted guide.
  if (st.queue && st.queue.length > 0) {
    ctx.fillStyle = PALETTE.pathDot;
    for (const c of st.queue) {
      ctx.beginPath();
      ctx.arc(ox + (c.x + 0.5) * cell, oy + (c.y + 0.5) * cell, Math.max(2, cell * 0.08), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Walls: chunky segments. A locked door is purple bars; an open door is
  // a faint frame; a found secret is a dashed pale line; an unfound secret
  // still looks like a wall, with only a faint crack to hint at it.
  const t = Math.max(3, Math.floor(cell * 0.16));
  const wallAt = (x, y, dirName) => {
    const d = { N: [0, -1, WALL_N], E: [1, 0, WALL_E], S: [0, 1, WALL_S], W: [-1, 0, WALL_W] }[dirName];
    if ((maze.walls[y * maze.cols + x] & d[2]) === 0) return;
    const px = ox + x * cell;
    const py = oy + y * cell;
    const door = doorBetween(maze, x, y, dirName);
    const secret = secretBetween(maze, x, y, dirName);
    let horizontal = dirName === 'N' || dirName === 'S';
    let x0 = px;
    let y0 = py;
    let len = cell;
    if (dirName === 'N') { x0 = px; y0 = py - t / 2; }
    if (dirName === 'S') { x0 = px; y0 = py + cell - t / 2; }
    if (dirName === 'W') { x0 = px - t / 2; y0 = py; }
    if (dirName === 'E') { x0 = px + cell - t / 2; y0 = py; }
    if (door && !door.open) {
      ctx.fillStyle = PALETTE.door;
      if (horizontal) ctx.fillRect(x0, y0, len, t);
      else ctx.fillRect(x0, y0, t, len);
      ctx.fillStyle = '#f3e3ff';
      const cxp = horizontal ? x0 + len / 2 : x0 + t / 2;
      const cyp = horizontal ? y0 + t / 2 : y0 + len / 2;
      ctx.beginPath();
      ctx.arc(cxp, cyp, Math.max(2, t * 0.45), 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (door && door.open) {
      ctx.fillStyle = PALETTE.doorOpen;
      if (horizontal) ctx.fillRect(x0, y0, len, Math.max(2, t * 0.4));
      else ctx.fillRect(x0, y0, Math.max(2, t * 0.4), len);
      return;
    }
    if (secret) {
      if (secret.found) {
        ctx.strokeStyle = PALETTE.secret;
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = Math.max(2, t * 0.5);
        ctx.beginPath();
        if (horizontal) { ctx.moveTo(x0, y0 + t / 2); ctx.lineTo(x0 + len, y0 + t / 2); }
        else { ctx.moveTo(x0 + t / 2, y0); ctx.lineTo(x0 + t / 2, y0 + len); }
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = PALETTE.wall;
        if (horizontal) ctx.fillRect(x0, y0, len, t);
        else ctx.fillRect(x0, y0, t, len);
        ctx.strokeStyle = PALETTE.wallCrack;
        ctx.lineWidth = 1;
        ctx.beginPath();
        const mx = horizontal ? x0 + len * 0.5 : x0 + t / 2;
        const my = horizontal ? y0 + t / 2 : y0 + len * 0.5;
        ctx.moveTo(mx - 3, my - 3);
        ctx.lineTo(mx + 1, my + 1);
        ctx.lineTo(mx + 4, my - 2);
        ctx.stroke();
      }
      return;
    }
    ctx.fillStyle = PALETTE.wall;
    if (horizontal) ctx.fillRect(x0, y0, len, t);
    else ctx.fillRect(x0, y0, t, len);
    ctx.fillStyle = PALETTE.wallTop;
    if (horizontal) ctx.fillRect(x0, y0, len, Math.max(1, t * 0.25));
    else ctx.fillRect(x0, y0, Math.max(1, t * 0.25), len);
  };
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      wallAt(x, y, 'N');
      wallAt(x, y, 'W');
      if (x === maze.cols - 1) wallAt(x, y, 'E');
      if (y === maze.rows - 1) wallAt(x, y, 'S');
    }
  }

  // Player: a lantern-bearer with a warm halo.
  const halo = ctx.createRadialGradient(p.px, p.py, 2, p.px, p.py, cell * 1.05);
  halo.addColorStop(0, 'rgba(255, 179, 71, 0.55)');
  halo.addColorStop(1, 'rgba(255, 179, 71, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(p.px - cell * 1.1, p.py - cell * 1.1, cell * 2.2, cell * 2.2);
  ctx.fillStyle = PALETTE.playerCloak;
  ctx.beginPath();
  ctx.arc(p.px, p.py, cell * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(p.px, p.py, cell * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a1a05';
  ctx.beginPath();
  ctx.arc(p.px - cell * 0.07, p.py - cell * 0.03, cell * 0.035, 0, Math.PI * 2);
  ctx.arc(p.px + cell * 0.07, p.py - cell * 0.03, cell * 0.035, 0, Math.PI * 2);
  ctx.fill();

  // Fog of war: unexplored cells stay black; explored ones dim with
  // distance from the lantern's light.
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!st.explored.has(cellKey(x, y))) {
        ctx.fillStyle = PALETTE.fog;
        ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
      }
    }
  }
  const radius = lightRadiusCells(st.oil) * cell;
  const dim = ctx.createRadialGradient(p.px, p.py, radius * 0.45, p.px, p.py, radius * 1.7);
  dim.addColorStop(0, 'rgba(4, 8, 18, 0)');
  dim.addColorStop(1, 'rgba(4, 8, 18, 0.6)');
  ctx.fillStyle = dim;
  ctx.fillRect(ox, oy, w, h);

  // Thorn flash.
  if (st.flash > 0) {
    ctx.fillStyle = `rgba(229, 72, 77, ${0.25 * st.flash})`;
    ctx.fillRect(ox, oy, w, h);
  }
  ctx.restore();
}

/** The HUD strip: title, level, timer, steps, keys, oil, score, mute. */
function drawHud(ctx, st, buttons) {
  ctx.fillStyle = PALETTE.hudBg;
  ctx.fillRect(0, 0, CANVAS_WIDTH, HUD_HEIGHT);
  ctx.fillStyle = PALETTE.hudLine;
  ctx.fillRect(0, HUD_HEIGHT - 2, CANVAS_WIDTH, 2);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText('🏮 LABIRIN LENTERA', 16, HUD_HEIGHT / 2 - 1);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`Level ${st.level}/5`, 268, HUD_HEIGHT / 2);

  const remain = Math.max(0, st.timeLimit - st.elapsed);
  ctx.textAlign = 'center';
  ctx.fillStyle = remain < 30 ? PALETTE.bad : PALETTE.hudText;
  ctx.font = 'bold 22px system-ui, monospace';
  ctx.fillText(`⏱ ${fmtTime(st.elapsed)} / ${fmtTime(st.timeLimit)}`, 470, HUD_HEIGHT / 2);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(`Langkah ${st.steps}`, 610, HUD_HEIGHT / 2 - 9);
  ctx.fillText(`Skor ${st.score}`, 610, HUD_HEIGHT / 2 + 11);

  // Keys held.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.key;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(`🔑 ${st.keysHeld}/${st.keysTotal}`, 690, HUD_HEIGHT / 2 - 9);
  // Oil bar.
  ctx.fillStyle = '#3a2c10';
  ctx.fillRect(690, HUD_HEIGHT / 2 + 2, 110, 10);
  ctx.fillStyle = PALETTE.oil;
  ctx.fillRect(690, HUD_HEIGHT / 2 + 2, 110 * (st.oil / 100), 10);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('MINYAK', 806, HUD_HEIGHT / 2 + 7);

  // Mute button.
  const mb = buttons.mute;
  ctx.fillStyle = '#223252';
  roundRect(ctx, mb.x, mb.y, mb.w, mb.h, 6);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudLine;
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(st.muted ? '🔇 Mute [M]' : '🔊 Suara [M]', mb.x + mb.w / 2, mb.y + mb.h / 2 + 1);
}

/** The sidebar: minimap that fills as you explore, legend, run facts. */
function drawSidebar(ctx, st) {
  const x0 = CANVAS_WIDTH - SIDEBAR_WIDTH;
  ctx.fillStyle = PALETTE.panelBg;
  ctx.fillRect(x0, HUD_HEIGHT, SIDEBAR_WIDTH, CANVAS_HEIGHT - HUD_HEIGHT);
  ctx.fillStyle = PALETTE.hudLine;
  ctx.fillRect(x0, HUD_HEIGHT, 2, CANVAS_HEIGHT - HUD_HEIGHT);

  const pad = 16;
  let y = HUD_HEIGHT + 18;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('🗺 PETA', x0 + pad, y);
  y += 18;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Terisi saat kau menjelajah', x0 + pad, y);
  y += 12;

  const { maze } = st;
  const mapW = SIDEBAR_WIDTH - pad * 2;
  const mapH = 208;
  const mc = Math.max(2, Math.floor(Math.min(mapW / maze.cols, mapH / maze.rows)));
  const mw = mc * maze.cols;
  const mh = mc * maze.rows;
  const mx = x0 + pad + Math.floor((mapW - mw) / 2);
  const my = y;
  ctx.fillStyle = PALETTE.minimapBg;
  ctx.fillRect(mx - 4, my - 4, mw + 8, mh + 8);
  for (let yy = 0; yy < maze.rows; yy++) {
    for (let xx = 0; xx < maze.cols; xx++) {
      if (!st.explored.has(cellKey(xx, yy))) continue;
      ctx.fillStyle = PALETTE.minimapFloor;
      ctx.fillRect(mx + xx * mc, my + yy * mc, mc, mc);
      ctx.fillStyle = PALETTE.minimapWall;
      const walls = maze.walls[yy * maze.cols + xx];
      if (walls & WALL_N) ctx.fillRect(mx + xx * mc, my + yy * mc, mc, 1);
      if (walls & WALL_S) ctx.fillRect(mx + xx * mc, my + (yy + 1) * mc - 1, mc, 1);
      if (walls & WALL_W) ctx.fillRect(mx + xx * mc, my + yy * mc, 1, mc);
      if (walls & WALL_E) ctx.fillRect(mx + (xx + 1) * mc - 1, my + yy * mc, 1, mc);
    }
  }
  // Keys still waiting, on explored ground.
  ctx.fillStyle = PALETTE.minimapKey;
  for (const key of maze.keys) {
    const [kx, ky] = key.split(',').map(Number);
    if (!st.explored.has(key)) continue;
    ctx.beginPath();
    ctx.arc(mx + (kx + 0.5) * mc, my + (ky + 0.5) * mc, Math.max(2, mc * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }
  // The exit, once found.
  if (st.explored.has(cellKey(maze.exit.x, maze.exit.y))) {
    ctx.fillStyle = PALETTE.minimapExit;
    ctx.fillRect(mx + maze.exit.x * mc - 1, my + maze.exit.y * mc - 1, mc + 2, mc + 2);
  }
  // The player.
  ctx.fillStyle = PALETTE.minimapPlayer;
  ctx.beginPath();
  ctx.arc(mx + (st.player.cx + 0.5) * mc, my + (st.player.cy + 0.5) * mc, Math.max(3, mc * 0.45), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1;
  ctx.stroke();
  y = my + mh + 22;

  const exploredPct = Math.round((st.explored.size / (maze.cols * maze.rows)) * 100);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`Terjelajah ${exploredPct}%  •  ${st.explored.size}/${maze.cols * maze.rows} petak`, x0 + pad, y);
  y += 30;

  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('LEGENDA', x0 + pad, y);
  y += 22;
  const legend = [
    ['🟢', 'Gerbang keluar — tujuanmu', PALETTE.exitGlow],
    ['🔑', 'Kunci — membuka pintu ungu', PALETTE.key],
    ['🟣', 'Pintu terkunci (butuh 1 kunci)', PALETTE.door],
    ['🔺', 'Duri — salah belok +5 detik', PALETTE.thorn],
    ['🛢', 'Minyak lentera — cahaya', PALETTE.oil],
    ['┄', 'Dinding retak — jalan pintas', PALETTE.secret],
  ];
  ctx.font = '13px system-ui, sans-serif';
  for (const [icon, text] of legend) {
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(icon, x0 + pad, y);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText(text, x0 + pad + 28, y);
    y += 20;
  }
  y += 12;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Gerak: WASD / panah — atau klik', x0 + pad, y);
  ctx.fillText('sebuah petak untuk berjalan ke sana.', x0 + pad, y + 16);
  ctx.fillText('R: ulang level  •  M: suara', x0 + pad, y + 32);
}

/** Centered overlay panel with a title, lines, and a button hint. */
function drawOverlay(ctx, title, titleColor, lines, buttonText, alpha = 0.78) {
  ctx.fillStyle = `rgba(4, 8, 18, ${alpha})`;
  ctx.fillRect(0, HUD_HEIGHT, CANVAS_WIDTH, CANVAS_HEIGHT - HUD_HEIGHT);
  const cx = CANVAS_WIDTH / 2;
  const cy = HUD_HEIGHT + (CANVAS_HEIGHT - HUD_HEIGHT) / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = titleColor;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(title, cx, cy - 150);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '17px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, cx, cy - 92 + i * 28);
  });
  if (buttonText) {
    const bw = 340;
    const bh = 52;
    const bx = cx - bw / 2;
    const by = cy + 108;
    ctx.fillStyle = PALETTE.accent;
    roundRect(ctx, bx, by, bw, bh, 10);
    ctx.fill();
    ctx.fillStyle = '#241a02';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(buttonText, cx, by + bh / 2 + 1);
    return { x: bx, y: by, w: bw, h: bh };
  }
  return null;
}

/** Clickable button rectangles for the current screen. */
export function buttonsFor(st) {
  const mute = { x: CANVAS_WIDTH - 132, y: 10, w: 118, h: 36, name: 'mute' };
  const out = { mute };
  if (st.mode === 'title' || st.mode === 'level-clear' || st.mode === 'win' || st.mode === 'lose') {
    const bw = 340;
    const bh = 52;
    const cx = CANVAS_WIDTH / 2;
    const cy = HUD_HEIGHT + (CANVAS_HEIGHT - HUD_HEIGHT) / 2;
    out.primary = { x: cx - bw / 2, y: cy + 108, w: bw, h: bh, name: 'primary' };
  }
  return out;
}

/** Which named button, if any, sits at canvas point (x, y). */
export function buttonAt(st, x, y) {
  const buttons = buttonsFor(st);
  for (const b of Object.values(buttons)) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.name;
  }
  return null;
}

/** Full frame: HUD, maze, sidebar, message, and the mode overlay. */
export function draw(ctx, game, time) {
  const st = game.state;
  ctx.fillStyle = PALETTE.pageBg;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const buttons = buttonsFor(st);
  drawHud(ctx, st, buttons);
  if (st.maze) {
    drawMaze(ctx, st, time);
    drawSidebar(ctx, st);
  }

  // Toast message above the maze floor.
  if (st.message && st.elapsed < st.message.until) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = st.message.text;
    ctx.font = 'bold 16px system-ui, sans-serif';
    const w = ctx.measureText(text).width + 36;
    const x = (CANVAS_WIDTH - SIDEBAR_WIDTH) / 2;
    const y = CANVAS_HEIGHT - 34;
    ctx.fillStyle = 'rgba(16, 26, 46, 0.92)';
    roundRect(ctx, x - w / 2, y - 18, w, 36, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudLine;
    ctx.stroke();
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(text, x, y + 1);
  }

  if (st.mode === 'title') {
    drawOverlay(
      ctx,
      '🏮 LABIRIN LENTERA',
      PALETTE.accent,
      [
        'Bawa lenteramu menembus labirin yang berubah setiap level.',
        'Kumpulkan kunci, buka pintu terkunci, hindari duri — dan temukan',
        'gerbang hijau sebelum minyak lenteramu meredup.',
        '',
        'WASD / panah untuk bergerak  •  klik petak untuk berjalan ke sana',
        '5 level — makin besar, makin gelap, makin banyak jebakan.',
      ],
      '▶  MULAI BERMAIN  (Enter)',
      0.66,
    );
  } else if (st.mode === 'level-clear') {
    drawOverlay(
      ctx,
      `✦ LEVEL ${st.level} SELESAI! ✦`,
      PALETTE.good,
      [
        `Waktu  ${fmtTime(st.elapsed)}   •   Langkah  ${st.steps}   •   Duri  ${st.thornHits}×`,
        `Skor level  +${st.lastLevelScore}    •    Skor total  ${st.score}`,
        '',
        `Level ${st.level + 1} menanti: lebih besar, lebih gelap, lebih banyak kunci.`,
      ],
      `▶  LANJUT LEVEL ${st.level + 1}  (Enter)`,
    );
  } else if (st.mode === 'win') {
    drawOverlay(
      ctx,
      '👑 SEMUA LABIRIN TERKUAK!',
      PALETTE.accent,
      [
        `Kau menembus 5 labirin dengan lentera yang tak pernah padam.`,
        `Skor akhir  ${st.score}   •   Langkah  ${st.steps}`,
        '',
        'Main lagi dengan labirin baru? Tekan Enter.',
      ],
      '↻  MAIN LAGI  (Enter)',
    );
  } else if (st.mode === 'lose') {
    drawOverlay(
      ctx,
      '🌑 LENTERA PADAM…',
      PALETTE.bad,
      [
        `Waktu Level ${st.level} habis sebelum kau menemukan gerbang.`,
        `Skor sejauh ini  ${st.score}   •   Langkah  ${st.steps}`,
        '',
        'Labirinnya sama — coba rute yang lebih berani.',
      ],
      '↻  COBA LAGI  (Enter)',
    );
  }
}
