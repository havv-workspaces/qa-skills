# playwright-ai

A Claude Code plugin with skills that use Playwright to handle web bugs with measured evidence:

- `reproduce`: reproduce a bug from a description/log, record steps, screenshots, trace, requests.
- `test-cases`: FE (Playwright UI) and BE (direct API) tests, incl. a regression test that fails before and passes after the fix.
- `debug-web`: root-cause workflow combining both; complements `superpowers:systematic-debugging`.

Helper scripts in `scripts/` run Playwright and emit JSON so conclusions rest on real numbers. No Anthropic API key is used.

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

## Develop

```
pnpm install --ignore-workspace
pnpm exec playwright install chromium
pnpm test          # 110 golden cases + script and plugin checks
pnpm validate      # plugin structure
```

Install the plugin: see [docs/install.md](docs/install.md). Measuring quality: [docs/measure.md](docs/measure.md).
Injected bugs: [docs/bugs.md](docs/bugs.md).

## License

Personal use only, all rights reserved (see LICENSE).
