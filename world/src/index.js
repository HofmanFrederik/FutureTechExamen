// Publieke API van /world. Wordt gebruikt door /screen.
// TODO(Elian): zwerm, level opbouwen, simulate() en 1000x test.
import * as THREE from 'three';
import { LIMITS } from '@drone-academy/shared';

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
  scene.add(grid);

  const resize = () => {
    const { clientWidth, clientHeight } = container;
    renderer.setSize(clientWidth, clientHeight);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);
  renderer.setAnimationLoop(() => renderer.render(scene, camera));

  return { scene, camera, renderer };
}

/** Bouwt een level (zie contract) op in de wereld. */
export function loadLevel(_world, _level) {}

/** Simuleert een commandolijst en geeft het gevlogen pad terug. */
export function simulate(_commands, _level) {
  return { path: [], result: 'todo' };
}

/** Toont de live positie van de echte drone. */
export function setDronePosition(_world, _position) {}
