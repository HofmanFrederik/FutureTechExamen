// Testpagina om /world los te ontwikkelen: npm run dev -w world
import { clearTest, createWorld, loadLevel, runCommands, runTest, stopDrone } from './index.js';

const world = createWorld(document.getElementById('world'));
loadLevel(world, await (await fetch('/data/level.json')).json());
const commands = await (await fetch('/data/commands.json')).json();

const bar = document.createElement('div');
bar.style.cssText = 'position:fixed;left:16px;bottom:16px;color:#fff;font:16px sans-serif';
bar.innerHTML =
  '<button id="go">Vlieg (x5)</button> <button id="test">1000x test</button> <button id="other">Ander level</button> <button id="stop">STOP (spatie)</button> <span id="out"></span>';
document.body.append(bar);

const out = bar.querySelector('#out');
const RESULT = {
  finish: 'Finish gehaald! 🏁',
  'no-finish': 'Geen finish',
  lava: 'Lava geraakt 🔥',
  wall: 'Muur geraakt 🧱',
  'too-high': 'Te hoog',
  'out-of-zone': 'Buiten de zone',
};
bar.querySelector('#go').onclick = () => {
  const r = runCommands(world, commands, 5);
  out.textContent = `${RESULT[r.result]} · hoepels: ${r.hoops} · munten: ${r.coins}`;
};
bar.querySelector('#test').onclick = () => {
  const r = runTest(world, commands);
  out.textContent = `${r.runs}x getest: ${r.summary}`;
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
