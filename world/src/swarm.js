import * as THREE from 'three';
import { DRONE, SWARM } from './config/drone.js';
import { toThree } from './coords.js';
import { createDroneModel } from './droneModel.js';

// One InstancedMesh for the whole fleet; only matrices/colors are touched per update.
export function createSwarm(scene) {
  const n = DRONE.fleetSize;
  const mesh = new THREE.InstancedMesh(
    createDroneModel(),
    new THREE.MeshStandardMaterial({ roughness: 0.5, vertexColors: true }),
    n,
  );
  mesh.frustumCulled = false;
  scene.add(mesh);

  // Current and target position per drone (contract coords, cm). Drones without a target stay put.
  const cur = new Float32Array(n * 3);
  const tgt = new Float32Array(n * 3);
  const delay = new Float32Array(n); // seconds before drone i starts flying
  const route = Array.from({ length: n }, () => []); // waypoints after the current target
  const moving = new Set();
  const rest = new Array(n).fill(0xffffff); // colour a drone shows when it hangs still
  const lit = new Uint8Array(n); // 1 = shows the moving colour right now
  const m = new THREE.Matrix4();
  const color = new THREE.Color();
  const paint = (i, hex) => {
    mesh.setColorAt(i, color.setHex(hex));
    mesh.instanceColor.needsUpdate = true;
  };
  const swarm = {
    mesh,
    setPosition(i, p, yaw = 0) {
      cur.set([p.x, p.y, p.z ?? 0], i * 3);
      const t = toThree(p);
      m.makeRotationY(THREE.MathUtils.degToRad(yaw)).setPosition(t.x, t.y, t.z);
      mesh.setMatrixAt(i, m);
      mesh.instanceMatrix.needsUpdate = true;
    },
    // A drone shows this colour while it hangs still; while it flies it is orange (watch out).
    setColor(i, hex) {
      rest[i] = hex;
      if (!lit[i]) paint(i, hex);
    },
    setState(i, state) {
      swarm.setColor(i, SWARM.stateColors[state]);
    },
    // Send drone i to p after `delayS` seconds; it flies straight there in update(), slowing down on arrival.
    // With `laneCm` it goes straight up to that height, across, and straight down (no crossing of hanging drones).
    flyTo(i, p, delayS = 0, laneCm = null) {
      const end = { x: p.x, y: p.y, z: p.z ?? 0 };
      const o = i * 3;
      const way =
        laneCm === null
          ? [end]
          : [
              { x: cur[o], y: cur[o + 1], z: Math.max(laneCm, cur[o + 2]) },
              { x: end.x, y: end.y, z: Math.max(laneCm, cur[o + 2]) },
              end,
            ];
      const [first, ...rest] = way;
      tgt.set([first.x, first.y, first.z], o);
      route[i] = rest;
      delay[i] = delayS;
      moving.add(i);
    },
    isSettled: () => moving.size === 0,
    isMoving: (i) => moving.has(i),
    // Move every flying drone towards its target. Only matrices are touched.
    update(dtS) {
      for (const i of moving) {
        if (delay[i] > 0) {
          delay[i] -= dtS;
          continue;
        }
        if (!lit[i]) {
          lit[i] = 1;
          paint(i, SWARM.movingColor);
        }
        const o = i * 3;
        const dx = tgt[o] - cur[o];
        const dy = tgt[o + 1] - cur[o + 1];
        const dz = tgt[o + 2] - cur[o + 2];
        const dist = Math.hypot(dx, dy, dz);
        const onRoute = route[i].length > 0; // not the last leg: keep the speed, no slowing down
        const speed = onRoute
          ? SWARM.buildSpeedCmS
          : Math.min(SWARM.buildSpeedCmS, Math.max(SWARM.minSpeedCmS, dist * SWARM.easeGain));
        const step = speed * dtS;
        const k = dist <= step ? 1 : step / dist;
        swarm.setPosition(i, {
          x: cur[o] + dx * k,
          y: cur[o + 1] + dy * k,
          z: cur[o + 2] + dz * k,
        });
        if (k === 1 && onRoute) {
          const next = route[i].shift();
          tgt.set([next.x, next.y, next.z], o);
        } else if (k === 1) {
          moving.delete(i);
          lit[i] = 0;
          paint(i, rest[i]);
        }
      }
    },
  };

  // Charger rack: every drone parked in its own slot on the floor, side by side (never stacked),
  // corner of the rack at (cx, cy).
  swarm.rackSlot = (i, cx, cy) => ({
    x: cx + (i % SWARM.rackCols) * SWARM.spacingCm,
    y: cy + Math.floor(i / SWARM.rackCols) * SWARM.spacingCm,
    z: DRONE.size.y / 2,
  });
  swarm.parkAll = (cx, cy) => {
    for (let i = 0; i < n; i++) {
      swarm.setPosition(i, swarm.rackSlot(i, cx, cy));
      swarm.setState(i, 'charging');
    }
  };

  // self-test: a drone on a lane climbs to it, crosses, and lands on its target
  swarm.setPosition(1, { x: 0, y: 0, z: 0 });
  swarm.flyTo(1, { x: 60, y: 0, z: 10 }, 0, 100);
  let top = 0;
  for (let k = 0; k < 300; k++) {
    swarm.update(0.1);
    top = Math.max(top, cur[5]);
  }
  console.assert(
    top >= 99.9 && cur[3] === 60 && cur[5] === 10,
    'a laned drone climbs, crosses and lands',
  );
  // self-test: a drone reaches its target
  swarm.setColor(0, 0x112233);
  swarm.flyTo(0, { x: 10, y: 0, z: 0 });
  swarm.update(0.01);
  mesh.getColorAt(0, color);
  console.assert(color.getHex() === SWARM.movingColor, 'a flying drone is orange');
  for (let k = 0; k < 100; k++) swarm.update(0.1);
  mesh.getColorAt(0, color);
  console.assert(color.getHex() === 0x112233, 'a drone that hangs still shows its own colour');
  swarm.setPosition(0, { x: 0, y: 0, z: 0 });
  swarm.flyTo(0, { x: 60, y: 0, z: 0 });
  for (let k = 0; k < 100; k++) swarm.update(0.1);
  console.assert(cur[0] === 60 && swarm.isSettled(), 'drone arrives at target');
  swarm.flyTo(0, { x: 0, y: 0, z: 0 }, 1);
  swarm.update(0.5);
  console.assert(cur[0] === 60, 'a delayed drone waits for its start');
  for (let k = 0; k < 100; k++) swarm.update(0.1);
  console.assert(cur[0] === 0 && swarm.isSettled(), 'a delayed drone still arrives');
  swarm.flyTo(0, { x: 100, y: 0, z: 0 });
  swarm.update(0.1);
  const farStep = cur[0]; // 100 cm from the target
  swarm.setPosition(0, { x: 90, y: 0, z: 0 });
  swarm.update(0.1);
  const nearStep = cur[0] - 90; // 10 cm from the target
  console.assert(nearStep > 0 && nearStep < farStep, 'drone slows down near its target');
  for (let k = 0; k < 20; k++) swarm.update(0.1);

  const keys = new Set(
    Array.from({ length: n }, (_, i) => JSON.stringify(swarm.rackSlot(i, 0, 0))),
  );
  console.assert(keys.size === n, 'every drone has its own rack slot');
  console.assert(
    Array.from({ length: n }, (_, i) => swarm.rackSlot(i, 0, 0).z).every(
      (z) => z === DRONE.size.y / 2,
    ),
    'parked drones all stand on the floor, none on top of another',
  );
  return swarm;
}
