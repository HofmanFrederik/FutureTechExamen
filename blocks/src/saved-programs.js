// Het programma van de leerling per missie bewaren, zodat wisselen of herladen niets wist.
import * as Blockly from 'blockly';

const PREFIX = 'drone-academy:program:';

export function saveProgram(key, workspace) {
  try {
    const state = Blockly.serialization.workspaces.save(workspace);
    localStorage.setItem(PREFIX + key, JSON.stringify(state));
  } catch {
    // Geen opslag (privévenster): dan wordt er gewoon niets bewaard.
  }
}

/** De bewaarde werkruimte, of null als er niets (leesbaars) is. */
export function loadProgram(key) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key));
  } catch {
    return null;
  }
}

/** Wist alle bewaarde programma's. */
export function clearPrograms() {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // Geen opslag: er valt niets te wissen.
  }
}
