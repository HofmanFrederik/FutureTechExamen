// Op een blokje in de lijst tikken hangt het meteen onderaan het programma (slepen mag ook).
import * as Blockly from 'blockly';

/** Het laatste blok onder Start; een "landen" onderaan blijft onderaan. */
function target(workspace, block) {
  let last = workspace.getBlocksByType('drone_start', true)[0];
  while (last?.getNextBlock() && last.getNextBlock() !== block) {
    const next = last.getNextBlock();
    if (next.type === 'drone_land' && !next.getNextBlock()) break;
    last = next;
  }
  return last;
}

export function enableTapToAdd(workspace, host) {
  let fromList = false;
  host.addEventListener(
    'pointerdown',
    (event) => {
      fromList = Boolean(event.target.closest('.blocklyFlyout'));
    },
    true,
  );

  workspace.addChangeListener((event) => {
    if (event.type !== Blockly.Events.BLOCK_CREATE || !fromList) return;
    fromList = false;
    const block = workspace.getBlockById(event.blockId);
    // Bij slepen kiest de leerling zelf de plek.
    if (!block || workspace.isDragging() || !block.previousConnection) return;
    const above = target(workspace, block);
    if (!above) return;

    // Zelfde groep: één keer "Ongedaan" haalt het blokje weer weg.
    event.group ||= Blockly.utils.idGenerator.genUid();
    Blockly.Events.setGroup(event.group);
    const below = above.getNextBlock();
    above.nextConnection.connect(block.previousConnection);
    if (below && block.nextConnection && !block.getNextBlock()) {
      block.nextConnection.connect(below.previousConnection);
    }
    Blockly.Events.setGroup(false);
  });
}
