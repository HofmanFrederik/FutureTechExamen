import { DRONE, REAL, SIM } from './config/drone.js';
import { createTrail } from './trail.js';

const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// Shortest distance (cm) from point p to the polyline `path` of {x, y, z} points.
export function pathDistance(path, p) {
  let best = Infinity;
  for (let i = 0; i < path.length; i++) {
    const a = path[i];
    const b = path[Math.min(i + 1, path.length - 1)];
    const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const len2 = ab.x ** 2 + ab.y ** 2 + ab.z ** 2;
    const f =
      len2 === 0
        ? 0
        : Math.min(
            1,
            Math.max(0, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y + (p.z - a.z) * ab.z) / len2),
          );
    best = Math.min(best, dist3(p, { x: a.x + ab.x * f, y: a.y + ab.y * f, z: a.z + ab.z * f }));
  }
  return best;
}

// The real drone: the second-to-last swarm instance. It shows live positions (level coords, cm),
// leaves an orange trail and compares itself with the planned path from simulate().
export function createRealDrone(scene, swarm) {
  const id = DRONE.fleetSize - 2;
  const trail = createTrail(scene, REAL.trailColor);
  const planLine = createTrail(scene, REAL.planColor, REAL.planOpacity);
  let plan = [];
  let points = [];
  let battery = null; // % reported by the real drone, null = unknown
  const color = () =>
    battery !== null && battery <= DRONE.reserveBattery ? SIM.ledColors.red : REAL.color;

  return {
    id,
    showPlan(path) {
      plan = path;
      planLine.set(path);
      this.reset();
    },
    // Battery of the real drone in %: its LED turns red at the reserve level.
    setBattery(pct) {
      battery = pct;
      swarm.setColor(id, color());
    },
    reset() {
      points = [];
      trail.set(points);
    },
    // Moves the real drone to p and returns how far (cm) it is from the planned path, or null without a plan.
    update(p) {
      swarm.setPosition(id, p);
      swarm.setColor(id, color());
      if (!points.length || dist3(points.at(-1), p) >= REAL.minMoveCm) {
        points.push(p);
        trail.set(points);
      }
      return plan.length ? pathDistance(plan, p) : null;
    },
  };
}

// self-test
const line = [
  { x: 0, y: 0, z: 0 },
  { x: 100, y: 0, z: 0 },
  { x: 100, y: 100, z: 0 },
];
console.assert(
  pathDistance(line, { x: 50, y: 0, z: 0 }) === 0,
  'a point on the path has no deviation',
);
console.assert(
  pathDistance(line, { x: 50, y: 10, z: 0 }) === 10,
  'deviation is the distance to the nearest segment',
);
console.assert(
  pathDistance(line, { x: 100, y: 130, z: 0 }) === 30,
  'beyond the end it measures to the end point',
);
console.assert(pathDistance(line, { x: 50, y: 0, z: 40 }) === 40, 'height counts as well');
