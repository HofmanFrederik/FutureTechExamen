// Publieke API van /world. Wordt gebruikt door /screen.
// TODO(Elian): zwerm, level opbouwen, simulate() en 1000x test.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { LIMITS } from '@drone-academy/shared';
import { createSwarm } from './swarm.js';
import { levelTargets } from './level.js';
import { simulate, startOf } from './simulate.js';
import { createPlayer } from './player.js';
import { createPathCloud } from './pathCloud.js';
import { createRealDrone } from './real.js';
import { createGhost } from './ghost.js';
import { createFleet } from './fleet.js';
import { createBackdrop } from './backdrop.js';
import { createCollector } from './collect.js';
import { createLavaBubbles } from './lavaBubbles.js';
import { thousandTest } from './thousandTest.js';
import { DRONE, SWARM } from './config/drone.js';

// The rack stands left of the flight zone (x < 0) in front of the charger's row, so it never hides level items.
const rackCorner = (charger) => [-(SWARM.rackCols * SWARM.spacingCm + SWARM.rackGapCm), charger.y];

/** Maakt de 3D-wereld in `container`. 1 eenheid = 1 cm. */
export function createWorld(container) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 1, 5000);
  // Seen from behind the start edge, like the editor's map: x to the right, y away from you (-z).
  camera.position.set(150, 280, 220);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  container.appendChild(renderer.domElement);

  // drag = rotate, scroll = zoom, right-drag = pan
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(150, 20, -150);
  controls.enableDamping = true;

  const [w, d] = LIMITS.defaultZoneCm;
  const grid = new THREE.GridHelper(Math.max(w, d), 10);
  grid.position.set(w / 2, 0, -d / 2);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x223344, 1.6), grid);
  createBackdrop(scene, [w, d]);

  const swarm = createSwarm(scene);
  swarm.parkAll(...rackCorner(startOf({ items: [] })));
  const player = createPlayer(scene, swarm);
  const cloud = createPathCloud(scene);
  const real = createRealDrone(scene, swarm);
  const ghost = createGhost(scene);
  const fleet = createFleet(swarm);

  const resize = () => {
    const { clientWidth, clientHeight } = container;
    renderer.setSize(clientWidth, clientHeight);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);
  let last = performance.now();
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.1); // cap dt so a background tab does not teleport drones
    last = now;
    controls.update();
    player.update(dt);
    ghost.update(dt);
    fleet.update(dt, player.isPlaying());
    world.collector.update();
    world.bubbles.update(dt);
    // A swap is done when both drones have arrived; then the flight that waited for it starts.
    if (world.swap && !swarm.isMoving(world.swap.drone) && !swarm.isMoving(player.id)) {
      finishSwap(world, true);
    }
    swarm.update(dt);
    renderer.render(scene, camera);
  });

  const world = {
    scene,
    camera,
    renderer,
    swarm,
    player,
    cloud,
    real,
    ghost,
    fleet,
    targets: [],
    rack: [0, 0],
    lastPath: null,
    swap: null, // {drone, home, then}: the player drone is being swapped for a fresh one
    playerBattery: 100, // % of the player drone; it drains per flight and swaps like the swarm drones
    start: startOf({ items: [] }),
    level: { items: [] },
  };
  world.collector = createCollector(world);
  world.bubbles = createLavaBubbles(world);
  return world;
}

export { simulate };

/**
 * The swapped drones are identical, so once they have arrived the fresh drone simply becomes the player drone
 * at the start point and the tired one parks in the rack place of the fresh one. `run` = start the flight
 * that waited for the swap (false after STOP or a new level).
 */
function finishSwap(world, run) {
  const { drone, home, then } = world.swap;
  world.swap = null;
  world.swarm.setPosition(drone, home);
  world.swarm.setState(drone, 'charging');
  const s = world.start;
  world.player.play([
    { x: s.x, y: s.y, z: 0, yaw: 0, t: 0, led: 'blue', battery: world.playerBattery },
  ]);
  if (run) then();
}

/** Bouwt een level (zie contract) op in de wereld: drones vliegen van het laadstation naar hun plek. */
export function loadLevel(world, level) {
  const charger = startOf(level);
  world.start = charger;
  const [cx, cy] = rackCorner(charger);
  if (!world.parked) {
    world.swarm.parkAll(cx, cy); // first level: the whole fleet starts in the rack
    world.parked = true;
  }
  const targets = levelTargets(level);
  const free = DRONE.fleetSize - 2; // the last two drones are the player drone and the real drone
  console.assert(targets.length <= free, 'level needs more drones than the fleet has');
  console.assert(
    targets.every((p) => p.z <= DRONE.maxHeightCm),
    'level item above the flight ceiling',
  );
  // The fullest drones take the places of the level, the others go (back) to the rack.
  if (world.swap) finishSwap(world, false);
  world.collector.restore(); // coins of the last run are back before the new level is built
  world.targets = targets;
  world.rack = [cx, cy];
  world.fleet.assign(targets, cx, cy);
  world.level = level;
  world.lastPath = null; // an earlier attempt belongs to the old level
  world.ghost.stop();
  // The player drone waits on the start point, so the kids see where the flight begins.
  world.player.play([
    { x: charger.x, y: charger.y, z: 0, yaw: 0, t: 0, led: 'blue', battery: 100 },
  ]);
}

/** Vliegt een commandolijst door het geladen level. Geeft {path, result, coins, hoops, swap} terug (`swap` = {from, to} batterij-% als de speler-drone gewisseld is, anders null). */
export function runCommands(world, commands, speedup = 1) {
  if (world.swap) finishSwap(world, false); // a swap that is still going on is over
  // Same rule as the swarm: not enough battery for this flight + the reserve = swap for the fullest drone.
  const needed = 100 - simulate(commands, world.level).battery;
  const from = Math.round(world.playerBattery);
  const change =
    world.playerBattery < needed + DRONE.reserveBattery
      ? world.fleet.swapPlayer(world.playerBattery, world.player.id, world.start)
      : null;
  if (change) world.playerBattery = change.fresh;
  const outcome = simulate(commands, world.level, { battery: world.playerBattery });
  // shortcut: after a STOP the battery is counted as if the whole flight was flown (safe side), refine if needed.
  world.playerBattery = outcome.battery;
  outcome.swap = change && { from, to: Math.round(change.fresh) };
  const previous = world.lastPath; // second attempt (or later): the previous one flies along as a ghost
  world.lastPath = outcome.path;
  world.real.showPlan(outcome.path);
  const fly = () => {
    world.player.play(outcome.path, speedup);
    world.collector.start(outcome.coinHits, outcome.path); // coins the drone picks up fly away
    if (previous) world.ghost.play(previous, speedup);
    else world.ghost.stop();
  };
  if (change) {
    // The tired drone flies away and the fresh one flies in; the flight starts when they have arrived.
    world.player.hideStripe();
    world.swap = { drone: change.drone, home: change.home, then: fly };
  } else fly();
  return outcome;
}

/** Noodstop: de drone landt meteen. */
export function stopDrone(world) {
  if (world.swap) finishSwap(world, false);
  world.player.stop();
  world.ghost.stop();
}

/**
 * Toont de live positie van de echte drone als tweede drone (server stuurt cm relatief t.o.v. de startplek).
 * Geeft de afwijking in cm tot het geplande pad terug (null zonder plan).
 */
export function setDronePosition(world, position) {
  const { x, y, z } = position;
  return world.real.update({ x: world.start.x + x, y: world.start.y + y, z });
}

/** Battery of the real drone in % (null = unknown): shown as the colour of its LED. */
export function setDroneBattery(world, pct) {
  world.real.setBattery(pct);
}

/** 1000x test met drift: tekent de verspreide paden en geeft o.a. `finishPct` en `summary` ("87% haalt de finish, ...") terug. */
export function runTest(world, commands, options) {
  const result = thousandTest(commands, world.level, options);
  world.cloud.show(result.paths);
  return result;
}

/** Battery of every swarm drone, for the dashboard: {battery: number[] (%), active: number[] (in the level)}. */
export function fleetStatus(world) {
  return world.fleet.snapshot();
}

/** Haalt de paden van de 1000x test weer weg. */
export function clearTest(world) {
  world.cloud.clear();
}
