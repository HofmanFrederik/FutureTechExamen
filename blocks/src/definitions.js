// Definities van de drone-blokken en de toolbox (issue #8).
import * as Blockly from 'blockly';
import { LIMITS } from '@drone-academy/shared';

// Donker genoeg voor witte tekst (contrast minstens 4,5:1).
export const COLORS = Object.freeze({
  start: '#b45309',
  flight: '#15803d',
  move: '#2563eb',
  turn: '#9333ea',
  loop: '#db2777',
});

/** Maximum aantal herhalingen in één herhaal-blok. */
export const MAX_REPEAT = 10;

/** Richtingen in het vlieg-blok → commando uit het contract. */
export const DIRECTIONS = Object.freeze({
  forward: 'vooruit',
  back: 'achteruit',
  left: 'links',
  right: 'rechts',
  up: 'omhoog',
  down: 'omlaag',
});

const MAX_MOVE_CM = Math.max(...LIMITS.defaultZoneCm);

const BLOCKS = [
  {
    type: 'drone_start',
    message0: '🚁 Start',
    nextStatement: null,
    colour: COLORS.start,
    tooltip: 'Alles wat onder dit blok hangt, voert de drone uit.',
    hat: 'cap',
  },
  {
    type: 'drone_takeoff',
    message0: '⬆️ opstijgen',
    previousStatement: null,
    nextStatement: null,
    colour: COLORS.flight,
    tooltip: 'De drone stijgt op en blijft zweven.',
  },
  {
    type: 'drone_land',
    message0: '⬇️ landen',
    previousStatement: null,
    nextStatement: null,
    colour: COLORS.flight,
    tooltip: 'De drone landt op de plek waar hij nu is.',
  },
  {
    type: 'drone_move',
    message0: 'vlieg %1 %2 cm',
    args0: [
      {
        type: 'field_dropdown',
        name: 'DIRECTION',
        options: Object.entries(DIRECTIONS).map(([cmd, label]) => [label, cmd]),
      },
      { type: 'field_number', name: 'CM', value: 50, min: 1, max: MAX_MOVE_CM, precision: 1 },
    ],
    previousStatement: null,
    nextStatement: null,
    colour: COLORS.move,
    tooltip: `Vlieg een afstand in cm. Nooit hoger dan ${LIMITS.maxHeightCm} cm!`,
  },
  {
    type: 'drone_turn',
    message0: 'draai %1 %2 graden',
    args0: [
      {
        type: 'field_dropdown',
        name: 'SIDE',
        options: [
          ['↺ links', 'left'],
          ['↻ rechts', 'right'],
        ],
      },
      { type: 'field_number', name: 'DEG', value: 90, min: 1, max: 360, precision: 1 },
    ],
    previousStatement: null,
    nextStatement: null,
    colour: COLORS.turn,
    tooltip: 'Draai de drone ter plaatse.',
  },
  {
    type: 'drone_repeat',
    message0: '🔁 herhaal %1 keer',
    args0: [
      { type: 'field_number', name: 'TIMES', value: 4, min: 1, max: MAX_REPEAT, precision: 1 },
    ],
    message1: '%1',
    args1: [{ type: 'input_statement', name: 'DO' }],
    previousStatement: null,
    nextStatement: null,
    colour: COLORS.loop,
    tooltip: 'Voer de blokjes erin een aantal keer na elkaar uit.',
  },
];

let defined = false;

/** Registreert de drone-blokken bij Blockly (mag meerdere keren aangeroepen worden). */
export function defineDroneBlocks() {
  if (defined) return;
  Blockly.common.defineBlocksWithJsonArray(BLOCKS);
  defined = true;
}

const move = (direction, cm = 50) => ({
  kind: 'block',
  type: 'drone_move',
  fields: { DIRECTION: direction, CM: cm },
});

/** Categorieën van de toolbox. De sleutels gebruik je in `buildToolbox()` en in de missies. */
export const CATEGORIES = Object.freeze({
  start: {
    kind: 'category',
    name: 'Start',
    colour: COLORS.start,
    contents: [{ kind: 'block', type: 'drone_start' }],
  },
  flight: {
    kind: 'category',
    name: 'Vliegen',
    colour: COLORS.flight,
    contents: [
      { kind: 'block', type: 'drone_takeoff' },
      { kind: 'block', type: 'drone_land' },
    ],
  },
  move: {
    kind: 'category',
    name: 'Bewegen',
    colour: COLORS.move,
    contents: Object.keys(DIRECTIONS).map((direction) => move(direction)),
  },
  turn: {
    kind: 'category',
    name: 'Draaien',
    colour: COLORS.turn,
    contents: [
      { kind: 'block', type: 'drone_turn', fields: { SIDE: 'left', DEG: 90 } },
      { kind: 'block', type: 'drone_turn', fields: { SIDE: 'right', DEG: 90 } },
    ],
  },
  repeat: {
    kind: 'category',
    name: 'Herhalen',
    colour: COLORS.loop,
    contents: [{ kind: 'block', type: 'drone_repeat', fields: { TIMES: 4 } }],
  },
});

/** Maakt een toolbox met alleen de gegeven categorieën (in vaste volgorde). */
export function buildToolbox(categories = Object.keys(CATEGORIES)) {
  return {
    kind: 'categoryToolbox',
    contents: Object.keys(CATEGORIES)
      // Geen "Start" in de lijst: dat blok staat er al en je hebt er maar één nodig.
      .filter((key) => key !== 'start' && categories.includes(key))
      .map((key) => CATEGORIES[key]),
  };
}

/** Volledige toolbox (vrij spel). */
export const TOOLBOX = buildToolbox();
