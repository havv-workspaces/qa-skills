// Run a Playwright test dir/file and print a compact JSON summary taken from Playwright's own JSON reporter.
// Usage: node scripts/run-tests.ts [--config <playwright.config>] [--out <summary.json>] [--timeout-ms <n>] [-- <extra playwright args / paths>]
// Exit codes: 0 = all executed tests passed, 1 = some failed, 2 = could not run / nothing executed.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fail, resolvePw } from './lib/pw.ts';

export interface TestSummary {
  title: string;
  file: string;
  status: 'passed' | 'failed' | 'timedOut' | 'skipped' | 'interrupted';
  durationMs: number;
  error?: string;
}
export interface RunSummary {
  ok: boolean;
  exitCode: number;
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  tests: TestSummary[];
  errors: string[]; // config/compile/import errors reported outside any test
  stderrTail?: string;
}

interface JsonSpec { title: string; file: string; tests: { results: { status: string; duration: number; error?: { message?: string } }[] }[] }
interface JsonSuite { specs?: JsonSpec[]; suites?: JsonSuite[] }

export function summarize(json: { suites?: JsonSuite[]; errors?: { message?: string }[] }, exitCode: number): RunSummary {
  const tests: TestSummary[] = [];
  const walk = (s: JsonSuite) => {
    for (const spec of s.specs ?? []) {
      for (const t of spec.tests) {
        const last = t.results[t.results.length - 1];
        const status = (last?.status ?? 'skipped') as TestSummary['status'];
        tests.push({
          title: spec.title,
          file: spec.file,
          status,
          durationMs: last?.duration ?? 0,
          error: last?.error?.message?.replace(/\u001b\[[0-9;]*m/g, '').split('\n').slice(0, 8).join('\n'),
        });
      }
    }
    (s.suites ?? []).forEach(walk);
  };
  (json.suites ?? []).forEach(walk);
  const passed = tests.filter((t) => t.status === 'passed').length;
  const skipped = tests.filter((t) => t.status === 'skipped').length;
  const errors = (json.errors ?? []).map((e) => (e.message ?? '').replace(/\u001b\[[0-9;]*m/g, '').split('\n').slice(0, 8).join('\n'));
  return {
    ok: exitCode === 0 && tests.length > 0 && errors.length === 0,
    exitCode,
    total: tests.length,
    passed,
    failed: tests.length - passed - skipped,
    skipped,
    tests,
    errors,
  };
}

export const DEFAULT_TIMEOUT_MS = 5 * 60_000;

/**
 * Run Playwright in `cwd` and return the summary. Env is passed through (e.g. BASE_URL).
 * The JSON report goes to a private temp dir that is always removed (also on error/timeout).
 * Timeout: opts.timeoutMs, else env QA_RUN_TIMEOUT_MS, else 5 minutes; on expiry the child is killed and the
 * summary has an explicit error.
 */
export function runPlaywright(
  cwd: string,
  extra: string[],
  env: NodeJS.ProcessEnv = {},
  opts: { timeoutMs?: number } = {},
): RunSummary {
  const cli = resolvePw('@playwright/test/cli');
  const timeoutMs = opts.timeoutMs ?? (Number(process.env.QA_RUN_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pwrun-'));
  try {
    const jsonFile = path.join(tmp, 'report.json');
    const r = spawnSync(process.execPath, [cli, 'test', '--reporter=json', ...extra], {
      cwd,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      timeout: timeoutMs,
      killSignal: 'SIGKILL',
      env: { ...process.env, ...env, PLAYWRIGHT_JSON_OUTPUT_NAME: jsonFile },
    });
    let json: Parameters<typeof summarize>[0] = {};
    try {
      json = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
    } catch {
      // no report: crashed before running or killed
    }
    const s = summarize(json, r.status ?? 2);
    if ((r.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT') {
      s.ok = false;
      s.errors.push(`timeout: Playwright run killed after ${timeoutMs} ms (set --timeout-ms or QA_RUN_TIMEOUT_MS)`);
    } else if (r.error) {
      s.ok = false;
      s.errors.push(`spawn error: ${r.error.message}`);
    }
    if (s.total === 0 && s.errors.length === 0) s.stderrTail = (r.stderr || r.stdout || '').slice(-1500);
    return s;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const args = process.argv.slice(2);
  const dd = args.indexOf('--');
  const own = dd >= 0 ? args.slice(0, dd) : args;
  const rest = dd >= 0 ? args.slice(dd + 1) : [];
  const opt = (n: string) => {
    const i = own.indexOf(`--${n}`);
    return i >= 0 ? own[i + 1] : undefined;
  };
  const config = opt('config');
  if (config && !fs.existsSync(config)) fail(`config not found: ${config}`);
  const t = opt('timeout-ms');
  const s = runPlaywright(process.cwd(), [...(config ? ['--config', config] : []), ...rest], {}, t ? { timeoutMs: Number(t) } : {});
  const text = JSON.stringify(s, null, 2);
  if (opt('out')) fs.writeFileSync(opt('out')!, text);
  console.log(text);
  process.exit(s.total === 0 || s.errors.length ? 2 : s.failed > 0 ? 1 : 0);
}
