// Testpagina om /blocks los te ontwikkelen: npm run dev:blocks
import {
  applyMission,
  completeMission,
  countBlocks,
  countLoops,
  createMissionBrief,
  createMissionMap,
  createWorkspace,
  onCommandsChange,
  resetProgress,
} from './index.js';

const workspace = createWorkspace(document.getElementById('blockly'));
const output = document.getElementById('output');
const count = document.getElementById('count');
const levelOutput = document.getElementById('level');
const brief = createMissionBrief(document.getElementById('brief'));

let current = null;

const map = createMissionMap(document.getElementById('map'), {
  onSelect(mission) {
    current = mission;
    applyMission(workspace, mission);
    brief.show(mission);
    levelOutput.textContent = mission ? JSON.stringify(mission.level, null, 2) : '(geen level)';
  },
});

const show = (commands, error) => {
  if (error) {
    output.textContent = `⚠️ ${error.message}`;
    count.textContent = `${countBlocks(workspace)} blokjes`;
    return;
  }
  output.textContent = JSON.stringify(commands, null, 2);
  count.textContent = `${countBlocks(workspace)} blokjes · ${countLoops(workspace)} lussen · ${commands.length} commando's`;
};

onCommandsChange(workspace, show);
show([], null);
map.select('eerste-vlucht');

// Testknoppen: missie als gehaald markeren tot de echte check (#18) er is.
document.querySelectorAll('[data-stars]').forEach((button) => {
  button.addEventListener('click', () => {
    if (!current) return;
    map.update(completeMission(current.id, Number(button.dataset.stars)));
  });
});
document.getElementById('reset').addEventListener('click', () => {
  map.update(resetProgress());
  map.select('eerste-vlucht');
});

// Handig om te testen in de console van de browser.
window.workspace = workspace;
