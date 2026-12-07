// Testpagina om /blocks los te ontwikkelen: npm run dev:blocks
import {
  applyMission,
  checkMission,
  checkProgram,
  countBlocks,
  countLoops,
  createCodePanel,
  createMissionBrief,
  createMissionMap,
  createResultCard,
  createWorkspace,
  finishAttempt,
  MISSIONS,
  onCommandsChange,
  resetAttempts,
  resetProgress,
  toCommands,
} from './index.js';

const workspace = createWorkspace(document.getElementById('blockly'));
const output = document.getElementById('output');
const count = document.getElementById('count');
const levelOutput = document.getElementById('level');
const brief = createMissionBrief(document.getElementById('brief'));
createCodePanel(document.getElementById('code'), workspace);

const done = document.getElementById('done');
let current = null;

const map = createMissionMap(document.getElementById('map'), {
  onSelect(mission) {
    current = mission;
    applyMission(workspace, mission);
    brief.show(mission);
    levelOutput.textContent = mission ? JSON.stringify(mission.level, null, 2) : '(geen level)';
    // In vrij spel is er niets na te kijken.
    done.parentElement.hidden = !mission;
  },
});

const nextMission = () => MISSIONS[MISSIONS.indexOf(current) + 1] ?? null;

const result = createResultCard({
  // Opnieuw: blokjes laten staan zodat de leerling kan verbeteren.
  onRetry() {},
  onNext() {
    const next = nextMission();
    if (next) map.select(next.id);
  },
});

const show = (commands, error) => {
  if (error) {
    output.textContent = `⚠️ ${error.message}`;
    count.textContent = `${countBlocks(workspace)} blokjes`;
    return;
  }
  output.textContent = JSON.stringify(commands, null, 2);
  count.textContent = `${countBlocks(workspace)} blokjes · ${countLoops(workspace)} lussen · ${commands.length} commando's`;
};

onCommandsChange(workspace, show);
show([], null);
map.select('eerste-vlucht');

// "Start de vlucht": de vlucht nakijken en de sterren tonen.
done.addEventListener('click', () => {
  if (!current) return;
  // Nog niet af: uitleggen wat er ontbreekt, dit telt niet als poging.
  const program = checkProgram(workspace);
  if (program.level !== 'ok') {
    result.notice(program.text);
    return;
  }
  let check;
  try {
    check = checkMission(current, toCommands(workspace));
  } catch (error) {
    check = { success: false, reason: error.message };
  }
  const score = finishAttempt(workspace, current, check.success);
  map.update(score.progress);
  const hasNext = Boolean(nextMission());
  const reason = check.success && !hasNext ? 'Je hebt alle missies gedaan! 🎉' : check.reason;
  result.show(score, current, { hasNext, reason });
});
document.getElementById('reset').addEventListener('click', () => {
  resetAttempts();
  map.update(resetProgress());
  map.select('eerste-vlucht');
});

// Handig om te testen in de console van de browser.
window.workspace = workspace;

const menu = document.getElementById('menu');
document.getElementById('open-menu').addEventListener('click', () => menu.showModal());

// Gsm: wisselen tussen de blokjes en de Python-code.
const page = document.querySelector('.page');
const tabs = document.querySelectorAll('.tabs button');
tabs.forEach((tab) =>
  tab.addEventListener('click', () => {
    page.dataset.view = tab.dataset.view;
    tabs.forEach((other) => other.setAttribute('aria-pressed', String(other === tab)));
  }),
);
