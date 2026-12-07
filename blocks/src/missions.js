// Missies en voortgang (issue #11).
//
// Elke missie heeft een vast level volgens het contract (zie README > "Contract (JSON)").
// Afspraken voor de coördinaten in deze levels (afstemmen met Elian en Jarne):
//   - oorsprong (0,0,0) = startplek van de drone, alles in cm
//   - de drone kijkt bij de start naar +x: "vooruit" = +x, "links" = +y, "omhoog" = +z
//   - opstijgen brengt de drone naar 50 cm hoogte (zoals TAKEOFF_CM in server/config.py)
// Met die afspraken is de oplossing bij elke missie haalbaar binnen de zone en onder 150 cm.

import { clearPrograms } from './saved-programs.js';

/** Hoogte na opstijgen, in cm. */
export const TAKEOFF_HEIGHT_CM = 50;

/**
 * @typedef {object} Mission
 * @property {string} id
 * @property {string} title
 * @property {string} goal      Opdracht voor de leerling
 * @property {string} hint      Tip als het niet lukt
 * @property {string} learns    Wat de leerling leert
 * @property {string[]} categories  Toegelaten toolbox-categorieën (zie CATEGORIES)
 * @property {{finish: boolean, hoops: 'all' | 'none', coins: 'all' | 'none'}} check
 *           Wanneer de missie gelukt is (de wereld controleert dit, issue #18)
 * @property {{maxBlocks?: number, needsLoop?: boolean}} stars  Voor ster 2 en 3 (issue #12)
 * @property {object} level  Level volgens het contract
 */

/** @type {readonly Mission[]} */
export const MISSIONS = Object.freeze([
  {
    id: 'eerste-vlucht',
    title: 'Eerste vlucht',
    goal: 'Laat de drone opstijgen en weer landen.',
    hint: 'Hang "opstijgen" en daarna "landen" onder het Start-blok.',
    learns: 'Volgorde',
    categories: ['start', 'flight'],
    check: { finish: false, hoops: 'none', coins: 'none' }, // geen finish: je landt gewoon waar je opsteeg
    stars: { maxBlocks: 2 },
    level: {
      zone: [300, 300],
      items: [],
    },
  },
  {
    id: 'naar-de-finish',
    title: 'Naar de finish',
    goal: 'Vlieg naar de finish en land erop.',
    hint: 'De finish staat 150 cm voor je. Gebruik "vlieg vooruit".',
    learns: 'Afstand en richting',
    categories: ['start', 'flight', 'move'],
    check: { finish: true, hoops: 'none', coins: 'none' },
    stars: { maxBlocks: 3 },
    level: {
      zone: [300, 300],
      items: [{ type: 'finish', x: 150, y: 0, z: 0 }],
    },
  },
  {
    id: 'door-de-hoepel',
    title: 'Door de hoepel',
    goal: 'Vlieg door de hoepel en daarna naar de finish.',
    hint: 'De hoepel hangt hoger dan de drone na het opstijgen. Vlieg eerst omhoog!',
    learns: 'Hoogte (3D)',
    categories: ['start', 'flight', 'move'],
    check: { finish: true, hoops: 'all', coins: 'none' },
    stars: { maxBlocks: 6 },
    level: {
      zone: [300, 300],
      items: [
        { type: 'hoop', x: 100, y: 0, z: 100, rot: 0 },
        { type: 'finish', x: 200, y: 0, z: 0 },
      ],
    },
  },
  {
    id: 'vierkant',
    title: 'Munten in een vierkant',
    goal: 'Verzamel de 3 munten en land terug op je startplek.',
    hint: 'Vlieg vooruit en draai 90 graden naar links. Doe dat 4 keer.',
    learns: 'Draaien',
    categories: ['start', 'flight', 'move', 'turn'],
    check: { finish: true, hoops: 'none', coins: 'all' },
    stars: { maxBlocks: 10 },
    level: {
      zone: [300, 300],
      items: [
        { type: 'coin', x: 100, y: 0, z: 50 },
        { type: 'coin', x: 100, y: 100, z: 50 },
        { type: 'coin', x: 0, y: 100, z: 50 },
        { type: 'finish', x: 0, y: 0, z: 0 },
      ],
    },
  },
  {
    id: 'slimme-lus',
    title: 'De slimme lus',
    goal: 'Vlieg hetzelfde vierkant, maar met maximaal 5 blokjes.',
    hint: 'Gebruik "herhaal 4 keer" met "vooruit" en "draai" erin.',
    learns: 'Lussen',
    categories: ['start', 'flight', 'move', 'turn', 'repeat'],
    check: { finish: true, hoops: 'none', coins: 'all' },
    stars: { maxBlocks: 5, needsLoop: true },
    level: {
      zone: [300, 300],
      items: [
        { type: 'coin', x: 100, y: 0, z: 50 },
        { type: 'coin', x: 100, y: 100, z: 50 },
        { type: 'coin', x: 0, y: 100, z: 50 },
        { type: 'finish', x: 0, y: 0, z: 0 },
      ],
    },
  },
  {
    id: 'zigzag',
    title: 'Zigzag',
    goal: 'Pak de 3 munten en land op de finish, zonder te draaien.',
    hint: 'Je kan ook opzij vliegen: gebruik "links" en "rechts" in het vlieg-blok.',
    learns: 'Opzij vliegen',
    categories: ['start', 'flight', 'move'],
    check: { finish: true, hoops: 'none', coins: 'all' },
    stars: { maxBlocks: 6 },
    level: {
      zone: [300, 300],
      items: [
        { type: 'coin', x: 100, y: 0, z: 50 },
        { type: 'coin', x: 100, y: 100, z: 50 },
        { type: 'coin', x: 200, y: 100, z: 50 },
        { type: 'finish', x: 200, y: 0, z: 0 },
      ],
    },
  },
  {
    id: 'hoepel-en-munt',
    title: 'Munt en hoepel',
    goal: 'Pak eerst de munt, vlieg dan door de hoepel en land op de finish.',
    hint: 'De munt hangt laag, de hoepel hoog. Vlieg omhoog nadat je de munt hebt.',
    learns: 'Plannen in 3D',
    categories: ['start', 'flight', 'move'],
    check: { finish: true, hoops: 'all', coins: 'all' },
    stars: { maxBlocks: 5 },
    level: {
      zone: [300, 300],
      items: [
        { type: 'coin', x: 100, y: 0, z: 50 },
        { type: 'hoop', x: 100, y: 100, z: 100, rot: 90 },
        { type: 'finish', x: 100, y: 200, z: 0 },
      ],
    },
  },
  {
    id: 'de-trap',
    title: 'De trap',
    goal: 'Vlieg als een trap omhoog langs de 3 munten en land daarna.',
    hint: 'Herhaal 3 keer: vooruit 50 cm en omhoog 25 cm.',
    learns: 'Lussen in 3D',
    categories: ['start', 'flight', 'move', 'repeat'],
    check: { finish: true, hoops: 'none', coins: 'all' },
    stars: { maxBlocks: 5, needsLoop: true },
    level: {
      zone: [300, 300],
      items: [
        { type: 'coin', x: 50, y: 0, z: 75 },
        { type: 'coin', x: 100, y: 0, z: 100 },
        { type: 'coin', x: 150, y: 0, z: 125 },
        { type: 'finish', x: 150, y: 0, z: 0 },
      ],
    },
  },
  {
    id: 'driehoek',
    title: 'De driehoek',
    goal: 'Vlieg een driehoek langs de 2 munten en land terug op je startplek.',
    hint: 'Een driehoek heeft 3 hoeken. Herhaal 3 keer: vooruit 150 cm en draai 120 graden.',
    learns: 'Hoeken',
    categories: ['start', 'flight', 'move', 'turn', 'repeat'],
    check: { finish: true, hoops: 'none', coins: 'all' },
    stars: { maxBlocks: 5, needsLoop: true },
    level: {
      zone: [300, 300],
      items: [
        { type: 'coin', x: 150, y: 0, z: 50 },
        { type: 'coin', x: 75, y: 130, z: 50 },
        { type: 'finish', x: 0, y: 0, z: 0 },
      ],
    },
  },
]);

/** Zoekt een missie op id. */
export const getMission = (id) => MISSIONS.find((mission) => mission.id === id);

// ---------- Voortgang (per browser, in localStorage) ----------

const STORAGE_KEY = 'drone-academy:progress';

/** @returns {Record<string, number>} sterren per missie-id (0 = nog niet gehaald) */
export function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
  } catch {
    return {};
  }
}

function saveProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Geen opslag beschikbaar (bv. privévenster): voortgang blijft enkel in het geheugen.
  }
}

/** Slaat een gehaalde missie op. Houdt het beste aantal sterren bij (1 tot 3). */
export function completeMission(id, stars = 1) {
  const progress = loadProgress();
  progress[id] = Math.max(progress[id] ?? 0, Math.min(3, Math.max(1, stars)));
  saveProgress(progress);
  return progress;
}

/** Wist alle voortgang en bewaarde programma's (handig voor de demo). */
export function resetProgress() {
  saveProgress({});
  clearPrograms();
  return {};
}

/** Een missie is open als ze de eerste is of als de vorige gehaald is. */
export function isUnlocked(id, progress = loadProgress()) {
  const index = MISSIONS.findIndex((mission) => mission.id === id);
  return index === 0 || (index > 0 && (progress[MISSIONS[index - 1].id] ?? 0) > 0);
}
