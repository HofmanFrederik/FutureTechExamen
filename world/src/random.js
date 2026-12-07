// Small seedable random generator (mulberry32): same seed = same sequence, so tests are repeatable.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r1 = seededRandom(42);
const r2 = seededRandom(42);
console.assert(r1() === r2() && r1() === r2(), 'same seed gives the same numbers');
console.assert(
  Array.from({ length: 100 }, r1).every((v) => v >= 0 && v < 1),
  'values are in [0, 1)',
);
