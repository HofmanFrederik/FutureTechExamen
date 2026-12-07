// Gsm-editor: npm run dev -w editor (bereikbaar op je netwerk-IP, poort 5174)
import { message, MESSAGE_TYPES, serverUrl } from '@drone-academy/shared';
import { checkLevel } from './check.js';
import { emptyLevel, FIELDS, HOOP_RADIUS, NAMES, newItem, parseLevel } from './level.js';

const SNAP = 10; // cm
const STORAGE_KEY = 'drone-academy-level';
// Volgorde van tekenen: kleine elementen bovenaan, zodat je ze kan aanraken.
const LAYERS = ['lava', 'wall', 'finish', 'hoop', 'coin'];

const $ = (id) => document.getElementById(id);
const map = $('map');

const level = parseLevel(localStorage.getItem(STORAGE_KEY));
const [width, depth] = level.zone;
let selected = null;
let problems = [];

// ---------- Kaart (bovenaanzicht, start linksonder) ----------

function svg(tag, attributes, parent) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  parent?.append(element);
  return element;
}

function drawGrid() {
  const grid = svg('g', { class: 'grid' }, map);
  svg('rect', { x: 0, y: 0, width, height: depth, class: 'zone' }, grid);
  for (let x = 50; x < width; x += 50) svg('line', { x1: x, y1: 0, x2: x, y2: depth }, grid);
  for (let y = 50; y < depth; y += 50) {
    svg('line', { x1: 0, y1: depth - y, x2: width, y2: depth - y }, grid);
  }
  svg('circle', { cx: 0, cy: depth, r: 9, class: 'start' }, grid);
  svg('text', { x: 12, y: depth + 14 }, grid).textContent = 'start';
  svg('text', { x: width, y: -7, 'text-anchor': 'end' }, grid).textContent =
    `${width} × ${depth} cm`;
}

function drawShape(item, group) {
  if (item.type === 'lava') {
    svg('rect', { x: -item.w / 2, y: -item.h / 2, width: item.w, height: item.h }, group);
  } else if (item.type === 'wall') {
    svg('rect', { class: 'hit', x: -item.w / 2, y: -14, width: item.w, height: 28 }, group);
    svg('rect', { x: -item.w / 2, y: -5, width: item.w, height: 10 }, group);
  } else if (item.type === 'hoop') {
    const r = HOOP_RADIUS;
    svg('rect', { class: 'hit', x: -r, y: -16, width: 2 * r, height: 32 }, group);
    svg('line', { x1: -r, y1: 0, x2: r, y2: 0 }, group);
    svg('circle', { cx: -r, cy: 0, r: 6 }, group);
    svg('circle', { cx: r, cy: 0, r: 6 }, group);
  } else if (item.type === 'coin') {
    svg('circle', { class: 'hit', r: 18 }, group);
    svg('circle', { r: 9 }, group);
  } else {
    svg('circle', { r: 18 }, group);
    svg('text', { 'text-anchor': 'middle', y: 7 }, group).textContent = '🏁';
  }
}

const itemsLayer = () => map.querySelector('.items') ?? svg('g', { class: 'items' }, map);

function drawItems() {
  const layer = itemsLayer();
  layer.replaceChildren();
  const order = [...level.items].sort((a, b) => LAYERS.indexOf(a.type) - LAYERS.indexOf(b.type));
  for (const item of order) {
    const index = level.items.indexOf(item);
    const bad = problems.some((problem) => problem.index === index);
    const classes = ['item', item.type, item === selected && 'selected', bad && 'bad'];
    // In SVG loopt y naar beneden en draait een hoek met de klok mee.
    const group = svg(
      'g',
      {
        class: classes.filter(Boolean).join(' '),
        transform: `translate(${item.x} ${depth - item.y}) rotate(${-(item.rot ?? 0)})`,
      },
      layer,
    );
    group.dataset.index = index;
    drawShape(item, group);
  }
}

/** Positie van de vinger in level-coördinaten. */
function pointerPosition(event) {
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
    map.getScreenCTM().inverse(),
  );
  return { x: point.x, y: depth - point.y };
}

const clamp = (value, max) => Math.min(max, Math.max(0, Math.round(value / SNAP) * SNAP));

let drag = null;

map.addEventListener('pointerdown', (event) => {
  if (drag) return; // tweede vinger negeren
  const group = event.target.closest('.item');
  select(group ? level.items[group.dataset.index] : null);
  if (!selected) return;
  const { x, y } = pointerPosition(event);
  drag = { id: event.pointerId, dx: selected.x - x, dy: selected.y - y };
  map.setPointerCapture(event.pointerId);
});

map.addEventListener('pointermove', (event) => {
  if (drag?.id !== event.pointerId) return;
  const { x, y } = pointerPosition(event);
  selected.x = clamp(x + drag.dx, width);
  selected.y = clamp(y + drag.dy, depth);
  update();
});

for (const type of ['pointerup', 'pointercancel']) {
  map.addEventListener(type, (event) => {
    if (drag?.id === event.pointerId) drag = null;
  });
}

// ---------- Toevoegen en aanpassen ----------

/** Eerste vrije plek, beginnend in het midden van de zone. */
function freeSpot() {
  for (let n = 0; ; n++) {
    const x = clamp(width / 2 + (n % 5) * 30, width);
    const y = clamp(depth / 2 - Math.floor(n / 5) * 30, depth);
    const taken = level.items.some((item) => item.x === x && item.y === y);
    if (!taken || n >= 25) return [x, y];
  }
}

function add(type) {
  // Er is maar één finish: opnieuw tikken selecteert de bestaande.
  const existing = type === 'finish' && level.items.find((item) => item.type === 'finish');
  const item = existing || newItem(type, ...freeSpot());
  if (!existing) level.items.push(item);
  select(item);
}

function select(item) {
  selected = item;
  showPanel();
  update();
}

function showPanel() {
  $('panel').hidden = !selected;
  $('hint').hidden = Boolean(selected);
  if (!selected) return;

  $('panel-title').textContent = NAMES[selected.type];
  $('fields').replaceChildren(
    ...Object.entries(FIELDS[selected.type]).map(([key, [label, min, max]]) => {
      const row = document.createElement('label');
      const input = document.createElement('input');
      const value = document.createElement('output');
      Object.assign(input, { type: 'range', min, max, step: key === 'rot' ? 15 : 5 });
      input.value = selected[key];
      value.textContent = selected[key];
      input.addEventListener('input', () => {
        selected[key] = Number(input.value);
        value.textContent = input.value;
        update();
      });
      row.append(label, input, value);
      return row;
    }),
  );
}

// ---------- Controleren, bewaren en versturen ----------

let socket;
let pending = null; // verstuurd level dat nog niet terugkwam van de server

function setStatus(text) {
  $('status').textContent = text;
}

function update() {
  problems = checkLevel(level);
  const saved = JSON.stringify(level);
  // Na een wijziging klopt de melding over het versturen niet meer.
  if (saved !== localStorage.getItem(STORAGE_KEY)) setStatus('');
  localStorage.setItem(STORAGE_KEY, saved);
  drawItems();

  const list = problems.length ? problems.map((p) => p.text) : ['✅ Level is haalbaar.'];
  $('problems').replaceChildren(
    ...[...new Set(list)].map((textContent) =>
      Object.assign(document.createElement('li'), { textContent }),
    ),
  );
  $('problems').classList.toggle('ok', !problems.length);
  updateSendButton();
}

function updateSendButton() {
  const connected = socket?.readyState === WebSocket.OPEN;
  $('send').disabled = !connected || problems.length > 0;
  $('connection').textContent = connected ? '🟢 verbonden' : '🔴 geen server';
}

/** Stuurt een level (zie contract) naar de server. */
function sendLevel() {
  if (checkLevel(level).length || socket.readyState !== WebSocket.OPEN) return;
  const text = message(MESSAGE_TYPES.level, level);
  socket.send(text);
  setStatus('Versturen…');
  clearTimeout(pending?.timer);
  pending = {
    data: JSON.stringify(level),
    timer: setTimeout(() => setStatus('⚠️ Geen bevestiging van de server.'), 3000),
  };
}

function connect() {
  socket = new WebSocket(serverUrl());
  socket.addEventListener('open', updateSendButton);
  socket.addEventListener('close', () => {
    updateSendButton();
    setTimeout(connect, 2000);
  });
  // De server stuurt elk level naar iedereen, ook terug naar ons: dat is de bevestiging.
  socket.addEventListener('message', (event) => {
    const { type, data } = JSON.parse(event.data);
    if (type !== MESSAGE_TYPES.level || JSON.stringify(data) !== pending?.data) return;
    clearTimeout(pending.timer);
    pending = null;
    setStatus('🚀 Level verstuurd!');
  });
}

for (const button of document.querySelectorAll('[data-add]')) {
  button.addEventListener('click', () => add(button.dataset.add));
}

$('delete').addEventListener('click', () => {
  level.items.splice(level.items.indexOf(selected), 1);
  select(null);
});

$('clear').addEventListener('click', () => {
  if (!confirm('Heel het level wissen?')) return;
  level.items = emptyLevel().items;
  select(null);
});

$('send').addEventListener('click', sendLevel);

map.setAttribute('viewBox', `-20 -20 ${width + 40} ${depth + 40}`);
drawGrid();
connect();
select(null);
