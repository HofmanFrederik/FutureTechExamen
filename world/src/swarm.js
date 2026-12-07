import * as THREE from 'three';
import { DRONE, SWARM } from './config/drone.js';
import { toThree } from './coords.js';

// One InstancedMesh for the whole fleet; only matrices/colors are touched per update.
export function createSwarm(scene) {
  const n = DRONE.fleetSize;
  const geo = new THREE.BoxGeometry(DRONE.size.x, DRONE.size.y, DRONE.size.z);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.5 }), n);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const m = new THREE.Matrix4();
  const color = new THREE.Color();
  const swarm = {
    mesh,
    setPosition(i, p, yaw = 0) {
      const t = toThree(p);
      m.makeRotationY(THREE.MathUtils.degToRad(yaw)).setPosition(t.x, t.y, t.z);
      mesh.setMatrixAt(i, m);
      mesh.instanceMatrix.needsUpdate = true;
    },
    setState(i, state) {
      mesh.setColorAt(i, color.setHex(SWARM.stateColors[state]));
      mesh.instanceColor.needsUpdate = true;
    },
  };

  // Charger rack: every drone parked in its own slot, corner of the rack at (cx, cy).
  // shortcut: rack overlaps part of the zone corner, move it outside the zone when the level layout needs the space.
  swarm.rackSlot = (i, cx, cy) => {
    const s = SWARM.rackSide,
      d = SWARM.rackSpacingCm;
    return {
      x: cx + (i % s) * d,
      y: cy + (Math.floor(i / s) % s) * d,
      z: Math.floor(i / (s * s)) * d + DRONE.size.y,
    };
  };
  swarm.parkAll = (cx, cy) => {
    for (let i = 0; i < n; i++) {
      swarm.setPosition(i, swarm.rackSlot(i, cx, cy));
      swarm.setState(i, 'charging');
    }
  };

  const keys = new Set(
    Array.from({ length: n }, (_, i) => JSON.stringify(swarm.rackSlot(i, 0, 0))),
  );
  console.assert(keys.size === n, 'every drone has its own rack slot');
  return swarm;
}
