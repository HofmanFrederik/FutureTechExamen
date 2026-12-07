// TIJDELIJKE preview van het level, tot loadLevel() in /world de elementen zelf tekent (#17).
// Daarna: dit bestand en de aanroep in main.js verwijderen.
import * as THREE from 'three';

const HOOP_RADIUS = 30;

const COLORS = {
  hoop: 0x35d07f,
  coin: 0xffc93c,
  lava: 0xe5484d,
  wall: 0xb8c0d9,
  finish: 0xffffff,
};

const SHAPES = {
  hoop: () => new THREE.TorusGeometry(HOOP_RADIUS, 2, 8, 48),
  coin: () => new THREE.SphereGeometry(6, 16, 12),
  lava: (item) => new THREE.BoxGeometry(item.w, 2, item.h),
  wall: (item) => new THREE.BoxGeometry(item.w, item.h, 4),
  finish: () => new THREE.TorusGeometry(25, 3, 8, 32, Math.PI), // boog
};

const groups = new WeakMap();

/** Tekent de elementen van een level; een vorig level wordt vervangen. */
export function showPreview(world, level) {
  const old = groups.get(world);
  old?.children.forEach((mesh) => {
    mesh.geometry.dispose();
    mesh.material.dispose();
  });
  old?.removeFromParent();

  const group = new THREE.Group();
  for (const item of level.items) {
    if (!Object.hasOwn(SHAPES, item.type)) continue;
    const material = new THREE.MeshBasicMaterial({
      color: COLORS[item.type],
      transparent: item.type === 'wall',
      opacity: item.type === 'wall' ? 0.6 : 1,
    });
    const mesh = new THREE.Mesh(SHAPES[item.type](item), material);
    // Zelfde assen als /world: x blijft x, hoogte z wordt y, y wordt z.
    mesh.position.set(item.x, item.type === 'lava' ? 1 : item.z, item.y);
    mesh.rotation.y = -THREE.MathUtils.degToRad(item.rot ?? 0);
    group.add(mesh);
  }
  world.scene.add(group);
  groups.set(world, group);
}
