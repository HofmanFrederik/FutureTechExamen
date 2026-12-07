import { DRONE, FLEET, SWARM, flightMinutes } from './config/drone.js';
import { seededRandom } from './random.js';

const RACK = 0; // parked and charging
const ACTIVE = 1; // holds a place in the level
const RETURNING = 2; // flying back to the rack

// Battery and swap logic for the drones that build the level. The last two drones (player, real drone)
// are not part of it. Time runs FLEET.timeScale times faster than reality so a demo shows swaps.
// shortcut: no replacement drone left = the old one keeps hanging until the simulation of the level ends,
// fine with 1000 drones for ~110 places, check again if levels grow.
export function createFleet(swarm, rng = seededRandom(FLEET.seed)) {
  const free = DRONE.fleetSize - 2;
  const drainPerS = (100 / (flightMinutes() * 60)) * FLEET.timeScale; // % per second in the air
  const chargePerS = (100 / (DRONE.chargeMin * 60)) * FLEET.timeScale; // % per second in the rack
  const battery = new Float32Array(DRONE.fleetSize);
  for (let i = 0; i < free; i++) battery[i] = FLEET.startMinPct + rng() * (100 - FLEET.startMinPct);
  const role = new Uint8Array(DRONE.fleetSize);
  const slotOf = new Int32Array(DRONE.fleetSize).fill(-1);
  let droneAt = []; // slot -> drone id
  let targets = [];
  let rack = [0, 0];
  let swaps = 0;
  let started = false;

  // The fullest parked drone, or -1 when none is charged enough to take over.
  function fullest() {
    let best = -1;
    for (let i = 0; i < free; i++) {
      if (role[i] === RACK && !swarm.isMoving(i) && battery[i] > DRONE.reserveBattery) {
        if (best < 0 || battery[i] > battery[best]) best = i;
      }
    }
    return best;
  }

  function place(drone, slot, delayS) {
    role[drone] = ACTIVE;
    slotOf[drone] = slot;
    droneAt[slot] = drone;
    swarm.setColor(drone, targets[slot].color);
    swarm.flyTo(drone, targets[slot], delayS);
  }

  function sendHome(drone, delayS) {
    role[drone] = RETURNING;
    slotOf[drone] = -1;
    swarm.setState(drone, 'charging'); // shown orange while it flies, grey once it hangs in the rack
    swarm.flyTo(drone, swarm.rackSlot(drone, ...rack), delayS);
  }

  const fleet = {
    battery,
    /** Fills the places of a new level. A drone that is charged enough keeps its place number. */
    assign(newTargets, cx, cy) {
      const old = droneAt;
      targets = newTargets;
      rack = [cx, cy];
      droneAt = [];
      const kept = new Set();
      targets.forEach((_, s) => {
        const d = old[s];
        if (d !== undefined && battery[d] > DRONE.reserveBattery) {
          kept.add(d);
          droneAt[s] = d;
        }
      });
      targets.forEach((_, s) => {
        const d = droneAt[s] ?? fullest();
        if (d >= 0) place(d, s, (s / Math.max(1, targets.length)) * SWARM.staggerS);
      });
      // First level of the session: these drones were already flying for a while, so the swaps spread out
      // instead of all 100 drones running dry at the same moment.
      if (!started) {
        started = true;
        for (const d of droneAt) {
          battery[d] = DRONE.reserveBattery + 10 + rng() * (90 - DRONE.reserveBattery);
        }
      }
      // Drones of the previous level that were not reused go home.
      for (const d of old) if (d !== undefined && !kept.has(d)) sendHome(d, 0);
      for (let i = 0; i < free; i++) {
        if (role[i] === RACK) swarm.setState(i, 'charging');
      }
    },
    /** Drains drones in the air, charges drones in the rack and swaps tired drones. `dtS` in real seconds. */
    update(dtS) {
      for (let i = 0; i < free; i++) {
        if (role[i] === RACK) {
          if (!swarm.isMoving(i)) battery[i] = Math.min(100, battery[i] + chargePerS * dtS);
          continue;
        }
        battery[i] = Math.max(0, battery[i] - drainPerS * dtS);
        if (role[i] === RETURNING && !swarm.isMoving(i)) {
          role[i] = RACK;
          swarm.setState(i, 'charging');
        } else if (role[i] === ACTIVE) {
          if (battery[i] <= DRONE.reserveBattery) {
            const fresh = fullest();
            if (fresh >= 0) {
              const slot = slotOf[i];
              sendHome(i, 0);
              place(fresh, slot, 0);
              swaps++;
            }
          }
        }
      }
    },
    isActive: (i) => role[i] === ACTIVE,
    /** Drone that hangs in place number `slot` of the level (undefined if none). */
    droneAt: (slot) => droneAt[slot],
    /** The drone of place `slot` leaves the level (a picked-up coin) and flies home; the place stays empty. */
    takeOut(slot) {
      const drone = droneAt[slot];
      if (drone === undefined) return;
      droneAt[slot] = undefined;
      sendHome(drone, 0);
    },
    /** Battery of every drone in the fleet (rounded %) and the numbers of the drones hanging in the level. */
    snapshot() {
      const battery = Array.from(this.battery.subarray(0, free), Math.round);
      return { battery, active: battery.flatMap((_, i) => (role[i] === ACTIVE ? [i] : [])) };
    },
    /** Lowest battery among the drones holding a place (100 without any). */
    lowestActive() {
      let low = 100;
      for (let i = 0; i < free; i++) if (role[i] === ACTIVE) low = Math.min(low, battery[i]);
      return low;
    },
    stats() {
      const count = (r) => role.subarray(0, free).filter((x) => x === r).length;
      return { active: count(ACTIVE), returning: count(RETURNING), charging: count(RACK), swaps };
    },
  };
  return fleet;
}

// self-test with a fake swarm: 30 places, a long time, the level must stay complete and nobody runs dry
const fake = {
  flyTo() {},
  setColor() {},
  setState() {},
  isMoving: () => false,
  rackSlot: (i) => ({ x: i, y: 0, z: 0 }),
};
const test = createFleet(fake);
const places = Array.from({ length: 30 }, (_, k) => ({ x: k, y: 0, z: 0, color: 0xffffff }));
test.assign(places, 0, 0);
let complete = true;
let lowest = 100;
for (let k = 0; k < 6000; k++) {
  test.update(0.1);
  complete &&= test.stats().active === 30;
  lowest = Math.min(lowest, test.lowestActive());
}
console.assert(complete, 'the level always keeps all its places filled');
console.assert(lowest > DRONE.autoLandBattery, 'no drone in the air runs below the safety level');
console.assert(test.stats().swaps > 0, 'tired drones get swapped');
const total = test.stats();
console.assert(
  total.active + total.charging + total.returning === DRONE.fleetSize - 2,
  'every drone has exactly one role',
);
