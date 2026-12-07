import * as THREE from 'three';
import { TEST } from './config/drone.js';
import { toThree } from './coords.js';

// All test paths in ONE LineSegments object, coloured by how the run ended.
export function createPathCloud(scene) {
  let lines = null;
  const cloud = {
    clear() {
      if (!lines) return;
      scene.remove(lines);
      lines.geometry.dispose();
      lines.material.dispose();
      lines = null;
    },
    show(paths) {
      cloud.clear();
      const pos = [];
      const col = [];
      const c = new THREE.Color();
      for (const { path, result } of paths) {
        c.setHex(TEST.pathColors[result]);
        for (let i = 1; i < path.length; i++) {
          for (const p of [path[i - 1], path[i]]) {
            const t = toThree(p);
            pos.push(t.x, t.y, t.z);
            col.push(c.r, c.g, c.b);
          }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      lines = new THREE.LineSegments(
        geo,
        new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: TEST.pathOpacity,
          depthWrite: false,
        }),
      );
      lines.frustumCulled = false;
      scene.add(lines);
    },
  };
  return cloud;
}
