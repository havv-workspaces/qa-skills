// Prints (or with --run executes) the commands that install this plugin from the local checkout.
// Usage: node scripts/install-local.ts [--run]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, '.claude-plugin', 'plugin.json'), 'utf8'));
const market = JSON.parse(fs.readFileSync(path.join(root, '.claude-plugin', 'marketplace.json'), 'utf8'));
const cmds = [
  ['plugin', 'marketplace', 'add', root],
  ['plugin', 'install', `${manifest.name}@${market.name}`],
];
if (process.argv.includes('--run')) {
  for (const c of cmds) {
    console.log(`> claude ${c.join(' ')}`);
    const r = spawnSync('claude', c, { stdio: 'inherit', shell: process.platform === 'win32' });
    if (r.status !== 0) process.exit(r.status ?? 1);
  }
} else {
  console.log('Inside Claude Code:');
  for (const c of cmds) console.log(`  /${c.join(' ')}`);
  console.log('\nOr from a shell: node scripts/install-local.ts --run');
  console.log(`\nOne-off try without installing: claude --plugin-dir "${root}"`);
}
