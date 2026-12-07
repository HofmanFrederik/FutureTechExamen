// Legende bij de 3D-wereld: wat stelt elke kleur voor?
// De kleuren komen uit world/src/config/drone.js: verandert Elian ze daar, pas ze hier ook aan.
import './legend.css';

const ITEMS = [
  { key: 'drone', label: 'Jouw drone', colour: '#4aa3ff', shape: 'dot' },
  { key: 'finish', label: 'Finish', colour: '#ffffff', shape: 'ring' },
  { key: 'hoop', label: 'Hoepel', colour: '#39ff6a', shape: 'ring' },
  { key: 'coin', label: 'Munt', colour: '#ffd700', shape: 'dot' },
  { key: 'lava', label: 'Lava', colour: '#ff3b30', shape: 'square' },
  { key: 'wall', label: 'Muur', colour: '#4aa3ff', shape: 'square' },
  { key: 'moving', label: 'Drone onderweg', colour: '#ff9f0a', shape: 'dot' },
  { key: 'spare', label: 'Reservedrone', colour: '#888888', shape: 'dot' },
];
const ALWAYS = ['drone', 'moving', 'spare'];

/**
 * Een knop "Wat zie je?" die de legende in een popup opent.
 *
 * Bewust een `popover` en geen modaal venster: de STOP-knop moet altijd aanklikbaar blijven.
 *
 * @param {object | undefined} level  Toont alleen wat in dit level staat; zonder level alles.
 * @returns {HTMLDivElement}
 */
export function createLegend(level) {
  const present = level && new Set(level.items.map((item) => item.type));

  const popup = document.createElement('div');
  popup.className = 'da-legend__popup';
  popup.popover = 'auto'; // sluit met Escape of door ernaast te tikken
  popup.setAttribute('role', 'dialog');
  popup.setAttribute('aria-label', 'Wat zie je?');

  const title = document.createElement('h3');
  title.textContent = 'Wat zie je?';

  const list = document.createElement('ul');
  for (const { key, label, colour, shape } of ITEMS) {
    if (present && !present.has(key) && !ALWAYS.includes(key)) continue;
    const swatch = document.createElement('span');
    swatch.className = `da-legend__swatch da-legend__swatch--${shape}`;
    swatch.style.setProperty('--da-swatch', colour);
    swatch.setAttribute('aria-hidden', 'true');
    const item = document.createElement('li');
    item.append(swatch, label);
    list.append(item);
  }

  const button = (label, className, action) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = className;
    el.textContent = label;
    el.popoverTargetElement = popup;
    el.popoverTargetAction = action;
    return el;
  };

  popup.append(title, list, button('Sluiten', 'da-legend__close', 'hide'));

  const legend = document.createElement('div');
  legend.className = 'da-legend';
  legend.append(button('❓ Wat zie je?', 'da-legend__open', 'toggle'), popup);
  return legend;
}
