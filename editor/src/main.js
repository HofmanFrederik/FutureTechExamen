// Gsm-editor: npm run dev -w editor (bereikbaar op je netwerk-IP, poort 5174)
// TODO(Tibo): raster, elementen slepen, level versturen.
import { message, MESSAGE_TYPES, serverUrl } from '@drone-academy/shared';

const socket = new WebSocket(serverUrl());

/** Stuurt een level (zie contract) naar de server. */
export function sendLevel(level) {
  socket.send(message(MESSAGE_TYPES.level, level));
}
