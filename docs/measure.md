# Measuring skill quality (not run yet)

Metrics: **bugs caught / 10** and **run-immediately rate** (definitions in `design.md`).

The harness `harness/measure.ts` starts the fixture with ONE bug, runs `claude -p` headless with this plugin loaded
(`--plugin-dir`) and a symptom-only prompt from `harness/symptoms.ts`, then runs the generated tests (written to
`harness-out/<id>/tests`) against the clean and the buggy build.

Per bug: `runnable` = tests executed on the clean build with no compile/config error; `caught` = runnable, all pass
on clean (no false positive) and at least one fails on the buggy build. Output: `harness-out/metrics.json`.

COST WARNING: each bug is a full Claude Code session (up to `--max-turns`, default 40). 10 bugs = 10 sessions of the
user's own quota. Start with 1-2 bugs.

```
node harness/measure.ts --dry-run                  # print prompts only, free
node harness/measure.ts --bugs B01,B05             # real run, small
node harness/measure.ts                            # all 10
node harness/measure.ts --score-only               # re-score existing harness-out without calling claude
```

Options: `--out <dir>`, `--max-turns N`, `--model <name>`, `--timeout-min N`; env `CLAUDE_BIN` for the CLI path.
The scorer itself was smoke-tested on hand-written tests; a real generation run has not been done.
Caveat: "caught" is judged by pass/fail only; skim failing output to confirm tests fail for the intended reason.
