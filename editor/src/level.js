// Het level in de editor: elementen, grenzen, voorbeelden en omzetten naar het contract. Alles in cm.
//
// In de editor is x, y altijd het MIDDEN van een element (makkelijk slepen).
// toContract() zet dat om naar wat world/ verwacht. Wijzigt world/, pas dan alleen die functie aan.
import { LIMITS, STAR_RULES } from '@drone-academy/shared';

export const ZONE = LIMITS.defaultZoneCm;
export const START = { x: 20, y: 20 }; // standaard startplek, gelijk aan DEFAULT_START in world/
export const SNAP = 10;
export const HOOP_RADIUS = 30;
export const MAX_DRONES = 998; // 1000, min de speler-drone en de echte drone (gelijk aan "free" in world/)

/** Per type: naam, uitleg, beginwaarden en instelbare velden [label, min, max, stap]. */
export const TYPES = {
  hoop: {
    name: 'Hoepel',
    rule: 'Vlieg er dwars doorheen.',
    defaults: { z: 80, rot: 0 },
    fields: { z: ['Hoogte', HOOP_RADIUS, LIMITS.maxHeightCm - HOOP_RADIUS, 5] },
  },
  coin: {
    name: 'Munt',
    rule: 'Raak hem aan voor punten.',
    defaults: { z: 60 },
    fields: { z: ['Hoogte', 20, LIMITS.maxHeightCm, 5] },
  },
  lava: {
    name: 'Lava',
    rule: 'Niet laag overvliegen!',
    defaults: { w: 60, h: 60 },
    fields: { w: ['Breedte', 20, 200, 10], h: ['Diepte', 20, 200, 10] },
  },
  wall: {
    name: 'Muur',
    rule: 'Vlieg eroverheen of eromheen.',
    defaults: { w: 100, h: 80, rot: 0 },
    fields: { w: ['Lengte', 20, 300, 10], h: ['Hoogte', 20, 140, 10] },
  },
  // Startplek (laadstation) van de drone: altijd precies één, verschuifbaar maar niet te verwijderen.
  charger: {
    name: 'Start',
    rule: 'Hier stijgt de drone op. Zet de echte drone op dezelfde plek!',
    defaults: {},
    fields: {},
  },
  finish: {
    name: 'Finish',
    rule: 'Vlieg door de ring om te winnen.',
    // z = straal van de ring; lift = hoogte van de onderkant van de ring boven de grond.
    defaults: { z: 40, rot: 0, lift: 0 },
    fields: { z: ['Grootte', 20, 70, 5], lift: ['Hoogte', 0, 110, 10] },
  },
};

/** Halve breedte en diepte van het grondvlak, voor het element gedraaid wordt. */
export function halfSize(item) {
  if (item.type === 'lava') return [item.w / 2, item.h / 2];
  if (item.type === 'wall') return [item.w / 2, 0];
  if (item.type === 'finish') return [item.z, 0];
  if (item.type === 'charger') return [20, 20]; // plaats voor de drone, niet tegen de rand
  return [0, 0];
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const snap = (value) => Math.round(value / SNAP) * SNAP;

/** Schuift een element op het raster en volledig binnen de vliegzone. */
export function fitInZone(item) {
  let [hx, hy] = halfSize(item);
  if (item.type === 'finish') {
    // De bovenkant van de ring blijft onder de maximale vlieghoogte.
    item.lift = clamp(item.lift, 0, LIMITS.maxHeightCm - 2 * item.z);
  }
  if (item.type === 'finish' || item.type === 'wall') {
    // Een gedraaide ring of muur neemt schuin plaats in.
    const rad = (item.rot * Math.PI) / 180;
    [hx, hy] = [Math.abs(Math.cos(rad)) * hx, Math.abs(Math.sin(rad)) * hx];
  }
  item.x = clamp(snap(item.x), Math.min(hx, ZONE[0] / 2), Math.max(ZONE[0] - hx, ZONE[0] / 2));
  item.y = clamp(snap(item.y), Math.min(hy, ZONE[1] / 2), Math.max(ZONE[1] - hy, ZONE[1] / 2));
  return item;
}

export const newItem = (type, x, y, values = {}) =>
  fitInZone({ type, x, y, ...TYPES[type].defaults, ...values });

/** Zorgt dat er precies één startplek is, vooraan in de lijst. */
export function withStart(items) {
  const start =
    items.find((item) => item.type === 'charger') ?? newItem('charger', START.x, START.y);
  return [start, ...items.filter((item) => item.type !== 'charger')];
}

/** Leest bewaarde elementen; ongeldige vallen weg, waarden blijven binnen de grenzen. */
export function parseItems(text) {
  const items = [];
  try {
    for (const raw of JSON.parse(text)) {
      if (!Object.hasOwn(TYPES, raw?.type)) continue;
      const { defaults, fields } = TYPES[raw.type];
      const values = {};
      for (const key of Object.keys(defaults)) {
        const value = Number.isFinite(raw[key]) ? raw[key] : defaults[key];
        values[key] = fields[key] ? clamp(value, fields[key][1], fields[key][2]) : value;
      }
      if (Number.isFinite(raw.x) && Number.isFinite(raw.y)) {
        items.push(newItem(raw.type, raw.x, raw.y, values));
      }
    }
  } catch {
    // Niets of onleesbaar bewaard: begin met een leeg level.
  }
  return withStart(items);
}

/** Keuzes voor ster 2 en 3 (ster 1 = door de finish). Sleutels = STAR_RULES uit het contract. */
export const STAR_OPTIONS = {
  hoops: 'Door alle hoepels',
  coins: 'Alle munten',
  blocks: 'Met maximaal ... blokjes',
  loop: 'Met een herhaal-blok',
};
export const MAX_BLOCKS = [2, 30]; // grenzen voor de regel "blocks"
export const NAME_LENGTH = 30;
export const INFO_LENGTH = 160;
export const HINT_LENGTH = 120;

/** Naam, uitleg, tip en sterregels van een nieuw level. */
export const newInfo = () => ({
  name: '',
  info: '',
  hint: '',
  stars: [
    { rule: 'hoops', max: 8 },
    { rule: 'coins', max: 8 },
  ],
});

/** Leest bewaarde naam, uitleg en sterren; ongeldige waarden worden de standaard. */
export function parseInfo(text) {
  const info = newInfo();
  try {
    const raw = JSON.parse(text) ?? {};
    if (typeof raw.name === 'string') info.name = raw.name.slice(0, NAME_LENGTH);
    if (typeof raw.info === 'string') info.info = raw.info.slice(0, INFO_LENGTH);
    if (typeof raw.hint === 'string') info.hint = raw.hint.slice(0, HINT_LENGTH);
    info.stars = info.stars.map((fallback, i) => {
      const star = raw.stars?.[i];
      if (!STAR_RULES.includes(star?.rule)) return fallback;
      const max = Number.isFinite(star.max) ? clamp(star.max, ...MAX_BLOCKS) : fallback.max;
      return { rule: star.rule, max };
    });
  } catch {
    // Niets of onleesbaar bewaard: standaardwaarden.
  }
  return info;
}

/** Zet de elementen (en naam, uitleg, sterren) om naar het level dat world/ tekent en simuleert. */
export function toContract(items, info = newInfo()) {
  const name = info.name.trim();
  const text = info.info.trim();
  const hint = info.hint?.trim();
  return {
    ...(name && { name }),
    ...(text && { info: text }),
    ...(hint && { hint }),
    stars: info.stars.map(({ rule, max }) => (rule === 'blocks' ? { rule, max } : { rule })),
    zone: [...ZONE],
    items: items.map((item) => {
      const { type, x, y, z, w, h, rot } = item;
      // lava: x, y = hoek linksonder; muur: x, y = linkeruiteinde, rot = richting van de muur;
      // hoepel en finish: rot = vliegrichting.
      if (type === 'lava') return { type, x: x - w / 2, y: y - h / 2, w, h };
      if (type === 'wall') {
        const rad = (rot * Math.PI) / 180;
        const end = { x: x - (Math.cos(rad) * w) / 2, y: y - (Math.sin(rad) * w) / 2 };
        return { type, ...end, w, h, rot };
      }
      if (type === 'hoop') return { type, x, y, z, rot: (rot + 90) % 360 };
      if (type === 'finish') return { type, x, y, z, rot: (rot + 90) % 360, lift: item.lift };
      if (type === 'charger') return { type, x, y };
      return { type, x, y, z };
    }),
  };
}

/** Aantal virtuele drones dat world/ nodig heeft om het level te tekenen. */
export function droneCount(items) {
  const row = (length) => Math.floor(length / 10) + 1;
  const count = {
    hoop: () => 40,
    coin: () => 1,
    charger: () => 0,
    finish: (item) => Math.floor((2 * Math.PI * item.z) / 14), // ring, 14 cm tussen drones
    lava: (item) => row(item.w) * row(item.h),
    wall: (item) => row(item.w) * row(item.h),
  };
  return items.reduce((sum, item) => sum + count[item.type](item), 0);
}

export const EXAMPLES = [
  {
    name: 'Eerste vlucht',
    text: 'Vooruit, draaien en naar de finish.',
    items: [
      newItem('hoop', 130, 20, { z: 50, rot: 90 }),
      newItem('coin', 220, 120, { z: 50 }),
      newItem('finish', 220, 230),
    ],
  },
  {
    name: 'Over de muur',
    text: 'Stijg hoog genoeg om eroverheen te raken.',
    items: [
      newItem('wall', 110, 140, { w: 220, h: 70 }),
      newItem('coin', 60, 140, { z: 120 }),
      newItem('finish', 80, 250),
    ],
  },
  {
    name: 'Lavaveld',
    text: 'Blijf hoog boven de lava en pak de munten.',
    items: [
      newItem('lava', 150, 140, { w: 140, h: 120 }),
      newItem('coin', 100, 110, { z: 60 }),
      newItem('coin', 190, 170, { z: 80 }),
      newItem('hoop', 220, 220, { z: 70 }),
      newItem('finish', 220, 270),
    ],
  },
];
