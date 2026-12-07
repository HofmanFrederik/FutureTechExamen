// Websocket naar de server: verbindt opnieuw en bevestigt dat een level aankwam.
import { message, MESSAGE_TYPES, serverUrl } from '@drone-academy/shared';

/**
 * @param onChange() de verbinding ging open of dicht
 * @param onResult(level|null) het verstuurde level kwam aan, of null na 3 s zonder antwoord
 */
export function createConnection({ onChange, onResult }) {
  let socket;
  let pending = null;

  function connect() {
    socket = new WebSocket(serverUrl());
    socket.addEventListener('open', onChange);
    socket.addEventListener('close', () => {
      onChange();
      setTimeout(connect, 2000);
    });
    // De server stuurt elk level naar iedereen, ook terug naar ons: dat is de bevestiging.
    socket.addEventListener('message', (event) => {
      const { type, data } = JSON.parse(event.data);
      if (type !== MESSAGE_TYPES.level || JSON.stringify(data) !== pending?.text) return;
      clearTimeout(pending.timer);
      const { text } = pending;
      pending = null;
      onResult(text);
    });
  }
  connect();

  const connected = () => socket.readyState === WebSocket.OPEN;

  return {
    connected,
    send(level) {
      if (!connected()) return;
      socket.send(message(MESSAGE_TYPES.level, level));
      clearTimeout(pending?.timer);
      pending = { text: JSON.stringify(level), timer: setTimeout(() => onResult(null), 3000) };
    },
  };
}
