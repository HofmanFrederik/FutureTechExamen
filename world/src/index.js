// Publieke API van /world. Wordt gebruikt door /screen.
// TODO(Elian): zwerm, level opbouwen, simulate() en 1000x test.
import * as THREE from 'three';
import { LIMITS } from '@drone-academy/shared';
import { createSwarm } from './swarm.js';

const CHARGER_DEFAULT = { x: 20, y: 20 }; // matches the contract example

/** Maakt de 3D-wereld in `container`. 1 eenheid = 1 cm. */
export function createWorld(container) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 1, 5000);
  camera.position.set(300, 250, 400);
  camera.lookAt(150, 0, 150);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  container.appendChild(renderer.domElement);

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
  renderer.setAnimationLoop(() => renderer.render(scene, camera));

  return { scene, camera, renderer, swarm };
}

/** Bouwt een level (zie contract) op in de wereld. */
export function loadLevel(world, level) {
  const charger = level.items.find((i) => i.type === 'charger') ?? CHARGER_DEFAULT;
  world.swarm.parkAll(charger.x, charger.y);
  // TODO(Elian): hoop, coin, lava, wall, finish as swarm targets.
}

/** Simuleert een commandolijst en geeft het gevlogen pad terug. */
export function simulate(_commands, _level) {
  return { path: [], result: 'todo' };
}

/** Toont de live positie van de echte drone. */
export function setDronePosition(_world, _position) {}
