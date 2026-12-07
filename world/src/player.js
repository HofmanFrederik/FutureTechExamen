import { DRONE, SIM } from './config/drone.js';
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

  const show = (p, led) => {
    swarm.setPosition(id, p, p.yaw);
    swarm.setColor(id, SIM.ledColors[led]);
  };
  const drawTrail = (pts) => trail.set(pts);

  const player = {
    id,
    isPlaying: () => path !== null,
    battery: () => batteryNow, // % of the drone on screen, for the UI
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
