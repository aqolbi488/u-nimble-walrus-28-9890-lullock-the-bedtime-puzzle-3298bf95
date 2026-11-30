// A small seeded random number generator (mulberry32): the same seed gives
// the same shell scatter and the same shore sparkle, which is what makes the
// screenshot scenes repeatable. No Math.random anywhere in the game itself.

/** A seeded generator: same seed, same sequence, every run. */
export function createSeededRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A value in [low, high) from a seeded generator. */
export function seededRange(random, low, high) {
  return low + random() * (high - low);
}
