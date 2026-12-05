# qa-skills

[Tiếng Việt](README.vi.md) · MIT licensed · version 0.1.x (early)

A [Claude Code](https://claude.com/claude-code) plugin with three skills that use Playwright to handle web bugs from measured evidence instead of guesses.

> Not affiliated with or endorsed by Anthropic. Status: early (0.1.x), tested on Windows only. See [Not yet verified](#not-yet-verified).

## Skills

| Skill | Use it to |
|---|---|
| `qa-skills:reproduce` | Turn a bug report (description, log, stack trace, screenshot) into a JSON scenario, run it in Chromium with `scripts/repro.ts`, and decide from the recorded `result.json` whether the bug reproduced. Evidence: per-step status, failed expectations, console errors, API/failed requests with bodies, screenshots, `trace.zip`. Exit code 0 = not reproduced, 1 = reproduced, 2 = inconclusive. |
| `qa-skills:test-cases` | Write Playwright tests for a reproduced bug: front end (UI) and back end (direct API calls), including a regression test that must fail on the buggy build and pass once fixed. `scripts/run-tests.ts` prints a JSON summary; exit code 0 = all passed, 1 = failures, 2 = nothing ran or config/compile error. |
| `qa-skills:debug-web` | Find the root cause of a defect that spans front end and back end: reproduce, use the recorded network to tell which layer is wrong, test one hypothesis with a measurement, lock it in with a regression test, then fix and re-verify. It complements `superpowers:systematic-debugging` (it does not replace it). |

The skills work together (`debug-web` uses `reproduce` and `test-cases`) but each can be invoked on its own. Describe the task in Claude Code and the matching skill is selected, or name it explicitly, for example: "Use qa-skills:reproduce: the cart badge stays 0 after Add to cart at http://127.0.0.1:4173".

The helper scripts run Playwright locally and emit JSON. No Anthropic API key is used by the scripts.

## Requirements

- Claude Code with plugin support.
- Node.js >= 22.18 (the scripts run as TypeScript without a build step).
- In the project you debug: `@playwright/test` and Chromium.

```
npm i -D @playwright/test
npx playwright install chromium
```

If the project has no Playwright, the scripts fall back to the copy inside the plugin, but an installed (cached) plugin ships without `node_modules`, so install Playwright in the target project. The skills ask before installing packages or starting Docker.

## Install

Install from GitHub with the Claude Code plugin commands (`claude plugin ...` in a terminal, or `/plugin ...` inside a chat):

```
claude plugin marketplace add https://github.com/havv-workspaces/qa-skills.git
claude plugin install qa-skills@qa-skills-marketplace
```

To install the `dev` branch instead of the default branch, add the ref after `#`:

```
claude plugin marketplace add https://github.com/havv-workspaces/qa-skills.git#dev
claude plugin install qa-skills@qa-skills-marketplace
```

From a local clone, use `claude plugin marketplace add <path-to-your-clone>`. On Windows this can fail with `EPERM ... symlink` if the clone contains `node_modules` (pnpm symlinks); use a clean clone or install from GitHub. Open a new Claude Code session after installing. Details: [docs/install.md](docs/install.md).

## Try it on the sample app

`fixtures/app/` is a small shop (front end and API) with 10 switchable bugs, used by the test suite:

```
node fixtures/app/start.ts --port 4173 --bugs B01,B02
```

Then ask Claude to reproduce a symptom, for example "The cart badge stays 0 after Add to cart at http://127.0.0.1:4173, reproduce it". The injected bugs are listed in [docs/bugs.md](docs/bugs.md).

## Not yet verified

- The quality harness (`harness/measure.ts`) has not been run. It starts `claude -p` sessions and uses your Claude Code quota, so there is no measured "bugs caught out of 10" or "tests run immediately" figure. See [docs/measure.md](docs/measure.md).
- The skills have not been tried on a real bug report from a real project; only the sample app and the golden suite exist.
- Only Windows has been tested. The scripts are plain Node, so macOS and Linux should work.
- Installing with the `#dev` ref has not been tested here.

## Limitations

- Chromium only; the scenario format covers a fixed set of steps (`goto`, `click`, `fill`, `press`, `select`, `screenshot`, `expect`, `api`). See the `reproduce` skill for the format.
- The skills reproduce and test; they do not fix the application unless you ask in the `debug-web` flow.
- `scripts/repro.ts` writes to a `qa-skills-repro-*` temp directory unless you pass `--out`; the path is printed, delete it when done. Traces are lean by default; add `--trace-full` for screenshots and snapshots.

## Layout

```
.claude-plugin/   plugin.json, marketplace.json
skills/           reproduce, test-cases, debug-web
scripts/          repro.ts, run-tests.ts, validate-plugin.ts, install-local.ts
fixtures/app/     sample shop with 10 switchable bugs; checks.ts = golden checks
test/             golden suite and script/plugin tests
harness/          quality measurement via `claude -p` (not run yet)
docs/             design.md, bugs.md, install.md, measure.md
```

## Develop

```
pnpm install --ignore-workspace
pnpm exec playwright install chromium
pnpm test        # golden cases and script/plugin checks
pnpm validate    # plugin structure
```

Use `corepack pnpm` if you have no global pnpm. Design notes: [docs/design.md](docs/design.md).

Releases: `.github/workflows/version-bump.yml` bumps the patch version on `dev` once per release cycle; `.github/workflows/release.yml` publishes a GitHub Release once a day when the version on `main` has no tag yet.

## License

[MIT](LICENSE) © 2026 Vu Van Ha
