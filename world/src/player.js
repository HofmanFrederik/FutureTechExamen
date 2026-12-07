import * as THREE from 'three';
import { DRONE, PLAYER, SIM } from './config/drone.js';
import { toThree } from './coords.js';
import { createTrail } from './trail.js';

// The player drone is the last instance of the swarm. It follows a path from simulate() over time
// and leaves a trail line behind it.
export function createPlayer(scene, swarm) {
  const id = DRONE.fleetSize - 1;
  const trail = createTrail(scene, SIM.ledColors.green);

  let path = null;
  let time = 0;
  let rate = 1;
  let seg = 0;
  let points = [];
  let batteryNow = 100;

  // Green stripe from the middle to the front of the player drone (not part of the shared swarm model).
  const { stripe } = PLAYER;
  const length = DRONE.size.x * stripe.length;
  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(length, DRONE.size.y * stripe.height, DRONE.size.x * stripe.width),
    new THREE.MeshBasicMaterial({ color: stripe.color }),
  );
  bar.position.x = length / 2;
  const front = new THREE.Group();
  front.add(bar);
  front.visible = false; // until the drone first flies
  scene.add(front);

  const show = (p, led) => {
    swarm.setPosition(id, p, p.yaw);
    swarm.setColor(id, SIM.ledColors[led]);
    const t = toThree(p);
    front.position.set(t.x, t.y + DRONE.size.y * 0.3, t.z);
    front.rotation.y = THREE.MathUtils.degToRad(p.yaw);
    front.visible = true;
  };
  const drawTrail = (pts) => trail.set(pts);

  const player = {
    id,
    isPlaying: () => path !== null,
    // The green stripe goes along with the drone: hidden while the drone is swapped out of the start point.
    hideStripe: () => (front.visible = false),
    battery: () => batteryNow, // % of the drone on screen, for the UI
    path: () => path, // the path being flown now (null = standing still)
    time: () => time, // seconds of that path flown so far
    // Fly `newPath` ([{x,y,z,yaw,t,led}]); `speedup` > 1 plays faster than real time.
    // shortcut: the player drone appears at the start point, flying in from the rack comes with the fleet swap.
    play(newPath, speedup = 1) {
      path = newPath;
      time = 0;
      seg = 0;
      rate = speedup;
      points = [path[0]];
      drawTrail(points);
      batteryNow = path[0].battery;
      show(path[0], path[0].led);
      if (path.length < 2) path = null; // nothing to fly
    },
    // Emergency stop: land straight down from where the drone is now, faster than normal flight.
    stop() {
      if (!path) return;
      const here = points.at(-1);
      const down = { ...here, z: 0, t: here.z / (DRONE.speedCmS * SIM.emergencyLandFactor) };
      this.play([{ ...here, t: 0 }, down]);
    },
    update(dt) {
      if (!path) return;
      time += dt * rate;
      while (seg < path.length - 2 && path[seg + 1].t <= time) points.push(path[++seg]);
      const a = path[seg];
      const b = path[seg + 1];
      const f = b.t > a.t ? Math.min(1, Math.max(0, (time - a.t) / (b.t - a.t))) : 1;
      const lerp = (k) => a[k] + (b[k] - a[k]) * f;
      const cur = { x: lerp('x'), y: lerp('y'), z: lerp('z'), yaw: lerp('yaw') };
      batteryNow = lerp('battery');
      show(cur, b.led);
      drawTrail([...points, cur]);
      if (f === 1 && seg === path.length - 2) path = null;
    },
  };
  return player;
}
