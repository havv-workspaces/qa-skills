# Install the plugin locally

Requirements: Claude Code, Node >= 22.18 (scripts run as TypeScript without a build step), and in the project you
debug: `@playwright/test` plus Chromium (`npm i -D @playwright/test && npx playwright install chromium`). If the
project has no Playwright, the scripts fall back to the copy inside this plugin when it has `node_modules`
(`pnpm install --ignore-workspace` in this repo); an installed (cached) plugin has none, so install Playwright in
the target project.

```
node scripts/install-local.ts          # prints the commands
node scripts/install-local.ts --run    # runs them through the claude CLI
```

Equivalent, inside Claude Code:

```
/plugin marketplace add D:\Workspaces\node\apps\playwright-ai
/plugin install playwright-ai@playwright-ai-marketplace
```

The names come from `.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json` (the only places that hold
the plugin name; edit both when the repo/plugin is renamed, then re-run the install script).

Try without installing: `claude --plugin-dir D:\Workspaces\node\apps\playwright-ai`.

After install the skills appear as `playwright-ai:reproduce`, `playwright-ai:test-cases`, `playwright-ai:debug-web`
(prefix = plugin name). Updating: `/plugin marketplace update` then reinstall, or re-add the local path.
Check the package before installing: `pnpm validate`.

## Try it on the fixture app

```
node fixtures/app/start.ts --port 4173 --bugs B01,B02
```

Then ask Claude: "The cart badge stays 0 after Add to cart at http://127.0.0.1:4173, reproduce it".
