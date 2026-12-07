// Pad naar een programma in server/.venv (Windows: Scripts/*.exe, macOS en Linux: bin/*).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('..', import.meta.url));

/** Geeft het programma uit de venv, of `fallback` als het daar niet staat. */
export function fromVenv(name, fallback) {
  const path = process.platform === 'win32' ? `Scripts/${name}.exe` : `bin/${name}`;
  const full = `${root}server/.venv/${path}`;
  return existsSync(full) ? full : fallback;
}
