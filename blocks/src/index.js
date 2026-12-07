// Publieke API van /blocks. Wordt gebruikt door /screen.
import * as Blockly from 'blockly';
import * as nl from 'blockly/msg/nl';
import { buildToolbox, defineDroneBlocks, TOOLBOX } from './definitions.js';
import './toolbox-category.js';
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
export { MAX_COMMANDS, toCommands, countBlocks, countLoops, onCommandsChange } from './program.js';
export { scoreMission, finishAttempt, resetAttempts } from './stars.js';
export { createResultCard } from './result-card.js';
export { toPython, toPythonLines } from './python.js';
export { createCodePanel } from './code-panel.js';

Blockly.setLocale(nl);
defineDroneBlocks();

// Dunne scrollbalken (standaard 15px, op touchtoestellen zelfs 25px).
Blockly.Scrollbar.scrollbarThickness = window.matchMedia('(pointer: coarse)').matches ? 10 : 8;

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
