// Position on a simulate() path at time t (seconds): linear between the two surrounding points,
// clamped to the start and end of the path. Returns {x, y, z, yaw}.
export function pathAt(path, t) {
  const time = Math.min(Math.max(t, 0), path.at(-1).t);
  const i = Math.max(
    1,
    path.findIndex((p) => p.t >= time),
  );
  const a = path[Math.min(i - 1, path.length - 1)];
  const b = path[Math.min(i, path.length - 1)];
  const f = b.t > a.t ? (time - a.t) / (b.t - a.t) : 1;
  const lerp = (k) => a[k] + (b[k] - a[k]) * f;
  return { x: lerp('x'), y: lerp('y'), z: lerp('z'), yaw: lerp('yaw') };
}

// self-test
const p = [
  { x: 0, y: 0, z: 0, yaw: 0, t: 0 },
  { x: 100, y: 0, z: 0, yaw: 0, t: 5 },
  { x: 100, y: 0, z: 0, yaw: 90, t: 6 },
];
console.assert(pathAt(p, 2.5).x === 50, 'halfway between two points');
console.assert(pathAt(p, 5.5).yaw === 45, 'yaw is interpolated during a turn');
console.assert(
  pathAt(p, -1).x === 0 && pathAt(p, 99).yaw === 90,
  'clamped to the ends of the path',
);
