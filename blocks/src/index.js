// Publieke API van /blocks. Wordt gebruikt door /screen.
import * as Blockly from 'blockly';
import * as nl from 'blockly/msg/nl';
import { buildToolbox, defineDroneBlocks, TOOLBOX } from './definitions.js';
import { loadProgram, saveProgram } from './saved-programs.js';
import { createUndoButton } from './undo-button.js';
import { createBlockPalette } from './block-palette.js';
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
export { scoreMission, finishAttempt, finishChallenge, resetAttempts } from './stars.js';
export { createChallenge, scoreChallenge } from './challenge.js';
export { createResultCard } from './result-card.js';
export { checkMission } from './mission-check.js';
export { checkProgram } from './program-check.js';
export { toPython, toPythonLines } from './python.js';
export { createCodePanel } from './code-panel.js';
export { createLegend } from './legend.js';
export { highlightFlight } from './flight-highlight.js';

Blockly.setLocale(nl);
defineDroneBlocks();

// Dunne scrollbalken (standaard 15px, op touchtoestellen zelfs 25px).
Blockly.Scrollbar.scrollbarThickness = window.matchMedia('(pointer: coarse)').matches ? 10 : 8;

/** Per werkruimte: onder welke sleutel het programma nu bewaard wordt. */
const programKeys = new WeakMap();
/** Per werkruimte: het blokkenpalet eronder. */
const palettes = new WeakMap();

/**
 * Zet de Blockly-werkruimte op in `container` en geeft ze terug.
 * Er staat meteen een Start-blok klaar.
 */
export function createWorkspace(container, { toolbox = TOOLBOX } = {}) {
  const isPhone = window.matchMedia('(max-width: 600px)').matches;
  const undo = createUndoButton();
  const palette = createBlockPalette();
  const root = document.createElement('div');
  root.className = 'da-editor';
  const host = document.createElement('div');
  host.className = 'da-editor__blocks';
  root.append(host, palette.element);
  container.replaceChildren(root);

  const workspace = Blockly.inject(host, {
    renderer: 'zelos', // grote, ronde blokken: makkelijker aan te tikken
    trashcan: true,
    maxTrashcanContents: 0, // alleen om in te slepen: erop klikken opent niets
    zoom: { controls: false, wheel: true, pinch: true, startScale: isPhone ? 0.75 : 0.9 },
    grid: { spacing: 24, length: 2, colour: '#e3e7eb', snap: true },
    move: { scrollbars: true, drag: true, wheel: false },
  });
  new ResizeObserver(() => Blockly.svgResize(workspace)).observe(host);
  host.append(undo.element);

  Blockly.Events.setRecordUndo(false); // het Start-blok kan je niet "ongedaan maken"
  addStartBlock(workspace);
  Blockly.Events.setRecordUndo(true);
  palette.connect(workspace);
  palette.show(toolbox);
  palettes.set(workspace, palette);
  undo.connect(workspace);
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
  start.setDeletable(false);
  start.initSvg();
  start.render();
  // Op gsm dichter bij de rand, anders valt een breed blok buiten beeld.
  start.moveBy(window.matchMedia('(max-width: 600px)').matches ? 12 : 40, 40);
  return start;
}

/**
 * Precies één Start-blok, dat je niet kan weggooien. Oudere bewaarde programma's konden er meer
 * hebben: we houden dat met de meeste blokjes eronder.
 */
function keepOneStart(workspace) {
  const [start, ...extra] = workspace
    .getBlocksByType('drone_start')
    .sort((a, b) => b.getDescendants(false).length - a.getDescendants(false).length);
  extra.forEach((block) => {
    block.getNextBlock()?.unplug(); // blokjes eronder blijven los staan
    block.dispose();
  });
  if (start) start.setDeletable(false);
  else addStartBlock(workspace);
}

/**
 * Bereidt de werkruimte voor op een missie: palet met alleen de toegelaten blokken en het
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
  palettes.get(workspace)?.show(mission ? buildToolbox(mission.categories) : TOOLBOX);

  // Wisselen van missie komt niet in "ongedaan maken": anders sleept Ctrl+Z blokken mee.
  Blockly.Events.setRecordUndo(false);
  try {
    workspace.clear();
    if (saved) Blockly.serialization.workspaces.load(saved, workspace);
  } catch {
    workspace.clear(); // Onleesbaar bewaard programma: begin opnieuw.
  } finally {
    keepOneStart(workspace);
    Blockly.Events.setRecordUndo(true);
  }
  workspace.clearUndo();
}
