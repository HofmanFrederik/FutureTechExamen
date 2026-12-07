// De "Uitdaging": een level uit de level creator als speelbare opdracht.
//
// Anders dan een missie staat dit level al in zonecoördinaten (zoals de editor het verstuurt)
// en win je door de finishboog te vliegen, niet door erop te landen.
import { STAR_RULES } from '@drone-academy/shared';
import { CATEGORIES } from './definitions.js';

const count = (level, type) => level.items.filter((item) => item.type === type).length;

/** Korte code per level: een nieuw level start met een leeg programma en 0 sterren. */
function levelCode(level) {
  let hash = 0;
  for (const char of JSON.stringify(level)) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return (hash >>> 0).toString(36);
}

// Ster 2 en 3 zonder eigen keuze in de editor: alle hoepels en alle munten.
const DEFAULT_STARS = [{ rule: 'hoops' }, { rule: 'coins' }];

/** Kies 2 regels uit het level (`stars`); onbekende regels vallen terug op de standaard. */
function starRules(level) {
  return DEFAULT_STARS.map((fallback, i) => {
    const rule = level.stars?.[i];
    const valid =
      STAR_RULES.includes(rule?.rule) && (rule.rule !== 'blocks' || Number.isFinite(rule.max));
    return valid ? rule : fallback;
  });
}

/** Tekst van een sterregel, zonder tussenstand. */
function ruleText({ rule, max }) {
  if (rule === 'hoops') return 'Door alle hoepels';
  if (rule === 'coins') return 'Langs alle munten';
  if (rule === 'blocks') return `Met maximaal ${max} blokjes`;
  return 'Met een herhaal-blok';
}

/** De 3 sterren van een uitdaging, om vóór het spelen te tonen. */
export const challengeStarGoals = (level) => [
  'Door de finishboog vliegen',
  ...starRules(level).map(ruleText),
];

/** Opdracht in kindertaal: de uitleg van de maker, anders de standaardopdracht. */
const goal = (level) => level.info?.trim() || 'Vlieg door de finishboog.';

/**
 * @param {object} level  Level volgens het contract, zoals het van de editor komt.
 * @returns {import('./missions.js').Mission & { challenge: true }}
 */
export function createChallenge(level) {
  return {
    id: `uitdaging-${levelCode(level)}`,
    challenge: true,
    title: level.name?.trim() || 'Uitdaging',
    goal: goal(level),
    hint: level.hint?.trim() || 'Test je vlucht en kijk in de 3D-wereld waar het misloopt.',
    learns: level.name?.trim() ? 'Uitdaging' : 'Nieuw level',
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
 * @param {{ blocks: number, loops: number }} [program]  Blokjes en herhaal-blokken van het programma.
 */
export function scoreChallenge({ level }, outcome, program = { blocks: 0, loops: 0 }) {
  const success = outcome.result === 'finish';
  const part = (type, label, none) => {
    const total = count(level, type);
    if (!total) return { label: none, met: true };
    return {
      label: `${label} (${outcome[`${type}s`]}/${total})`,
      met: outcome[`${type}s`] >= total,
    };
  };
  const criterion = ({ rule, max }) => {
    if (rule === 'hoops') return part('hoop', 'Door alle hoepels', 'Geen hoepels in dit level');
    if (rule === 'coins') return part('coin', 'Alle munten', 'Geen munten in dit level');
    if (rule === 'blocks') {
      return {
        label: `Met maximaal ${max} blokjes (jij: ${program.blocks})`,
        met: program.blocks <= max,
      };
    }
    return { label: 'Met een herhaal-blok', met: program.loops > 0 };
  };
  const criteria = [{ label: 'Finish gehaald', met: success }, ...starRules(level).map(criterion)];
  const stars = success ? criteria.filter((c) => c.met).length : 0;
  return { stars, success, criteria };
}
