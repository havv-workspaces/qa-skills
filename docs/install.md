# Install the plugin locally

Scripts are Node only, so macOS and Linux should work too, but only Windows has been tested. Requirements: Claude Code, Node >= 22.18 (scripts run as TypeScript without a build step), and in the project you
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
/plugin marketplace add <path-to-this-repo>
/plugin install qa-skills@qa-skills-marketplace
```

`<path-to-this-repo>` is the folder of this repo on your machine:

| OS | Example |
|---|---|
| Windows | `D:\Workspaces\node\apps\qa-skills` |
| macOS / Linux | `~/workspaces/node/apps/qa-skills` (use the absolute path if `~` is not expanded) |

From GitHub (needs read access to the repo): `/plugin marketplace add havv-workspaces/qa-skills`.

The names come from `.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json` (the only places that hold
the plugin name; edit both when the plugin is renamed, then re-run the install script).

Try without installing: `claude --plugin-dir <path-to-this-repo>`.

After install the skills appear as `qa-skills:reproduce`, `qa-skills:test-cases`, `qa-skills:debug-web`
(prefix = plugin name). Updating: `/plugin marketplace update` then reinstall, or re-add the local path.
Check the package before installing: `pnpm validate`.

## Try it on the fixture app

```
node fixtures/app/start.ts --port 4173 --bugs B01,B02
```

Then ask Claude: "The cart badge stays 0 after Add to cart at http://127.0.0.1:4173, reproduce it".
