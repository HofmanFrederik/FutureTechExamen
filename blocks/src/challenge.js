// De "Uitdaging": een level uit de level creator als speelbare opdracht.
//
// Anders dan een missie staat dit level al in zonecoördinaten (zoals de editor het verstuurt)
// en win je door de finishboog te vliegen, niet door erop te landen.
import { CATEGORIES } from './definitions.js';

const count = (level, type) => level.items.filter((item) => item.type === type).length;

/** Korte code per level: een nieuw level start met een leeg programma en 0 sterren. */
function levelCode(level) {
  let hash = 0;
  for (const char of JSON.stringify(level)) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return (hash >>> 0).toString(36);
}

/** Opdracht in kindertaal, alleen over wat echt in het level staat. */
function goal(level) {
  const extra = [];
  if (count(level, 'hoop')) extra.push('door alle hoepels');
  if (count(level, 'coin')) extra.push('langs alle munten');
  const via = extra.length ? ` Ga ook ${extra.join(' en ')} voor 3 sterren.` : '';
  return `Vlieg door de finishboog.${via}`;
}

/**
 * @param {object} level  Level volgens het contract, zoals het van de editor komt.
 * @returns {import('./missions.js').Mission & { challenge: true }}
 */
export function createChallenge(level) {
  return {
    id: `uitdaging-${levelCode(level)}`,
    challenge: true,
    title: 'Uitdaging',
    goal: goal(level),
    hint: 'Test je vlucht en kijk in de 3D-wereld waar het misloopt.',
    learns: 'Nieuw level',
    categories: Object.keys(CATEGORIES),
    check: { finish: true, hoops: 'all', coins: 'all' },
    stars: {},
    level,
  };
}

/**
 * De 3 sterren van een uitdaging. Pure functie.
 * @param {{ level: object }} challenge
 * @param {{ result: string, hoops: number, coins: number }} outcome  Uit de simulatie van world/.
 */
export function scoreChallenge({ level }, outcome) {
  const success = outcome.result === 'finish';
  const part = (type, label, none) => {
    const total = count(level, type);
    if (!total) return { label: none, met: true };
    return {
      label: `${label} (${outcome[`${type}s`]}/${total})`,
      met: outcome[`${type}s`] >= total,
    };
  };
  const criteria = [
    { label: 'Finish gehaald', met: success },
    part('hoop', 'Door alle hoepels', 'Geen hoepels in dit level'),
    part('coin', 'Alle munten', 'Geen munten in dit level'),
  ];
  const stars = success ? criteria.filter((criterion) => criterion.met).length : 0;
  return { stars, success, criteria };
}
