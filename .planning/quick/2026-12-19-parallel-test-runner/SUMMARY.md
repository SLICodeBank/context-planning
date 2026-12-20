# Summary: 2026-12-19-parallel-test-runner

Completed: 2026-12-20T02:35:06.115Z

## Outcome

Done. `npm test` now runs every top-level `test/*.js` in parallel through `scripts/run-tests.js` (8 workers by default; `--jobs`, `--serial` and name filters). `unit-lifecycle.js` is split into three files.

- **Wall time:** about 25 min → 240 s on this machine.
- **Coverage:** 106 files now run, including two the old chain never ran.
- **Runner test:** `test/unit-run-tests.js` guards failure propagation and subdirectory exclusion.
- **Docs:** README, CHANGELOG [Unreleased] and the .planning/codebase test docs are updated.

Next levers are out of scope here: fewer git launches in tests (shared git env and template repo), and lazy-loading `cp` CLI commands.
