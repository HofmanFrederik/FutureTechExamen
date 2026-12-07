// Testpagina om /world los te ontwikkelen: npm run dev -w world
import { createWorld, loadLevel } from './index.js';

const world = createWorld(document.getElementById('world'));
loadLevel(world, await (await fetch('/data/level.json')).json());
