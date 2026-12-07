// Websocket naar de server die altijd opnieuw verbindt. Een noodstop gaat nooit verloren:
// is er geen verbinding, dan wordt hij verstuurd zodra die terug is.
import { message, MESSAGE_TYPES, serverUrl } from '@drone-academy/shared';

const RETRY_MS = 1000;

/**
 * @param onMessage(type, data) elk bericht van de server
 * @param onChange(connected, drone) verbinding open of dicht; drone = "fake", "real" of null
 */
export function createConnection({ onMessage, onChange }) {
  let socket;
  let stopPending = false;
  let echo = null; // ons eigen level, de server stuurt het ook naar ons terug
  const connected = () => socket.readyState === WebSocket.OPEN;

  async function reportOpen() {
    onChange(true, null);
    try {
      const { drone } = await (await fetch('/api/health')).json();
      if (connected()) onChange(true, drone);
    } catch {
      // Welke drone draait is onbekend; de verbinding zelf werkt wel.
    }
  }

  function connect() {
    socket = new WebSocket(serverUrl());
    socket.addEventListener('open', () => {
      if (stopPending) socket.send(message(MESSAGE_TYPES.stop));
      stopPending = false;
      reportOpen();
    });
    socket.addEventListener('close', () => {
      onChange(false, null);
      setTimeout(connect, RETRY_MS);
    });
    socket.addEventListener('message', (event) => {
      const { type, data } = JSON.parse(event.data);
      if (type === MESSAGE_TYPES.level && JSON.stringify(data) === echo) {
        echo = null;
        return;
      }
      onMessage(type, data);
    });
  }
  connect();

  return {
    /**
     * Stuurt het level (voor de zonecheck van de server) en dan het programma.
     * Wordt nooit bewaard voor later: geeft false als er nu geen verbinding is.
     */
    run(level, commands) {
      if (!connected()) return false;
      echo = JSON.stringify(level);
      socket.send(message(MESSAGE_TYPES.level, level));
      socket.send(message(MESSAGE_TYPES.run, commands));
      return true;
    },
    /** Stuurt de batterij van de zwerm naar de server (enkel voor het dashboard). Zonder verbinding: niets. */
    sendFleet(status) {
      if (connected()) socket.send(message(MESSAGE_TYPES.fleet, status));
    },
    /** Stuurt de noodstop. Geeft false als de server hem nu niet kan ontvangen. */
    stop() {
      if (!connected()) {
        stopPending = true;
        return false;
      }
      socket.send(message(MESSAGE_TYPES.stop));
      return true;
    },
  };
}
