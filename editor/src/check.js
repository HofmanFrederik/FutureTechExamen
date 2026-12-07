// Haalbaarheidscheck: kan dit level gevlogen worden?
// Geometrische controle in de editor; ze vervangt de vliegzone-check op de server niet.
import { LIMITS } from '@drone-academy/shared';
import { HOOP_RADIUS, NAMES } from './level.js';

const STEP = 10; // rastergrootte voor het zoeken naar een route
const MARGIN = 10; // vrije ruimte rond de drone
const LAVA_TOP = 30; // tot deze hoogte raak je lava
const MIN_Z = 20; // laagste vlieghoogte
const HOOP_APPROACH = 20; // vrije ruimte voor en achter een hoepel

const rad = (deg) => (deg * Math.PI) / 180;

/** Zet een punt om naar het assenstelsel van een (gedraaide) muur. */
function toWallFrame(wall, x, y) {
  const cos = Math.cos(rad(wall.rot));
  const sin = Math.sin(rad(wall.rot));
  const dx = x - wall.x;
  const dy = y - wall.y;
  return [dx * cos + dy * sin, -dx * sin + dy * cos];
}

function hitsItem(item, x, y, z) {
  if (item.type === 'lava') {
    return (
      z <= LAVA_TOP &&
      Math.abs(x - item.x) <= item.w / 2 + MARGIN &&
      Math.abs(y - item.y) <= item.h / 2 + MARGIN
    );
  }
  if (item.type === 'wall') {
    const [along, across] = toWallFrame(item, x, y);
    return (
      Math.abs(along) <= item.w / 2 + MARGIN &&
      Math.abs(across) <= MARGIN &&
      Math.abs(z - item.z) <= item.h / 2 + MARGIN
    );
  }
  return false;
}

/** Zoekt vanaf de startplek alle rasterpunten die de drone kan bereiken. */
function reachableCells({ zone: [width, depth], items }) {
  const size = [width / STEP + 1, depth / STEP + 1, (LIMITS.maxHeightCm - MIN_Z) / STEP + 1].map(
    Math.floor,
  );
  const obstacles = items.filter((item) => item.type === 'lava' || item.type === 'wall');
  const free = ([i, j, k]) =>
    i >= 0 &&
    j >= 0 &&
    k >= 0 &&
    i < size[0] &&
    j < size[1] &&
    k < size[2] &&
    !obstacles.some((item) => hitsItem(item, i * STEP, j * STEP, MIN_Z + k * STEP));

  const seen = new Set();
  const queue = [];
  const visit = (cell) => {
    const key = cell.join();
    if (seen.has(key) || !free(cell)) return;
    seen.add(key);
    queue.push(cell);
  };

  // De drone stijgt recht omhoog vanaf (0,0).
  const start = [0, 0, (LAVA_TOP + STEP - MIN_Z) / STEP];
  visit(start);
  for (let n = 0; n < queue.length; n++) {
    const [i, j, k] = queue[n];
    visit([i + 1, j, k]);
    visit([i - 1, j, k]);
    visit([i, j + 1, k]);
    visit([i, j - 1, k]);
    visit([i, j, k + 1]);
    visit([i, j, k - 1]);
  }

  /** Is het punt (x, y, z) bereikbaar? */
  return (x, y, z) =>
    seen.has([Math.round(x / STEP), Math.round(y / STEP), Math.round((z - MIN_Z) / STEP)].join()) &&
    !obstacles.some((item) => hitsItem(item, x, y, z));
}

/** Hoekpunten van het grondvlak van een element. */
function footprint(item) {
  if (item.type === 'lava') {
    return [-1, 1].flatMap((a) =>
      [-1, 1].map((b) => [item.x + (a * item.w) / 2, item.y + (b * item.h) / 2]),
    );
  }
  if (item.type === 'wall') {
    const dx = (Math.cos(rad(item.rot)) * item.w) / 2;
    const dy = (Math.sin(rad(item.rot)) * item.w) / 2;
    return [
      [item.x - dx, item.y - dy],
      [item.x + dx, item.y + dy],
    ];
  }
  return [[item.x, item.y]];
}

/** Onderkant en bovenkant van een element. */
function heightRange(item) {
  if (item.type === 'lava') return [0, 0];
  if (item.type === 'wall') return [item.z - item.h / 2, item.z + item.h / 2];
  if (item.type === 'hoop') return [item.z - HOOP_RADIUS, item.z + HOOP_RADIUS];
  return [item.z, item.z];
}

/** Punten die de drone moet kunnen bereiken om dit element te halen. */
function targets(item) {
  if (item.type === 'coin' || item.type === 'finish') return [[item.x, item.y, item.z]];
  if (item.type === 'hoop') {
    // Voor én achter de hoepel, anders kan je er niet door.
    const nx = -Math.sin(rad(item.rot)) * HOOP_APPROACH;
    const ny = Math.cos(rad(item.rot)) * HOOP_APPROACH;
    return [-1, 0, 1].map((s) => [item.x + s * nx, item.y + s * ny, item.z]);
  }
  return [];
}

/**
 * @returns {{ text: string, index?: number }[]} problemen (leeg = level is haalbaar).
 * `index` wijst naar het element in level.items.
 */
export function checkLevel(level) {
  const {
    zone: [width, depth],
    items,
  } = level;
  const problems = [];

  if (!items.some((item) => item.type === 'finish')) {
    problems.push({ text: 'Zet nog een finish in het level.' });
  }
  if (items.some((item) => hitsItem(item, 0, 0, MIN_Z))) {
    problems.push({ text: 'De startplek moet vrij zijn van lava en muren.' });
  }

  const reachable = reachableCells(level);
  const eps = 0.5; // afronding bij gedraaide muren
  items.forEach((item, index) => {
    const name = NAMES[item.type];
    const outside = footprint(item).some(
      ([x, y]) => x < -eps || y < -eps || x > width + eps || y > depth + eps,
    );
    const [bottom, top] = heightRange(item);

    if (outside) {
      problems.push({ text: `${name} steekt buiten de vliegzone.`, index });
    } else if (bottom < 0) {
      problems.push({ text: `${name} zit onder de grond.`, index });
    } else if (top > LIMITS.maxHeightCm) {
      problems.push({ text: `${name} komt boven ${LIMITS.maxHeightCm} cm.`, index });
    } else if (!targets(item).every((point) => reachable(...point))) {
      problems.push({ text: `${name} is niet bereikbaar voor de drone.`, index });
    }
  });

  return problems;
}
