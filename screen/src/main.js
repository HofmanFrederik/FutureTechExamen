// Grote scherm: npm run dev (start ook de editor)
import {
  applyMission,
  createCodePanel,
  createLegend,
  createMissionBrief,
  createMissionMap,
  createResultCard,
  createWorkspace,
  finishAttempt,
  finishChallenge,
  highlightFlight,
  MISSIONS,
  onCommandsChange,
  toCommands,
} from '@drone-academy/blocks';
import {
  clearTest,
  createWorld,
  loadLevel,
  runCommands,
  runTest,
  fleetStatus,
  setDroneBattery,
  setDronePosition,
  simulate,
  stopDrone,
} from '@drone-academy/world';
import { LIMITS, MESSAGE_TYPES } from '@drone-academy/shared';
import { createConnection } from './connection.js';
import { isSafe, missionLevel, missionPassed } from './mission.js';
import { createEditorQr } from './qr.js';

const TEST_SPEEDUP = 3; // de testvlucht op het scherm gaat sneller dan echt
const STOP_LANDING_MS = 3000;
const BATTERY_POLL_MS = 2000;
const FLEET_SEND_MS = 2000;
const DRONES = { fake: 'nep-drone', real: 'echte drone' };
const PROBLEMS = {
  lava: 'Je raakt de lava.',
  spurt: 'Een lavaspuiter raakt je.',
  hoop: 'Je botst tegen de rand van een hoepel.',
  wall: 'Je botst tegen een muur.',
  'too-high': `Je vliegt te hoog: maximaal ${LIMITS.maxHeightCm} cm.`,
  'out-of-zone': 'Je vliegt buiten de vliegzone.',
};

const $ = (id) => document.getElementById(id);
/** Toont `text` in de statusregel; een fout knippert even rood en blijft daarna rood. */
function say(text, isError = false) {
  const feedback = $('feedback');
  feedback.textContent = text;
  feedback.classList.remove('error');
  if (!isError) return;
  void feedback.offsetWidth; // zo start het knipperen opnieuw, ook bij dezelfde fout
  feedback.classList.add('error');
}

let mission = null;
let level = { zone: LIMITS.defaultZoneCm, items: [] };
// De server stuurt een nieuw scherm het laatst gevlogen level, ook als dat een missie was:
// zo'n level is geen uitdaging van de gsm.
const missionLevels = new Set(MISSIONS.map((m) => JSON.stringify(missionLevel(m))));
let connected = false;
let test = null; // lopende testvlucht: { program, timer }
let highlight = null; // gekleurde blokjes van de laatste testvlucht
let tested = null; // programma dat veilig getest is en dus naar de drone mag
let flight = null; // timer zolang de drone vliegt
let airborne = false; // volgens de laatste positie van de server hangt de drone in de lucht
// De timer is een schatting, de positie een meting: elk van de twee telt als "vliegt".
const flying = () => Boolean(flight) || airborne;

// De kaart eerst: zij bepaalt hoeveel hoogte er overblijft voor de blokjes en de wereld.
const map = createMissionMap($('map'), { onSelect: selectMission });
const workspace = createWorkspace($('blockly'));
const world = createWorld($('world'));
const brief = createMissionBrief($('brief'));
createCodePanel($('code'), workspace);
const nextMission = () =>
  mission && !mission.challenge ? MISSIONS[MISSIONS.indexOf(mission) + 1] : undefined;
createEditorQr($('qr'));
const result = createResultCard({ onNext: () => map.select(nextMission().id) });

function render() {
  $('test').disabled = flying();
  $('thousand').disabled = Boolean(test) || flying();
  $('fly').disabled = !connected || !tested || Boolean(test) || flying();
  $('map').inert = flying(); // niet van level wisselen tijdens een vlucht
}

function cancelTest() {
  clearTimeout(test?.timer);
  highlight?.stop();
  test = null;
}

function selectMission(selected) {
  cancelTest();
  tested = null;
  mission = selected;
  applyMission(workspace, mission); // juiste blokken + het bewaarde programma
  brief.show(mission);
  const freeLevel = { zone: LIMITS.defaultZoneCm, items: [] }; // vrij spel = leeg veld
  // Een uitdaging staat al in zonecoördinaten (zoals de editor ze verstuurt).
  level = mission?.challenge ? mission.level : mission ? missionLevel(mission) : freeLevel;
  clearTest(world);
  loadLevel(world, level);
  $('legend').replaceChildren(createLegend(level)); // alleen wat in dit level staat
  say('');
  render();
}

/** De commando's van de blokjes, of null (met uitleg) als er niets te vliegen valt. */
function readCommands() {
  try {
    const commands = toCommands(workspace);
    if (commands.length) return commands;
    say('Hang eerst blokjes onder het Start-blok.', true);
  } catch (error) {
    say(error.message, true);
  }
  return null;
}

function startTest() {
  const commands = readCommands();
  if (!commands || flying()) return;
  cancelTest();
  tested = null;
  clearTest(world); // paden van de 1000x test weg
  const outcome = runCommands(world, commands, TEST_SPEEDUP);
  highlight = highlightFlight(workspace, outcome, TEST_SPEEDUP); // blokje licht op, crash = rood
  const program = JSON.stringify(commands);
  const duration = (outcome.path.at(-1).t / TEST_SPEEDUP) * 1000;
  test = { program, timer: setTimeout(() => finishTest(outcome, program), duration + 500) };
  say('Testvlucht bezig…');
  render();
}

function finishTest(outcome, program) {
  test = null;
  if (isSafe(outcome.result)) tested = program;
  const problem =
    PROBLEMS[outcome.result] && `${PROBLEMS[outcome.result]} Kijk naar het rode blokje.`;
  if (mission) {
    const score = mission.challenge
      ? finishChallenge(mission, outcome, workspace)
      : finishAttempt(workspace, mission, missionPassed(mission, level, outcome));
    map.update(score.progress);
    say(problem ?? '', Boolean(problem));
    // Het venster blokkeert de STOP-knop: nooit tonen zolang de drone vliegt.
    const options = { hasNext: Boolean(nextMission()), reason: problem };
    if (!flying()) result.show(score, mission, options);
  } else {
    say(problem ?? 'Veilig gevlogen!', Boolean(problem));
  }
  render();
}

// 1000x test: hetzelfde programma met kleine afwijkingen, enkel in de simulatie (de drone vliegt niet).
function startThousandTest() {
  const commands = readCommands();
  if (!commands || flying()) return;
  const { runs, summary } = runTest(world, commands);
  // Uitdaging: winnen = op de finish landen, dat telt world/ zelf.
  if (mission?.challenge) {
    say(`${runs}x getest: ${summary}.`);
    return;
  }
  // Missie: op de finish landen. Vrij spel heeft geen finish, daar telt veilig vliegen.
  let passed = 0;
  for (let i = 0; i < runs; i++) {
    const outcome = simulate(commands, level, { rng: Math.random });
    if (mission ? missionPassed(mission, level, outcome) : isSafe(outcome.result)) passed++;
  }
  const goal = mission ? 'haalt de missie' : 'vliegt veilig';
  say(`${runs}x getest: ${Math.round((passed / runs) * 100)}% ${goal}.`);
}

function endFlightAfter(ms) {
  clearTimeout(flight);
  flight = setTimeout(() => {
    flight = null;
    render();
  }, ms);
  render();
}

function startFlight() {
  const commands = readCommands();
  // Alleen exact het programma dat veilig getest is mag naar de drone.
  if (!commands || flying() || JSON.stringify(commands) !== tested) return;
  // Altijd eindigen met landen, anders blijft de drone na het programma hangen.
  if (!connection.run(level, [...commands, { cmd: 'land' }])) {
    say('Geen server: niet verstuurd.', true);
    return;
  }
  result.hide(); // een open venster zou de STOP-knop blokkeren
  clearTest(world);
  const outcome = runCommands(world, commands);
  say('De drone vliegt. STOP of spatiebalk om te landen.');
  // De server meldt niet wanneer hij klaar is: ruim rekenen.
  endFlightAfter(outcome.path.at(-1).t * 1500 + 3000);
}

let droneName = '';
let droneBattery = null; // % van de drone, null = onbekend

function showStatus() {
  const battery = droneBattery === null ? '' : ` · 🔋 ${droneBattery}%`;
  $('status').textContent = connected
    ? `Verbonden${droneName}${battery}`
    : 'Geen server · verbinden…';
}

// shortcut: de batterij komt uit /api/health (elke 2 s), er is nog geen websocket-bericht voor; vervangen
// zodra het team er een afspreekt.
setInterval(async () => {
  if (!connected) return;
  try {
    droneBattery = (await (await fetch('/api/health')).json()).battery ?? null;
  } catch {
    return; // geen antwoord: de vorige waarde blijft staan
  }
  setDroneBattery(world, droneBattery);
  showStatus();
}, BATTERY_POLL_MS);

setInterval(() => connection.sendFleet(fleetStatus(world)), FLEET_SEND_MS); // voor het dashboard

const connection = createConnection({
  onMessage(type, data) {
    if (type === MESSAGE_TYPES.position) {
      setDronePosition(world, data);
      if (airborne !== data.z > 0) {
        airborne = data.z > 0;
        if (airborne) result.hide();
        render();
      }
    }
    // Een level van de gsm heeft altijd een finish; het lege veld van vrij spel niet.
    const fromPhone =
      type === MESSAGE_TYPES.level &&
      data.items.some((item) => item.type === 'finish') &&
      !missionLevels.has(JSON.stringify(data));
    if (fromPhone) {
      const { id } = map.setChallenge(data);
      if (flying()) say('Nieuw level ontvangen: kies na de vlucht "Uitdaging".');
      else map.select(id);
    }
    // De server weigert onveilige programma's.
    // shortcut: 'error' staat nog niet in MESSAGE_TYPES van shared/, toevoegen met het team.
    if (type === 'error') {
      stopDrone(world);
      endFlightAfter(0);
      say(`De drone vliegt niet: ${data.join(' ')}`, true);
    }
  },
  onChange(isConnected, drone) {
    connected = isConnected;
    $('status').className = connected ? 'online' : 'offline';
    droneName = DRONES[drone] ? ` · ${DRONES[drone]}` : '';
    showStatus();
    // Zonder verbinding komen er geen posities meer; de timer hieronder neemt het over.
    if (!connected) airborne = false;
    if (connected) $('warning').hidden = true;
    else if (flight) {
      // De server laat de drone zelf landen als dit scherm wegvalt.
      stopDrone(world);
      endFlightAfter(STOP_LANDING_MS);
      say('Verbinding weg tijdens de vlucht: de drone landt.', true);
    }
    render();
  },
});

onCommandsChange(workspace, (commands) => {
  const program = JSON.stringify(commands);
  if (test && test.program !== program) {
    cancelTest();
    say('Je veranderde de blokjes: test opnieuw.');
  }
  if (tested !== program) tested = null;
  render();
});

$('test').addEventListener('click', startTest);
$('thousand').addEventListener('click', startThousandTest);
$('fly').addEventListener('click', startFlight);

// Noodstop: STOP-knop en spatiebalk. Stopt de drone op het scherm en de drone via de server.
const stop = () => {
  cancelTest();
  stopDrone(world);
  $('warning').hidden = connection.stop();
  if (flight) endFlightAfter(STOP_LANDING_MS);
  say('Gestopt.');
  render();
};
$('stop').addEventListener('click', stop);
// "capture": de spatiebalk komt eerst hier, ook als de blokjes de toets zelf gebruiken.
window.addEventListener(
  'keydown',
  (event) => {
    if (event.code === 'Space') {
      event.preventDefault();
      stop();
    }
  },
  true,
);

map.select(MISSIONS[0].id);
