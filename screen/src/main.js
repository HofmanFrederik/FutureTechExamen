// Grote scherm: npm run dev (start ook de editor)
import { createWorkspace } from '@drone-academy/blocks';
import { createWorld, loadLevel, setDronePosition, stopDrone } from '@drone-academy/world';
import { message, MESSAGE_TYPES, serverUrl } from '@drone-academy/shared';

createWorkspace(document.getElementById('blockly'));
const world = createWorld(document.getElementById('world'));
const socket = new WebSocket(serverUrl());

socket.addEventListener('message', (event) => {
  const { type, data } = JSON.parse(event.data);
  if (type === MESSAGE_TYPES.level) loadLevel(world, data);
  if (type === MESSAGE_TYPES.position) setDronePosition(world, data);
});

// Noodstop: STOP-knop en spatiebalk. Stopt de drone op het scherm en de drone via de server.
const stop = () => {
  stopDrone(world);
  socket.send(message(MESSAGE_TYPES.stop));
};
document.getElementById('stop').addEventListener('click', stop);
window.addEventListener('keydown', (event) => {
  if (event.code === 'Space') {
    event.preventDefault();
    stop();
  }
});
