# qa-skills

A Claude Code plugin with skills that use Playwright to handle web bugs with measured evidence:

- `reproduce`: reproduce a bug from a description/log, record steps, screenshots, trace, requests.
- `test-cases`: FE (Playwright UI) and BE (direct API) tests, incl. a regression test that fails before and passes after the fix.
- `debug-web`: root-cause workflow combining both; complements `superpowers:systematic-debugging`.

Helper scripts in `scripts/` run Playwright and emit JSON so conclusions rest on real numbers. No Anthropic API key is used.

## Status

- Done: 3 skills, helper scripts, sample app with 10 switchable bugs, golden suite (115 tests, offline apart from a local Chromium), measurement harness.
- **Not verified yet**: the harness (`harness/measure.ts`, runs `claude -p`, costs usage) has not been run, so there is no measured "bugs caught out of 10" or "runs immediately" figure. The skills have not been timed against a real bug report from a real project.

## Install

The plugin is installed with the Claude Code plugin commands (`claude plugin ...` in a terminal, or `/plugin ...` inside a Claude Code chat). Install it in the project you debug, which also needs `@playwright/test` and Chromium (`npm i -D @playwright/test && npx playwright install chromium`).

```
# from a local checkout (replace the path with this repo's folder)
claude plugin marketplace add D:\Workspaces\node\apps\qa-skills          # Windows
claude plugin marketplace add ~/workspaces/node/apps/qa-skills          # macOS / Linux
claude plugin install qa-skills@qa-skills-marketplace

# or from GitHub (private repo: needs read access; "#dev" selects the dev branch)
claude plugin marketplace add "https://github.com/havv-workspaces/qa-skills.git#dev"
claude plugin install qa-skills@qa-skills-marketplace
```

On Windows, installing from a local checkout that has `node_modules` (pnpm symlinks) can fail with `EPERM ... symlink`; the Claude Code installer copies the folder. Installing from GitHub does not have this problem because a clone has no `node_modules`. The GitHub default branch (`main`) can be older than `dev`; use `#dev` until `main` is merged. Open a new Claude Code session after installing; the skills appear as `qa-skills:reproduce`, `qa-skills:test-cases`, `qa-skills:debug-web`. Details: [docs/install.md](docs/install.md).

## Layout

```
.claude-plugin/   plugin.json, marketplace.json (the only place with the plugin name)
skills/           reproduce, test-cases, debug-web
scripts/          repro.ts, run-tests.ts, validate-plugin.ts, install-local.ts
fixtures/app/     sample shop (FE + API) with 10 switchable bugs; checks.ts = golden checks
test/             golden suite + script/plugin tests  (pnpm test)
harness/          quality measurement via `claude -p` (not run yet)
docs/             design.md, bugs.md, install.md, measure.md
```

## Temp files

`run-tests.ts` cleans its temp report and has a timeout; `repro.ts` always closes the browser, has a global timeout, keeps your `--out` dir and otherwise writes to a named `qa-skills-repro-*` temp dir whose path it prints (delete it when done). Default traces are lean; add `--trace-full` for screenshots/snapshots. See docs/design.md.

## Develop

```
pnpm install --ignore-workspace
pnpm exec playwright install chromium
pnpm test          # 110 golden cases + script and plugin checks
pnpm validate      # plugin structure
```

`pnpm` here means `corepack pnpm` if you have no global pnpm (corepack comes with Node 22 and 24).
Measuring quality: [docs/measure.md](docs/measure.md). Injected bugs: [docs/bugs.md](docs/bugs.md).

## License

Personal use only, all rights reserved (see LICENSE).
