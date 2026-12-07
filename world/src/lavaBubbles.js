import { SIM, SWARM } from './config/drone.js';
import { spurtAt } from './lavaSpurts.js';

const between = ([min, max]) => min + Math.random() * (max - min); // looks only, no need for a seed

// Lava drones that rise a little and sink again, like bubbling lava. Only moves drones that hang still in
// their place; a drone that starts flying (swap, new level) simply drops out of the effect.
// Now and then one lava drone shoots high up (a spurt, see lavaSpurts.js). Spurts follow the clock of the
// player drone while it flies, so they happen exactly when simulate() says they hit you.
export function createLavaBubbles(world) {
  const cfg = SWARM.lava;
  const bubbles = []; // {slot, drone, age, dur, lift}
  let timer = 0;
  let lavaSlots = [];
  let slotOfCell = {}; // lava item index -> [slot of each lava cell]
  let slotsOf = null;
  let clock = 0; // flight time of the player drone, keeps running while it stands still
  let spurting = new Map(); // slot -> drone that is in a spurt now

  const lift = (b) => b.lift * Math.sin((Math.PI * b.age) / b.dur); // 0 -> lift -> 0
  const still = (slot, drone) =>
    drone !== undefined && world.fleet.droneAt(slot) === drone && !world.swarm.isMoving(drone);

  function updateSpurts(dtS) {
    clock = world.player.isPlaying() ? world.player.time() : clock + dtS;
    const now = new Map();
    world.level.items.forEach((item, index) => {
      const s = item.type === 'lava' ? spurtAt(item, index, clock) : null;
      const slot = s && slotOfCell[index]?.[s.cell];
      if (slot === undefined || slot === null) return;
      const drone = world.fleet.droneAt(slot);
      if (!still(slot, drone)) return;
      world.swarm.setPosition(drone, { ...world.targets[slot], z: s.z });
      now.set(slot, drone);
    });
    // a spurt that is over: back to its place in the lava
    for (const [slot, drone] of spurting)
      if (!now.has(slot) && still(slot, drone)) world.swarm.setPosition(drone, world.targets[slot]);
    spurting = now;
  }

  return {
    update(dtS) {
      if (slotsOf !== world.targets) {
        slotsOf = world.targets;
        lavaSlots = [];
        slotOfCell = {};
        world.targets.forEach((t, s) => {
          if (!t.lava) return;
          lavaSlots.push(s);
          (slotOfCell[t.item] ??= []).push(s); // same order as lavaCells()
        });
        bubbles.length = 0;
        spurting = new Map();
      }
      updateSpurts(dtS);
      if (!cfg.bubbles) return;
      timer -= dtS;
      if (timer <= 0 && lavaSlots.length) {
        timer = cfg.intervalS;
        for (let k = 0; k < cfg.count; k++) {
          const slot = lavaSlots[Math.floor(Math.random() * lavaSlots.length)];
          const drone = world.fleet.droneAt(slot);
          const free =
            drone !== undefined && world.fleet.isActive(drone) && !world.swarm.isMoving(drone);
          if (free && !spurting.has(slot) && !bubbles.some((b) => b.slot === slot)) {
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
        const same = still(b.slot, b.drone) && !spurting.has(b.slot);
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
