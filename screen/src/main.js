// Grote scherm: npm run dev (start ook de editor)
import { createWorkspace, toCommands } from '@drone-academy/blocks';
import {
  createWorld,
  loadLevel,
  clearTest,
  runCommands,
  runTest,
  setDronePosition,
  stopDrone,
} from '@drone-academy/world';
import { MESSAGE_TYPES } from '@drone-academy/shared';
import { createConnection } from './connection.js';

const workspace = createWorkspace(document.getElementById('blockly'));
const world = createWorld(document.getElementById('world'));

const status = document.getElementById('status');
const warning = document.getElementById('warning');
const resultBox = document.getElementById('result');
const DRONES = { fake: 'nep-drone', real: 'echte drone' };

const connection = createConnection({
  onMessage(type, data) {
    if (type === MESSAGE_TYPES.level) loadLevel(world, data);
    if (type === MESSAGE_TYPES.position) setDronePosition(world, data);
    // shortcut: 'error' (server refused the program) is not in shared MESSAGE_TYPES yet, add it with the team.
    if (type === 'error') showResult(`De server weigert dit programma: ${data.join(' ')}`, true);
  },
  onChange(connected, drone) {
    status.className = connected ? 'online' : 'offline';
    const name = DRONES[drone] ? ` · ${DRONES[drone]}` : '';
    status.textContent = connected ? `Server verbonden${name}` : 'Geen server · opnieuw verbinden…';
    if (connected) warning.hidden = true;
  },
});

function showResult(text, problem = false) {
  resultBox.textContent = text;
  resultBox.className = problem ? 'problem' : '';
  resultBox.hidden = false;
}

const RESULTS = {
  finish: 'Finish gehaald! 🏁',
  'no-finish': 'De finish is niet gehaald.',
  lava: 'Je raakte de lava! 🔥',
  wall: 'Je botste tegen een muur! 🧱',
  'too-high': 'Te hoog: de drone vliegt nooit hoger dan 1,5 meter.',
  'out-of-zone': 'Je vloog buiten het veld.',
};
// These two would also be unsafe for the real drone, lava and walls only exist in the virtual world.
const UNSAFE = ['too-high', 'out-of-zone'];

// De blokjes als commandolijst, of null (met een melding) als er niets te vliegen valt.
function readProgram() {
  let commands;
  try {
    commands = toCommands(workspace);
  } catch (error) {
    showResult(error.message, true);
    return null;
  }
  if (!commands.length) {
    showResult('Zet eerst blokjes onder het Start-blok.', true);
    return null;
  }
  return commands;
}

// Vlieg!: blokjes → commando's → simulatie op het scherm → programma naar de server (nep- of echte drone).
document.getElementById('run').addEventListener('click', () => {
  const commands = readProgram();
  if (!commands) return;
  clearTest(world); // paden van een eerdere test weg
  const { result, hoops, coins } = runCommands(world, commands);
  const text = `${RESULTS[result]} Hoepels: ${hoops} · munten: ${coins}`;
  if (UNSAFE.includes(result)) {
    showResult(`${text} De drone vliegt dit niet.`, true);
  } else if (!connection.run(commands)) {
    showResult(`${text} Geen verbinding met de server: de drone vliegt niet.`, true);
  } else {
    showResult(text);
  }
});

// 1000x test: hetzelfde programma 1000 keer met kleine afwijkingen, enkel in de simulatie (de drone vliegt niet).
document.getElementById('test').addEventListener('click', () => {
  const commands = readProgram();
  if (!commands) return;
  const { runs, summary } = runTest(world, commands);
  showResult(`${runs}x getest: ${summary}.`);
});

// Noodstop: STOP-knop en spatiebalk. Stopt de drone op het scherm en de drone via de server.
const stop = () => {
  stopDrone(world);
  warning.hidden = connection.stop();
};
document.getElementById('stop').addEventListener('click', stop);
// "capture": de spatiebalk komt eerst hier, ook als de blokjes de toets zelf gebruiken.
window.addEventListener(
  'keydown',
  (event) => {
    if (event.code === 'Space') {
      event.preventDefault();
      stop();
    }
  },
  true,
);
