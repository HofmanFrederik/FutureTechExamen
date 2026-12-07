// De kaart: bovenaanzicht van de vliegzone. Start linksonder, x naar rechts, y naar boven.
import { halfSize, HOOP_RADIUS, ZONE } from './level.js';

const [WIDTH, DEPTH] = ZONE;
// Volgorde van tekenen: kleine elementen bovenaan, zodat je ze kan aanraken.
const LAYERS = ['lava', 'finish', 'wall', 'charger', 'hoop', 'coin'];

export function svg(tag, attributes = {}, parent) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  parent?.append(element);
  return element;
}

const text = (parent, content, attributes) => {
  svg('text', attributes, parent).textContent = content;
};

function drawBackground(root) {
  const defs = svg('defs', {}, root);

  const lava = svg('linearGradient', { id: 'lava', x1: 0, y1: 0, x2: 1, y2: 1 }, defs);
  svg('stop', { offset: 0, 'stop-color': '#ff9a3d' }, lava);
  svg('stop', { offset: 1, 'stop-color': '#e5383b' }, lava);

  const bricks = svg(
    'pattern',
    { id: 'bricks', width: 20, height: 12, patternUnits: 'userSpaceOnUse' },
    defs,
  );
  svg('rect', { width: 20, height: 12, fill: '#8a96a8' }, bricks);
  svg('path', { d: 'M0 6H20M5 0V6M15 6V12', stroke: '#eef1f5', 'stroke-width': 1.2 }, bricks);

  const checker = svg(
    'pattern',
    { id: 'checker', width: 12, height: 12, patternUnits: 'userSpaceOnUse' },
    defs,
  );
  svg('rect', { width: 12, height: 12, fill: '#fff' }, checker);
  svg('path', { d: 'M0 0h6v6H0zM6 6h6v6H6z', fill: '#1d2733' }, checker);

  const grid = svg('g', { class: 'grid' }, root);
  svg('rect', { x: 0, y: 0, width: WIDTH, height: DEPTH, rx: 6, class: 'floor' }, grid);
  for (let v = 10; v < Math.max(WIDTH, DEPTH); v += 10) {
    const major = v % 50 === 0 ? 'major' : '';
    if (v < WIDTH) svg('line', { x1: v, y1: 0, x2: v, y2: DEPTH, class: major }, grid);
    if (v < DEPTH)
      svg('line', { x1: 0, y1: DEPTH - v, x2: WIDTH, y2: DEPTH - v, class: major }, grid);
  }
  for (let m = 0; m <= WIDTH; m += 100) {
    text(grid, `${m / 100} m`, { x: m, y: DEPTH + 14, class: 'axis', 'text-anchor': 'middle' });
  }
  for (let m = 100; m <= DEPTH; m += 100) {
    text(grid, `${m / 100} m`, { x: -6, y: DEPTH - m + 3, class: 'axis', 'text-anchor': 'end' });
  }
}

/** Startplek: de drone kijkt naar rechts (+x). */
function drawStart(group) {
  const start = svg('g', { class: 'start' }, group);
  svg('circle', { r: 20, class: 'hit' }, start);
  svg('circle', { r: 13, class: 'pad' }, start);
  svg('path', { d: 'M-6 -6L6 6M-6 6L6 -6', class: 'arms' }, start);
  for (const [cx, cy] of [
    [-6, -6],
    [6, -6],
    [-6, 6],
    [6, 6],
  ]) {
    svg('circle', { cx, cy, r: 3.5, class: 'rotor' }, start);
  }
  svg('path', { d: 'M16 -5L24 0L16 5Z', class: 'heading' }, start);
}

function drawShape(item, group) {
  const [hx, hy] = halfSize(item);
  if (item.type === 'charger') {
    drawStart(group);
  } else if (item.type === 'lava') {
    svg('rect', { x: -hx, y: -hy, width: 2 * hx, height: 2 * hy, rx: 6, class: 'shape' }, group);
    for (let y = -hy + 14; y < hy - 4; y += 20) {
      let d = `M${-hx + 6} ${y}`;
      for (let x = -hx + 6; x + 14 <= hx - 4; x += 14) d += 'q3.5 -5 7 0t7 0';
      svg('path', { d, class: 'wave' }, group);
    }
  } else if (item.type === 'wall') {
    svg('rect', { x: -hx, y: -13, width: 2 * hx, height: 26, class: 'hit' }, group);
    svg('rect', { x: -hx, y: -6, width: 2 * hx, height: 12, rx: 2, class: 'shape' }, group);
  } else if (item.type === 'finish') {
    svg('circle', { r: hx, class: 'shape' }, group);
    svg('path', { d: 'M0 0V-32', class: 'pole' }, group);
    svg('path', { d: 'M0 -32h20l-5 7l5 7H0Z', class: 'flag' }, group);
  } else if (item.type === 'hoop') {
    const r = HOOP_RADIUS;
    svg('rect', { x: -r, y: -16, width: 2 * r, height: 32, class: 'hit' }, group);
    // Pijl: hier vlieg je erdoor (beide kanten mag).
    svg('path', { d: 'M0 -18V18M-5 -12L0 -18L5 -12M-5 12L0 18L5 12', class: 'through' }, group);
    svg('path', { d: `M${-r} 0H${r}`, class: 'shape' }, group);
    svg('circle', { cx: -r, r: 5, class: 'post' }, group);
    svg('circle', { cx: r, r: 5, class: 'post' }, group);
  } else {
    svg('circle', { r: 18, class: 'hit' }, group);
    svg('circle', { r: 10, class: 'shape' }, group);
    svg('circle', { r: 5, class: 'inner' }, group);
  }
}

/** Kader rond het geselecteerde of foute element. */
function drawOutline(item, group, className) {
  let [hx, hy] = halfSize(item);
  if (item.type === 'hoop') [hx, hy] = [HOOP_RADIUS + 4, 16];
  else [hx, hy] = [Math.max(hx, 10), Math.max(hy, 10)];
  svg(
    'rect',
    { x: -hx - 6, y: -hy - 6, width: 2 * hx + 12, height: 2 * hy + 12, rx: 8, class: className },
    group,
  );
}

function heightLabel(item) {
  // Lava en finish liggen op de grond: geen hoogte te tonen.
  if (item.type === 'lava' || item.type === 'finish') return '';
  if (item.type === 'charger') return 'start';
  const height = item.type === 'wall' ? item.h : item.z;
  return `${height} cm`;
}

/**
 * Zet de kaart op in `root`.
 * @param handlers onSelect(item|null), onDragStart(), onDrag(item, x, y), onRoute(points)
 */
export function createMap(root, { onSelect, onDragStart, onDrag, onRoute }) {
  root.setAttribute('viewBox', `-30 -18 ${WIDTH + 48} ${DEPTH + 40}`);
  drawBackground(root);
  const layer = svg('g', {}, root);
  const guides = svg('g', { class: 'guides' }, root);
  let drawn = []; // elementen in de volgorde waarin ze getekend zijn
  let drag = null;
  const stroke = svg('polyline', { class: 'route' }, root); // de lijn die getekend wordt
  let drawing = false; // tekenstand: de vinger tekent een route in plaats van te slepen
  let line = null; // { id, points } zolang de vinger beneden is

  function setDrawing(on) {
    drawing = on;
    line = null;
    stroke.setAttribute('points', '');
  }

  function addPoint(event) {
    line.points.push(toLevel(event.clientX, event.clientY));
    stroke.setAttribute('points', line.points.map(({ x, y }) => `${x},${DEPTH - y}`).join(' '));
  }

  /** Positie van de vinger in level-coördinaten. */
  function toLevel(clientX, clientY) {
    const point = new DOMPoint(clientX, clientY).matrixTransform(root.getScreenCTM().inverse());
    return { x: point.x, y: DEPTH - point.y };
  }

  const contains = ({ x, y }) => x >= -10 && y >= -10 && x <= WIDTH + 10 && y <= DEPTH + 10;

  function showGuides() {
    guides.replaceChildren();
    if (!drag?.moved) return;
    const { x, y } = drag.item;
    svg('path', { d: `M0 ${DEPTH - y}H${x}V${DEPTH}` }, guides);
    const label = `${x} → · ${y} ↑`;
    text(guides, label, {
      x: Math.min(Math.max(x, 35), WIDTH - 35),
      y: y > DEPTH - 50 ? DEPTH - y + 40 : DEPTH - y - 38,
      'text-anchor': 'middle',
    });
  }

  function draw(items, selected, bad) {
    drawn = [...items].sort((a, b) => LAYERS.indexOf(a.type) - LAYERS.indexOf(b.type));
    layer.replaceChildren();
    drawn.forEach((item, index) => {
      const position = `translate(${item.x} ${DEPTH - item.y})`;
      const group = svg('g', { transform: position, class: `item ${item.type}` }, layer);
      group.dataset.index = index;
      // In SVG draait een hoek met de klok mee, in het level andersom.
      const turned = svg('g', { transform: `rotate(${-(item.rot ?? 0)})` }, group);
      if (bad.has(item)) drawOutline(item, turned, 'outline bad');
      if (item === selected) drawOutline(item, turned, 'outline selected');
      drawShape(item, turned);
      // Het label draait niet mee.
      text(group, heightLabel(item), {
        y: item.type === 'hoop' ? 30 : 24,
        class: 'height',
        'text-anchor': 'middle',
      });
    });
    showGuides();
  }

  root.addEventListener('pointerdown', (event) => {
    if (drag || line) return; // tweede vinger negeren
    if (drawing) {
      line = { id: event.pointerId, points: [] };
      root.setPointerCapture(event.pointerId);
      addPoint(event);
      return;
    }
    const group = event.target.closest('.item');
    const item = group ? drawn[group.dataset.index] : null;
    onSelect(item);
    if (!item) return;
    const { x, y } = toLevel(event.clientX, event.clientY);
    drag = { id: event.pointerId, item, dx: item.x - x, dy: item.y - y, moved: false };
    root.setPointerCapture(event.pointerId);
  });

  root.addEventListener('pointermove', (event) => {
    if (line?.id === event.pointerId) addPoint(event);
    if (drag?.id !== event.pointerId) return;
    const { x, y } = toLevel(event.clientX, event.clientY);
    const target = [x + drag.dx, y + drag.dy];
    if (!drag.moved) {
      // Een tik is nog geen sleepbeweging.
      if (Math.hypot(target[0] - drag.item.x, target[1] - drag.item.y) < 6) return;
      drag.moved = true;
      onDragStart();
    }
    onDrag(drag.item, ...target);
  });

  for (const type of ['pointerup', 'pointercancel']) {
    root.addEventListener(type, (event) => {
      if (line?.id === event.pointerId) {
        const { points } = line;
        line = null;
        stroke.setAttribute('points', '');
        if (type === 'pointerup') onRoute(points);
        return;
      }
      if (drag?.id !== event.pointerId) return;
      drag = null;
      showGuides();
    });
  }

  return { draw, toLevel, contains, setDrawing };
}
