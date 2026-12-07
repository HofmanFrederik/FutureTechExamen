// Testpagina om /world los te ontwikkelen: npm run dev -w world
import {
  clearTest,
  createWorld,
  loadLevel,
  runCommands,
  runTest,
  setDronePosition,
  stopDrone,
} from './index.js';
import { createFleetPanel } from './fleetPanel.js';

const world = createWorld(document.getElementById('world'));
loadLevel(world, await (await fetch('/data/level.json')).json());
const commands = await (await fetch('/data/commands.json')).json();

document.body.append(createFleetPanel(world));

const bar = document.createElement('div');
bar.style.cssText = 'position:fixed;left:16px;bottom:16px;color:#fff;font:16px sans-serif';
bar.innerHTML =
  '<button id="go">Vlieg (x5)</button> <button id="test">1000x test</button> <button id="other">Ander level</button> <button id="real">Echte drone (nep)</button> <button id="other-route">Andere route (x5)</button> <button id="stop">STOP (spatie)</button> <span id="battery"></span> <span id="out"></span>';
document.body.append(bar);

const out = bar.querySelector('#out');
const battery = bar.querySelector('#battery');
setInterval(() => {
  const f = world.fleet.stats();
  battery.textContent = `🔋 ${Math.round(world.player.battery())}% · obstakel: ${f.active} in de lucht, ${f.returning} terug, ${f.charging} laden · wissels: ${f.swaps}`;
}, 200);
const RESULT = {
  finish: 'Finish gehaald! 🏁',
  'no-finish': 'Geen finish',
  lava: 'Lava geraakt 🔥',
  spurt: 'Geraakt door een lavaspuiter 🌋',
  hoop: 'Hoepel geraakt ⭕',
  wall: 'Muur geraakt 🧱',
  'too-high': 'Te hoog',
  'out-of-zone': 'Buiten de zone',
  'low-battery': 'Batterij bijna leeg: automatisch geland 🔋',
};
const swapText = (r) => (r.swap ? ` · drone gewisseld: ${r.swap.from}% → ${r.swap.to}%` : '');
bar.querySelector('#go').onclick = () => {
  const r = runCommands(world, commands, 5);
  out.textContent = `${RESULT[r.result]} · hoepels: ${r.hoops} · munten: ${r.coins}${swapText(r)}`;
};
bar.querySelector('#test').onclick = () => {
  const r = runTest(world, commands);
  out.textContent = `${r.runs}x getest: ${r.summary}`;
};
// second attempt with a shorter first leg, so the ghost of the first attempt visibly flies a different line
bar.querySelector('#other-route').onclick = () => {
  const changed = commands.map((c, i) => (i === 2 ? { ...c, cm: 60 } : c));
  const r = runCommands(world, changed, 5);
  out.textContent = `${RESULT[r.result]} · hoepels: ${r.hoops} · munten: ${r.coins}${swapText(r)}`;
};
bar.querySelector('#go').addEventListener('click', () => clearTest(world));
// switch between two levels: the swarm flies from the old shapes to the new ones
let levelNr = 1;
bar.querySelector('#other').onclick = async () => {
  levelNr = levelNr === 1 ? 2 : 1;
  loadLevel(
    world,
    await (await fetch(levelNr === 1 ? '/data/level.json' : '/data/level2.json')).json(),
  );
};
bar.querySelector('#stop').onclick = () => stopDrone(world);
addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    stopDrone(world);
  }
});

// Fake "real drone": follows the planned path with a wobbling offset, like positions coming from the server.
// Positions are relative to the start point, exactly like the server sends them.
bar.querySelector('#real').onclick = () => {
  const speedup = 5;
  const { path } = runCommands(world, commands, speedup);
  const { x: x0, y: y0 } = world.start;
  let t = 0;
  let wobble = { x: 0, y: 0 };
  const timer = setInterval(() => {
    t += 0.1 * speedup; // the server sends ~10 positions per second
    const i = Math.max(
      1,
      path.findIndex((p) => p.t >= t),
    );
    const a = path[i - 1];
    const b = path[i] ?? path.at(-1);
    const f = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 1;
    wobble = { x: wobble.x + (Math.random() - 0.5) * 3, y: wobble.y + (Math.random() - 0.5) * 3 };
    const dev = setDronePosition(world, {
      x: a.x + (b.x - a.x) * f - x0 + wobble.x,
      y: a.y + (b.y - a.y) * f - y0 + wobble.y,
      z: a.z + (b.z - a.z) * f,
    });
    out.textContent = `Echte drone wijkt ${dev.toFixed(1)} cm af van het plan`;
    if (t > path.at(-1).t) clearInterval(timer);
  }, 100);
};
