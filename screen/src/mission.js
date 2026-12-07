// Brug tussen de missies van blocks/ en de simulatie van world/.
// Missies rekenen vanaf de drone (start = 0,0). world/ en de server rekenen in de vliegzone,
// met de start op (20,20) als er geen laadstation is.
const START = { x: 20, y: 20 };
const FINISH_CM = 30; // straal van de finishboog en hoe dicht je erbij moet landen

/** Het level van een missie in zonecoördinaten. */
export function missionLevel({ level }) {
  return {
    zone: level.zone,
    items: level.items.map((item) => ({
      ...item,
      x: item.x + START.x,
      y: item.y + START.y,
      // Voor world/ is z van de finish de grootte van de boog: 0 zou onzichtbaar zijn.
      ...(item.type === 'finish' && { z: FINISH_CM }),
    })),
  };
}

/** Geen lava, muur, te hoog of buiten de zone. */
export const isSafe = (result) => result === 'finish' || result === 'no-finish';

/** Is de missie gelukt? `level` komt uit missionLevel(), `outcome` uit de simulatie. */
export function missionPassed({ check }, level, outcome) {
  const count = (type) => level.items.filter((item) => item.type === type).length;
  const finish = level.items.find((item) => item.type === 'finish');
  const end = outcome.path.at(-1);
  return (
    isSafe(outcome.result) &&
    outcome.path.some((point) => point.z > 0) && // niet opstijgen is niet gevlogen
    // In een missie moet je op de finish landen, niet door de boog vliegen.
    (!check.finish || Math.hypot(end.x - finish.x, end.y - finish.y) <= FINISH_CM) &&
    (check.hoops !== 'all' || outcome.hoops === count('hoop')) &&
    (check.coins !== 'all' || outcome.coins === count('coin'))
  );
}
