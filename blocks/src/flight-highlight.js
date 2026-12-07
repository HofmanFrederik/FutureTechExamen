// Tijdens een vlucht licht het blokje op dat de drone uitvoert.
// Gaat het mis, dan blijft het blokje waar het gebeurde rood tot je iets verandert.
import './flight-highlight.css';

const CRASHES = ['lava', 'spurt', 'hoop', 'wall', 'too-high', 'out-of-zone', 'low-battery'];
const LAVA_HIT_CM = 20; // gelijk aan SIM.lavaHitZCm in world/

/** Blokjes in de volgorde van uitvoering, lussen uitgerold (zoals toCommands). */
function inOrder(first, list = []) {
  for (let block = first; block; block = block.getNextBlock()) {
    if (!block.isEnabled()) continue;
    if (block.type !== 'drone_repeat') list.push(block);
    else {
      const times = Number(block.getFieldValue('TIMES'));
      for (let i = 0; i < times; i += 1) inOrder(block.getInputTargetBlock('DO'), list);
    }
  }
  return list;
}

/** Alleen wat de simulatie echt vliegt: niets vóór het opstijgen en niet twee keer opstijgen. */
function flown(blocks) {
  let flying = false;
  return blocks.filter(({ type }) => {
    if (type === 'drone_takeoff') {
      const first = !flying;
      flying = true;
      return first;
    }
    if (!flying) return false;
    if (type === 'drone_land') flying = false;
    return true;
  });
}

/**
 * Bij de hoeveelste stap ging het mis? `path[n]` is de plek na stap n.
 * Na een crash in de lucht zet de simulatie er zelf nog een noodlanding achter.
 */
function crashStep(path, result) {
  const last = path.length - 1;
  if (!CRASHES.includes(result) || last < 1) return null;
  const before = path[last - 1];
  // Lava: hing de drone nog hoog genoeg, dan is het de laatste stap (het landen) zelf.
  if (result === 'lava') return before.z >= LAVA_HIT_CM ? last : last - 1;
  return before.z > 0 && path[last].z === 0 ? last - 1 : last;
}

const mark = (workspace, block, name) => {
  for (const other of workspace.getAllBlocks(false)) other.getSvgRoot()?.classList.remove(name);
  block?.getSvgRoot()?.classList.add(name);
};

/**
 * @param {import('blockly').WorkspaceSvg} workspace
 * @param {{ path: {z: number, t: number}[], result: string }} outcome  Uit `runCommands()` van world/.
 * @param {number} [speedup]  Dezelfde waarde als bij `runCommands()`.
 * @returns {{ crashed: boolean, stop: () => void }}  `stop()` haalt alle kleuring weg.
 */
export function highlightFlight(workspace, { path, result }, speedup = 1) {
  const start = workspace.getBlocksByType('drone_start', true)[0];
  const steps = flown(inOrder(start?.getNextBlock()));
  const crash = crashStep(path, result);
  const failed = crash ? steps[Math.min(crash, steps.length) - 1] : null;
  const end = Math.min(crash ?? steps.length, steps.length, path.length - 1);
  const at = (index) => (path[index].t / speedup) * 1000;

  const timers = steps
    .slice(0, end)
    .map((block, i) => setTimeout(() => mark(workspace, block, 'da-running'), at(i)));
  timers.push(
    setTimeout(() => {
      mark(workspace, null, 'da-running');
      if (failed) mark(workspace, failed, 'da-crash');
    }, at(end)),
  );

  const stop = () => {
    timers.forEach(clearTimeout);
    mark(workspace, null, 'da-running');
    mark(workspace, null, 'da-crash');
    workspace.removeChangeListener(onChange);
  };
  // Verander je de blokjes, dan klopt de kleuring niet meer.
  const onChange = (event) => {
    if (!event.isUiEvent) stop();
  };
  mark(workspace, null, 'da-crash'); // het rode blokje van een vorige poging
  workspace.addChangeListener(onChange);

  return { crashed: Boolean(failed), stop };
}
