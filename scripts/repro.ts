// Run a reproduction scenario in Chromium and record evidence.
// Usage: node scripts/repro.ts --scenario <file.json> [--out <dir>] [--headed] [--trace-full] [--timeout-ms <n>]
// Output: <out>/result.json (also printed), screenshots, trace.zip.
// --out: the user's evidence dir, never deleted by this script. Without --out a fresh temp dir
//   <tmpdir>/qa-skills-repro-XXXX is created; its path and a cleanup hint are printed (evidence.cleanup).
// --trace-full: also record screenshots+DOM snapshots in trace.zip (large). Default trace holds actions/network only;
//   the per-step and final screenshots are always saved as separate PNG files.
// --timeout-ms (env QA_REPRO_TIMEOUT_MS): global limit for the whole run, default 120000; on expiry the browser is
//   closed and the run ends as inconclusive (exit 2).
// Exit codes: 0 = not reproduced, 1 = reproduced (an expectation failed), 2 = inconclusive / setup error.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fail, loadPlaywrightTest } from './lib/pw.ts';

interface Target {
  role?: string;
  name?: string;
  label?: string;
  text?: string;
  css?: string;
  testId?: string;
  nth?: number;
}
type Step =
  | { do: 'goto'; url: string }
  | { do: 'click' | 'check'; target: Target }
  | { do: 'fill'; target: Target; value: string }
  | { do: 'select'; target: Target; value: string }
  | { do: 'press'; key: string; target?: Target }
  | { do: 'screenshot'; name?: string }
  | { do: 'api'; method?: string; url: string; body?: unknown; expectStatus?: number; expectJson?: unknown }
  | {
      do: 'expect';
      kind: 'visible' | 'hidden' | 'text' | 'value' | 'count' | 'url' | 'title';
      target?: Target;
      value?: string | number;
      note?: string;
    };
interface Scenario {
  baseUrl: string;
  timeoutMs?: number;
  steps: Step[];
}

const args = process.argv.slice(2);
const opt = (n: string) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const scenarioFile = opt('scenario');
if (!scenarioFile) fail('missing --scenario <file.json>');
let scenario: Scenario;
try {
  scenario = JSON.parse(fs.readFileSync(scenarioFile, 'utf8'));
} catch (e) {
  fail(`cannot read scenario: ${(e as Error).message}`);
}
if (!scenario.baseUrl || !Array.isArray(scenario.steps)) fail('scenario needs baseUrl and steps[]');
const userOut = opt('out');
const out = userOut ? path.resolve(userOut) : fs.mkdtempSync(path.join(os.tmpdir(), 'qa-skills-repro-'));
fs.mkdirSync(out, { recursive: true });
const globalTimeoutMs = Number(opt('timeout-ms') ?? process.env.QA_REPRO_TIMEOUT_MS) || 120_000;

const { chromium, expect } = await loadPlaywrightTest();
const timeout = scenario.timeoutMs ?? 3000;
const trunc = (s: string, n = 2000) => (s.length > n ? s.slice(0, n) + '...[truncated]' : s);
const isSubset = (exp: unknown, act: unknown): boolean => {
  if (exp && typeof exp === 'object') {
    if (!act || typeof act !== 'object') return false;
    return Object.entries(exp).every(([k, v]) => isSubset(v, (act as Record<string, unknown>)[k]));
  }
  return exp === act;
};

const browser = await chromium.launch({ headless: !args.includes('--headed') });
const context = await browser.newContext({ baseURL: scenario.baseUrl });
const traceFull = args.includes('--trace-full');
await context.tracing.start({ screenshots: traceFull, snapshots: traceFull });
const watchdog = setTimeout(async () => {
  const msg = `global timeout: run killed after ${globalTimeoutMs} ms (--timeout-ms / QA_REPRO_TIMEOUT_MS)`;
  console.log(JSON.stringify({ ok: false, outcome: 'inconclusive', reproduced: false, error: msg, evidence: { dir: out } }, null, 2));
  await Promise.race([browser.close().catch(() => undefined), new Promise((r) => setTimeout(r, 3000))]);
  process.exit(2);
}, globalTimeoutMs);
const page = await context.newPage();
page.setDefaultTimeout(timeout);

const network: unknown[] = [];
const console_: { type: string; text: string }[] = [];
page.on('console', (m) => {
  if (['error', 'warning'].includes(m.type())) console_.push({ type: m.type(), text: trunc(m.text(), 500) });
});
page.on('pageerror', (e) => console_.push({ type: 'pageerror', text: trunc(String(e), 500) }));
page.on('response', async (r) => {
  const u = new URL(r.url());
  if (!(u.pathname.startsWith('/api/') || r.status() >= 400)) return;
  let body = '';
  try {
    body = trunc(await r.text());
  } catch {
    // body unavailable
  }
  network.push({
    method: r.request().method(),
    url: u.pathname + u.search,
    status: r.status(),
    requestBody: r.request().postData() ?? undefined,
    responseBody: body,
  });
});

const locate = (t: Target) => {
  let l;
  if (t.role) l = page.getByRole(t.role as 'button', t.name ? { name: t.name } : {});
  else if (t.label) l = page.getByLabel(t.label);
  else if (t.text) l = page.getByText(t.text);
  else if (t.testId) l = page.getByTestId(t.testId);
  else if (t.css) l = page.locator(t.css);
  else throw new Error('target needs one of role/label/text/testId/css');
  return t.nth !== undefined ? l.nth(t.nth) : l;
};

interface StepResult {
  index: number;
  step: Step;
  status: 'ok' | 'expectation-failed' | 'error';
  message?: string;
  screenshot?: string;
  api?: { status: number; body: string };
}
const results: StepResult[] = [];
let shot = 0;
const snap = async (name: string) => {
  const f = `${String(++shot).padStart(2, '0')}-${name.replace(/[^\w-]+/g, '_')}.png`;
  await page.screenshot({ path: path.join(out, f) }).catch(() => undefined);
  return f;
};

let finalUrl = '';
try {
for (const [index, step] of scenario.steps.entries()) {
  const r: StepResult = { index, step, status: 'ok' };
  try {
    switch (step.do) {
      case 'goto': await page.goto(step.url); break;
      case 'click': await locate(step.target).click(); break;
      case 'check': await locate(step.target).check(); break;
      case 'fill': await locate(step.target).fill(step.value); break;
      case 'select': await locate(step.target).selectOption(step.value); break;
      case 'press': await (step.target ? locate(step.target).press(step.key) : page.keyboard.press(step.key)); break;
      case 'screenshot': r.screenshot = await snap(step.name ?? `step${index}`); break;
      case 'api': {
        const res = await context.request.fetch(step.url, { method: step.method ?? 'GET', data: step.body as object });
        const text = trunc(await res.text());
        r.api = { status: res.status(), body: text };
        network.push({ method: step.method ?? 'GET', url: step.url, status: res.status(), requestBody: step.body, responseBody: text, via: 'api-step' });
        let msg = '';
        if (step.expectStatus !== undefined && res.status() !== step.expectStatus) msg += `expected status ${step.expectStatus}, got ${res.status()}. `;
        if (step.expectJson !== undefined) {
          let j: unknown;
          try { j = JSON.parse(text); } catch { j = undefined; }
          if (!isSubset(step.expectJson, j)) msg += `expected JSON subset ${JSON.stringify(step.expectJson)}, got ${text}`;
        }
        if (msg) { r.status = 'expectation-failed'; r.message = msg.trim(); }
        break;
      }
      case 'expect': {
        try {
          const o = { timeout };
          const t = step.target ? locate(step.target) : undefined;
          if (step.kind === 'url') await expect(page).toHaveURL(new RegExp(String(step.value)), o);
          else if (step.kind === 'title') await expect(page).toHaveTitle(String(step.value), o);
          else if (!t) throw new Error(`expect ${step.kind} needs target`);
          else if (step.kind === 'visible') await expect(t).toBeVisible(o);
          else if (step.kind === 'hidden') await expect(t).toBeHidden(o);
          else if (step.kind === 'text') await expect(t).toHaveText(String(step.value), o);
          else if (step.kind === 'value') await expect(t).toHaveValue(String(step.value), o);
          else if (step.kind === 'count') await expect(t).toHaveCount(Number(step.value), o);
        } catch (e) {
          r.status = 'expectation-failed';
          r.message = trunc(String((e as Error).message).split('\n').slice(0, 6).join('\n'), 800);
          r.screenshot = await snap(`expectation-failed-${index}`);
        }
        break;
      }
    }
  } catch (e) {
    r.status = 'error';
    r.message = trunc(String((e as Error).message).split('\n').slice(0, 6).join('\n'), 800);
    r.screenshot = await snap(`error-${index}`);
  }
  results.push(r);
  if (r.status === 'error') break; // later steps depend on this one; expectation failures do not stop the run
}

results.push({ index: results.length, step: { do: 'screenshot', name: 'final' }, status: 'ok', screenshot: await snap('final') });
await context.tracing.stop({ path: path.join(out, 'trace.zip') });
finalUrl = page.url();
} finally {
  clearTimeout(watchdog);
  await browser.close().catch(() => undefined);
}

const failed = results.filter((r) => r.status === 'expectation-failed');
const errored = results.filter((r) => r.status === 'error');
const outcome = errored.length ? 'inconclusive' : failed.length ? 'reproduced' : 'not-reproduced';
const summary = {
  ok: true,
  outcome,
  reproduced: outcome === 'reproduced',
  failedExpectations: failed.map((r) => ({ index: r.index, message: r.message })),
  errors: errored.map((r) => ({ index: r.index, message: r.message })),
  finalUrl,
  steps: results,
  console: console_,
  network,
  evidence: { dir: out, trace: path.join(out, 'trace.zip'), viewTrace: `npx playwright show-trace "${path.join(out, 'trace.zip')}"`,
    ...(userOut ? {} : { cleanup: `temp evidence dir, delete when done: ${out}` }) },
};
fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
process.exit(outcome === 'reproduced' ? 1 : outcome === 'inconclusive' ? 2 : 0);
