import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './test',
  workers: 1,
  timeout: 30_000,
  reporter: 'list',
  use: { browserName: 'chromium' },
});
