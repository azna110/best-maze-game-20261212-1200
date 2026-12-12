// Labirin Lentera — seeded randomness.
// One job: deterministic numbers only. The same seed always builds the same
// maze, so a screenshot query (?shot=...&seed=N) replays exactly.

/** Mulberry32: a small, fast seeded PRNG with a uniform [0, 1) output. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates shuffle driven by a seeded rng (returns a new array). */
export function shuffle(rng, items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/** Pick one element from a list with a seeded rng. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** Integer in [min, max] inclusive, from a seeded rng. */
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}
