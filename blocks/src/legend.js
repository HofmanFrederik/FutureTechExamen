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
 * @param {object | undefined} level  Toont alleen wat in dit level staat; zonder level alles.
 * @returns {HTMLDetailsElement}
 */
export function createLegend(level) {
  const present = level && new Set(level.items.map((item) => item.type));
  const legend = document.createElement('details');
  legend.className = 'da-legend';
  // Op een klein scherm dicht: daar is elke regel kostbaar.
  legend.open = !window.matchMedia('(max-width: 600px)').matches;

  const summary = document.createElement('summary');
  summary.textContent = 'Wat zie je?';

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

  legend.append(summary, list);
  return legend;
}
