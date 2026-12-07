// Publieke API van /blocks. Wordt gebruikt door /screen.
import * as Blockly from 'blockly';
import * as nl from 'blockly/msg/nl';
import { buildToolbox, defineDroneBlocks, TOOLBOX } from './definitions.js';
import { loadProgram, saveProgram } from './saved-programs.js';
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

/** Per werkruimte: onder welke sleutel het programma nu bewaard wordt. */
const programKeys = new WeakMap();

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
  // Pas bewaren nadat applyMission() gezegd heeft bij welke missie het programma hoort.
  workspace.addChangeListener((event) => {
    const key = programKeys.get(workspace);
    if (key && !event.isUiEvent) saveProgram(key, workspace);
  });
  return workspace;
}

/** Zet een Start-blok linksboven in de werkruimte. */
function addStartBlock(workspace) {
  const start = workspace.newBlock('drone_start');
  start.initSvg();
  start.render();
  // Op gsm dichter bij de rand, anders valt een breed blok buiten beeld.
  start.moveBy(window.matchMedia('(max-width: 600px)').matches ? 12 : 40, 40);
  return start;
}

/**
 * Bereidt de werkruimte voor op een missie: toolbox met alleen de toegelaten blokken en het
 * programma dat de leerling daar eerder bouwde (anders alleen een Start-blok).
 * Zonder missie: vrij spel met alle blokken.
 * @param {import('blockly').WorkspaceSvg} workspace
 * @param {import('./missions.js').Mission | null} mission
 */
export function applyMission(workspace, mission) {
  const key = mission?.id ?? 'vrij-spel';
  const saved = loadProgram(key);
  // Dezelfde missie opnieuw aangetikt: niets aanraken.
  if (saved && programKeys.get(workspace) === key) return;

  programKeys.set(workspace, key);
  workspace.updateToolbox(mission ? buildToolbox(mission.categories) : TOOLBOX);

  // Wisselen van missie komt niet in "ongedaan maken": anders sleept Ctrl+Z blokken mee.
  Blockly.Events.setRecordUndo(false);
  try {
    workspace.clear();
    if (saved) Blockly.serialization.workspaces.load(saved, workspace);
  } catch {
    workspace.clear(); // Onleesbaar bewaard programma: begin opnieuw.
  } finally {
    Blockly.Events.setRecordUndo(true);
  }
  if (!workspace.getBlocksByType('drone_start').length) addStartBlock(workspace);
  workspace.clearUndo();
}
