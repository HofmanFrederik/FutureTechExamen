// Publieke API van /blocks. Wordt gebruikt door /screen.
import * as Blockly from 'blockly';
import * as nl from 'blockly/msg/nl';
import { validateCommands } from '@drone-academy/shared';
import { buildToolbox, defineDroneBlocks, TOOLBOX } from './definitions.js';
import './theme.css';
import './blockly.css';

export { TOOLBOX, DIRECTIONS, CATEGORIES, buildToolbox } from './definitions.js';
export {
  MISSIONS,
  TAKEOFF_HEIGHT_CM,
  getMission,
  loadProgress,
  completeMission,
  resetProgress,
  isUnlocked,
} from './missions.js';
export { createMissionMap, createMissionBrief } from './mission-map.js';

/** Maximum aantal commando's na het uitrollen van lussen (een batterij gaat maar ±7 minuten mee). */
export const MAX_COMMANDS = 100;

Blockly.setLocale(nl);
defineDroneBlocks();

/**
 * Zet de Blockly-werkruimte op in `container` en geeft ze terug.
 * Er staat meteen een Start-blok klaar.
 */
export function createWorkspace(container, { toolbox = TOOLBOX } = {}) {
  const isPhone = window.matchMedia('(max-width: 600px)').matches;
  const workspace = Blockly.inject(container, {
    toolbox,
    trashcan: true,
    zoom: { controls: true, wheel: true, pinch: true, startScale: isPhone ? 0.85 : 1.1 },
    grid: { spacing: 24, length: 2, colour: '#e3e7eb', snap: true },
    move: { scrollbars: true, drag: true, wheel: false },
  });

  addStartBlock(workspace);
  return workspace;
}

/** Zet een Start-blok linksboven in de werkruimte. */
function addStartBlock(workspace) {
  const start = workspace.newBlock('drone_start');
  start.initSvg();
  start.render();
  start.moveBy(40, 40);
  return start;
}

/**
 * Bereidt de werkruimte voor op een missie: toolbox met alleen de toegelaten blokken
 * en een lege werkruimte met een Start-blok. Zonder missie: vrij spel met alle blokken.
 * @param {import('blockly').WorkspaceSvg} workspace
 * @param {import('./missions.js').Mission | null} mission
 */
export function applyMission(workspace, mission) {
  workspace.updateToolbox(mission ? buildToolbox(mission.categories) : TOOLBOX);
  workspace.clear();
  addStartBlock(workspace);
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

/** Aantal gebruikte blokken onder Start (handig voor sterren later). */
export function countBlocks(workspace) {
  const start = workspace.getBlocksByType('drone_start', true)[0];
  return start ? start.getDescendants(false).length - 1 : 0;
}

/** Telt hoeveel herhaal-blokken er onder Start gebruikt worden (voor de sterren). */
export function countLoops(workspace) {
  const start = workspace.getBlocksByType('drone_start', true)[0];
  if (!start) return 0;
  return start.getDescendants(false).filter((b) => b.type === 'drone_repeat' && b.isEnabled())
    .length;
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
