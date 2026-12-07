// Testpagina om /blocks los te ontwikkelen: npm run dev:blocks
import { countBlocks, countLoops, createWorkspace, onCommandsChange } from './index.js';

const workspace = createWorkspace(document.getElementById('blockly'));
const output = document.getElementById('output');
const count = document.getElementById('count');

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

// Handig om te testen in de console van de browser.
window.workspace = workspace;
