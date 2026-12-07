import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DRONE } from './config/drone.js';

// Crazyflie-like drone as ONE geometry (body, X arms, motors, propellers, LED), so the whole fleet stays a
// single InstancedMesh. Vertex colors: white parts take the drone's status color, dark parts stay dark.
// Units cm, y up, front of the drone = +x. Sized from DRONE.size (motor-to-motor diagonal = size.x).
const BODY = 1; // multiplies the status color: 1 = full color
const DARK = 0.12;

export function createDroneModel() {
  const { x: width, y: height } = DRONE.size;
  const motor = width * 0.35; // motor offset from the centre on x and z
  const part = (geometry, shade, [x, y, z] = [0, 0, 0], rotY = 0) => {
    geometry.rotateY(rotY);
    geometry.translate(x, y, z);
    const shades = new Float32Array(geometry.attributes.position.count * 3).fill(shade);
    geometry.setAttribute('color', new THREE.BufferAttribute(shades, 3));
    return geometry;
  };
  const arm = (rotY) =>
    part(new THREE.BoxGeometry(motor * 2.8, height * 0.15, width * 0.07), DARK, [0, 0, 0], rotY);
  const parts = [
    part(new THREE.BoxGeometry(width * 0.32, height * 0.35, width * 0.32), BODY), // board + battery
    arm(Math.PI / 4),
    arm(-Math.PI / 4),
    part(new THREE.SphereGeometry(width * 0.045, 8, 6), BODY, [width * 0.12, height * 0.3, 0]), // LED
    // Arrow on top pointing to the front (+x), so kids see which way "forward" is.
    part(new THREE.ConeGeometry(width * 0.13, width * 0.4, 8).rotateZ(-Math.PI / 2), BODY, [
      width * 0.26,
      height * 0.3,
      0,
    ]),
  ];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const at = [sx * motor, 0, sz * motor];
      parts.push(
        part(new THREE.CylinderGeometry(width * 0.06, width * 0.06, height * 0.35, 8), DARK, at),
        part(new THREE.CylinderGeometry(width * 0.25, width * 0.25, height * 0.03, 16), DARK * 2, [
          at[0],
          height * 0.28,
          at[2],
        ]),
      );
    }
  }
  return mergeGeometries(parts);
}
