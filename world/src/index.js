// Publieke API van /world. Wordt gebruikt door /screen.
// TODO(Elian): zwerm, level opbouwen, simulate() en 1000x test.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { LIMITS } from '@drone-academy/shared';
import { createSwarm } from './swarm.js';
import { levelTargets } from './level.js';
import { DRONE } from './config/drone.js';

const CHARGER_DEFAULT = { x: 20, y: 20 }; // matches the contract example

/** Maakt de 3D-wereld in `container`. 1 eenheid = 1 cm. */
export function createWorld(container) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 1, 5000);
  camera.position.set(300, 250, 400);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  container.appendChild(renderer.domElement);

  // drag = rotate, scroll = zoom, right-drag = pan
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(150, 40, 150);
  controls.enableDamping = true;

  const [w, d] = LIMITS.defaultZoneCm;
  const grid = new THREE.GridHelper(Math.max(w, d), 10);
  grid.position.set(w / 2, 0, d / 2);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x223344, 1.6), grid);

  const swarm = createSwarm(scene);
  swarm.parkAll(CHARGER_DEFAULT.x, CHARGER_DEFAULT.y);

  const resize = () => {
    const { clientWidth, clientHeight } = container;
    renderer.setSize(clientWidth, clientHeight);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    controls.update();
    swarm.update(Math.min(clock.getDelta(), 0.1)); // cap dt so a background tab does not teleport drones
    renderer.render(scene, camera);
  });

  return { scene, camera, renderer, swarm };
}

/** Bouwt een level (zie contract) op in de wereld: drones vliegen van het laadstation naar hun plek. */
export function loadLevel(world, level) {
  const charger = level.items.find((i) => i.type === 'charger') ?? CHARGER_DEFAULT;
  world.swarm.parkAll(charger.x, charger.y);
  const targets = levelTargets(level);
  console.assert(targets.length <= DRONE.fleetSize, 'level needs more drones than the fleet has');
  console.assert(
    targets.every((p) => p.z <= DRONE.maxHeightCm),
    'level item above the flight ceiling',
  );
  targets.slice(0, DRONE.fleetSize).forEach((p, i) => {
    world.swarm.setColor(i, p.color);
    world.swarm.flyTo(i, p);
  });
}

/** Simuleert een commandolijst en geeft het gevlogen pad terug. */
export function simulate(_commands, _level) {
  return { path: [], result: 'todo' };
}

/** Toont de live positie van de echte drone. */
export function setDronePosition(_world, _position) {}
