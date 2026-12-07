// Blokjes → leesbare Python-code (issue #14), zoals cflib's MotionCommander het zou doen.
//
// Alleen om te leren: we tonen de vliegfunctie, niet de verbinding met de drone. De echte drone
// vliegt altijd via de server, met noodstop en vliegzone-controle.
import { TAKEOFF_HEIGHT_CM } from './missions.js';

const INDENT = '    ';
const LOOP_NAMES = ['i', 'j', 'k', 'l', 'm', 'n'];

/** cm → meter als Python-getal: 50 → "0.5", 100 → "1.0". */
const meters = (cm) => {
  const value = cm / 100;
  return Number.isInteger(value) ? value.toFixed(1) : String(value);
};

/** Eén regel code. `block` is het blok waar de regel vandaan komt (voor de kleur). */
const line = (depth, text, block = null) => ({ text: INDENT.repeat(depth) + text, block });

function blockLines(block, depth, loopDepth) {
  switch (block.type) {
    case 'drone_takeoff':
      return [line(depth, `drone.take_off(${meters(TAKEOFF_HEIGHT_CM)})`, block)];
    case 'drone_land':
      return [line(depth, 'drone.land()', block)];
    case 'drone_move': {
      const direction = block.getFieldValue('DIRECTION');
      const distance = meters(Number(block.getFieldValue('CM')));
      return [line(depth, `drone.${direction}(${distance})`, block)];
    }
    case 'drone_turn': {
      const side = block.getFieldValue('SIDE');
      return [line(depth, `drone.turn_${side}(${Number(block.getFieldValue('DEG'))})`, block)];
    }
    case 'drone_repeat': {
      const name = LOOP_NAMES[loopDepth] ?? `i${loopDepth}`;
      const times = Number(block.getFieldValue('TIMES'));
      const body = chainLines(block.getInputTargetBlock('DO'), depth + 1, loopDepth + 1);
      return [
        line(depth, `for ${name} in range(${times}):`, block),
        ...(body.length ? body : [line(depth + 1, 'pass')]),
      ];
    }
    default:
      return [];
  }
}

function chainLines(block, depth, loopDepth) {
  const lines = [];
  for (let current = block; current; current = current.getNextBlock()) {
    if (current.isEnabled()) lines.push(...blockLines(current, depth, loopDepth));
  }
  return lines;
}

/**
 * Regels Python voor het programma onder het Start-blok. Lussen blijven lussen.
 * @param {import('blockly').Workspace} workspace
 * @returns {{ text: string, block: import('blockly').Block | null }[]}
 */
export function toPythonLines(workspace) {
  const start = workspace.getBlocksByType('drone_start', true)[0];
  const body = start ? chainLines(start.getNextBlock(), 1, 0) : [];
  return [
    line(0, '# cflib · afstanden in meter'),
    line(0, 'def vlucht(drone):', start ?? null),
    ...(body.length ? body : [line(1, 'pass  # sleep blokjes onder Start')]),
  ];
}

/** Dezelfde code als één tekst. */
export const toPython = (workspace) =>
  toPythonLines(workspace)
    .map(({ text }) => text)
    .join('\n');
