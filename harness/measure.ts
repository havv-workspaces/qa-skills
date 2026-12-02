// Quality harness: runs the plugin's skills (via headless `claude -p`) on the fixture app, one bug at a time,
// then scores the generated tests with real Playwright runs. NOT run in CI: it spends the user's Claude quota.
//
//   node harness/measure.ts --dry-run                      print prompts/commands only, spawn nothing
//   node harness/measure.ts --bugs B01,B05 --out harness-out
//   node harness/measure.ts --score-only                   re-score tests already in <out>/<id>/tests
//
// Metrics (see docs/design.md): caught/N and run-immediately rate. See docs/measure.md.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { BUG_IDS } from '../fixtures/app/bugs.ts';
import { startApp } from '../fixtures/app/server.ts';
import type { RunSummary } from '../scripts/run-tests.ts';
import { SYMPTOMS } from './symptoms.ts';

const root = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const flag = (n: string) => args.includes(`--${n}`);
const opt = (n: string, d?: string) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : d;
};

const ids = (opt('bugs') ? opt('bugs')!.split(',').map((s) => s.trim().toUpperCase()) : BUG_IDS).filter(Boolean);
for (const id of ids) if (!BUG_IDS.includes(id)) throw new Error(`unknown bug ${id}`);
const outRoot = path.resolve(opt('out', path.join(root, 'harness-out'))!);
const claudeBin = process.env.CLAUDE_BIN ?? 'claude';
const maxTurns = opt('max-turns', '40')!;
const model = opt('model') ?? process.env.CLAUDE_MODEL; // optional; default is the CLI's own default
const timeoutMs = Number(opt('timeout-min', '15')) * 60_000;

const CONFIG = `import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: './tests', workers: 1, use: { baseURL: process.env.BASE_URL } });
`;

function prompt(id: string, baseUrl: string): string {
  return [
    `A user reported a bug in the web app running at ${baseUrl} (a small shop with a UI and a JSON API under /api).`,
    '',
    `Bug report: ${SYMPTOMS[id]}`,
    '',
    'Use the "reproduce" skill to reproduce it, then the "test-cases" skill to write Playwright tests that assert the',
    'CORRECT behaviour: a UI test and, when the API is involved, a direct API test. No fixed build exists, so the tests',
    'must fail now. Do not modify the application and do not look for its source code; treat it as a black box.',
    'Write the test files into ./tests (TypeScript, @playwright/test; the config reads the base URL from BASE_URL,',
    `use relative URLs; for this session BASE_URL=${baseUrl}). Run them with the run-tests script and make sure they`,
    'compile and execute. Finish with a one-paragraph summary.',
  ].join('\n');
}

function runClaude(cwd: string, text: string): Promise<{ code: number | null; stdout: string }> {
  const a = ['-p', '--plugin-dir', root, '--permission-mode', 'acceptEdits', '--allowedTools', 'Bash,Read,Write,Edit,Glob,Grep',
    '--max-turns', maxTurns, '--output-format', 'json', ...(model ? ['--model', model] : [])];
  return new Promise((resolve) => {
    const p = spawn(claudeBin, a, { cwd, shell: process.platform === 'win32', stdio: ['pipe', 'pipe', 'inherit'] });
    let stdout = '';
    p.stdout.on('data', (d) => (stdout += d));
    const t = setTimeout(() => p.kill(), timeoutMs);
    p.on('close', (code) => { clearTimeout(t); resolve({ code, stdout }); });
    p.stdin.end(text);
  });
}

export interface BugScore {
  id: string;
  generated: boolean;
  runnable: boolean; // ran on the clean build with >=1 test and no compile/config error
  cleanPassed: boolean; // all generated tests pass on the clean build (no false positive)
  caught: boolean; // runnable && cleanPassed && >=1 test fails on the buggy build
  clean?: Pick<RunSummary, 'total' | 'passed' | 'failed' | 'errors'>;
  buggy?: Pick<RunSummary, 'total' | 'passed' | 'failed' | 'errors'>;
}
const brief = (s: RunSummary) => ({ total: s.total, passed: s.passed, failed: s.failed, errors: s.errors });

async function score(id: string, dir: string): Promise<BugScore> {
  const hasTests = fs.existsSync(path.join(dir, 'tests')) && fs.readdirSync(path.join(dir, 'tests')).length > 0;
  if (!hasTests) return { id, generated: false, runnable: false, cleanPassed: false, caught: false };
  const clean = await startApp();
  const buggy = await startApp({ bugs: new Set([id]) });
  try {
    // async: servers live in this process; runPlaywright uses spawnSync, so run it in a child via a tiny wrapper
    const [c, b] = [await runInChild(dir, clean.url), await runInChild(dir, buggy.url)];
    const runnable = c.total > 0 && c.errors.length === 0;
    const cleanPassed = runnable && c.failed === 0;
    return { id, generated: true, runnable, cleanPassed, caught: cleanPassed && b.failed > 0, clean: brief(c), buggy: brief(b) };
  } finally {
    await clean.close();
    await buggy.close();
  }
}

// spawnSync would block this process's event loop (and thus the fixture servers), so run the script in a child.
function runInChild(cwd: string, baseUrl: string): Promise<RunSummary> {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [path.join(root, 'scripts', 'run-tests.ts'), '--config', path.join(cwd, 'playwright.config.ts')],
      { cwd, env: { ...process.env, BASE_URL: baseUrl } });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.on('close', () => {
      try { resolve(JSON.parse(out)); } catch { resolve({ ok: false, exitCode: 2, total: 0, passed: 0, failed: 0, skipped: 0, tests: [], errors: ['unparsable run-tests output'] }); }
    });
  });
}

const scores: BugScore[] = [];
for (const id of ids) {
  const dir = path.join(outRoot, id);
  if (!flag('score-only')) {
    const app = await startApp({ bugs: new Set([id]) });
    try {
      const text = prompt(id, app.url);
      if (flag('dry-run')) {
        console.log(`--- ${id} ---\n${text}\n(cmd: ${claudeBin} -p --plugin-dir ${root} ... cwd=${dir})\n`);
        continue;
      }
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(path.join(dir, 'tests'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'playwright.config.ts'), CONFIG);
      const r = await runClaude(dir, text);
      fs.writeFileSync(path.join(dir, 'claude-output.json'), r.stdout);
      console.log(`${id}: claude exit ${r.code}`);
    } finally {
      await app.close();
    }
  }
  if (flag('dry-run')) continue;
  const s = await score(id, dir);
  scores.push(s);
  console.log(`${id}: generated=${s.generated} runnable=${s.runnable} cleanPassed=${s.cleanPassed} caught=${s.caught}`);
}

if (!flag('dry-run')) {
  const n = scores.length;
  const caught = scores.filter((s) => s.caught).length;
  const runnable = scores.filter((s) => s.runnable).length;
  const metrics = { bugsTried: n, caught, caughtOf: `${caught}/${n}`, runnable, runImmediatelyRate: n ? runnable / n : 0, scores };
  fs.mkdirSync(outRoot, { recursive: true });
  fs.writeFileSync(path.join(outRoot, 'metrics.json'), JSON.stringify(metrics, null, 2));
  console.log(`\nbugs caught: ${caught}/${n}; run-immediately rate: ${(metrics.runImmediatelyRate * 100).toFixed(0)}%`);
}
