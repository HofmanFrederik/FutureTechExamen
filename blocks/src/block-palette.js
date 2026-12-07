// Blokjes altijd in beeld onder de werkruimte: één tik hangt een blokje onder je programma.
import * as Blockly from 'blockly';
import { DIRECTIONS } from './definitions.js';
import './block-palette.css';

const TURNS = { left: '↺ links', right: '↻ rechts' };

const LABELS = {
  drone_takeoff: () => '⬆️ opstijgen',
  drone_land: () => '⬇️ landen',
  drone_move: ({ DIRECTION }) => DIRECTIONS[DIRECTION],
  drone_turn: ({ SIDE }) => TURNS[SIDE],
  drone_repeat: ({ TIMES }) => `🔁 herhaal ${TIMES} keer`,
  drone_start: () => '🚁 Start',
};

/** Het laatste blok in een keten; een "landen" onderaan blijft onderaan. */
function tail(first, type) {
  let last = first;
  while (last.getNextBlock()) {
    const next = last.getNextBlock();
    if (type !== 'drone_land' && next.type === 'drone_land' && !next.getNextBlock()) break;
    last = next;
  }
  return last;
}

/**
 * De aansluiting waar het volgende blokje komt. Eindigt het programma op een herhaal-blok,
 * dan gaat het blokje erin; "landen" en een nieuwe lus komen eronder.
 */
function targetConnection(workspace, type) {
  const start = workspace.getBlocksByType('drone_start', true)[0];
  if (!start) return null;
  let last = tail(start, type);
  const intoLoop = type !== 'drone_land' && type !== 'drone_repeat';
  while (intoLoop && last.type === 'drone_repeat') {
    const first = last.getInputTargetBlock('DO');
    if (!first) return last.getInput('DO').connection;
    last = tail(first, type);
  }
  return last.nextConnection;
}

function addBlock(workspace, { type, fields }) {
  const connection = targetConnection(workspace, type);
  // Zelfde groep: één keer "Ongedaan" haalt het blokje weer weg.
  Blockly.Events.setGroup(true);
  try {
    const block = Blockly.serialization.blocks.append({ type, fields }, workspace, {
      recordUndo: true,
    });
    if (!connection || !block.previousConnection) return;
    const below = connection.targetBlock();
    below?.previousConnection.disconnect();
    connection.connect(block.previousConnection);
    if (below && block.nextConnection) block.nextConnection.connect(below.previousConnection);
    // Schuif het nieuwe blokje in beeld.
    Blockly.renderManagement
      .finishQueuedRenders()
      .then(() => workspace.scrollBoundsIntoView(block.getBoundingRectangle()));
  } finally {
    Blockly.Events.setGroup(false);
  }
}

/** Gestippeld vak onder Start: hier komt je eerste blokje. */
function showDropZone(workspace) {
  const zone = Blockly.utils.dom.createSvgElement('g', {
    class: 'da-dropzone',
    'aria-hidden': 'true',
  });
  Blockly.utils.dom.createSvgElement('rect', { width: 190, height: 44, rx: 8 }, zone);
  const text = Blockly.utils.dom.createSvgElement('text', { x: 95, y: 27 }, zone);
  text.textContent = 'Hier komt je blokje';
  workspace.getCanvas().append(zone);

  const update = async () => {
    await Blockly.renderManagement.finishQueuedRenders();
    // Alleen als hulp bij een leeg programma: er staat enkel een Start-blok.
    const [block, ...others] = workspace.getAllBlocks(false);
    const empty = block?.type === 'drone_start' && !others.length && !workspace.isDragging();
    zone.style.display = empty ? '' : 'none';
    if (!empty) return;
    const { x } = block.getRelativeToSurfaceXY();
    zone.setAttribute('transform', `translate(${x}, ${block.nextConnection.y + 6})`);
    workspace.getCanvas().append(zone); // na clear() staat het vak er niet meer
  };
  workspace.addChangeListener(update);
  update();
}

export function createBlockPalette() {
  const element = document.createElement('div');
  element.className = 'da-palette';
  const tabs = document.createElement('div');
  tabs.className = 'da-palette__tabs';
  const list = document.createElement('div');
  list.className = 'da-palette__blocks';
  element.append(tabs, list);

  let workspace = null;
  let categories = [];
  let active = null;

  const button = (className, text, colour, onClick) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = className;
    item.textContent = text;
    item.style.setProperty('--da-colour', colour);
    item.addEventListener('click', onClick);
    return item;
  };

  const render = () => {
    const category = categories.find((c) => c.name === active) ?? categories[0];
    tabs.hidden = categories.length < 2;
    tabs.replaceChildren(
      ...categories.map((c) => {
        const tab = button('da-palette__tab', c.name, c.colour, () => {
          active = c.name;
          render();
        });
        tab.setAttribute('aria-pressed', String(c === category));
        return tab;
      }),
    );
    list.replaceChildren(
      ...(category?.contents ?? []).map((entry) => {
        const label = LABELS[entry.type]?.(entry.fields ?? {}) ?? entry.type;
        return button('da-palette__block', label, category.colour, () => {
          if (workspace) addBlock(workspace, entry);
        });
      }),
    );
  };

  return {
    element,
    connect(target) {
      workspace = target;
      showDropZone(workspace);
    },
    /** @param {{ contents: object[] }} toolbox Zoals `buildToolbox()` het geeft. */
    show(toolbox) {
      categories = toolbox.contents;
      render();
    },
  };
}
