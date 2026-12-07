// Start alleen de Python-server (npm run server), met de venv in server/.venv als die bestaat.
import { spawnSync } from 'node:child_process';
import { fromVenv, root } from './venv.js';

const python = fromVenv('python', process.platform === 'win32' ? 'python' : 'python3');
const { status } = spawnSync(python, ['main.py'], {
  cwd: `${root}server`,
  stdio: 'inherit',
  env: { ...process.env, PYTHONUNBUFFERED: '1' }, // logs meteen tonen
});
process.exit(status ?? 1);
