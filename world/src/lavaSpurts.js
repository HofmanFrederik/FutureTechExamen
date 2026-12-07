import { DRONE, SIM, SWARM } from './config/drone.js';
import { seededRandom } from './random.js';

// Lava spurts: now and then one lava drone shoots high up and falls back, like a splash of real lava.
// Unlike the small bubbles (lavaBubbles.js, looks only) a spurt can hit the player drone, so it is
// deterministic: the same level gives the same spurts at the same flight time. simulate() checks them,
// the 3D world shows them with the clock of the player drone, so what you see is what fails your mission.

/** Places of the lava drones of one lava item, in the order levelTargets() builds them. */
export function lavaCells(item) {
  const cells = [];
  for (let dx = 0; dx <= item.w; dx += SWARM.spacingCm)
    for (let dy = 0; dy <= item.h; dy += SWARM.spacingCm)
      cells.push({ x: item.x + dx, y: item.y + dy });
  return cells;
}

/**
 * The spurt of lava item number `index` that is in the air at flight time `t` (s), or null.
 * @returns {{cell: number, x: number, y: number, z: number} | null}  z = height of the spurting drone now
 */
export function spurtAt(item, index, t) {
  const cfg = SWARM.lava.spurt;
  if (!cfg.enabled) return null;
  const since = t - cfg.firstS - index * cfg.offsetS; // every lava item has its own rhythm
  if (since < 0) return null;
  const round = Math.floor(since / cfg.everyS);
  const age = since - round * cfg.everyS;
  if (age > cfg.durationS) return null;
  const rng = seededRandom(index * 7919 + round * 104729 + 1);
  const cells = lavaCells(item);
  const cell = Math.floor(rng() * cells.length);
  const height = cfg.heightCm[0] + rng() * (cfg.heightCm[1] - cfg.heightCm[0]);
  const z = SWARM.lavaZCm + height * Math.sin((Math.PI * age) / cfg.durationS); // up and down again
  return { cell, ...cells[cell], z };
}

/** Does a spurt of one of the lava items hit a drone at `p` (x, y, z) at flight time `t`? */
export function hitBySpurt(items, p, t) {
  return items.some((it, index) => {
    if (it.type !== 'lava') return false;
    const s = spurtAt(it, index, t);
    // shortcut: the spurt is a column from the lava to the spurting drone, so a fast spurt can't skip you
    return (
      s !== null &&
      Math.hypot(p.x - s.x, p.y - s.y) <= SIM.spurtHitCm &&
      p.z <= s.z + SIM.spurtHitCm
    );
  });
}

// self-tests
const pool = { type: 'lava', x: 0, y: 0, w: 50, h: 50 };
const cfg = SWARM.lava.spurt;
const top = cfg.firstS + cfg.durationS / 2; // first spurt of item 0 at its highest
console.assert(
  JSON.stringify(spurtAt(pool, 0, top)) === JSON.stringify(spurtAt(pool, 0, top)),
  'spurts are deterministic',
);
console.assert(
  !cfg.enabled || spurtAt(pool, 0, top).z > SIM.lavaHitZCm,
  'a spurt goes higher than the bubbles',
);
console.assert(spurtAt(pool, 0, 0) === null, 'no spurt at the very start of a flight');
console.assert(
  SWARM.lavaZCm + cfg.heightCm[1] < DRONE.maxHeightCm && cfg.durationS < cfg.everyS,
  'spurts stay under the ceiling and one at a time per lava item',
);
