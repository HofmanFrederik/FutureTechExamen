// Gsm-editor: npm run dev -w editor (bereikbaar op je netwerk-IP, poort 5174)
import { checkLevel } from './check.js';
import { createConnection } from './connection.js';
import {
  droneCount,
  EXAMPLES,
  fitInZone,
  HINT_LENGTH,
  INFO_LENGTH,
  MAX_BLOCKS,
  MAX_DRONES,
  NAME_LENGTH,
  newInfo,
  newItem,
  parseInfo,
  parseItems,
  STAR_OPTIONS,
  toContract,
  TYPES,
  withStart,
  ZONE,
} from './level.js';
import { createMap } from './map.js';
import { routeItems } from './route.js';
import { createScene3d } from './scene3d.js';
import { drawSideView } from './side-view.js';

const STORAGE_KEY = 'drone-academy-items';
const HELP_KEY = 'drone-academy-help-seen';
const VIEW_KEY = 'drone-academy-view';
const INFO_KEY = 'drone-academy-info';

const $ = (id) => document.getElementById(id);
const create = (tag, properties = {}) => Object.assign(document.createElement(tag), properties);
const icon = (type) => `<svg class="icon" aria-hidden="true"><use href="#i-${type}"/></svg>`;

let items = parseItems(localStorage.getItem(STORAGE_KEY));
let info = parseInfo(localStorage.getItem(INFO_KEY)); // naam, uitleg en sterregels
let selected = null;
let problems = [];
const history = []; // vorige toestanden, voor "ongedaan maken"
let sent = null; // laatst bevestigde level
let sendFailed = false;
let showAllProblems = false;
let viewBeforeRoute = null; // niet null = tekenstand; onthoudt de weergave van ervoor

const handlers = {
  onSelect: select,
  onDragStart: remember,
  onDrag(item, x, y) {
    Object.assign(item, { x, y });
    fitInZone(item);
    render();
  },
  // Enkel in 3D: het pijltje boven een onderdeel kiest de hoogte.
  onHeight(item, key, value) {
    item[key] = value;
    fitInZone(item);
    syncFields.forEach((sync) => sync());
    render();
  },
  // Enkel in tekenstand: de getekende lijn wordt hoepels en een finish.
  onRoute(points) {
    const route = routeItems(points);
    if (!route) {
      toast('Teken een langere lijn');
      return;
    }
    remember();
    // Muren, lava en munten blijven staan; de oude hoepels en finish worden vervangen.
    items = [...items.filter((item) => item.type !== 'hoop' && item.type !== 'finish'), ...route];
    stopRoute();
    toast(`Route gemaakt met ${route.length - 1} hoepel${route.length > 2 ? 's' : ''}`);
  },
};
const map = createMap($('map'), handlers);
const scene3d = createScene3d($('map3d'), handlers);
let view = localStorage.getItem(VIEW_KEY) === 'top' ? 'top' : '3d';
const activeView = () => (view === '3d' ? scene3d : map);

const connection = createConnection({
  onChange: () => renderFooter(),
  onResult(level) {
    sent = level;
    sendFailed = !level;
    if (level) toast('Level staat op het grote scherm');
    renderFooter();
  },
});

// ---------- Wijzigen ----------

/** Bewaart de huidige toestand vóór een wijziging. */
function remember() {
  const state = JSON.stringify(items);
  if (history.at(-1) !== state) history.push(state);
  if (history.length > 50) history.shift();
}

function undo() {
  if (!history.length) return;
  items = parseItems(history.pop());
  select(null);
}

function select(item) {
  if (item !== selected) {
    selected = item;
    renderInspector();
  }
  render();
}

/** Een vrije plek voor een nieuw element, vanaf het midden van de zone. */
function freeSpot() {
  const offsets = [0, 1, -1, 2, -2];
  for (const dy of offsets) {
    for (const dx of offsets) {
      const x = ZONE[0] / 2 + dx * 50;
      const y = ZONE[1] / 2 + dy * 50;
      if (!items.some((item) => Math.hypot(item.x - x, item.y - y) < 40)) return [x, y];
    }
  }
  return [ZONE[0] / 2, ZONE[1] / 2];
}

function add(type, position) {
  stopRoute();
  // Er is maar één finish: opnieuw kiezen verplaatst of selecteert de bestaande.
  const finish = type === 'finish' && items.find((item) => item.type === 'finish');
  if (finish) {
    if (position) {
      remember();
      fitInZone(Object.assign(finish, position));
    }
    select(finish);
    return;
  }
  remember();
  const item = position ? newItem(type, position.x, position.y) : newItem(type, ...freeSpot());
  items.push(item);
  select(item);
}

function remove() {
  if (!selected || selected.type === 'charger') return; // de startplek blijft altijd
  remember();
  items.splice(items.indexOf(selected), 1);
  select(null);
}

function duplicate() {
  remember();
  const copy = fitInZone({ ...selected, x: selected.x + 40, y: selected.y - 40 });
  items.push(copy);
  select(copy);
}

function rotate() {
  remember();
  selected.rot = (selected.rot + 45) % 180;
  fitInZone(selected); // een gedraaide muur mag niet buiten de zone steken
  render();
}

function replaceLevel(next, message, nextInfo = newInfo()) {
  stopRoute();
  remember();
  items = withStart(next.map((item) => ({ ...item })));
  setInfo(nextInfo);
  select(null);
  toast(message);
}

// ---------- Route tekenen ----------

function showRouteMode(on) {
  map.setDrawing(on);
  $('route').setAttribute('aria-pressed', on);
  $('route').textContent = on ? 'Stoppen' : 'Teken route';
  $('map').classList.toggle('drawing', on);
}

function startRoute() {
  viewBeforeRoute = view;
  setView('top'); // tekenen kan alleen op het bovenaanzicht
  showRouteMode(true);
  select(null);
  toast('Teken met je vinger een lijn vanaf de start');
}

/** @param {string} [nextView]  Weergave na het tekenen, standaard die van ervoor. */
function stopRoute(nextView = viewBeforeRoute) {
  if (viewBeforeRoute === null) return;
  viewBeforeRoute = null;
  showRouteMode(false);
  setView(nextView);
  select(null);
}

// ---------- Tekenen ----------

function render() {
  problems = checkLevel(items);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  const bad = new Set(problems.map((problem) => problem.item));
  map.draw(items, selected, bad);
  scene3d.draw(items, selected, bad);
  $('empty').hidden = viewBeforeRoute !== null || items.some((item) => item.type !== 'charger');
  $('undo').disabled = !history.length;
  if (selected) drawSideView($('side-view'), selected);
  renderFooter();
}

function renderInspector() {
  $('inspector').hidden = !selected;
  $('palette').hidden = Boolean(selected);
  if (!selected) return;

  const { name, rule, fields } = TYPES[selected.type];
  $('inspector-icon').innerHTML = icon(selected.type);
  $('inspector-title').textContent = name;
  $('inspector-rule').textContent = rule;
  $('rotate').hidden = !('rot' in TYPES[selected.type].defaults);
  $('duplicate').hidden = selected.type === 'finish' || selected.type === 'charger';
  $('delete').hidden = selected.type === 'charger';
  syncFields = [];
  $('fields').replaceChildren(...Object.entries(fields).map(([key, field]) => slider(key, field)));
}

// Zet elke schuifbalk opnieuw op de waarde van het element (fitInZone kan een andere waarde aanpassen).
let syncFields = [];

function slider(key, [label, min, max, step]) {
  const row = create('label', { className: 'field' });
  const head = create('span', { className: 'field-head' });
  const value = create('output', { textContent: `${selected[key]} cm` });
  const input = create('input', { type: 'range', min, max, step });
  input.value = selected[key];
  // Gevuld deel van de schuifbalk (CSS --fill), Chrome tekent dat niet zelf.
  const fill = () =>
    input.style.setProperty('--fill', `${((input.value - min) / (max - min)) * 100}%`);
  fill();
  syncFields.push(() => {
    input.value = selected[key];
    value.textContent = `${selected[key]} cm`;
    fill();
  });
  let changing = false;
  input.addEventListener('input', () => {
    if (!changing) remember(); // één stap "ongedaan maken" per veeg
    changing = true;
    selected[key] = Number(input.value);
    fitInZone(selected);
    syncFields.forEach((sync) => sync());
    render();
  });
  input.addEventListener('change', () => (changing = false));
  head.append(create('span', { textContent: label }), value);
  row.append(head, input);
  return row;
}

function setView(next) {
  view = next;
  localStorage.setItem(VIEW_KEY, view);
  // toggleAttribute: de kaart is een SVG, en daar doet de eigenschap .hidden niets.
  $('map').toggleAttribute('hidden', view !== 'top');
  $('map3d').hidden = view !== '3d';
  scene3d.setActive(view === '3d');
  document.querySelectorAll('[data-view]').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.view === view);
  });
}

function renderFooter() {
  const connected = connection.connected();
  const level = JSON.stringify(toContract(items, info));
  const isSent = sent === level;

  $('connection').className = connected ? 'pill online' : 'pill offline';
  $('connection').textContent = connected ? 'Verbonden' : 'Geen server';

  const drones = droneCount(items);
  $('drones').textContent = `${drones} / ${MAX_DRONES} drones`;
  $('meter').value = Math.min(drones, MAX_DRONES);

  const status = $('status');
  status.className = problems.length ? 'warning' : 'ready';
  const list = showAllProblems ? problems : problems.slice(0, 1);
  const rows = list.map((problem) => {
    const button = create('button', { className: 'problem', textContent: problem.text });
    button.disabled = !problem.item;
    button.addEventListener('click', () => select(problem.item));
    return button;
  });
  if (problems.length > 1) {
    const more = create('button', {
      className: 'more',
      textContent: showAllProblems ? 'Minder tonen' : `Nog ${problems.length - 1} tonen`,
    });
    more.addEventListener('click', () => {
      showAllProblems = !showAllProblems;
      renderFooter();
    });
    rows.push(more);
  }
  if (!problems.length) {
    let text = 'Level is haalbaar. Klaar om te versturen!';
    if (!connected) text = 'Level is haalbaar, maar de server is niet bereikbaar.';
    if (sendFailed) text = 'Geen antwoord van de server. Probeer opnieuw.';
    if (isSent) text = 'Verstuurd! Kijk op het grote scherm.';
    rows.push(create('p', { textContent: text }));
  }
  status.replaceChildren(...rows);

  $('send').disabled = !connected || problems.length > 0;
  $('send').textContent = isSent ? 'Opnieuw versturen' : 'Naar het grote scherm';
}

let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2200);
}

// ---------- Naam, uitleg, tip en sterren ----------

function setInfo(next) {
  info = next;
  localStorage.setItem(INFO_KEY, JSON.stringify(info));
  renderFooter();
}

/** Waarschuwt als een sterregel niet past bij wat er in het level staat. */
function starWarning({ rule }) {
  const has = (type) => items.some((item) => item.type === type);
  if (rule === 'hoops' && !has('hoop')) return 'Er staat nog geen hoepel in je level.';
  if (rule === 'coins' && !has('coin')) return 'Er staat nog geen munt in je level.';
  return '';
}

function starRow(row) {
  const star = info.stars[row.dataset.star];
  const select = create('select', {
    'aria-label': `Regel voor ster ${Number(row.dataset.star) + 2}`,
  });
  for (const [rule, label] of Object.entries(STAR_OPTIONS)) {
    select.append(create('option', { value: rule, textContent: label }));
  }
  select.value = star.rule;
  const [min, max] = MAX_BLOCKS;
  const blocks = create('input', { type: 'number', min, max, value: star.max });
  blocks.hidden = star.rule !== 'blocks';
  blocks.setAttribute('aria-label', 'Aantal blokjes');
  const warning = create('small', { className: 'star-warning', textContent: starWarning(star) });

  select.addEventListener('change', () => {
    star.rule = select.value;
    setInfo(info);
    renderInfo();
  });
  blocks.addEventListener('change', () => {
    star.max = Math.min(max, Math.max(min, Math.round(Number(blocks.value)) || star.max));
    blocks.value = star.max;
    setInfo(info);
  });
  row.replaceChildren(row.firstElementChild, select, blocks);
  if (warning.textContent) row.after(warning);
}

function renderInfo() {
  $('info-name').value = info.name;
  $('info-text').value = info.info;
  $('info-hint').value = info.hint;
  document.querySelectorAll('.star-warning').forEach((warning) => warning.remove());
  document.querySelectorAll('[data-star]').forEach(starRow);
}

$('info-name').maxLength = NAME_LENGTH;
$('info-text').maxLength = INFO_LENGTH;
$('info-hint').maxLength = HINT_LENGTH;
$('info-name').addEventListener('input', () => setInfo({ ...info, name: $('info-name').value }));
$('info-text').addEventListener('input', () => setInfo({ ...info, info: $('info-text').value }));
$('info-hint').addEventListener('input', () => setInfo({ ...info, hint: $('info-hint').value }));
$('open-info').addEventListener('click', () => {
  renderInfo();
  $('level-info').showModal();
});

// ---------- Knoppen ----------

/** Onderdelen uit de balk: tikken voegt toe, slepen zet ze meteen op hun plek. */
function setUpPalette(button) {
  const type = button.dataset.add;
  const { name, rule } = TYPES[type];
  button.innerHTML = `${icon(type)}<span>${name}</span><small>${rule}</small>`;
  let start = null;
  let ghost = null;
  let dragged = false;

  const end = () => {
    ghost?.remove();
    ghost = null;
    start = null;
  };

  button.addEventListener('pointerdown', (event) => {
    start = [event.clientX, event.clientY];
    dragged = false;
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener('pointermove', (event) => {
    if (!start) return;
    if (!ghost) {
      if (Math.hypot(event.clientX - start[0], event.clientY - start[1]) < 8) return;
      dragged = true;
      ghost = create('div', { className: 'ghost', innerHTML: icon(type) });
      document.body.append(ghost);
    }
    ghost.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
  });
  button.addEventListener('pointerup', (event) => {
    const position = activeView().toLevel(event.clientX, event.clientY);
    if (dragged && activeView().contains(position)) add(type, position);
    end();
  });
  button.addEventListener('pointercancel', end);
  // "click" werkt ook met het toetsenbord; na slepen telt hij niet mee.
  button.addEventListener('click', () => {
    if (!dragged) add(type);
    dragged = false;
  });
}

document.querySelectorAll('[data-add]').forEach(setUpPalette);

for (const example of EXAMPLES) {
  const button = create('button', { className: 'example' });
  button.append(
    create('strong', { textContent: example.name }),
    create('span', { textContent: example.text }),
  );
  button.addEventListener('click', () => {
    $('examples').close();
    replaceLevel(example.items, `Voorbeeld "${example.name}" geladen`, {
      ...newInfo(),
      name: example.name,
      info: example.text,
    });
  });
  $('example-list').append(button);
}

$('undo').addEventListener('click', undo);
$('open-examples').addEventListener('click', () => $('examples').showModal());
$('open-help').addEventListener('click', () => $('help').showModal());
$('clear').addEventListener('click', () => {
  $('examples').close();
  replaceLevel([], 'Level gewist');
});
$('done').addEventListener('click', () => select(null));
$('rotate').addEventListener('click', rotate);
$('duplicate').addEventListener('click', duplicate);
$('delete').addEventListener('click', remove);
$('send').addEventListener('click', () => {
  if (checkLevel(items).length) return;
  sent = null;
  sendFailed = false;
  connection.send(toContract(items, info));
});
document.querySelectorAll('[data-view]').forEach((button) => {
  button.addEventListener('click', () => {
    stopRoute(button.dataset.view);
    setView(button.dataset.view);
  });
});
$('route').addEventListener('click', () => (viewBeforeRoute === null ? startRoute() : stopRoute()));
$('help').addEventListener('close', () => localStorage.setItem(HELP_KEY, '1'));

window.addEventListener('keydown', (event) => {
  if (event.target.closest('input, dialog')) return;
  if (event.key === 'Escape') stopRoute();
  if (event.key === 'Delete' || event.key === 'Backspace') remove();
  if (event.key === 'z' && (event.ctrlKey || event.metaKey)) undo();
});

setView(view);
renderInspector();
render();
if (!localStorage.getItem(HELP_KEY)) $('help').showModal();
