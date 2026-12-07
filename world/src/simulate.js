import { LIMITS, validateCommands } from '@drone-academy/shared';
import { DRONE, SIM, SWARM, flightMinutes } from './config/drone.js';
import { hitBySpurt } from './lavaSpurts.js';

const rad = (deg) => (deg * Math.PI) / 180;
const DEFAULT_START = { x: 20, y: 20 };

export const startOf = (level) => level.items.find((i) => i.type === 'charger') ?? DEFAULT_START;

// A ring the drone can fly through: centre, facing direction (deg) and radius.
const ringOf = (it) => ({
  x: it.x,
  y: it.y,
  z: it.z ?? 0,
  rot: it.rot ?? 0,
  r: SWARM.hoop.radiusCm,
});

// Signed distance of (x, y) to the ring plane, and the in-plane position (u, v) relative to the centre.
function ringCoords(ring, p) {
  const nx = Math.cos(rad(ring.rot));
  const ny = Math.sin(rad(ring.rot));
  const dx = p.x - ring.x;
  const dy = p.y - ring.y;
  return { d: dx * nx + dy * ny, u: -dx * ny + dy * nx, v: p.z - ring.z };
}

/**
 * Deterministic flight of `commands` through `level`. Positions are level coords (cm); the drone starts
 * on the charger point looking along +x, like the server's fake drone starts at (0, 0, 0).
 * Without `rng` the flight is exact. With a seedable `rng` (see random.js) every move ends up to `driftCm`
 * (per 100 cm flown) off in x and y, which is what the 1000x test uses.
 * The battery drains at a constant rate while flying (hover current of `decks`, see flightMinutes). At
 * DRONE.autoLandBattery % the drone lands by itself and the result is 'low-battery'.
 * @returns {{path: {x,y,z,yaw,t,led,battery}[], result: string, coins: number, hoops: number, battery: number}}
 *   result: 'finish' | 'no-finish' | 'lava' | 'spurt' | 'hoop' | 'wall' | 'too-high' | 'out-of-zone'
 *     | 'low-battery'   ('spurt' = hit by a lava spurt, 'hoop' = crashed into the rim of a hoop)
 */
// shortcut: constant current (no extra draw for climbing or fast moves), model it per move when the real
// drone's battery log shows a clear difference.
// shortcut: collisions are sampled every SIM.stepCm and ignore the drones of hoops/walls themselves,
// swap for real swept-volume checks if kids' routes slip through gaps.
export function simulate(
  commands,
  level,
  { rng, driftCm = DRONE.driftCm, battery: startBattery = 100, decks = [] } = {},
) {
  const errors = validateCommands(commands);
  if (errors.length) throw new Error(errors.join('; '));

  const [zoneW, zoneD] = level.zone ?? LIMITS.defaultZoneCm;
  const start = startOf(level);
  const pos = { x: start.x, y: start.y, z: 0 };
  let yaw = 0;
  let t = 0;
  let led = 'blue';
  const drainPerS = 100 / (flightMinutes(decks) * 60); // % per second in the air
  const battery = () => Math.max(0, startBattery - t * drainPerS);
  let flying = false;
  let hazard = null;
  let tookOff = false;
  const coinsHit = new Set();
  const coinHits = []; // {item, t}: which coin (index in level.items) was picked up when
  const hoopsHit = new Set();
  const path = [{ ...pos, yaw, t, led, battery: battery() }];
  const items = level.items;

  // A low battery turns the LED red (a warning for the kids, not a hazard).
  const ledNow = () => (battery() <= DRONE.reserveBattery ? 'red' : led);
  const record = () => path.push({ ...pos, yaw, t, led: ledNow(), battery: battery() });

  const overLava = ({ x, y }) =>
    items.some(
      (it) => it.type === 'lava' && x >= it.x && x <= it.x + it.w && y >= it.y && y <= it.y + it.h,
    );

  // Checks the new position `next`; returns a hazard name or null. Updates coins and hoops.
  function check(prev, next) {
    let hitRim = false;
    if (next.z > DRONE.maxHeightCm) return 'too-high';
    if (next.x < 0 || next.x > zoneW || next.y < 0 || next.y > zoneD) return 'out-of-zone';
    items.forEach((it, idx) => {
      if (it.type === 'coin' && !coinsHit.has(idx)) {
        if (Math.hypot(next.x - it.x, next.y - it.y, next.z - (it.z ?? 0)) <= SIM.coinRadiusCm) {
          coinsHit.add(idx);
          coinHits.push({ item: idx, t });
          led = 'green';
        }
      } else if (it.type === 'hoop') {
        const ring = ringOf(it);
        const a = ringCoords(ring, prev);
        const b = ringCoords(ring, next);
        const crossed = (a.d < 0 && b.d >= 0) || (a.d >= 0 && b.d < 0);
<<<<<<< feat/world-hoepelrand-lava
        // A hoop's rim is a circle of drones: coming this close to it is a crash. (Not the finish: in a
        // mission you land in the middle of it, right next to its lowest drone.)
        if (it.type === 'hoop' && Math.hypot(b.d, Math.hypot(b.u, b.v) - ring.r) <= SIM.ringHitCm) {
          hitRim = true;
        } else if (crossed && Math.hypot(b.u, b.v) <= ring.r) {
          if (it.type === 'hoop') hoopsHit.add(idx);
          else finished = true;
        }
=======
        if (crossed && Math.hypot(b.u, b.v) <= ring.r) hoopsHit.add(idx);
>>>>>>> dev
      }
    });
    if (hitRim) return 'hoop';
    if (hitBySpurt(items, next, t)) {
      led = 'red';
      return 'spurt';
    }
    if (next.z < SIM.lavaHitZCm && overLava(next)) {
      led = 'red';
      return 'lava';
    }
    for (const it of items) {
      if (it.type === 'wall') {
        // position in wall coords: `along` from the left end in direction rot, `across` = distance to the wall
        const a = ((it.rot ?? 0) * Math.PI) / 180;
        const dx = next.x - it.x;
        const dy = next.y - it.y;
        const along = dx * Math.cos(a) + dy * Math.sin(a);
        const across = -dx * Math.sin(a) + dy * Math.cos(a);
        const hit =
          Math.abs(across) <= SIM.wallThicknessCm &&
          along >= 0 &&
          along <= it.w &&
          next.z <= it.h + SWARM.lavaZCm;
        if (hit) return 'wall';
      }
    }
    return null;
  }

  // Straight flight to `to`, sampled every stepCm. Stops at the first hazard (position is clamped on safety limits).
  function flyTo(to, checked = true) {
    const from = { ...pos };
    const dist = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    const steps = Math.max(1, Math.ceil(dist / SIM.stepCm));
    for (let k = 1; k <= steps; k++) {
      const prev = { ...pos };
      const f = k / steps;
      const next = {
        x: from.x + (to.x - from.x) * f,
        y: from.y + (to.y - from.y) * f,
        z: Math.max(0, from.z + (to.z - from.z) * f),
      };
      t += dist / steps / DRONE.speedCmS; // the time at `next`, for the lava spurts
      const found = checked ? check(prev, next) : null;
      if (found === 'too-high') next.z = DRONE.maxHeightCm;
      if (found === 'out-of-zone') {
        next.x = Math.min(Math.max(next.x, 0), zoneW);
        next.y = Math.min(Math.max(next.y, 0), zoneD);
      }
      Object.assign(pos, next);
      if (!found && checked && battery() <= DRONE.autoLandBattery) hazard = 'low-battery';
      if (found) {
        hazard = found;
        break;
      }
      if (hazard && checked) break; // low battery: stop here, the safety landing follows
    }
    record();
  }

  // Landing (also at the end of a route) on lava fails the route too.
  const land = () => {
    if (!hazard && pos.z > 0 && overLava(pos)) {
      hazard = 'lava';
      led = 'red';
    }
    flyTo({ x: pos.x, y: pos.y, z: 0 }, false);
  };

  for (const { cmd, cm = 0, deg = 0 } of commands) {
    if (hazard) break;
    if (cmd === 'takeoff') {
      if (!flying) flyTo({ ...pos, z: DRONE.takeoffCm });
      flying = true;
      tookOff = true;
    } else if (!flying) {
      continue; // safety: nothing moves before takeoff
    } else if (cmd === 'land') {
      land();
      flying = false;
    } else if (cmd === 'turn') {
      yaw += deg;
      // Turning on the spot takes time too: a lava spurt can hit you while you turn.
      const end = t + Math.abs(deg) / DRONE.turnDegS;
      while (t < end && !hazard) {
        t = Math.min(end, t + SIM.stepCm / DRONE.speedCmS);
        if (hitBySpurt(items, pos, t)) {
          hazard = 'spurt';
          led = 'red';
        }
      }
      if (!hazard && battery() <= DRONE.autoLandBattery) hazard = 'low-battery';
      record();
    } else {
      const fwd = { forward: cm, back: -cm }[cmd] ?? 0;
      const left = { left: cm, right: -cm }[cmd] ?? 0;
      const up = { up: cm, down: -cm }[cmd] ?? 0;
      const a = rad(yaw);
      const drift = () => (rng ? (rng() * 2 - 1) * driftCm * (Math.abs(cm) / 100) : 0);
      flyTo({
        x: pos.x + fwd * Math.cos(a) - left * Math.sin(a) + drift(),
        y: pos.y + fwd * Math.sin(a) + left * Math.cos(a) + drift(),
        z: pos.z + up,
      });
    }
  }
  if (pos.z > 0) land(); // safety: a route that ends in the air or crashes always comes down

  // The finish is a flat circle on the floor (radius = z): you win by landing inside it.
  const finished =
    tookOff &&
    items.some(
      (it) => it.type === 'finish' && Math.hypot(pos.x - it.x, pos.y - it.y) <= (it.z ?? 0),
    );

  return {
    path,
    result: hazard ?? (finished ? 'finish' : 'no-finish'),
    coins: coinsHit.size,
    coinHits,
    hoops: hoopsHit.size,
    battery: battery(),
  };
}

// self-tests (same demo level as public/data/level.json)
const demo = {
  zone: [300, 300],
  items: [
    { type: 'hoop', x: 100, y: 150, z: 80, rot: 90 },
    { type: 'coin', x: 200, y: 50, z: 60 },
    { type: 'lava', x: 150, y: 100, w: 50, h: 50 },
    { type: 'wall', x: 50, y: 200, w: 100, h: 80 },
    { type: 'finish', x: 250, y: 250, z: 50, rot: 90 },
    { type: 'charger', x: 20, y: 20 },
  ],
};
const go = (cmds) => simulate([{ cmd: 'takeoff' }, ...cmds], demo);
const route = [
  { cmd: 'up', cm: 30 },
  { cmd: 'forward', cm: 80 },
  { cmd: 'turn', deg: 90 },
  { cmd: 'forward', cm: 160 }, // through the middle of the hoop
  { cmd: 'up', cm: 60 }, // climbing inside the hoop would hit its rim
  { cmd: 'forward', cm: 40 },
  { cmd: 'turn', deg: -90 },
  { cmd: 'forward', cm: 150 },
  { cmd: 'turn', deg: 90 },
  { cmd: 'down', cm: 100 },
  { cmd: 'forward', cm: 40 },
  { cmd: 'land' },
];
const win = go(route);
const turnedWall = simulate([{ cmd: 'takeoff' }, { cmd: 'forward', cm: 150 }], {
  zone: [300, 300],
  items: [{ type: 'wall', x: 100, y: 0, w: 100, h: 80, rot: 90 }],
});
console.assert(turnedWall.result === 'wall', 'a wall with rot 90 blocks flying along +x');
console.assert(win.result === 'finish' && win.hoops === 1, 'demo route finishes through the hoop');
console.assert(win.path.at(-1).z === 0, 'route ends on the ground');
console.assert(JSON.stringify(go(route)) === JSON.stringify(win), 'simulation is deterministic');
const square = go([
  ...[0, 1, 2, 3].flatMap(() => [
    { cmd: 'forward', cm: 100 },
    { cmd: 'turn', deg: 90 },
  ]),
  { cmd: 'land' },
]);
const end = square.path.at(-1);
console.assert(
  Math.hypot(end.x - 20, end.y - 20) < 0.01 && end.yaw === 360,
  'a square in blocks flies as a square',
);
console.assert(square.result === 'no-finish', 'a square alone does not finish the level');
console.assert(go([{ cmd: 'up', cm: 300 }]).result === 'too-high', 'ceiling is enforced');
console.assert(
  Math.max(...go([{ cmd: 'up', cm: 300 }]).path.map((p) => p.z)) <= DRONE.maxHeightCm,
  'never above 150 cm',
);
console.assert(go([{ cmd: 'forward', cm: 500 }]).result === 'out-of-zone', 'zone edge is enforced');
console.assert(
  go([
    { cmd: 'forward', cm: 155 },
    { cmd: 'left', cm: 105 },
    { cmd: 'down', cm: 50 },
  ]).result === 'lava',
  'flying low over lava fails',
);
console.assert(
  go([{ cmd: 'forward', cm: 155 }, { cmd: 'left', cm: 105 }, { cmd: 'land' }]).result === 'lava',
  'landing on lava fails',
);
console.assert(
  simulate([{ cmd: 'forward', cm: 50 }], demo).path.length === 1,
  'no movement before takeoff',
);

// battery: a short flight barely drains, a long one lands itself at the safety level
const short = go([{ cmd: 'land' }]);
console.assert(short.battery < 100 && short.battery > 90, 'short flight uses a little battery');
console.assert(
  short.path.every((p, i, a) => i === 0 || p.battery <= a[i - 1].battery),
  'battery never goes up',
);
// 100 full turns = 400 s, longer than the 7 min of flight time
const long = go(Array.from({ length: 100 }, () => ({ cmd: 'turn', deg: 360 })));
console.assert(long.result === 'low-battery', 'a long flight lands on low battery');
console.assert(long.path.at(-1).z === 0, 'low battery ends on the ground');
console.assert(
  long.battery <= DRONE.autoLandBattery && long.battery > DRONE.autoLandBattery - 5,
  'auto-land stops near the safety level',
);
console.assert(
  simulate([{ cmd: 'takeoff' }, { cmd: 'land' }], demo, { battery: 10.5 }).result === 'low-battery',
  'start on a nearly empty battery',
);

// coin pickup: the result says which coin was picked up and when
const grab = go([
  { cmd: 'up', cm: 10 },
  { cmd: 'forward', cm: 180 },
  { cmd: 'left', cm: 30 },
  { cmd: 'land' },
]);
console.assert(grab.coins === 1 && grab.coinHits.length === 1, 'the coin is picked up once');
console.assert(
  grab.coinHits[0].item === 1 && grab.coinHits[0].t > 0 && grab.coinHits[0].t < grab.path.at(-1).t,
  'the pickup knows its coin and happens during the flight',
);

// hoop rim: flying through the hoop 30 cm under its centre hits the drones of the rim
console.assert(
  go([
    { cmd: 'forward', cm: 80 },
    { cmd: 'turn', deg: 90 },
    { cmd: 'forward', cm: 160 },
  ]).result === 'hoop',
  'touching the rim of a hoop is a crash',
);

// lava spurts: hovering just above a lava drone gets you hit sooner or later, high above it you are safe
const spot = { zone: [300, 300], items: [{ type: 'lava', x: 100, y: 20, w: 0, h: 0 }] };
const hover = (up) =>
  simulate(
    [
      { cmd: 'takeoff' },
      { cmd: 'up', cm: up },
      { cmd: 'forward', cm: 80 },
      ...Array.from({ length: 4 }, () => ({ cmd: 'turn', deg: 360 })),
      { cmd: 'forward', cm: 50 },
      { cmd: 'land' },
    ],
    spot,
  ).result;
console.assert(
  !SWARM.lava.spurt.enabled || hover(0) === 'spurt',
  'a lava spurt hits a drone above it',
);
console.assert(hover(70) === 'no-finish', 'a lava spurt does not reach 120 cm');
