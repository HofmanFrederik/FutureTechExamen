// Testpagina om /blocks los te ontwikkelen: npm run dev -w blocks
import { createWorkspace, toCommands } from './index.js';

const workspace = createWorkspace(document.getElementById('blockly'));
const output = document.getElementById('output');
workspace.addChangeListener(() => {
  output.textContent = JSON.stringify(toCommands(workspace), null, 2);
});
