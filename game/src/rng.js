// A small seeded RNG (mulberry32) and the helpers the world builds on. Every roll
// in the game comes from one of these, so a seed always builds the same mountain.

/** A seeded random function returning [0, 1). */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [min, max], from `random`. */
export function randInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** One element of `items`, from `random`. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}

/** Fisher-Yates shuffle of a copy, from `random`. */
export function shuffled(random, items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
