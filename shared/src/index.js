// Gedeeld contract voor alle frontend-delen. Zie README > "Contract (JSON)".
// Wijzigingen hier eerst afspreken met het team (en ook server/contract.py aanpassen).

/** Veiligheidslimieten. Alle afstanden in cm, oorsprong (0,0,0) = startplek van de drone. */
export const LIMITS = Object.freeze({
  maxHeightCm: 150,
  defaultZoneCm: [300, 300],
});

/** Toegelaten commando's (blokjes → simulatie + drone). */
export const COMMANDS = Object.freeze({
  takeoff: [],
  land: [],
  up: ['cm'],
  down: ['cm'],
  forward: ['cm'],
  back: ['cm'],
  left: ['cm'],
  right: ['cm'],
  turn: ['deg'],
});

/** Soorten elementen in een level. */
export const ITEM_TYPES = Object.freeze(['hoop', 'coin', 'lava', 'wall', 'finish']);

/** Regels voor ster 2 en 3 van een eigen level (`stars` in het level). Ster 1 = finish gehaald. */
export const STAR_RULES = Object.freeze(['hoops', 'coins', 'blocks', 'loop']);

/** Websocket-berichttypes. */
export const MESSAGE_TYPES = Object.freeze({
  run: 'run',
  stop: 'stop',
  level: 'level',
  position: 'position',
  error: 'error', // server → scherm: programma geweigerd, data = lijst met redenen
  fleet: 'fleet', // scherm → server: batterij van de zwerm, enkel voor het dashboard
});

/** Maakt een websocket-bericht volgens het contract. */
export const message = (type, data) =>
  JSON.stringify(data === undefined ? { type } : { type, data });

/**
 * Controleert of een commandolijst het juiste formaat heeft.
 * Dit is géén vliegzone-check: die gebeurt in de simulatie en op de server.
 * @returns {string[]} lijst met fouten (leeg = ok)
 */
export function validateCommands(commands) {
  if (!Array.isArray(commands)) return ["Commando's moeten een lijst zijn"];
  const errors = [];
  commands.forEach((command, i) => {
    const params = COMMANDS[command?.cmd];
    if (!params) {
      errors.push(`#${i}: onbekend commando "${command?.cmd}"`);
      return;
    }
    for (const param of params) {
      if (typeof command[param] !== 'number' || Number.isNaN(command[param])) {
        errors.push(`#${i} ${command.cmd}: "${param}" moet een getal zijn`);
      }
    }
  });
  return errors;
}

/** Websocket-URL van de server (via de Vite-proxy op /ws). */
export const serverUrl = () =>
  `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
