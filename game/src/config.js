// Labirin Lentera — configuration: canvas layout, palette, and per-level tuning.
// One job: every number the rest of the game reads lives here, so balancing
// a level never means hunting through rendering or input code.

export const CANVAS_WIDTH = 1024;
export const CANVAS_HEIGHT = 640;
export const HUD_HEIGHT = 56;
export const SIDEBAR_WIDTH = 296;
export const MAZE_PAD = 14;

// Palette: deep night blues, warm lantern amber, a findable emerald exit.
export const PALETTE = {
  pageBg: '#070b14',
  hudBg: '#101a2e',
  hudLine: '#26395c',
  hudText: '#e8eefc',
  hudDim: '#8fa3c4',
  accent: '#ffc53d',
  mazeBg: '#0b1220',
  floorA: '#182238',
  floorB: '#1b2942',
  floorSeen: '#223252',
  wall: '#46688f',
  wallTop: '#6d93bd',
  wallCrack: '#7d9cc4',
  exitGlow: '#37e08a',
  exitCore: '#d8ffe9',
  key: '#ffd34d',
  door: '#b678e8',
  doorOpen: '#6f4a94',
  thorn: '#e5484d',
  oil: '#ff9f1c',
  secret: '#8fb8e8',
  player: '#ffb347',
  playerCloak: '#c96f2e',
  pathDot: '#7fb2ff',
  fog: 'rgba(4, 8, 18, 0.92)',
  minimapBg: '#0a1120',
  minimapWall: '#4a6b94',
  minimapFloor: '#2c4a72',
  minimapFog: '#0a1120',
  minimapPlayer: '#ffb347',
  minimapExit: '#37e08a',
  minimapKey: '#ffd34d',
  panelBg: '#101a2e',
  panelLine: '#26395c',
  good: '#37e08a',
  bad: '#ff6b6b',
};

/** Level tuning: maze size, keys/doors, thorns, oil pickups, time limit. */
export function levelConfig(level) {
  const table = [
    { cols: 11, rows: 9, keys: 1, doors: 1, thorns: 3, oil: 2, seconds: 300 },
    { cols: 15, rows: 11, keys: 2, doors: 2, thorns: 5, oil: 3, seconds: 300 },
    { cols: 19, rows: 13, keys: 3, doors: 3, thorns: 8, oil: 3, seconds: 330 },
    { cols: 23, rows: 15, keys: 3, doors: 3, thorns: 11, oil: 4, seconds: 360 },
    { cols: 27, rows: 17, keys: 4, doors: 4, thorns: 14, oil: 4, seconds: 390 },
  ];
  const row = table[Math.min(level - 1, table.length - 1)];
  return { ...row, level };
}

/** Lantern light radius in cells: full oil down to a dim minimum. */
export function lightRadiusCells(oil) {
  return 2.6 + (oil / 100) * 3.4;
}

/** Score for a finished level: faster and fewer steps pay more. */
export function levelScore(level, seconds, steps, thornHits) {
  const base = 1000 * level;
  const timeBonus = Math.max(0, Math.round((levelConfig(level).seconds - seconds) * 4));
  const stepBonus = Math.max(0, 600 - steps * 2);
  const thornCost = thornHits * 75;
  return Math.max(100, base + timeBonus + stepBonus - thornCost);
}
