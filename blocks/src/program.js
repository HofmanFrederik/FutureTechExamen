// Programma van de leerling: blokjes → commando's, en tellen voor de sterren.
// Gebruikt geen DOM, alleen de Blockly-werkruimte.
import { validateCommands } from '@drone-academy/shared';

/** Maximum aantal commando's na het uitrollen van lussen (een batterij gaat maar ±7 minuten mee). */
export const MAX_COMMANDS = 100;

/** Zet één blok om naar commando's (recursief, zodat een herhaal-blok later makkelijk past). */
function blockToCommands(block) {
  switch (block.type) {
    case 'drone_takeoff':
      return [{ cmd: 'takeoff' }];
    case 'drone_land':
      return [{ cmd: 'land' }];
    case 'drone_move':
      return [{ cmd: block.getFieldValue('DIRECTION'), cm: Number(block.getFieldValue('CM')) }];
    case 'drone_turn': {
      // Afspraak: positieve graden = naar links (tegen de klok in), negatief = naar rechts.
      const deg = Number(block.getFieldValue('DEG'));
      return [{ cmd: 'turn', deg: block.getFieldValue('SIDE') === 'left' ? deg : -deg }];
    }
    case 'drone_repeat': {
      // Een lus wordt uitgerold tot een platte lijst: de drone kent geen lussen.
      const body = chainToCommands(block.getInputTargetBlock('DO'));
      const times = Number(block.getFieldValue('TIMES'));
      return Array.from({ length: times }, () => body).flat();
    }
    default:
      return [];
  }
}

/** Alle commando's van een ketting blokken, vanaf `block`. Uitgeschakelde blokken tellen niet. */
function chainToCommands(block) {
  const commands = [];
  for (let current = block; current; current = current.getNextBlock()) {
    if (current.isEnabled()) commands.push(...blockToCommands(current));
  }
  return commands;
}

/**
 * Zet de blokjes onder het Start-blok om naar een commandolijst volgens het contract.
 * Losse blokken die niet aan Start hangen, worden genegeerd.
 * @returns {Array<{cmd: string, cm?: number, deg?: number}>}
 */
export function toCommands(workspace) {
  const start = workspace.getBlocksByType('drone_start', true)[0];
  const commands = start ? chainToCommands(start.getNextBlock()) : [];
  if (commands.length > MAX_COMMANDS) {
    throw new Error(
      `Te veel commando's (${commands.length}). Maximum is ${MAX_COMMANDS}: gebruik minder herhalingen.`,
    );
  }
  const errors = validateCommands(commands);
  if (errors.length) throw new Error(errors.join('\n'));
  return commands;
}

/** Ingeschakelde blokken onder Start (Start zelf telt niet mee). */
function programBlocks(workspace) {
  const start = workspace.getBlocksByType('drone_start', true)[0];
  // Ook blokjes ín een uitgeschakelde lus tellen niet (getInheritedDisabled).
  return start
    ? start
        .getDescendants(false)
        .filter((b) => b !== start && b.isEnabled() && !b.getInheritedDisabled())
    : [];
}

/** Aantal gebruikte blokken onder Start, voor de sterren. Uitgeschakelde blokken tellen niet. */
export function countBlocks(workspace) {
  return programBlocks(workspace).length;
}

/** Telt hoeveel herhaal-blokken er onder Start gebruikt worden (voor de sterren). */
export function countLoops(workspace) {
  return programBlocks(workspace).filter((b) => b.type === 'drone_repeat').length;
}

/**
 * Roept `callback(commands, error)` op telkens de blokjes veranderen.
 * Bij een fout (bv. te veel commando's) is `commands` null en `error` de fout.
 */
export function onCommandsChange(workspace, callback) {
  const listener = (event) => {
    if (event.isUiEvent) return;
    try {
      callback(toCommands(workspace), null);
    } catch (error) {
      callback(null, error);
    }
  };
  workspace.addChangeListener(listener);
  return () => workspace.removeChangeListener(listener);
}
