// Publieke API van /blocks. Wordt gebruikt door /screen.
import * as Blockly from 'blockly';
import * as nl from 'blockly/msg/nl';
import { validateCommands } from '@drone-academy/shared';
import { defineDroneBlocks, TOOLBOX } from './definitions.js';

export { TOOLBOX, DIRECTIONS } from './definitions.js';

Blockly.setLocale(nl);
defineDroneBlocks();

/**
 * Zet de Blockly-werkruimte op in `container` en geeft ze terug.
 * Er staat meteen een Start-blok klaar.
 */
export function createWorkspace(container, { toolbox = TOOLBOX } = {}) {
  const workspace = Blockly.inject(container, {
    toolbox,
    trashcan: true,
    zoom: { controls: true, wheel: true, startScale: 1.1 },
    grid: { spacing: 24, length: 2, colour: '#ddd', snap: true },
    move: { scrollbars: true, drag: true, wheel: false },
  });

  const start = workspace.newBlock('drone_start');
  start.initSvg();
  start.render();
  start.moveBy(40, 40);
  return workspace;
}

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
  const errors = validateCommands(commands);
  if (errors.length) throw new Error(errors.join('\n'));
  return commands;
}

/** Aantal gebruikte blokken onder Start (handig voor sterren later). */
export function countBlocks(workspace) {
  const start = workspace.getBlocksByType('drone_start', true)[0];
  return start ? start.getDescendants(false).length - 1 : 0;
}

/** Roept `callback(commands)` op telkens de blokjes veranderen. */
export function onCommandsChange(workspace, callback) {
  const listener = (event) => {
    if (event.isUiEvent) return;
    callback(toCommands(workspace));
  };
  workspace.addChangeListener(listener);
  return () => workspace.removeChangeListener(listener);
}
