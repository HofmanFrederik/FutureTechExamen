#!/bin/sh
# Start de Python-server, met de venv in server/.venv als die bestaat.
export PYTHONUNBUFFERED=1 # logs meteen tonen
cd "$(dirname "$0")/../server" || exit 1
if [ -x .venv/bin/python ]; then exec .venv/bin/python main.py; fi
exec python3 main.py
