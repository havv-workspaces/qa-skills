// Smoke-tests the helper scripts against the fixture: repro.ts must flag a bug on the buggy build only.
import { test, expect } from '@playwright/test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

// async on purpose: the fixture server runs in this process, a sync spawn would block it
const run = promisify(execFile);
const exec = (args: string[]) => run(process.execPath, args).then(() => 0, (e) => e.code as number);
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startApp } from '../fixtures/app/server.ts';

const root = path.resolve(import.meta.dirname, '..');

async function repro(name: string, baseUrl: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'repro-'));
  const sc = JSON.parse(fs.readFileSync(path.join(root, 'fixtures', 'scenarios', `${name}.json`), 'utf8'));
  sc.baseUrl = baseUrl;
  const file = path.join(dir, 'scenario.json');
  fs.writeFileSync(file, JSON.stringify(sc));
  const code = await exec([path.join(root, 'scripts', 'repro.ts'), '--scenario', file, '--out', dir]);
  return { code, result: JSON.parse(fs.readFileSync(path.join(dir, 'result.json'), 'utf8')), dir };
}

for (const id of ['B01', 'B02']) {
  test(`repro.ts reproduces ${id} on buggy build only`, async () => {
    const bad = await startApp({ bugs: new Set([id]) });
    const good = await startApp();
    try {
      const b = await repro(id, bad.url);
      expect(b.code).toBe(1);
      expect(b.result.outcome).toBe('reproduced');
      expect(fs.existsSync(path.join(b.dir, 'trace.zip'))).toBe(true);
      const g = await repro(id, good.url);
      expect(g.code).toBe(0);
      expect(g.result.outcome).toBe('not-reproduced');
    } finally {
      await bad.close();
      await good.close();
    }
  });
}

test('repro.ts reports inconclusive (not "reproduced") when a step errors', async () => {
  const app = await startApp();
  try {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'repro-'));
    const file = path.join(dir, 's.json');
    fs.writeFileSync(file, JSON.stringify({ baseUrl: app.url, timeoutMs: 500, steps: [{ do: 'goto', url: '/' }, { do: 'click', target: { css: '#nope' } }] }));
    const code = await exec([path.join(root, 'scripts', 'repro.ts'), '--scenario', file, '--out', dir]);
    expect(code).toBe(2);
    expect(JSON.parse(fs.readFileSync(path.join(dir, 'result.json'), 'utf8')).outcome).toBe('inconclusive');
  } finally {
    await app.close();
  }
});
