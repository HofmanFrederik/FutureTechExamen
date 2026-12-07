import * as THREE from 'three';
import { DRONE, SIM } from './config/drone.js';
import { toThree } from './coords.js';

// The player drone is the last instance of the swarm. It follows a path from simulate() over time
// and leaves a trail line behind it.
export function createPlayer(scene, swarm) {
  const id = DRONE.fleetSize - 1;
  const trail = new THREE.Line(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: SIM.ledColors.green }),
  );
  trail.frustumCulled = false; // geometry is rebuilt every frame, its bounding sphere would be stale
  scene.add(trail);

  let path = null;
  let time = 0;
  let rate = 1;
  let seg = 0;
  let points = [];

  const show = (p, led) => {
    swarm.setPosition(id, p, p.yaw);
    swarm.setColor(id, SIM.ledColors[led]);
  };
  const drawTrail = (pts) => {
    const v = pts.map((q) => {
      const t = toThree(q);
      return new THREE.Vector3(t.x, t.y, t.z);
    });
    // shortcut: a new geometry per frame (setFromPoints cannot grow a buffer), fine for a short trail,
    // use a preallocated buffer with setDrawRange if routes get thousands of points.
    trail.geometry.dispose();
    trail.geometry = new THREE.BufferGeometry().setFromPoints(v);
  };

  const player = {
    id,
    isPlaying: () => path !== null,
    // Fly `newPath` ([{x,y,z,yaw,t,led}]); `speedup` > 1 plays faster than real time.
    // shortcut: the player drone appears at the start point, flying in from the rack comes with the fleet swap.
    play(newPath, speedup = 1) {
      path = newPath;
      time = 0;
      seg = 0;
      rate = speedup;
      points = [path[0]];
      drawTrail(points);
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
    // Real-drone position (server, relative to start) or any other live source.
    setPosition(p, led = 'blue') {
      show({ yaw: 0, ...p }, led);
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
      show(cur, b.led);
      drawTrail([...points, cur]);
      if (f === 1 && seg === path.length - 2) path = null;
    },
  };
  return player;
}
