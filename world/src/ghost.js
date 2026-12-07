import * as THREE from 'three';
import { GHOST } from './config/drone.js';
import { toThree } from './coords.js';
import { createDroneModel } from './droneModel.js';
import { pathAt } from './pathAt.js';
import { createTrail } from './trail.js';

// Ghost drone: replays the previous attempt (a simulate() path) as a see-through drone with a faint trail.
// Its own mesh, because the swarm's shared material would make every drone see-through.
export function createGhost(scene) {
  const mesh = new THREE.Mesh(
    createDroneModel(),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: GHOST.color,
      transparent: true,
      opacity: GHOST.opacity,
    }),
  );
  mesh.visible = false;
  scene.add(mesh);
  const trail = createTrail(scene, GHOST.color, GHOST.trailOpacity);

  let path = null;
  let time = 0;
  let rate = 1;

  const place = (p) => {
    const t = toThree(p);
    mesh.position.set(t.x, t.y, t.z);
    mesh.rotation.y = THREE.MathUtils.degToRad(p.yaw);
  };

  return {
    isPlaying: () => path !== null,
    // Replay `previousPath`; `speedup` must match the player's so both fly side by side.
    play(previousPath, speedup = 1) {
      path = previousPath;
      time = 0;
      rate = speedup;
      trail.set(path);
      place(path[0]);
      mesh.visible = true;
    },
    stop() {
      path = null;
      mesh.visible = false;
      trail.set([]);
    },
    update(dt) {
      if (!path) return;
      time += dt * rate;
      place(pathAt(path, time));
      if (time >= path.at(-1).t) this.stop(); // the ghost has landed: it fades away
    },
  };
}
