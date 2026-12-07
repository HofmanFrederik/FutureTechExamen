import { DRONE, SWARM } from './config/drone.js';

const REFRESH_MS = 500;

/**
 * Panel with one cell per drone of the fleet: colour = battery (red empty, green full), outline = the drone
 * hangs in the level, hover = number and percentage. Returns the element; add it to the page yourself.
 */
export function createFleetPanel(world) {
  const free = DRONE.fleetSize - 2; // the last two drones are the player drone and the real drone
  const panel = document.createElement('div');
  panel.style.cssText =
    'position:fixed;right:16px;top:16px;padding:8px;background:#000a;color:#fff;font:12px sans-serif;border-radius:6px';
  const title = document.createElement('div');
  const grid = document.createElement('div');
  grid.style.cssText = `display:grid;grid-template-columns:repeat(${SWARM.rackCols},7px);gap:1px;margin-top:6px`;
  const legend = document.createElement('div');
  legend.style.marginTop = '6px';
  legend.textContent = 'kleur = batterij (rood leeg, groen vol) · wit randje = hangt in het level';
  const cells = Array.from({ length: free }, () => {
    const cell = document.createElement('div');
    cell.style.cssText = 'width:7px;height:7px';
    grid.append(cell);
    return cell;
  });
  panel.append(title, grid, legend);

  const refresh = () => {
    const { battery, isActive } = world.fleet;
    let sum = 0;
    cells.forEach((cell, i) => {
      const pct = battery[i];
      sum += pct;
      cell.style.background = `hsl(${(pct * 1.2).toFixed(0)} 75% 45%)`;
      cell.style.outline = isActive(i) ? '1px solid #fff' : 'none';
      cell.title = `Drone ${i + 1}: ${Math.round(pct)}%${isActive(i) ? ' (in het level)' : ''}`;
    });
    title.textContent = `Batterij van elke drone · gemiddeld ${Math.round(sum / free)}%`;
  };
  refresh();
  setInterval(refresh, REFRESH_MS);
  return panel;
}
