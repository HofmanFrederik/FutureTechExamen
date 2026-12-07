// Haalbaarheidscheck: kan dit level gevlogen worden?
// Geometrische controle in de editor; ze vervangt de vliegzone-check op de server niet.
import { LIMITS } from '@drone-academy/shared';
import { droneCount, halfSize, MAX_DRONES, START, TYPES, ZONE } from './level.js';

const STEP = 10; // rastergrootte voor het zoeken naar een route
const MARGIN = 10; // vrije ruimte rond de drone
const LAVA_TOP = 30; // tot deze hoogte raak je lava
const WALL_LIFT = 5; // world/ zet muren 5 cm boven de grond
const MIN_Z = 20; // laagste vlieghoogte
const TAKEOFF_Z = 50;
const APPROACH = 20; // vrije ruimte voor en achter een hoepel

function hits(item, x, y, z) {
  const [hx, hy] = halfSize(item);
  if (item.type === 'lava') {
    return (
      z <= LAVA_TOP && Math.abs(x - item.x) <= hx + MARGIN && Math.abs(y - item.y) <= hy + MARGIN
    );
  }
  if (item.type === 'wall') {
    // In de richting van de muur (along) en loodrecht erop (across).
    const rad = (item.rot * Math.PI) / 180;
    const along = (x - item.x) * Math.cos(rad) + (y - item.y) * Math.sin(rad);
    const across = -(x - item.x) * Math.sin(rad) + (y - item.y) * Math.cos(rad);
    return (
      z <= item.h + WALL_LIFT + MARGIN &&
      Math.abs(along) <= hx + MARGIN &&
      Math.abs(across) <= MARGIN
    );
  }
  return false;
}

/** Zoekt vanaf de startplek alle rasterpunten die de drone kan bereiken. */
function reachableFrom(obstacles, start) {
  const nx = ZONE[0] / STEP + 1;
  const ny = ZONE[1] / STEP + 1;
  const nz = (LIMITS.maxHeightCm - MIN_Z) / STEP + 1;
  const index = (i, j, k) => i + nx * (j + ny * k);
  const seen = new Uint8Array(nx * ny * nz);
  const queue = [];

  const visit = (i, j, k) => {
    if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz || seen[index(i, j, k)]) return;
    if (obstacles.some((item) => hits(item, i * STEP, j * STEP, MIN_Z + k * STEP))) return;
    seen[index(i, j, k)] = 1;
    queue.push([i, j, k]);
  };

  visit(Math.round(start.x / STEP), Math.round(start.y / STEP), (TAKEOFF_Z - MIN_Z) / STEP);
  for (let n = 0; n < queue.length; n++) {
    const [i, j, k] = queue[n];
    visit(i + 1, j, k);
    visit(i - 1, j, k);
    visit(i, j + 1, k);
    visit(i, j - 1, k);
    visit(i, j, k + 1);
    visit(i, j, k - 1);
  }

  /** Is het punt (x, y, z) bereikbaar? */
  return ([x, y, z]) => {
    const i = Math.round(x / STEP);
    const j = Math.round(y / STEP);
    const k = Math.round((z - MIN_Z) / STEP);
    if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return false;
    return seen[index(i, j, k)] === 1 && !obstacles.some((item) => hits(item, x, y, z));
  };
}

/** Punten die de drone moet kunnen bereiken om dit element te halen. */
function targets(item) {
  if (item.type === 'coin') return [[item.x, item.y, item.z]];
  // Op de finish moet je kunnen landen: laag boven het midden mag niets in de weg zitten.
  if (item.type === 'finish') return [[item.x, item.y, MIN_Z]];
  if (item.type === 'hoop') {
    // Voor, in en achter de opening, in de vliegrichting.
    const rad = (item.rot * Math.PI) / 180;
    return [-1, 0, 1].map((s) => [
      item.x - s * Math.sin(rad) * APPROACH,
      item.y + s * Math.cos(rad) * APPROACH,
      item.z,
    ]);
  }
  return [];
}

/**
 * @returns {{ text: string, item?: object }[]} problemen (leeg = level is haalbaar).
 */
export function checkLevel(items) {
  const problems = [];

  if (!items.some((item) => item.type === 'finish')) {
    problems.push({ text: 'Zet nog een finish in het level.' });
  }

  const start = items.find((item) => item.type === 'charger') ?? START;
  const obstacles = items.filter((item) => item.type === 'lava' || item.type === 'wall');
  const onStart = obstacles.find((item) => hits(item, start.x, start.y, MIN_Z));
  if (onStart) {
    problems.push({
      text: 'Maak de startplek vrij: de drone moet kunnen opstijgen.',
      item: onStart,
    });
  }

  const drones = droneCount(items);
  if (drones > MAX_DRONES) {
    problems.push({
      text: `Te veel drones nodig (${drones} van ${MAX_DRONES}). Maak lava of muren kleiner.`,
    });
  }

  // Bij een bezette startplek is niets bereikbaar: toon dan alleen die ene melding.
  if (onStart) return problems;

  const reachable = reachableFrom(obstacles, start);
  for (const item of items) {
    if (!targets(item).every(reachable)) {
      problems.push({
        text: `${TYPES[item.type].name}: de drone kan er niet bij. Verschuif of maak plaats.`,
        item,
      });
    }
  }

  return problems;
}
