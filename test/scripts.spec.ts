// Smoke-tests the helper scripts against the fixture: repro.ts must flag a bug on the buggy build only,
// run-tests.ts must report honestly and leave no temp dirs. All temp dirs are removed in afterAll.
import { test, expect } from '@playwright/test';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { startApp } from '../fixtures/app/server.ts';
import { runPlaywright } from '../scripts/run-tests.ts';
import { cleanupTmp, mkTmp, track } from './tmp.ts';

const root = path.resolve(import.meta.dirname, '..');
const repro_ts = path.join(root, 'scripts', 'repro.ts');

// async on purpose: the fixture server runs in this process, a sync spawn would block it
const run = promisify(execFile);
const exec = (args: string[]) =>
  run(process.execPath, args).then(
    (r) => ({ code: 0, stdout: r.stdout }),
    (e) => ({ code: e.code as number, stdout: String(e.stdout ?? '') }),
  );

test.afterAll(() => cleanupTmp());

async function repro(name: string, baseUrl: string) {
  const dir = mkTmp('repro-');
  const sc = JSON.parse(fs.readFileSync(path.join(root, 'fixtures', 'scenarios', `${name}.json`), 'utf8'));
  sc.baseUrl = baseUrl;
  const file = path.join(dir, 'scenario.json');
  fs.writeFileSync(file, JSON.stringify(sc));
  const { code } = await exec([repro_ts, '--scenario', file, '--out', dir]);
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
    const dir = mkTmp('repro-');
    const file = path.join(dir, 's.json');
    fs.writeFileSync(file, JSON.stringify({ baseUrl: app.url, timeoutMs: 500, steps: [{ do: 'goto', url: '/' }, { do: 'click', target: { css: '#nope' } }] }));
    const { code } = await exec([repro_ts, '--scenario', file, '--out', dir]);
    expect(code).toBe(2);
    expect(JSON.parse(fs.readFileSync(path.join(dir, 'result.json'), 'utf8')).outcome).toBe('inconclusive');
  } finally {
    await app.close();
  }
});

test('repro.ts without --out uses a named temp dir and prints cleanup hint; --out dir is kept', async () => {
  const app = await startApp();
  try {
    const dir = mkTmp('repro-');
    const file = path.join(dir, 's.json');
    fs.writeFileSync(file, JSON.stringify({ baseUrl: app.url, steps: [{ do: 'goto', url: '/' }] }));
    const r = await exec([repro_ts, '--scenario', file]); // no --out
    const out = JSON.parse(r.stdout);
    track(out.evidence.dir);
    expect(path.basename(out.evidence.dir)).toMatch(/^qa-skills-repro-/);
    expect(path.dirname(out.evidence.dir)).toBe(path.resolve(os.tmpdir()));
    expect(out.evidence.cleanup).toContain(out.evidence.dir);
    // default trace is lean: much smaller than a full trace would be, and still present
    expect(fs.existsSync(path.join(out.evidence.dir, 'trace.zip'))).toBe(true);
    // with --out the dir is the user's and must still exist after the run
    const keep = mkTmp('repro-');
    await exec([repro_ts, '--scenario', file, '--out', keep]);
    expect(fs.existsSync(path.join(keep, 'result.json'))).toBe(true);
  } finally {
    await app.close();
  }
});

function tinyProject(body: string): string {
  const dir = mkTmp('repro-');
  fs.writeFileSync(path.join(dir, 'playwright.config.ts'), "import { defineConfig } from '@playwright/test';\nexport default defineConfig({ testDir: '.' });\n");
  fs.writeFileSync(path.join(dir, 'a.spec.ts'), `import { test, expect } from '@playwright/test';\n${body}\n`);
  return dir;
}
const tmpHas = (prefix: string) => new Set(fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith(prefix)));

test('runPlaywright removes its pwrun- temp dir on success, failure and timeout', () => {
  const before = tmpHas('pwrun-');
  const ok = runPlaywright(tinyProject("test('p', () => { expect(1).toBe(1); });"), []);
  expect(ok.passed).toBe(1);
  const bad = runPlaywright(tinyProject("test('f', () => { expect(1).toBe(2); });"), []);
  expect(bad.failed).toBe(1);
  const slow = runPlaywright(tinyProject("test('s', async () => { await new Promise((r) => setTimeout(r, 20000)); });"), [], {}, { timeoutMs: 3000 });
  expect(slow.ok).toBe(false);
  expect(slow.errors.join()).toMatch(/timeout/);
  const after = tmpHas('pwrun-');
  expect([...after].filter((n) => !before.has(n))).toEqual([]);
});
