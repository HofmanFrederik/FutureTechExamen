// Lint en formatteer Python-bestanden met Ruff (npm run lint:py en lint-staged).
import { spawnSync } from 'node:child_process';
import { fromVenv } from './venv.js';

const ruff = fromVenv('ruff', 'ruff');
const files = process.argv.slice(2);

if (spawnSync(ruff, ['--version']).error) {
  console.warn(
    "⚠️  Ruff niet gevonden: installeer met 'pip install -r server/requirements-dev.txt'. Python-lint overgeslagen.",
  );
  process.exit(0);
}
for (const args of [['check', '--fix'], ['format']]) {
  const { status } = spawnSync(ruff, [...args, ...files], { stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
}
