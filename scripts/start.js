// Alles starten met één commando: npm start
// Installeert wat nog ontbreekt en start daarna server, grote scherm en editor.
// Werkt op Windows, macOS en Linux.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';

const windows = process.platform === 'win32';
const root = fileURLToPath(new URL('..', import.meta.url));
const venvPython = `${root}server/.venv/${windows ? 'Scripts/python.exe' : 'bin/python'}`;

const works = (command, args) => spawnSync(command, args, { cwd: root }).status === 0;

function run(command, args, options = {}) {
  const { status } = spawnSync(command, args, { cwd: root, stdio: 'inherit', ...options });
  if (status !== 0) {
    console.error(`\n❌ Mislukt: ${command} ${args.join(' ')}`);
    process.exit(1);
  }
}

// ---------- Installeren (alleen als er iets ontbreekt) ----------

if (!existsSync(`${root}node_modules/vite`)) {
  console.log('📦 npm-packages installeren…');
  run('npm install', [], { shell: true });
}

if (!existsSync(venvPython)) {
  const python = ['python3', 'python'].find((command) => works(command, ['--version']));
  if (!python) {
    console.error('❌ Python niet gevonden. Installeer Python 3.10 of nieuwer.');
    process.exit(1);
  }
  console.log('🐍 Python-omgeving maken in server/.venv…');
  run(python, ['-m', 'venv', 'server/.venv']);
}

if (!works(venvPython, ['-c', 'import fastapi, uvicorn, cflib'])) {
  console.log('📦 Python-packages installeren (kan even duren)…');
  // truststore: gebruik de certificaten van Windows, anders faalt pip op sommige netwerken.
  const certificates = windows ? ['--use-feature=truststore'] : [];
  run(venvPython, ['-m', 'pip', 'install', ...certificates, '-r', 'server/requirements.txt']);
}

// ---------- Starten ----------

// Virtuele netwerkkaarten (VM's, WSL, VPN) overslaan: een gsm kan daar niet aan.
const addresses = Object.entries(networkInterfaces())
  .filter(([name]) => !/vmware|virtualbox|vethernet|wsl|docker|vpn/i.test(name))
  .flatMap(([name, nets]) =>
    nets
      .filter((net) => net.family === 'IPv4' && !net.internal)
      .map((net) => `http://${net.address}:5174 (${name})`),
  );

console.log(`
🚁 Drone Academy start (stoppen met Ctrl+C)
   Grote scherm:  http://localhost:5173
   Editor:        http://localhost:5174
   Op de gsm:     ${addresses.join('\n                  ') || 'geen netwerk gevonden'}
`);

const vite = `${root}node_modules/vite/bin/vite.js`;
const parts = [
  ['server', venvPython, ['main.py']],
  ['screen', process.execPath, [vite]],
  ['editor', process.execPath, [vite]],
];

const children = parts.map(([folder, command, args]) => {
  const child = spawn(command, args, {
    cwd: root + folder,
    stdio: 'inherit',
    env: { ...process.env, PYTHONUNBUFFERED: '1' },
  });
  // Valt één deel uit, dan stoppen we alles: anders merk je het niet.
  child.on('exit', () => stop(`${folder} is gestopt`));
  return child;
});

let stopping = false;
function stop(reason) {
  if (stopping) return;
  stopping = true;
  console.log(`\n🛑 ${reason}, alles wordt afgesloten.`);
  for (const child of children) child.kill();
}

process.on('SIGINT', () => stop('Ctrl+C'));
process.on('SIGTERM', () => stop('Afgebroken'));
