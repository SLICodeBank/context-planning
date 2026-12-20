# Quick task: parallel test runner

Slug: 2026-12-19-parallel-test-runner
Status: ready. The user approved the scope on 2026-12-19 ("can you do 3 and 5"), after the measured plan was presented.

## Goal

Cut the wall time of `npm test` from about 25 min to about 2–4 min. `cp run-verify` and CI also run `npm test`, so they speed up too.

## Findings (measured 2026-12-19)

- `npm test` is a chain of 101 `node test/x.js` commands joined with `&&`, so files run one at a time on a 16-core machine.
- With 8 parallel workers, all 101 files pass with no collisions. Wall time is 245 s, versus about 25 min one at a time.
- `test/unit-lifecycle.js` takes 163 s when run alone and 224 s under load, so it sets the floor for the parallel run. 153 s of that is 527 git calls: about 200 ms per git launch here, and about 600 ms for `git add && git commit` through a shell.
- `test/unit-workflow-auto-inject-finalize.js` and `test/unit-workflow-template-validate.js` are not in the chain and have never run in CI. Both pass.

## Approach

**1. `scripts/run-tests.js`** (zero deps, dev-only, not in package `files`)
- Discovery: top-level `<root>/test/*.js`, ordered by file size descending, as a rough longest-first proxy. Subdirectories such as `test/fixtures/` and `test/helpers/` are not scanned.
- Options:
  - `--jobs N` (or `CP_TEST_JOBS`). Default: `max(1, min(8, availableParallelism - 1))`.
  - `--serial` is the same as `--jobs 1`.
  - `--root <dir>` sets the project root. Default: the repo root, i.e. the parent of `scripts/`.
  - Positional filters are case-insensitive substrings of the file name, for targeted runs (`npm test -- audit lifecycle`).
- Each file runs as `node <file>` with cwd = root and its output buffered. As each file finishes the runner prints one line: `ok   12.3s test/x.js` or `FAIL  4.1s test/y.js`.
- At the end it prints the full output of each failing file, then `N passed, M failed in Xs (jobs J)`.
- It exits 1 if any file fails, if no file matches, or on a bad argument.

**2. `package.json`**
- `"test": "node scripts/run-tests.js"`
- `"test:serial": "node scripts/run-tests.js --serial"`
- The 101-entry chain is removed. Every `test/*.js` now runs, including the two that were skipped before.

**3. Split `test/unit-lifecycle.js`** (1397 lines) at its existing section boundaries:
- `test/unit-lifecycle.js`: parsePlanId, tickPlan, writeSummary and the v0.8 P2/P3/P5 sections (current lines ~100–720).
- `test/unit-lifecycle-milestone.js`: statusReport, completeMilestone (including the MILESTONE-CONTEXT ownership cases), and the commit integration (~721–930).
- `test/unit-lifecycle-scaffold.js`: scaffoldMilestone, scaffoldPhase, `_priorPhaseAudit`, and the rest (~931–end).
- Shared helpers move into `test/helpers/lifecycle-fixtures.js`: `ok`/`section` counters with a summary and exit-code reporter, `freshProject`, `projectWithBaseCommit`, `captureStderr`, and any helper used by more than one part.
- The check count must stay identical: the three new totals must add up to the old total of 269.

**4. Runner test: `test/unit-run-tests.js`**
- Builds a temp root with `test/a-pass.js`, `test/b-fail.js` and a `test/helpers/x.js` that must not be run.
- Asserts that the runner exits 1, reports `b-fail.js` as FAIL and includes its output, does not run the helper, exits 0 with a filter that selects only `a-pass`, and exits 1 when nothing matches.

**5. Docs**
- `CHANGELOG.md` `[Unreleased]` gets a `### Changed` note: `npm test` runs files in parallel, with `--jobs`/`--serial`/filters and `npm run test:serial`.
- README: update any contributor-facing mention of running tests, if one exists.

Commits, one per step: runner + test + package.json, then the lifecycle split, then docs.

## Done-When

- [ ] `node test/unit-run-tests.js` passes, and fails if the runner ignores failing files.
- [ ] The three lifecycle files pass, and their check counts add up to the old total.
- [ ] `npm test` passes all files, including the two that were never run before, in ≤ 4 min wall on this machine. Record the actual time.
- [ ] `npm test -- lifecycle` runs only the lifecycle files.
- [ ] `git status` is clean after the run (no stray temp files in the repo).

## Out of scope

- Cutting git spawns inside tests (shared git env and template repo): a later step.
- Lazy-loading `cp` CLI commands (startup about 500 ms → about 150 ms): a later step.
- Re-enabling CI (`gh workflow enable ci`): the user does this when the quota resets.
