import { DRONE, TEST } from './config/drone.js';
import { seededRandom } from './random.js';
import { simulate } from './simulate.js';

const LABEL = {
  finish: 'haalt de finish',
  lava: 'raakt lava',
  spurt: 'wordt geraakt door een lavaspuiter',
  hoop: 'botst tegen een hoepel',
  wall: 'botst tegen een muur',
  'too-high': 'vliegt te hoog',
  'out-of-zone': 'vliegt buiten de zone',
  'low-battery': 'heeft een lege batterij',
  'no-finish': 'haalt de finish niet',
};

/**
 * Flies the same commands `runs` times with random drift and counts how each run ends.
 * @returns {{runs, counts: Record<string, number>, percent: Record<string, number>, finishPct: number,
 *   avgCoins: number, avgHoops: number, paths: {path: object[], result: string}[], summary: string}}
 */
export function thousandTest(
  commands,
  level,
  { runs = TEST.runs, seed = 1, driftCm = DRONE.driftCm } = {},
) {
  const rng = seededRandom(seed);
  const counts = {};
  const paths = [];
  let coins = 0;
  let hoops = 0;
  for (let i = 0; i < runs; i++) {
    const r = simulate(commands, level, { rng, driftCm });
    counts[r.result] = (counts[r.result] ?? 0) + 1;
    coins += r.coins;
    hoops += r.hoops;
    paths.push({ path: r.path, result: r.result });
  }
  const percent = Object.fromEntries(
    Object.entries(counts).map(([k, n]) => [k, Math.round((n / runs) * 100)]),
  );
  const summary = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => `${percent[k]}% ${LABEL[k]}`)
    .join(', ');
  return {
    runs,
    counts,
    percent,
    finishPct: percent.finish ?? 0,
    avgCoins: coins / runs,
    avgHoops: hoops / runs,
    paths,
    summary,
  };
}

// self-tests
const demo = {
  zone: [300, 300],
  items: [
    { type: 'hoop', x: 100, y: 150, z: 80, rot: 90 },
    { type: 'lava', x: 150, y: 100, w: 50, h: 50 },
    { type: 'finish', x: 250, y: 250, z: 50, rot: 90 },
    { type: 'charger', x: 20, y: 20 },
  ],
};
const route = [
  { cmd: 'takeoff' },
  { cmd: 'up', cm: 30 },
  { cmd: 'forward', cm: 80 },
  { cmd: 'turn', deg: 90 },
  { cmd: 'forward', cm: 160 },
  { cmd: 'up', cm: 60 },
  { cmd: 'forward', cm: 40 },
  { cmd: 'turn', deg: -90 },
  { cmd: 'forward', cm: 150 },
  { cmd: 'turn', deg: 90 },
  { cmd: 'down', cm: 100 },
  { cmd: 'forward', cm: 40 },
  { cmd: 'land' },
];
const exact = thousandTest(route, demo, { runs: 50, driftCm: 0 });
console.assert(exact.finishPct === 100, 'without drift every run gives the exact result');
const a = thousandTest(route, demo, { runs: 200, seed: 7 });
const b = thousandTest(route, demo, { runs: 200, seed: 7 });
console.assert(
  a.summary === b.summary && a.finishPct === b.finishPct,
  'same seed gives the same percentages',
);
console.assert(
  Object.values(a.counts).reduce((x, y) => x + y, 0) === 200,
  'every run is counted exactly once',
);
console.assert(a.finishPct < 100, 'with drift not every run is perfect');
