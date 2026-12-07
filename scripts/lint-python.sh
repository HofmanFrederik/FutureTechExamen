#!/bin/sh
# Lint en formatteer Python-bestanden met Ruff (aangeroepen door lint-staged).
RUFF=ruff
[ -x server/.venv/bin/ruff ] && RUFF=server/.venv/bin/ruff
if ! command -v "$RUFF" >/dev/null 2>&1; then
  echo "⚠️  Ruff niet gevonden: installeer met 'pip install -r server/requirements-dev.txt'. Python-lint overgeslagen."
  exit 0
fi
"$RUFF" check --fix "$@" && "$RUFF" format "$@"
