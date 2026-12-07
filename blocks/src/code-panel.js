// Live Python-paneel naast de blokjes (issue #14). Bruikbaar op de testpagina en het grote scherm.
import { toPythonLines } from './python.js';
import './code-panel.css';

// Heel kleine kleuring: commentaar, sleutelwoorden en getallen. Al de rest blijft gewone tekst.
const TOKENS = /(#.*$)|\b(def|for|in|range|pass)\b|(\b\d+(?:\.\d+)?\b)/g;
const CLASSES = ['da-code__comment', 'da-code__keyword', 'da-code__number'];

/** Zet een regel code om naar tekstknopen en <span>s (zonder innerHTML). */
function highlight(text) {
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(TOKENS)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const span = document.createElement('span');
    span.className = CLASSES[match.slice(1).findIndex(Boolean)];
    span.textContent = match[0];
    parts.push(span);
    last = match.index + match[0].length;
  }
  parts.push(text.slice(last));
  return parts;
}

/**
 * Toont de Python-code van de blokjes en houdt ze live bij.
 * Elke regel krijgt de kleur van zijn blok, zo zie je wat bij wat hoort.
 *
 * @param {HTMLElement} container
 * @param {import('blockly').WorkspaceSvg} workspace
 * @returns {{ update: () => void, destroy: () => void }}
 */
export function createCodePanel(container, workspace) {
  const pre = document.createElement('pre');
  pre.className = 'da-code';
  pre.setAttribute('aria-label', 'Jouw programma in Python');
  const code = document.createElement('code');
  pre.append(code);
  container.replaceChildren(pre);

  const update = () => {
    code.replaceChildren(
      ...toPythonLines(workspace).map(({ text, block }) => {
        const row = document.createElement('span');
        row.className = 'da-code__line';
        if (block) row.style.setProperty('--da-line-colour', block.getColour());
        row.append(...highlight(text));
        return row;
      }),
    );
  };

  const listener = (event) => {
    if (!event.isUiEvent) update();
  };
  workspace.addChangeListener(listener);
  update();

  return {
    update,
    destroy() {
      workspace.removeChangeListener(listener);
      container.replaceChildren();
    },
  };
}
