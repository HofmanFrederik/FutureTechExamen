// Een getekende lijn omzetten naar een route: hoepels langs de lijn en de finish op het einde (#30).
import { newItem, ZONE } from './level.js';

const EDGE = 30; // zo ver van de rand blijven, anders kan de drone er niet bij
const SPACING = 80; // ongeveer deze afstand tussen twee hoepels
const MAX_HOOPS = 6;
export const MIN_LENGTH = 60; // een kortere lijn is eerder een tik dan een route

const clamp = (value, max) => Math.min(max - EDGE, Math.max(EDGE, value));

/**
 * @param {{ x: number, y: number }[]} points  Getekende punten in cm, in de volgorde van tekenen.
 * @returns {object[]|null} hoepels en een finish, of null als de lijn te kort is.
 */
export function routeItems(points) {
  const line = points.map(({ x, y }) => ({ x: clamp(x, ZONE[0]), y: clamp(y, ZONE[1]) }));
  const lengths = [0]; // afstand langs de lijn tot elk punt
  for (let i = 1; i < line.length; i++) {
    const step = Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y);
    lengths.push(lengths[i - 1] + step);
  }
  const total = lengths.at(-1) ?? 0;
  if (total < MIN_LENGTH) return null;

  /** Het punt op `distance` cm van het begin van de lijn. */
  const at = (distance) => {
    const d = Math.min(total, Math.max(0, distance));
    const i = Math.max(
      1,
      lengths.findIndex((length) => length >= d),
    );
    const part = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    return {
      x: line[i - 1].x + (line[i].x - line[i - 1].x) * part,
      y: line[i - 1].y + (line[i].y - line[i - 1].y) * part,
    };
  };

  /** Draaiing (stappen van 45°) waarbij je er in de richting van de lijn doorheen vliegt. */
  const rotationAt = (distance) => {
    const from = at(distance - 20);
    const to = at(distance + 20);
    const heading = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
    // In de editor ligt een hoepel met rot 0 langs x: je vliegt er dan langs y doorheen.
    return (((Math.round((heading - 90) / 45) * 45) % 180) + 180) % 180;
  };

  const place = (type, distance, values) => {
    const { x, y } = at(distance);
    return newItem(type, x, y, values);
  };
  const count = Math.min(MAX_HOOPS, Math.max(1, Math.round(total / SPACING) - 1));
  const hoops = Array.from({ length: count }, (_, i) => {
    const distance = (total * (i + 1)) / (count + 1);
    return place('hoop', distance, { rot: rotationAt(distance) });
  });
  return [...hoops, place('finish', total)];
}
