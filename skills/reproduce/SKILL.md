---
name: reproduce
description: Use when a web app bug is reported (description, log, stack trace, screenshot, "it breaks when I click X") and you need to reproduce it in a real browser with Playwright before diagnosing or fixing it
---

# Reproduce a Web Bug with Playwright

## Overview

A bug you have not reproduced is a guess. This skill turns a report into a **scenario file**, runs it in Chromium with `repro.ts`, and decides from the **recorded output** whether the bug reproduced. Never claim "reproduced" or "not reproducible" from reading code or from your own expectation; only `result.json` counts.

Helper script (Node >= 22.18, run from the user's project directory):

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/repro.ts" --scenario <scenario.json> --out <evidence-dir>
```

If `${CLAUDE_PLUGIN_ROOT}` is not expanded, locate the plugin directory (the folder holding `.claude-plugin/plugin.json` and `scripts/repro.ts`) and use that path.

## Process

1. **Extract the claim.** From the report write down, in one line each: the starting state/URL, the user actions, the *observed* behaviour, the *expected* behaviour. If expected behaviour is unstated or ambiguous, ask the user; do not invent it.
2. **Get the app running.** Find the start command (package.json scripts, README, docker-compose). Reuse a running instance if there is one. Note the base URL. Do not install packages or start Docker without telling the user. If Playwright is missing from the project, ask the user before `npm i -D @playwright/test && npx playwright install chromium`.
3. **Make the state deterministic.** Prefer an API call (an `api` step) to set up data (reset, seed, register user) over clicking through UI. Record what you seeded.
4. **Write the scenario** (JSON, saved next to the evidence dir). Minimal steps only. Each scenario ends with one or more `expect` steps stating the **correct** behaviour; if the bug is real, an expectation fails.
5. **Run it** and read the printed JSON / `result.json`.
6. **Decide from `outcome`:**
   - `reproduced`: an expectation failed. Confirm the failure is the reported symptom, not a different one (read `failedExpectations`, `network`, `console`, look at the screenshot). Run a second time to check it is not flaky.
   - `not-reproduced`: all expectations passed. Re-check that the scenario really matches the report (data, browser state, viewport, timing). Vary one thing at a time. After 3 honest attempts report "not reproduced" with the evidence; ask the user for more information.
   - `inconclusive`: a step errored (selector not found, timeout). That is a scenario problem, not evidence about the bug. Fix the scenario (inspect the screenshot `error-N.png`) and rerun.
7. **Report** with: scenario path, evidence dir, outcome, the failing expectation text, the relevant request/response from `network` (status + body), console errors. Offer next steps: `test-cases` skill to lock it in, `debug-web` to find the cause.

## Scenario format

```json
{
  "baseUrl": "http://127.0.0.1:4173",
  "timeoutMs": 3000,
  "steps": [
    { "do": "api", "method": "POST", "url": "/api/reset" },
    { "do": "goto", "url": "/" },
    { "do": "fill", "target": { "label": "Email" }, "value": "a@b.co" },
    { "do": "click", "target": { "role": "button", "name": "Add to cart", "nth": 0 } },
    { "do": "press", "key": "Enter" },
    { "do": "select", "target": { "label": "Country" }, "value": "VN" },
    { "do": "screenshot", "name": "after-click" },
    { "do": "expect", "kind": "text", "target": { "css": "#cart-badge" }, "value": "1" },
    { "do": "expect", "kind": "url", "value": "/account$" },
    { "do": "api", "url": "/api/cart", "expectStatus": 200, "expectJson": { "total": 12997 } }
  ]
}
```

- Targets (use exactly one of): `role` (+`name`), `label`, `text`, `testId`, `css`; optional `nth`. Prefer role/label/text over css.
- `expect` kinds: `visible`, `hidden`, `text`, `value`, `count` (need `target`), `url` (regex), `title`.
- `api` step: `expectStatus` and `expectJson` (subset match) turn it into an expectation; without them it only records the call.
- Only `expect` steps and `api` expectations can make a bug "reproduced". Actions that fail are errors (inconclusive).

## Evidence produced (in `--out`)

`result.json` (per-step status, `failedExpectations`, `console` errors, `network` list of API/failed requests with request and response bodies, `finalUrl`), numbered screenshots, `trace.zip` (`npx playwright show-trace trace.zip`). Exit code: 0 not reproduced, 1 reproduced, 2 inconclusive.

## Rules

- State expected behaviour as an assertion before running; never write the expectation after seeing the output to make it match.
- Do not edit application code in this skill.
- Never put secrets or real personal data into scenarios or evidence; use test accounts.
- Keep the scenario: later skills (`test-cases`, `debug-web`) reuse it.
