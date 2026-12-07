// shortcut: drone values live in /world for now, move to /shared once the server (Jarne) needs the same numbers.
// Single source of truth for drone values (Crazyflie 2.1+). Units: cm, grams, mAh, mA, deg.
export const DRONE = {
  size: { x: 9.2, y: 2.9, z: 9.2 }, // cm
  massG: 29,
  batteryMah: 250,
  baseCurrentMa: 2140, // at 29 g
  speedCmS: 20, // keep equal to SPEED_CM_S in server/config.py
  turnDegS: 90, // idem TURN_DEG_S
  takeoffCm: 50, // idem TAKEOFF_CM
  driftCm: 15,
  chargeMin: 40,
  fleetSize: 1000,
  maxHeightCm: 150,
  autoLandBattery: 10, // %
  reserveBattery: 20, // %
  decks: {
    flow: { massG: 1.6, mA: 40 },
    multiranger: { massG: 2, mA: 40 }, // estimated
    led: { massG: 3.5, mA: 300 },
  },
};

// Path simulation and collision settings (same axes as the server: x forward, y LEFT, z up, yaw 0 = +x).
export const SIM = {
  stepCm: 2, // collision sampling distance along a path
  lavaHitZCm: 20, // below this height over lava = burnt
  wallThicknessCm: 5,
  ringHitCm: 10, // this close to the drones of a hoop's rim = crash (the opening is 30 - 10 = 20 cm wide around the centre)
  spurtHitCm: 12, // this close to a spurting lava drone = hit (see lavaSpurts.js)
  coinRadiusCm: 30, // a coin drone leaves as soon as the player is this close, never touching it (= MIN_CLEARANCE_CM on the server)
  emergencyLandFactor: 3, // STOP lands this many times faster than normal flight
  ledColors: { blue: 0x4aa3ff, green: 0x39ff6a, red: 0xff3b30 },
};

// 1000x test and how its paths are drawn.
export const TEST = {
  runs: 1000,
  pathOpacity: 0.12,
  pathColors: {
    finish: 0x39ff6a,
    lava: 0xff3b30,
    spurt: 0xff6a00,
    hoop: 0x00c7be, // not green: green paths are the ones that finish
    wall: 0xff9f0a,
    'too-high': 0xbf5af2,
    'out-of-zone': 0xbf5af2,
    'low-battery': 0xffd60a,
    'no-finish': 0x9a9a9a,
  },
};

// The ghost of the previous attempt.
export const GHOST = { color: 0xffffff, opacity: 0.35, trailOpacity: 0.2 };

// The real drone shown next to the planned path.
export const REAL = {
  color: 0xff9f0a,
  trailColor: 0xff9f0a,
  planColor: 0x66ccff,
  planOpacity: 0.5,
  minMoveCm: 1, // a new trail point only after the drone moved this far
};

// Look of the virtual world: evening sky with stars, dark floor, lighter pad under the flight zone.
export const BACKDROP = {
  skyTop: 0x0b1030,
  skyHorizon: 0x2b4a7a,
  floor: 0x0f1a2e,
  pad: 0x1d3150,
  stars: 400,
  seed: 11,
  radius: 3000, // cm; keep below the camera far plane
};

// Green stripe on top of the player drone that shows the front. Sizes are factors of DRONE.size.x.
export const PLAYER = {
  stripe: { color: 0x33ff4d, length: 1, width: 0.07, height: 0.12 },
};

// Visual settings for the swarm (not drone physics).
export const SWARM = {
  rackGapCm: 30, // empty strip between the rack and the flight zone
  rackCols: 32, // the parked drones stand side by side on the floor: 32 x 32 >= 1000 slots
  buildSpeedCmS: 120, // top speed of the swarm while building the level (faster than the player drone)
  easeGain: 2, // slows down near the target: speed = distance * gain, between min and top speed
  minSpeedCmS: 15, // so a drone always arrives
  // Flight routes of the swarm: straight up to a lane high above the level, across, straight down. A drone's lane
  // follows its place in the rack: the closer to the level, the lower the lane, so a drone that flies over the
  // rack never meets one that is still climbing. In a column of the level the lowest drone arrives first and
  // the highest leaves first, so nobody flies through a hanging drone.
  lanes: { baseCm: 170, gapCm: 4, rows: 2 }, // gap > the 2.9 cm height of a drone // above the 150 cm ceiling of the player drone
  leaveWaitS: 3, // a new level waits this long for the drones of the old level to clear the way
  columnGapS: 0.6, // drones above each other in a column arrive this far apart
  swapDelayS: 1.5, // a swap waits for the tired drone to climb out of the place
  staggerS: 2, // the last drone starts this long after the first (light-show feel)
  // Centre-to-centre distance of neighbours in walls, lava and rings. The model's propellers reach ~6.9 cm
  // from the centre (droneModel.js), so 14 cm keeps them apart whatever way a drone faces.
  spacingCm: 14,
  hoop: { radiusCm: 30, color: 0x39ff6a },
  coinColor: 0xffd700,
  lavaColor: 0xff3b30,
  lavaZCm: 5,
  // Bubbling lava (looks only: simulate(), the 1000x test and the server keep the fixed lava height).
  lava: {
    bubbles: true, // false = all lava drones hang still
    intervalS: 0.4, // every this many seconds a few drones start a bubble
    count: 3,
    liftCm: [6, 11], // min/max rise; lavaZCm + max stays under SIM.lavaHitZCm so what you see matches when you burn
    durationS: [1.2, 2],
    // Now and then one lava drone shoots high up. It can hit you, so simulate() checks it (lavaSpurts.js).
    spurt: {
      enabled: true, // false = no spurts, lava only hurts below SIM.lavaHitZCm
      firstS: 2, // first spurt this many seconds after the start of a flight
      everyS: 3, // then one spurt per lava item every this many seconds
      offsetS: 1.1, // the next lava item spurts this much later, so they don't all go at once
      durationS: 1.6, // up and down again
      heightCm: [50, 90], // how high above the lava
    },
  },
  wallColor: 0x4aa3ff,
  finishColor: 0xffffff,
  movingColor: 0xff9f0a, // every drone that is flying (building, swapping, going home): watch out
  stateColors: { ready: 0x4aa3ff, flying: 0x7dff7d, returning: 0xffc247, charging: 0x888888 },
};

// Battery life of the drones that build the level.
export const FLEET = {
  timeScale: 1, // 1 = real time (7 min of flying, 40 min of charging); higher only to test swaps quickly
  startMinPct: 50, // drones in the rack start with a random battery between this and 100 %
  seed: 7,
};

export function flightMinutes(deckNames = []) {
  const decks = deckNames.map((n) => DRONE.decks[n]);
  const mass = DRONE.massG + decks.reduce((s, d) => s + d.massG, 0);
  const mA = DRONE.baseCurrentMa * (mass / 29) ** 1.5 + decks.reduce((s, d) => s + d.mA, 0);
  return (DRONE.batteryMah / mA) * 60;
}

// self-test: matches README table
console.assert(Math.abs(flightMinutes() - 7.0) < 0.1, 'bare drone ~7.0 min');
console.assert(
  Math.abs(flightMinutes(['flow', 'led', 'multiranger']) - 4.3) < 0.2,
  'full deck ~4.3 min',
);
