// 3D-weergave van de vliegzone. Eén vinger op de lege ruimte = draaien, twee vingers / scroll = zoomen.
// Een onderdeel slepen schuift het over de grond; het blauwe pijltje erboven kiest de hoogte.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { LIMITS } from '@drone-academy/shared';
import { HOOP_RADIUS, START, TYPES, ZONE } from './level.js';

const [WIDTH, DEPTH] = ZONE;
const CEILING = LIMITS.maxHeightCm;
const TAP = 6; // px: minder bewegen is een tik, geen sleepbeweging

// Level (x rechts, y weg van je, z omhoog) naar Three.js (y omhoog), zoals world/src/coords.js.
const at = (x, y, z = 0) => new THREE.Vector3(x, z, -y);

/** Welk veld het hoogte-pijltje aanpast, per type (lava ligt altijd op de grond). */
const HEIGHT_KEY = { hoop: 'z', coin: 'z', wall: 'h', finish: 'lift' };

/** Hoogte van de bovenkant van een onderdeel. */
function topOf(item) {
  if (item.type === 'hoop') return item.z + HOOP_RADIUS;
  if (item.type === 'coin') return item.z + 10;
  if (item.type === 'wall') return item.h;
  if (item.type === 'finish') return item.lift + 2 * item.z;
  return 4;
}

/** Hoogte van de onderkant van een zwevend onderdeel (0 = staat op de grond). */
function bottomOf(item) {
  if (item.type === 'hoop') return item.z - HOOP_RADIUS;
  if (item.type === 'coin') return item.z - 10;
  if (item.type === 'finish') return item.lift;
  return 0;
}

const lambert = (color, emissive = 0x000000) => new THREE.MeshLambertMaterial({ color, emissive });
const MATERIALS = {
  hoop: lambert(0x2f9e5b),
  coin: lambert(0xffc93c, 0x5a3c00),
  lava: lambert(0xee5a36, 0x6a1800),
  wall: lambert(0x8a96a8),
  finish: lambert(0x1d2733),
  flag: lambert(0x44c8f5),
  start: lambert(0x44c8f5),
  // Onzichtbaar maar wel aanraakbaar: maakt dunne ringen makkelijker te raken.
  hit: new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  }),
  shadow: new THREE.MeshBasicMaterial({ color: 0x1d2733, transparent: true, opacity: 0.15 }),
  stem: new THREE.LineBasicMaterial({ color: 0x6a7581 }),
  handle: new THREE.MeshBasicMaterial({ color: 0x0a7aa8, depthTest: false }),
};

function buildItem(item) {
  const group = new THREE.Group();
  group.position.copy(at(item.x, item.y));
  group.userData.item = item;
  const turned = new THREE.Group(); // draait mee met `rot`, de schaduw en de paal niet
  turned.rotation.y = THREE.MathUtils.degToRad(item.rot ?? 0);
  group.add(turned);
  const add = (geometry, material, y, parent = turned) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = y;
    parent.add(mesh);
    return mesh;
  };

  if (item.type === 'hoop') {
    add(new THREE.TorusGeometry(HOOP_RADIUS, 2.5, 12, 48), MATERIALS.hoop, item.z);
    add(new THREE.CircleGeometry(HOOP_RADIUS + 6, 24), MATERIALS.hit, item.z);
  } else if (item.type === 'coin') {
    add(new THREE.CylinderGeometry(10, 10, 3, 24), MATERIALS.coin, item.z).rotation.x = Math.PI / 2;
    add(new THREE.SphereGeometry(16, 8, 6), MATERIALS.hit, item.z);
  } else if (item.type === 'lava') {
    add(new THREE.BoxGeometry(item.w, 4, item.h), MATERIALS.lava, 2);
  } else if (item.type === 'wall') {
    add(new THREE.BoxGeometry(item.w, item.h, 6), MATERIALS.wall, item.h / 2);
    add(new THREE.BoxGeometry(item.w, item.h, 24), MATERIALS.hit, item.h / 2);
  } else if (item.type === 'finish') {
    const centre = item.lift + item.z;
    add(new THREE.TorusGeometry(item.z, 3, 12, 48), MATERIALS.finish, centre);
    add(new THREE.CircleGeometry(item.z + 6, 24), MATERIALS.hit, centre);
    // Vlaggetje bovenop, zodat je de finish meteen herkent.
    add(new THREE.CylinderGeometry(1, 1, 24, 6), MATERIALS.finish, centre + item.z + 12);
    add(new THREE.BoxGeometry(16, 10, 1), MATERIALS.flag, centre + item.z + 19).position.x = 8;
  }

  // Zwevende onderdelen: een paaltje en een schaduw op de grond tonen waar ze precies staan.
  const bottom = bottomOf(item);
  if (bottom > 0) {
    const stem = new THREE.BufferGeometry().setFromPoints([at(0, 0), at(0, 0, bottom)]);
    group.add(new THREE.Line(stem, MATERIALS.stem));
    const radius = item.type === 'coin' ? 10 : 6;
    add(new THREE.CircleGeometry(radius, 24), MATERIALS.shadow, 0.5, group).rotation.x =
      -Math.PI / 2;
  }
  return group;
}

function buildHandle() {
  const handle = new THREE.Group();
  const up = new THREE.Mesh(new THREE.ConeGeometry(6, 10, 16), MATERIALS.handle);
  const down = new THREE.Mesh(new THREE.ConeGeometry(6, 10, 16), MATERIALS.handle);
  up.position.y = 9;
  down.position.y = -9;
  down.rotation.x = Math.PI;
  const dot = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 8), MATERIALS.handle);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(16, 8, 6), MATERIALS.hit);
  handle.add(up, down, dot, hit);
  handle.traverse((part) => (part.renderOrder = 10)); // altijd zichtbaar, ook achter een muur
  handle.userData.handle = true;
  return handle;
}

function buildZone(scene) {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(WIDTH, DEPTH),
    new THREE.MeshLambertMaterial({ color: 0xf4f6f9 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.copy(at(WIDTH / 2, DEPTH / 2, -0.5));
  const grid = new THREE.GridHelper(WIDTH, WIDTH / 10, 0xcdd4db, 0xe3e7eb);
  grid.position.copy(at(WIDTH / 2, DEPTH / 2));
  // Doorzichtige doos: de vliegzone tot de maximale hoogte.
  const box = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(WIDTH, CEILING, DEPTH)),
    new THREE.LineBasicMaterial({ color: 0x9aa5b1, transparent: true, opacity: 0.5 }),
  );
  box.position.copy(at(WIDTH / 2, DEPTH / 2, CEILING / 2));

  // Startplek: blauw schijfje met een pijl naar +x.
  const start = new THREE.Group();
  start.position.copy(at(START.x, START.y));
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 2, 24), MATERIALS.start);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(5, 10, 12), MATERIALS.start);
  arrow.rotation.z = -Math.PI / 2;
  arrow.position.set(20, 1, 0);
  start.add(pad, arrow);
  scene.add(floor, grid, box, start);
}

/**
 * Zet de 3D-weergave op in `container`.
 * @param handlers onSelect(item|null), onDragStart(), onDrag(item, x, y), onHeight(item, key, value)
 */
export function createScene3d(container, { onSelect, onDragStart, onDrag, onHeight }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xfbfcfd);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a96a8, 2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2);
  sun.position.set(100, 300, 200);
  scene.add(sun);
  buildZone(scene);

  const camera = new THREE.PerspectiveCamera(50, 1, 1, 3000);
  // Van achter de startrand bekeken, zoals de kaart: x naar rechts, y van je weg.
  camera.position.set(WIDTH / 2, 300, 260);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.append(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(at(WIDTH / 2, DEPTH / 2, 30));
  controls.enableDamping = true;
  controls.minPolarAngle = 0.15; // nooit recht van boven: dan werkt het hoogte-pijltje niet
  controls.maxPolarAngle = Math.PI / 2 - 0.05; // niet onder de grond
  controls.minDistance = 100;
  controls.maxDistance = 900;

  const layer = new THREE.Group();
  const handle = buildHandle();
  scene.add(layer, handle);
  let selection = null; // kader rond het geselecteerde element
  let drag = null;

  const raycaster = new THREE.Raycaster();
  function aim(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    return raycaster.ray;
  }

  const onPlane = (clientX, clientY, plane) =>
    aim(clientX, clientY).intersectPlane(plane, new THREE.Vector3());

  /** Positie op de grond onder de vinger, in level-coördinaten. */
  function toLevel(clientX, clientY) {
    const point = onPlane(clientX, clientY, new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
    return point ? { x: point.x, y: -point.z } : { x: NaN, y: NaN };
  }

  const contains = ({ x, y }) => x >= -10 && y >= -10 && x <= WIDTH + 10 && y <= DEPTH + 10;

  function draw(items, selected, bad) {
    for (const old of [...layer.children]) {
      old.traverse((part) => part.geometry?.dispose());
      layer.remove(old);
    }
    selection = null;
    for (const item of items) {
      const group = buildItem(item);
      layer.add(group);
      const color = item === selected ? 0x0a7aa8 : bad.has(item) ? 0xe08600 : null;
      if (color !== null) {
        group.updateMatrixWorld(true);
        const box = new THREE.BoxHelper(group, color);
        layer.add(box);
      }
    }
    handle.visible = Boolean(selected && HEIGHT_KEY[selected.type]);
    if (handle.visible) handle.position.copy(at(selected.x, selected.y, topOf(selected) + 16));
    selection = selected;
  }

  /** Eerste element of pijltje onder de vinger. */
  function pick(clientX, clientY) {
    aim(clientX, clientY);
    const targets = handle.visible ? [handle, layer] : [layer];
    for (const hit of raycaster.intersectObjects(targets, true)) {
      let object = hit.object;
      while (object && !object.userData.item && !object.userData.handle) object = object.parent;
      if (object) return { hit, item: object.userData.item, handle: object.userData.handle };
    }
    return null;
  }

  const canvas = renderer.domElement;
  // In de capture-fase, zodat OrbitControls niet gaat draaien als je een element vastpakt.
  container.addEventListener(
    'pointerdown',
    (event) => {
      if (drag) return; // tweede vinger: laat OrbitControls zoomen
      const found = pick(event.clientX, event.clientY);
      drag = { id: event.pointerId, start: [event.clientX, event.clientY], moved: false };
      if (!found) return; // lege ruimte: draaien; bij een tik deselecteren (zie pointerup)
      controls.enabled = false;
      canvas.setPointerCapture(event.pointerId);
      if (found.handle) {
        const key = HEIGHT_KEY[selection.type];
        // Verticaal vlak door het element, naar de camera gericht.
        const normal = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
        const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(
          normal,
          at(selection.x, selection.y),
        );
        Object.assign(drag, {
          item: selection,
          key,
          plane,
          offset: selection[key] - found.hit.point.y,
        });
      } else {
        onSelect(found.item);
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -found.hit.point.y);
        Object.assign(drag, {
          item: found.item,
          plane,
          dx: found.item.x - found.hit.point.x,
          dy: found.item.y + found.hit.point.z,
        });
      }
    },
    { capture: true },
  );

  canvas.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.moved) {
      const [sx, sy] = drag.start;
      if (Math.hypot(event.clientX - sx, event.clientY - sy) < TAP) return;
      drag.moved = true;
      if (drag.item) onDragStart();
    }
    if (!drag.item) return;
    const point = onPlane(event.clientX, event.clientY, drag.plane);
    if (!point) return;
    if (drag.key) {
      const [, min, max, step] = TYPES[drag.item.type].fields[drag.key];
      const value = Math.round((point.y + drag.offset) / step) * step;
      onHeight(drag.item, drag.key, Math.min(max, Math.max(min, value)));
    } else {
      onDrag(drag.item, point.x + drag.dx, -point.z + drag.dy);
    }
  });

  for (const type of ['pointerup', 'pointercancel']) {
    canvas.addEventListener(type, (event) => {
      if (drag?.id !== event.pointerId) return;
      if (!drag.item && !drag.moved && type === 'pointerup') onSelect(null);
      drag = null;
      controls.enabled = true;
    });
  }

  new ResizeObserver(() => {
    const { clientWidth, clientHeight } = container;
    if (!clientWidth || !clientHeight) return;
    renderer.setSize(clientWidth, clientHeight);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
  }).observe(container);

  /** Enkel tekenen als de 3D-weergave zichtbaar is. */
  function setActive(active) {
    renderer.setAnimationLoop(
      active
        ? () => {
            controls.update();
            renderer.render(scene, camera);
          }
        : null,
    );
  }

  return { draw, toLevel, contains, setActive };
}
