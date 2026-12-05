// Temp dirs created by tests: remembered and removed afterwards (only these exact paths, never by name pattern).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const created: string[] = [];

export function mkTmp(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  created.push(dir);
  return dir;
}

/** Remember a dir created elsewhere (e.g. by a script under test) so it is removed too. */
export function track(dir: string): void {
  created.push(dir);
}

export function cleanupTmp(): void {
  for (const d of created.splice(0)) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
