import * as THREE from 'three';
import { toThree } from './coords.js';

// A polyline in the scene that is redrawn from a list of {x, y, z} points (contract coords, cm).
export function createTrail(scene, color, opacity = 1) {
  const line = new THREE.Line(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }),
  );
  line.frustumCulled = false; // geometry is rebuilt on every change, its bounding sphere would be stale
  scene.add(line);
  return {
    // shortcut: a new geometry per change (setFromPoints cannot grow a buffer), fine for a short trail,
    // use a preallocated buffer with setDrawRange if routes get thousands of points.
    set(points) {
      line.geometry.dispose();
      line.geometry = new THREE.BufferGeometry().setFromPoints(
        points.map((q) => {
          const t = toThree(q);
          return new THREE.Vector3(t.x, t.y, t.z);
        }),
      );
    },
  };
}
