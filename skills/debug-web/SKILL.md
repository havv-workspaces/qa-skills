---
name: debug-web
description: Use when debugging a web application defect that spans front end and back end (wrong UI, wrong API result, failing flow, console or network errors) and you need to find the root cause from measured evidence rather than guesses
---

# Debug Web: Root Cause from Evidence

## Overview

Web-specific evidence workflow. It **complements `superpowers:systematic-debugging`, it does not replace it**: if that skill is available, follow its four phases and use this skill to execute Phase 1 (gather evidence), Phase 3 (test a hypothesis) and Phase 4 (failing test first). The iron rule is the same: no fix before root cause.

Uses the sibling skills `reproduce` (scenario + evidence) and `test-cases` (FE/BE tests, fail-before/pass-after) and their scripts under `${CLAUDE_PLUGIN_ROOT}/scripts/`.

## Process

1. **Reproduce (skill `reproduce`).** Get `outcome: reproduced` with `result.json`. If you cannot reproduce, stop: report that and ask for more info. Do not debug what you cannot trigger.
2. **Split the layers using the recorded network.** For the failing flow read `result.json.network`:
   - API response already wrong (status/body differs from the contract) -> **BE** is the suspect; reproduce it with a direct API call (an `api` step or `request.post`) with no browser. If the bare call reproduces, the FE is cleared.
   - API response correct but the screen is wrong -> **FE** (rendering, state, validation, routing). Check `console` errors and whether the request was sent at all (missing request = FE logic/validation/navigation; wrong request body = FE data handling).
   - Request fails (4xx/5xx/CORS/404 page) -> check URL/method/headers/auth, then who generated them.
   - Navigation bug: compare `finalUrl` and the link `href`/redirect target with the expectation.
   - Accessibility bug: query the accessible name/role/alt directly; the DOM attribute missing is the root cause location.
3. **Form one hypothesis** from this evidence, in one sentence naming file/function if known ("`POST /api/cart` computes total without quantity"). Find the code with search/GitNexus only now.
4. **Test the hypothesis with a measurement**, smallest change that can falsify it: a direct API call with different inputs, a scenario variant (one variable changed), a log/breakpoint, a Playwright trace look (`npx playwright show-trace`). Compare predicted vs actual output. Wrong -> new hypothesis from the new data; do not stack fixes.
5. **Lock it in (skill `test-cases`)** before changing code: write the regression test at the layer of the root cause (plus the FE/BE counterpart if both layers are affected); run `run-tests.ts`; it must fail for the right reason.
6. **Fix** (single, minimal, at the root cause). Re-run `run-tests.ts` for the regression and the whole suite, then re-run the original scenario with `repro.ts`: `not-reproduced` expected.
7. **Report** with numbers: scenario outcome before/after, test summary before/after, root cause (layer, file, why), what evidence ruled out the other layer.

## Red flags (stop and return to step 2)

- Concluding a cause by reading code only, with no measurement.
- "Fixing" the UI to hide a wrong API result, or the API to hide a UI bug.
- Retrying a flaky scenario until it passes; flaky means not understood (check timing, shared state, missing reset).
- Changing the test or the expectation instead of the code.
- Declaring success without a post-fix `repro.ts` and `run-tests.ts` result.

## Evidence checklist

Scenario path, `result.json` before and after, trace, the failing request/response pair, console errors, the regression test files, test summaries before/after.
