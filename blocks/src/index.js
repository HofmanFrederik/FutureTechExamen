// Publieke API van /blocks. Wordt gebruikt door /screen.
// TODO(Frederik): eigen drone-blokken definiëren en omzetten naar commando's.
import * as Blockly from 'blockly';
import { validateCommands } from '@drone-academy/shared';

/** Zet de Blockly-werkruimte op in `container` en geeft ze terug. */
export function createWorkspace(container) {
  return Blockly.inject(container, {
    toolbox: { kind: 'flyoutToolbox', contents: [] },
    trashcan: true,
  });
}

/** Zet de blokjes om naar een commandolijst volgens het contract. */
export function toCommands(_workspace) {
  const commands = [];
  const errors = validateCommands(commands);
  if (errors.length) throw new Error(errors.join('\n'));
  return commands;
}
