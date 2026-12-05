# Design

## Scope (decided)

This repo is a Claude Code **plugin** holding several skills, installed like `superpowers`
(`/plugin marketplace add <repo>` then `/plugin install`). It does NOT call the Anthropic API and needs no
`ANTHROPIC_API_KEY`: Claude Code itself is the model; the repo supplies skills (instructions) and scripts
(measurement). The plugin name lives in exactly one place: `.claude-plugin/plugin.json` (and the matching entry in
`marketplace.json`); nothing else hardcodes it, so renaming the repo/plugin touches those two files only.

## Layout

```
.claude-plugin/        plugin.json, marketplace.json
skills/reproduce/      reproduce a bug with Playwright, record steps + evidence
skills/test-cases/     turn a reproduced bug into FE (UI) and BE (API) tests, incl. fail-before/pass-after regression
skills/debug-web/      root-cause workflow combining the two; complements superpowers:systematic-debugging
scripts/               Node/TS helpers the skills call (run Playwright, emit JSON)
fixtures/app/          sample shop (FE + API) with 10 switchable bugs; checks.ts = golden checks
test/                  golden suite (`pnpm test`) + plugin validation
harness/measure.ts     quality measurement via `claude -p` (not run yet)
docs/                  this file, bugs.md, install.md, measure.md
```

## Principle: numbers, not opinions

Skills must base conclusions on machine output, not on Claude's judgement:

- `scripts/repro.ts` runs a scenario (JSON steps) in Chromium and writes `result.json` (per-step status, expectation
  outcome, console errors, failed/API requests with bodies), screenshots and `trace.zip`. "Reproduced" means a
  recorded expectation failed, not "it looked broken".
- `scripts/run-tests.ts` runs a Playwright test dir and prints a JSON summary (pass/fail/error counts, per-test
  status and message). A regression test counts only if it FAILS on the buggy build and PASSES on the fixed one,
  both observed through this script.
- Scripts exit non-zero and print a JSON `error` on setup problems so Claude cannot mistake them for a pass.

## Skills

- `reproduce`: gather report/log, derive minimal steps, write scenario JSON, run `repro.ts`, read `result.json`,
  iterate until reproduced or declared not reproducible (with evidence). Output: scenario file + evidence dir.
- `test-cases`: from a reproduced bug, write (a) a Playwright UI test and (b) a direct API test (Playwright
  `request`) when a BE contract is involved; plus a regression test. Verify with `run-tests.ts`: fail before fix,
  pass after. Never report "passes" without having run it.
- `debug-web`: narrows root cause across FE/BE layers using reproduce evidence (network trace splits FE vs BE),
  hypothesis -> test, then hands to `test-cases`. Does not replace `superpowers:systematic-debugging`; it supplies
  the web-specific evidence gathering for its Phase 1 and the regression test for its Phase 4.

Playwright is resolved from the target project first, then from the plugin. If absent, skills tell Claude to ask the
user before installing `@playwright/test` and Chromium.

## Fixtures

`fixtures/app`: one Node http server, FE pages server-rendered with inline JS, JSON API, in-memory state,
`POST /api/reset`. Bugs are flags (`--bugs B01,B02|all|none`). 10 bugs across ui/logic/validation/a11y/navigation/api,
listed in `docs/bugs.md`. `fixtures/app/checks.ts` holds one golden check per bug; `test/golden.spec.ts` asserts that
with bug X on only check X fails and the clean build raises none (110 cases). The BE sample is this app; no other
workspace service is touched.

## Quality metrics

1. **Bugs caught / 10**: per bug, the generated tests fail on the build with that bug and pass on the clean build.
2. **Run-immediately rate**: share of generated test files that execute on the clean build with no
   compile/import/config error (counted from the JSON summary, before any manual fix).

`harness/measure.ts` automates this: for each bug it starts the app with only that bug, runs
`claude -p` with the plugin loaded and a symptom-only prompt (no fix, no source path of the bug), collects the
generated tests, scores them against buggy and clean builds. Usage and cost warning in `docs/measure.md`.
It has NOT been run for real (uses the user's Claude quota).

## Out of scope now

Real measurement run, publishing the plugin, hooks (none needed yet), changing the root workspace files.

## Temp files and process hygiene

- `scripts/run-tests.ts`: the JSON report lives in a private `pwrun-*` temp dir that is removed in a `finally` (also on
  error/timeout). The Playwright child is killed after a timeout (default 5 min; `--timeout-ms` or env
  `QA_RUN_TIMEOUT_MS`) and the summary then carries an explicit `timeout:` error.
- `scripts/repro.ts`: the browser is always closed (`try/finally`); a global watchdog (default 120 s; `--timeout-ms` or
  `QA_REPRO_TIMEOUT_MS`) closes it and ends the run as inconclusive. The script never deletes an `--out` dir (that is the
  user's evidence). Without `--out` it writes to `<tmpdir>/qa-skills-repro-XXXX` and prints the path plus a cleanup hint
  (`evidence.cleanup`); the old default `./repro-out` is gone.
- Behaviour change: the default `trace.zip` no longer embeds screenshots and DOM snapshots (large); it keeps actions,
  network and console. Pass `--trace-full` for the full trace. Per-step/final screenshots are still saved as PNG files, so
  the skills' evidence is unchanged for normal use.
- Tests track every temp dir they create (`test/tmp.ts`) and remove exactly those in `afterAll`. `test/global-tmp-guard.ts`
  snapshots `repro-*`, `pwrun-*`, `qa-skills-repro-*` in `os.tmpdir()` before the suite and FAILS the run if new ones
  remain after it (do not run another instance concurrently).
