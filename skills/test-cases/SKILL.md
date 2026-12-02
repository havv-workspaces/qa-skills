---
name: test-cases
description: Use when a web bug has been reproduced (or a feature/behaviour is specified) and you need test cases for both the front end (Playwright UI tests) and the back end (direct API tests), including a regression test that fails before the fix and passes after
---

# Test Cases for a Reproduced Web Bug (FE + BE)

## Overview

From a reproduced bug (ideally the `reproduce` skill's scenario and `result.json`) produce Playwright tests that:

1. **FE**: drive the UI and assert the correct user-visible behaviour.
2. **BE**: call the API directly (Playwright `request` fixture) and assert the contract (status, body, rules), whenever the bug touches or could originate in the back end.
3. **Regression**: at least one test per bug that **fails on the buggy build and passes once fixed**.

A test is not "good" because it looks right. It counts only after you ran it and saw the result in numbers.

Helper script (run from the user's project directory):

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/run-tests.ts" [--config <playwright.config.ts>] [--out summary.json] [-- <paths or playwright args>]
```

It prints JSON `{ok,total,passed,failed,skipped,tests[{title,status,error}],errors[]}` and exits 0 (all passed), 1 (failures), 2 (nothing ran or config/compile error). Pass the base URL via the project's own mechanism (config `use.baseURL`, env var).

## Process

1. **Collect inputs**: bug description, scenario/evidence, the correct behaviour, which layer(s) are involved (use `network` from `result.json`: a wrong API response means BE; a correct response with wrong UI means FE).
2. **Use the project's conventions**: existing Playwright config, test dir, fixtures, language (TS/JS), naming. If none exists, create a minimal `playwright.config.ts` with `baseURL` from an env var; ask the user before adding dependencies.
3. **Write the tests** (see patterns below). One behaviour per test; the title states the correct behaviour ("shows badge count 1 after adding an item"), not the bug.
4. **Make data deterministic**: set up and clean state via API in `beforeEach`; never depend on order or leftover data.
5. **Run against the BUGGY build** with `run-tests.ts`. The regression test(s) MUST fail, and for the *right reason* (read `error`: it must be the symptom, not a selector typo/timeout on a missing element). If a test passes on the buggy build it proves nothing: fix the test.
6. **Fix is applied** (by the user or in the following debug step), then run again. Regression tests MUST pass, others must not break. Only now report "fail-before / pass-after" with the two summaries.
7. **If no fixed build exists yet**: report status honestly as "fails on buggy build (expected), pass-after not verified". Never write that it passes.
8. **Cover the neighbourhood** after the regression is solid: boundary values, invalid input (400/404/409 paths), unauthenticated access, empty state. Keep them separate tests; each must be run too.

## Patterns

FE (UI):

```ts
import { test, expect } from '@playwright/test';
test.beforeEach(async ({ request }) => { await request.post('/api/reset'); });
test('badge shows 1 after adding an item', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Add to cart' }).first().click();
  await expect(page.locator('#cart-badge')).toHaveText('1');
});
```

BE (API, no browser):

```ts
test('POST /api/cart rejects unknown product with 404', async ({ request }) => {
  const r = await request.post('/api/cart', { data: { productId: 999, quantity: 1 } });
  expect(r.status()).toBe(404);
  expect(await r.json()).toEqual({ error: 'product_not_found' });
});
```

- Locators: role/label/text first, test ids next, CSS last. Rely on web-first assertions (`expect(locator)...`), never fixed sleeps.
- Assert the **contract** (status, error code, exact numbers), not incidental text or ordering.
- A11y bugs: assert via accessible queries (`getByLabel`, `getByRole`, `alt` attribute), they fail when the semantics are missing.
- Validation bugs: test both layers: UI shows the message AND API rejects the bad input; either can regress alone.

## Rules

- Never weaken or delete an assertion to make a test pass.
- Do not rely on the buggy behaviour (do not assert the wrong value).
- Do not report "tests pass" without a `run-tests.ts` result you have seen in this session.
- Generated tests must compile and run immediately; if `run-tests.ts` exits 2, fix the test file before anything else.
- Report: files created, for each test its layer (FE/BE), result on buggy build, result on fixed build (or "not verified").
