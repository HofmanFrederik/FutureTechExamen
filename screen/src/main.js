// Grote scherm: npm run dev (start ook de editor)
import { createWorkspace } from '@drone-academy/blocks';
import { createWorld, loadLevel, setDronePosition } from '@drone-academy/world';
import { message, MESSAGE_TYPES, serverUrl } from '@drone-academy/shared';
import { showPreview } from './preview.js';

createWorkspace(document.getElementById('blockly'));
const world = createWorld(document.getElementById('world'));
const socket = new WebSocket(serverUrl());

socket.addEventListener('message', (event) => {
  const { type, data } = JSON.parse(event.data);
  if (type === MESSAGE_TYPES.level) {
    loadLevel(world, data);
    showPreview(world, data); // tijdelijk, zie preview.js
  }
  if (type === MESSAGE_TYPES.position) setDronePosition(world, data);
});

// Noodstop: STOP-knop en spatiebalk.
const stop = () => socket.send(message(MESSAGE_TYPES.stop));
document.getElementById('stop').addEventListener('click', stop);
window.addEventListener('keydown', (event) => {
  if (event.code === 'Space') {
    event.preventDefault();
    stop();
  }
});
