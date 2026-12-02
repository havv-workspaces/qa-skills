// Resolve @playwright/test from the target project (cwd) first, then from the plugin itself.
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const pluginRoot = path.resolve(import.meta.dirname, '..', '..');

export function resolvePw(request: string): string {
  for (const base of [process.cwd(), pluginRoot]) {
    try {
      return createRequire(path.join(base, 'noop.js')).resolve(request);
    } catch {
      // try next base
    }
  }
  throw new Error(
    `Cannot resolve ${request}. Ask the user, then run: npm i -D @playwright/test && npx playwright install chromium`,
  );
}

export async function loadPlaywrightTest(): Promise<typeof import('@playwright/test')> {
  const m = await import(pathToFileURL(resolvePw('@playwright/test')).href);
  return (m.chromium ? m : m.default) as typeof import('@playwright/test');
}

export function fail(message: string, extra: Record<string, unknown> = {}): never {
  console.log(JSON.stringify({ ok: false, error: message, ...extra }, null, 2));
  process.exit(2);
}
