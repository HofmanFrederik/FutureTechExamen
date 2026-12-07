// Het level in de editor: elementen, standaardwaarden en grenzen. Alles in cm.
//
// Afspraken die niet in het contract-voorbeeld staan (afstemmen met world/):
//  - x, y = middelpunt van het element, z = hoogte van het middelpunt
//  - rot in graden, 0 = element loopt langs de x-as, positief = tegen de klok in (van boven)
//  - lava: w = breedte (x), h = diepte (y)
//  - muur: w = lengte, h = hoogte van de muur zelf
import { LIMITS } from '@drone-academy/shared';

export const HOOP_RADIUS = 30;
const MAX_Z = LIMITS.maxHeightCm;

/** Instelbare eigenschappen per type: [label, min, max]. */
export const FIELDS = {
  hoop: {
    z: ['Hoogte', HOOP_RADIUS, MAX_Z - HOOP_RADIUS],
    rot: ['Draaiing (°)', 0, 180],
  },
  coin: { z: ['Hoogte', 20, MAX_Z] },
  lava: { w: ['Breedte', 20, 200], h: ['Diepte', 20, 200] },
  wall: {
    w: ['Lengte', 20, 300],
    h: ['Hoogte muur', 20, MAX_Z],
    z: ['Hoogte midden', 10, MAX_Z],
    rot: ['Draaiing (°)', 0, 180],
  },
  finish: { z: ['Hoogte', 20, MAX_Z] },
};

export const NAMES = {
  hoop: 'Hoepel',
  coin: 'Munt',
  lava: 'Lava',
  wall: 'Muur',
  finish: 'Finish',
};

const DEFAULTS = {
  hoop: { z: 80, rot: 0 },
  coin: { z: 60 },
  lava: { w: 50, h: 50 },
  wall: { w: 100, h: 80, z: 40, rot: 0 },
  finish: { z: 50 },
};

export const newItem = (type, x, y) => ({ type, x, y, ...DEFAULTS[type] });

export const emptyLevel = () => ({ zone: [...LIMITS.defaultZoneCm], items: [] });

/** Leest een bewaard level; ongeldige elementen vallen weg. */
export function parseLevel(text) {
  const level = emptyLevel();
  try {
    for (const item of JSON.parse(text).items) {
      if (!Object.hasOwn(DEFAULTS, item.type)) continue;
      const clean = newItem(item.type, item.x, item.y);
      for (const key of Object.keys(DEFAULTS[item.type])) clean[key] = item[key];
      if (Object.values(clean).slice(1).every(Number.isFinite)) level.items.push(clean);
    }
  } catch {
    // Niets of onleesbaar bewaard: begin met een leeg level.
  }
  return level;
}
