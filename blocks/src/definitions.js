// Definities van de drone-blokken en de toolbox (issue #8).
import * as Blockly from 'blockly';
import { LIMITS } from '@drone-academy/shared';

export const COLORS = Object.freeze({
  start: '#f59e0b',
  flight: '#22c55e',
  move: '#3b82f6',
  turn: '#a855f7',
});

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
    message0: '🔄 draai %1 %2 graden',
    args0: [
      {
        type: 'field_dropdown',
        name: 'SIDE',
        options: [
          ['naar links', 'left'],
          ['naar rechts', 'right'],
        ],
      },
      { type: 'field_number', name: 'DEG', value: 90, min: 1, max: 360, precision: 1 },
    ],
    previousStatement: null,
    nextStatement: null,
    colour: COLORS.turn,
    tooltip: 'Draai de drone ter plaatse.',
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

/** Toolbox met categorieën. */
export const TOOLBOX = {
  kind: 'categoryToolbox',
  contents: [
    {
      kind: 'category',
      name: 'Start',
      colour: COLORS.start,
      contents: [{ kind: 'block', type: 'drone_start' }],
    },
    {
      kind: 'category',
      name: 'Vliegen',
      colour: COLORS.flight,
      contents: [
        { kind: 'block', type: 'drone_takeoff' },
        { kind: 'block', type: 'drone_land' },
      ],
    },
    {
      kind: 'category',
      name: 'Bewegen',
      colour: COLORS.move,
      contents: Object.keys(DIRECTIONS).map((direction) => move(direction)),
    },
    {
      kind: 'category',
      name: 'Draaien',
      colour: COLORS.turn,
      contents: [
        { kind: 'block', type: 'drone_turn', fields: { SIDE: 'left', DEG: 90 } },
        { kind: 'block', type: 'drone_turn', fields: { SIDE: 'right', DEG: 90 } },
      ],
    },
  ],
};
