// Golden suite: proves every injected bug is caught by exactly its own check, and the clean build raises none.
import { test, expect } from '@playwright/test';
import { BUG_IDS } from '../fixtures/app/bugs.ts';
import { CHECKS } from '../fixtures/app/checks.ts';
import { startApp, type App } from '../fixtures/app/server.ts';

const modes = ['clean', ...BUG_IDS];

for (const mode of modes) {
  test.describe(`build: ${mode}`, () => {
    let app: App;
    test.beforeAll(async () => {
      app = await startApp({ bugs: new Set(mode === 'clean' ? [] : [mode]) });
    });
    test.afterAll(async () => {
      await app.close();
    });

    for (const id of BUG_IDS) {
      const shouldFail = id === mode;
      test(`${id} check ${shouldFail ? 'FAILS (bug caught)' : 'passes'}`, async ({ page, request }) => {
        let error: unknown;
        try {
          await CHECKS[id]({ page, request, base: app.url });
        } catch (e) {
          error = e;
        }
        if (shouldFail) expect(error, `${id} not detected`).toBeTruthy();
        else expect(error, `${id} false positive`).toBeUndefined();
      });
    }
  });
}
