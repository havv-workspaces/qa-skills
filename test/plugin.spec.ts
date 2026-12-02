import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { validatePlugin } from '../scripts/validate-plugin.ts';
import { BUGS } from '../fixtures/app/bugs.ts';

const root = path.resolve(import.meta.dirname, '..');

test('plugin manifests and skills are valid', () => {
  expect(validatePlugin(root)).toEqual([]);
});

test('docs/bugs.md lists every injected bug', () => {
  const md = fs.readFileSync(path.join(root, 'docs', 'bugs.md'), 'utf8');
  for (const b of BUGS) expect(md, `${b.id} missing in docs/bugs.md`).toContain(`### ${b.id}`);
});
