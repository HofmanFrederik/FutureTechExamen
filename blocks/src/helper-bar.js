// Balk boven de blokjes: wat moet ik nu doen, plus een grote knop "Ongedaan".
import { checkProgram } from './program-check.js';
import './helper-bar.css';

const ICONS = { tip: '💡', warning: '⚠️', ok: '✅' };

export function createHelperBar() {
  const element = document.createElement('div');
  element.className = 'da-helper';

  const text = document.createElement('p');
  text.className = 'da-helper__text';
  text.setAttribute('role', 'status');

  const undo = document.createElement('button');
  undo.type = 'button';
  undo.className = 'da-helper__undo';
  undo.textContent = '↶ Ongedaan';
  element.append(text, undo);

  const connect = (workspace) => {
    let marked = null;
    const update = () => {
      const result = checkProgram(workspace);
      const message = `${ICONS[result.level]} ${result.text}`;
      // Alleen bij een echte wijziging, anders leest een schermlezer alles opnieuw voor.
      if (text.textContent !== message) text.textContent = message;
      element.dataset.level = result.level;
      marked?.classList.remove('da-problem');
      marked = result.block?.getSvgRoot() ?? null;
      marked?.classList.add('da-problem');
    };
    workspace.addChangeListener((event) => {
      undo.disabled = workspace.getUndoStack().length === 0;
      if (!event.isUiEvent) update();
    });
    undo.addEventListener('click', () => workspace.undo(false));
    undo.disabled = true;
    update();
  };

  return { element, connect };
}
