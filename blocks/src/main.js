// Testpagina om /blocks los te ontwikkelen: npm run dev:blocks
import { countBlocks, createWorkspace, onCommandsChange, toCommands } from './index.js';

const workspace = createWorkspace(document.getElementById('blockly'));
const output = document.getElementById('output');
const count = document.getElementById('count');

const show = (commands) => {
  output.textContent = JSON.stringify(commands, null, 2);
  count.textContent = `${countBlocks(workspace)} blokjes · ${commands.length} commando's`;
};

onCommandsChange(workspace, show);
show(toCommands(workspace));

// Handig om te testen in de console van de browser.
window.workspace = workspace;
