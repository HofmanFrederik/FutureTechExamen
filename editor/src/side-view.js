// Zijaanzicht: laat zien hoe hoog het geselecteerde element is.
import { LIMITS } from '@drone-academy/shared';
import { HOOP_RADIUS } from './level.js';
import { svg } from './map.js';

const GROUND = 165; // y-positie van de grond in de tekening
const TAKEOFF_Z = 50;

export function drawSideView(root, item) {
  const y = (z) => GROUND - z;
  root.setAttribute('viewBox', `0 0 100 ${GROUND + 14}`);
  root.replaceChildren();

  const line = (z, className, label) => {
    svg('path', { d: `M0 ${y(z)}H100`, class: className }, root);
    svg('text', { x: 100, y: y(z) - 3, 'text-anchor': 'end' }, root).textContent = label;
  };
  line(LIMITS.maxHeightCm, 'ceiling', `max ${LIMITS.maxHeightCm}`);
  line(TAKEOFF_Z, 'takeoff', `opstijgen ${TAKEOFF_Z}`);
  svg('path', { d: `M0 ${GROUND}H100`, class: 'ground' }, root);

  const shape = (tag, attributes) => svg(tag, { ...attributes, class: `shape ${item.type}` }, root);
  if (item.type === 'hoop') {
    shape('ellipse', { cx: 40, cy: y(item.z), rx: 13, ry: HOOP_RADIUS });
  } else if (item.type === 'coin') {
    shape('circle', { cx: 40, cy: y(item.z), r: 8 });
  } else if (item.type === 'wall') {
    shape('rect', { x: 32, y: y(item.h), width: 16, height: item.h });
  } else if (item.type === 'charger') {
    shape('rect', { x: 26, y: GROUND - 4, width: 28, height: 4 });
  } else if (item.type === 'lava') {
    shape('rect', { x: 10, y: GROUND - 6, width: 60, height: 6 });
  } else {
    // Finish: plat op de grond, even breed als de straal hier getekend.
    shape('rect', { x: 40 - item.z / 2, y: GROUND - 4, width: item.z, height: 4 });
  }
}
