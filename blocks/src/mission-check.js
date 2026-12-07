// Is de missie gelukt? Rekent de vlucht na zonder 3D-wereld.
// Coördinaten zoals in missions.js: start = (0,0,0), neus naar +x, links = +y.
import { LIMITS } from '@drone-academy/shared';
import { TAKEOFF_HEIGHT_CM } from './missions.js';

const STEP_CM = 5;
const COIN_CM = 15; // zo dicht moet je bij een munt komen
const HOOP_CM = 30; // straal van een hoepel
const FINISH_CM = 30; // zo dicht bij de finish moet je landen
const START_CM = 20; // de drone start 20 cm van de rand van de vliegzone
const HEADING = { forward: 0, left: 90, back: 180, right: 270 };

/** Alle punten die de drone passeert. */
function flightPath(commands) {
  let point = { x: 0, y: 0, z: 0 };
  let heading = 0;
  const path = [point];
  const flyTo = (to) => {
    const from = point;
    const distance = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    const steps = Math.max(1, Math.ceil(distance / STEP_CM));
    for (let i = 1; i <= steps; i += 1) {
      const part = (axis) => from[axis] + ((to[axis] - from[axis]) * i) / steps;
      point = { x: part('x'), y: part('y'), z: part('z') };
      path.push(point);
    }
  };
  for (const { cmd, cm = 0, deg = 0 } of commands) {
    if (cmd === 'turn') heading += deg;
    else if (cmd === 'takeoff') flyTo({ ...point, z: TAKEOFF_HEIGHT_CM });
    else if (cmd === 'land') flyTo({ ...point, z: 0 });
    else if (cmd === 'up') flyTo({ ...point, z: point.z + cm });
    else if (cmd === 'down') flyTo({ ...point, z: point.z - cm });
    else if (cmd in HEADING) {
      const angle = ((heading + HEADING[cmd]) * Math.PI) / 180;
      flyTo({ ...point, x: point.x + cm * Math.cos(angle), y: point.y + cm * Math.sin(angle) });
    }
  }
  return path;
}

/** Vloog de drone door deze hoepel? `rot` is de richting waarin je erdoor vliegt. */
function throughHoop(path, hoop) {
  const angle = ((hoop.rot ?? 0) * Math.PI) / 180;
  const side = (p) => (p.x - hoop.x) * Math.cos(angle) + (p.y - hoop.y) * Math.sin(angle);
  return path.slice(1).some((p, i) => {
    if (side(path[i]) < 0 === side(p) < 0) return false;
    const across = -(p.x - hoop.x) * Math.sin(angle) + (p.y - hoop.y) * Math.cos(angle);
    return Math.hypot(across, p.z - hoop.z) <= HOOP_CM;
  });
}

const fail = (reason) => ({ success: false, reason });

/**
 * @param {import('./missions.js').Mission} mission
 * @param {Array<{cmd: string, cm?: number, deg?: number}>} commands  Uit `toCommands()`.
 * @returns {{ success: boolean, reason: string }}  `reason` zegt in kindertaal wat er misliep.
 */
export function checkMission(mission, commands) {
  const path = flightPath(commands);
  const { zone, items } = mission.level;
  const of = (type) => items.filter((item) => item.type === type);

  if (commands[0]?.cmd !== 'takeoff') return fail('Eerst opstijgen!');
  if (path.some((p) => p.z > LIMITS.maxHeightCm)) return fail('Je vliegt te hoog.');
  const outside = (value, size) => value + START_CM < 0 || value + START_CM > size;
  if (path.some((p) => outside(p.x, zone[0]) || outside(p.y, zone[1]))) {
    return fail('Je vliegt buiten de vliegzone.');
  }
  const end = path.at(-1);
  if (end.z > 0) return fail('Vergeet niet te landen.');

  if (mission.check.hoops === 'all' && !of('hoop').every((hoop) => throughHoop(path, hoop))) {
    return fail('Je vloog niet door de hoepel.');
  }
  if (mission.check.coins === 'all') {
    const coins = of('coin');
    const taken = coins.filter((c) =>
      path.some((p) => Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) <= COIN_CM),
    ).length;
    if (taken < coins.length) return fail(`Je hebt ${taken} van de ${coins.length} munten.`);
  }
  const finish = of('finish')[0];
  if (mission.check.finish && Math.hypot(end.x - finish.x, end.y - finish.y) > FINISH_CM) {
    return fail('Je bent niet op de finish geland.');
  }
  return { success: true, reason: '' };
}
