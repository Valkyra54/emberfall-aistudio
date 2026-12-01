// A tiny seeded RNG (mulberry32). The world is generated from one seed so a
// staged screenshot always shows the same forest, while a fresh game picks a
// fresh seed and a fresh forest.
export function makeRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an integer in [0, n).
export function pickInt(rng, n) {
  return Math.floor(rng() * n);
}
