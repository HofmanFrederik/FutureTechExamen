import { SIM, SWARM } from './config/drone.js';

const between = ([min, max]) => min + Math.random() * (max - min); // looks only, no need for a seed

// Lava drones that rise a little and sink again, like bubbling lava. Only moves drones that hang still in
// their place; a drone that starts flying (swap, new level) simply drops out of the effect.
export function createLavaBubbles(world) {
  const cfg = SWARM.lava;
  const bubbles = []; // {slot, drone, age, dur, lift}
  let timer = 0;
  let lavaSlots = [];
  let slotsOf = null;

  const lift = (b) => b.lift * Math.sin((Math.PI * b.age) / b.dur); // 0 -> lift -> 0

  return {
    update(dtS) {
      if (!cfg.bubbles) return;
      if (slotsOf !== world.targets) {
        slotsOf = world.targets;
        lavaSlots = [];
        world.targets.forEach((t, s) => t.lava && lavaSlots.push(s));
        bubbles.length = 0;
      }
      timer -= dtS;
      if (timer <= 0 && lavaSlots.length) {
        timer = cfg.intervalS;
        for (let k = 0; k < cfg.count; k++) {
          const slot = lavaSlots[Math.floor(Math.random() * lavaSlots.length)];
          const drone = world.fleet.droneAt(slot);
          const free =
            drone !== undefined && world.fleet.isActive(drone) && !world.swarm.isMoving(drone);
          if (free && !bubbles.some((b) => b.slot === slot)) {
            bubbles.push({
              slot,
              drone,
              age: 0,
              dur: between(cfg.durationS),
              lift: between(cfg.liftCm),
            });
          }
        }
      }
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        b.age += dtS;
        const base = world.targets[b.slot];
        const same = world.fleet.droneAt(b.slot) === b.drone && !world.swarm.isMoving(b.drone);
        const done = b.age >= b.dur;
        if (same) world.swarm.setPosition(b.drone, { ...base, z: base.z + (done ? 0 : lift(b)) });
        if (done || !same) bubbles.splice(i, 1);
      }
    },
  };
}

// self-test: bubbles stay below the burn height
console.assert(
  SWARM.lavaZCm + SWARM.lava.liftCm[1] < SIM.lavaHitZCm,
  'bubbles stay under the height where you burn',
);
