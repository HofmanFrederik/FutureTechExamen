// Grote scherm: npm run dev (start ook de editor)
import { createWorkspace } from '@drone-academy/blocks';
import { createWorld, loadLevel, setDronePosition, stopDrone } from '@drone-academy/world';
import { MESSAGE_TYPES } from '@drone-academy/shared';
import { createConnection } from './connection.js';

createWorkspace(document.getElementById('blockly'));
const world = createWorld(document.getElementById('world'));

const status = document.getElementById('status');
const warning = document.getElementById('warning');
const DRONES = { fake: 'nep-drone', real: 'echte drone' };

const connection = createConnection({
  onMessage(type, data) {
    if (type === MESSAGE_TYPES.level) loadLevel(world, data);
    if (type === MESSAGE_TYPES.position) setDronePosition(world, data);
  },
  onChange(connected, drone) {
    status.className = connected ? 'online' : 'offline';
    const name = DRONES[drone] ? ` · ${DRONES[drone]}` : '';
    status.textContent = connected ? `Server verbonden${name}` : 'Geen server · opnieuw verbinden…';
    if (connected) warning.hidden = true;
  },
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
