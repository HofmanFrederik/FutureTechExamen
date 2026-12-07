// Kijkt het programma na en geeft één boodschap in kindertaal terug.
import { LIMITS } from '@drone-academy/shared';
import { TAKEOFF_HEIGHT_CM } from './missions.js';
import { MAX_COMMANDS } from './program.js';

/** De blokken in de volgorde waarin de drone ze uitvoert (lussen uitgerold). */
function steps(block, list = []) {
  for (let b = block; b && list.length <= MAX_COMMANDS; b = b.getNextBlock()) {
    if (!b.isEnabled()) continue;
    if (b.type !== 'drone_repeat') list.push(b);
    else {
      for (let i = 0; i < Number(b.getFieldValue('TIMES')); i += 1) {
        steps(b.getInputTargetBlock('DO'), list);
      }
    }
  }
  return list;
}

const message = (level, text, block = null) => ({ level, text, block });

/**
 * @param {import('blockly').Workspace} workspace
 * @returns {{ level: 'tip' | 'warning' | 'ok', text: string, block: object | null }}
 */
export function checkProgram(workspace) {
  const start = workspace.getBlocksByType('drone_start', true)[0];
  const loose = workspace.getTopBlocks(true).find((b) => b !== start);
  if (loose) return message('warning', 'Dit blokje hangt los. Sleep het onder Start.', loose);

  const list = steps(start?.getNextBlock());
  const emptyLoop = workspace
    .getBlocksByType('drone_repeat', true)
    .find((b) => !b.getInputTargetBlock('DO'));
  if (emptyLoop) return message('tip', 'Sleep blokjes in het herhaal-blok.', emptyLoop);
  if (!list.length) return message('tip', 'Tik op een blokje om het toe te voegen.');
  if (list.length > MAX_COMMANDS) {
    return message('warning', 'Te veel stappen! Herhaal minder vaak.');
  }

  let height = 0; // 0 = op de grond
  for (const block of list) {
    if (block.type === 'drone_takeoff') {
      if (height) return message('warning', 'Je vliegt al. Eén keer opstijgen is genoeg.', block);
      height = TAKEOFF_HEIGHT_CM;
      continue;
    }
    if (!height) return message('warning', 'Eerst opstijgen! Zet dat blokje bovenaan.', block);
    if (block.type === 'drone_land') height = 0;
    if (block.type !== 'drone_move') continue;

    const direction = block.getFieldValue('DIRECTION');
    const cm = Number(block.getFieldValue('CM'));
    if (direction === 'up') height += cm;
    if (direction === 'down') height -= cm;
    if (height > LIMITS.maxHeightCm) {
      return message('warning', `Te hoog! Niet hoger dan ${LIMITS.maxHeightCm} cm.`, block);
    }
    if (height <= 0) return message('warning', 'Te laag! Zo bots je op de grond.', block);
  }
  if (height) return message('tip', 'Vergeet niet te landen.');
  return message('ok', ''); // alles in orde: niets te melden
}
