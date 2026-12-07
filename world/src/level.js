import { SWARM } from './config/drone.js';
import { lavaCells } from './lavaSpurts.js';

const rad = (deg) => (deg * Math.PI) / 180;

// Contract coords (cm): x,y on the floor, z = height. Returns [{x, y, z, color}] per drone needed.
// shortcut: lava x,y = rectangle corner on the floor (w along x, h along y); wall x,y = left end of a
// vertical wall (w long, h high) that runs in direction `rot` (deg, 0 = +x, default 0).
export function levelTargets(level) {
  const out = [];
  level.items.forEach((it, item) => {
    const before = out.length;
    const z = it.z ?? 0;
    if (it.type === 'hoop') {
      // circle in a vertical plane; `rot` = yaw (deg) of the direction you fly through it, 0 = +x
      const { radiusCm, color } = SWARM.hoop;
      const drones = Math.floor((2 * Math.PI * radiusCm) / SWARM.spacingCm);
      const px = -Math.sin(rad(it.rot ?? 0));
      const py = Math.cos(rad(it.rot ?? 0));
      for (let k = 0; k < drones; k++) {
        const a = (k / drones) * 2 * Math.PI;
        const r = Math.cos(a) * radiusCm;
        out.push({ x: it.x + px * r, y: it.y + py * r, z: z + Math.sin(a) * radiusCm, color });
      }
    } else if (it.type === 'coin') {
      out.push({ x: it.x, y: it.y, z, color: SWARM.coinColor });
    } else if (it.type === 'lava') {
      // same cells as the lava spurts use, so a spurt knows which drone to lift
      for (const { x, y } of lavaCells(it))
        out.push({
          x,
          y,
          z: SWARM.lavaZCm,
          color: SWARM.lavaColor,
          lava: true, // for the bubbling effect
        });
    } else if (it.type === 'wall') {
      const ux = Math.cos(rad(it.rot ?? 0));
      const uy = Math.sin(rad(it.rot ?? 0));
      for (let d = 0; d <= it.w; d += SWARM.spacingCm)
        for (let dz = 0; dz <= it.h; dz += SWARM.spacingCm)
          out.push({
            x: it.x + ux * d,
            y: it.y + uy * d,
            z: dz + SWARM.lavaZCm,
            color: SWARM.wallColor,
          });
    } else if (it.type === 'finish') {
      // full ring, radius = z, bottom `lift` cm above the floor (default 0);
      // `rot` like a hoop (default 0 = you fly through it along +x, the way the drone looks at the start)
      const centre = (it.lift ?? 0) + z;
      const drones = Math.floor((2 * Math.PI * z) / SWARM.spacingCm);
      const px = -Math.sin(rad(it.rot ?? 0));
      const py = Math.cos(rad(it.rot ?? 0));
      for (let k = 0; k < drones; k++) {
        const a = (k / drones) * 2 * Math.PI;
        out.push({
          x: it.x + px * Math.cos(a) * z,
          y: it.y + py * Math.cos(a) * z,
          z: centre + Math.sin(a) * z,
          color: SWARM.finishColor,
        });
      }
    }
    for (let k = before; k < out.length; k++) out[k].item = item; // index of the level item it belongs to
  });
  return out;
}

// self-test
const sample = {
  hoop: { type: 'hoop', x: 100, y: 150, z: 80, rot: 90 },
  lava: { type: 'lava', x: 0, y: 0, w: 20, h: 20 },
  wall: { type: 'wall', x: 0, y: 0, w: 20, h: 20 },
  finish: { type: 'finish', x: 0, y: 0, z: 50 },
};
const count = (item) => levelTargets({ items: [item] }).length;
console.assert(count(sample.lava) === 4 && count(sample.wall) === 4, 'grid of drones per item');
console.assert(count({ type: 'coin', x: 1, y: 2, z: 3 }) === 1, 'one drone per coin');
console.assert(
  levelTargets({ items: [{ ...sample.wall, rot: 90 }] }).every((p) => Math.abs(p.x) < 1e-9),
  'wall with rot 90 runs along +y',
);
console.assert(count({ type: 'charger', x: 0, y: 0 }) === 0, 'the charger needs no drones');
console.assert(
  levelTargets({ items: [sample.hoop] }).every((p) => Math.abs(p.y - 150) < 1e-9),
  'hoop with rot 90 (fly along +y) lies in the plane y = const',
);
// drones of one item never come closer than the spacing (their propellers would touch)
for (const [name, item] of Object.entries(sample)) {
  const pts = levelTargets({ items: [item] });
  const gaps = pts.flatMap((a, i) =>
    pts.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)),
  );
  console.assert(Math.min(...gaps) >= SWARM.spacingCm - 0.5, `${name}: drones keep their distance`);
}
