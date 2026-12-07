// Sterren per missie (issue #12).
//
//   ★ 1  Missie gelukt (volgens de missiecheck van de wereld, issue #18)
//   ★ 2  Gelukt met maximaal `mission.stars.maxBlocks` blokjes
//   ★ 3  Missies met `needsLoop`: gelukt met een herhaal-blok
//        Andere missies: gelukt in de eerste poging
//
// Zonder "gelukt" zijn er geen sterren, ook al zijn de andere voorwaarden in orde.
import { countBlocks, countLoops } from './program.js';
import { completeMission, loadProgress } from './missions.js';
import { challengeStarGoals, scoreChallenge } from './challenge.js';

/**
 * Wat je moet doen voor elke ster, om vóór het spelen te tonen (zelfde regels als hieronder).
 * @returns {string[]} 3 teksten, voor ster 1, 2 en 3
 */
export function starGoals(mission) {
  if (mission.challenge) return challengeStarGoals(mission.level);
  const { maxBlocks, needsLoop } = mission.stars ?? {};
  return [
    'Missie gelukt',
    maxBlocks ? `Met maximaal ${maxBlocks} blokjes` : 'Zonder overbodige blokjes',
    needsLoop ? 'Met een herhaal-blok' : 'In één poging',
  ];
}

/**
 * @typedef {object} Score
 * @property {number} stars  0 tot 3
 * @property {boolean} success
 * @property {number} attempt  Hoeveelste poging voor deze missie (1 = eerste)
 * @property {{ label: string, met: boolean }[]} criteria  De 3 voorwaarden, in volgorde
 */

/**
 * Berekent de sterren. Pure functie: geen opslag, geen DOM.
 * @param {import('./missions.js').Mission} mission
 * @param {{ success: boolean, blocks: number, loops: number, attempt: number }} result
 * @returns {Score}
 */
export function scoreMission(mission, { success, blocks, loops, attempt }) {
  const { maxBlocks, needsLoop } = mission.stars ?? {};
  const criteria = [
    { label: 'Missie gelukt', met: success },
    maxBlocks
      ? { label: `Met maximaal ${maxBlocks} blokjes (jij: ${blocks})`, met: blocks <= maxBlocks }
      : { label: 'Zonder overbodige blokjes', met: true },
    needsLoop
      ? { label: 'Met een herhaal-blok', met: loops > 0 }
      : { label: 'In één poging', met: attempt === 1 },
  ];
  const stars = success ? criteria.filter((criterion) => criterion.met).length : 0;
  return { stars, success, attempt, criteria };
}

// Pogingen per missie, alleen in het geheugen (na herladen begin je opnieuw bij 1).
const attempts = new Map();

/** Wist de pogingen (bv. bij "Voortgang wissen"). */
export function resetAttempts() {
  attempts.clear();
}

/**
 * Rondt een poging af: telt de poging, berekent de sterren en bewaart ze als het gelukt is.
 * Dit roep je op nadat de simulatie (of echte vlucht) klaar is.
 *
 * @param {import('blockly').WorkspaceSvg} workspace
 * @param {import('./missions.js').Mission} mission
 * @param {boolean} success  Resultaat van de missiecheck
 * @returns {Score & { progress: Record<string, number> }}
 */
export function finishAttempt(workspace, mission, success) {
  const attempt = nextAttempt(mission);
  const score = scoreMission(mission, {
    success,
    blocks: countBlocks(workspace),
    loops: countLoops(workspace),
    attempt,
  });
  return save(mission, { ...score, attempt });
}

/**
 * Zoals finishAttempt(), maar voor een uitdaging uit de level creator.
 * @param {import('./missions.js').Mission} challenge  Uit `map.setChallenge()`.
 * @param {{ result: string, hoops: number, coins: number }} outcome  Uit de simulatie van world/.
 * @param {import('blockly').WorkspaceSvg} [workspace]  Nodig voor de sterregels "blocks" en "loop".
 */
export function finishChallenge(challenge, outcome, workspace) {
  const attempt = nextAttempt(challenge);
  const program = workspace
    ? { blocks: countBlocks(workspace), loops: countLoops(workspace) }
    : undefined;
  return save(challenge, { ...scoreChallenge(challenge, outcome, program), attempt });
}

function nextAttempt(mission) {
  const attempt = (attempts.get(mission.id) ?? 0) + 1;
  attempts.set(mission.id, attempt);
  return attempt;
}

function save(mission, score) {
  const progress = score.success ? completeMission(mission.id, score.stars) : loadProgress();
  return { ...score, progress };
}
