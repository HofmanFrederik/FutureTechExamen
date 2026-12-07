import * as THREE from 'three';
import { BACKDROP } from './config/drone.js';
import { seededRandom } from './random.js';

// Evening sky (gradient dome with stars), a dark floor that fades into the horizon and a lighter pad under
// the flight zone, so the zone stands out. Everything is static: no cost per frame.
export function createBackdrop(scene, [zoneW, zoneD]) {
  const { skyTop, skyHorizon, floor, pad, stars, radius } = BACKDROP;

  // Sky: a big inside-out sphere, colour blends from the horizon colour up to the top colour.
  const dome = new THREE.SphereGeometry(radius, 32, 16);
  const top = new THREE.Color(skyTop);
  const horizon = new THREE.Color(skyHorizon);
  const colors = [];
  const position = dome.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const up = Math.max(0, position.getY(i) / radius); // 0 at the horizon, 1 straight up
    const c = horizon.clone().lerp(top, Math.sqrt(up));
    colors.push(c.r, c.g, c.b);
  }
  dome.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const sky = new THREE.Mesh(
    dome,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }),
  );
  sky.position.set(zoneW / 2, 0, -zoneD / 2);
  scene.add(sky);

  // Stars: random points on the upper half of the dome (seeded, so the sky always looks the same).
  const random = seededRandom(BACKDROP.seed);
  const points = [];
  for (let i = 0; i < stars; i++) {
    const a = random() * Math.PI * 2;
    const h = 0.08 + random() * 0.92; // not below the horizon
    const r = Math.sqrt(1 - h * h);
    points.push(
      Math.cos(a) * r * radius * 0.95,
      h * radius * 0.95,
      Math.sin(a) * r * radius * 0.95,
    );
  }
  const starGeometry = new THREE.Float32BufferAttribute(points, 3);
  const starPoints = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', starGeometry),
    new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false }),
  );
  starPoints.position.copy(sky.position);
  scene.add(starPoints);

  // Floor: a big disc plus a lighter pad exactly under the flight zone.
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: floor }),
  );
  ground.position.set(zoneW / 2, -0.5, -zoneD / 2);
  const zone = new THREE.Mesh(
    new THREE.PlaneGeometry(zoneW, zoneD).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: pad }),
  );
  zone.position.set(zoneW / 2, -0.2, -zoneD / 2);
  scene.add(ground, zone);

  // The floor melts into the sky at the horizon.
  scene.fog = new THREE.Fog(skyHorizon, radius * 0.4, radius);
}
