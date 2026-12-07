// De knop "Ongedaan", zwevend rechtsboven in de werkruimte.
import './undo-button.css';

const ARROW = 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11';

function icon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', ARROW);
  svg.append(path);
  return svg;
}

export function createUndoButton() {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'da-undo';
  element.append(icon(), 'Ongedaan');
  element.disabled = true;

  const connect = (workspace) => {
    workspace.addChangeListener(() => {
      element.disabled = workspace.getUndoStack().length === 0;
    });
    element.addEventListener('click', () => workspace.undo(false));
  };

  return { element, connect };
}
