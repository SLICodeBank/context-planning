# Quick task: fix yaml colon quoting and write-summary path resolution

Slug: 2026-12-17-fix-yaml-colon-quoting-and-write-summary-path-resolution
Created: 2026-12-17T21:24:55.128Z
Status: ready

## Goal

Fix two cp bugs reported from a multi-agent repo (projects at `planning/a<N>/`):

1. Milestone/phase names containing `:` (e.g. `Phase 1: containerd mode`) are
   written unquoted into YAML frontmatter. `yaml.parse` fails, `fm.parse`
   silently returns `{}`, so `base-commit` disappears -> audit reports a false
   `missing-base-commit` (and key-files auto-fill silently skips).
2. `cp write-summary` resolves key-files relative to the cp *project root*
   (`planning/a<N>/`) instead of the *git repo root*, so every summary listing
   real code files (including git-diff auto-filled ones) is refused.
   `cp tick` then ticks the plan anyway -> HIGH `ticked-without-summary`.

## Root cause (verified)

- `templates/phase-PLAN.md`, `templates/DESIGN.md`, `templates/REVIEW-LOG.md`
  emit `name: {{PHASE_NAME}}` / `milestone: {{MILESTONE_NAME}}` raw;
  `lib/lifecycle.js` scaffoldMilestone/scaffoldPhase substitute raw names;
  `lib/milestone.js` promoteMilestoneContext writes `milestone: ${name}` raw.
  Repro: `fm.parse('---\nname: Phase 1: x\nbase-commit: abc\n---\n')` -> `{}`.
- `lib/milestone.js` `_checkKeyFilesExist` uses `path.join(root, p)`;
  `git diff --name-status` (used by `_autoFillKeyFiles`) emits git-toplevel-
  relative paths, and its `.planning/` filter also assumes project root == git root.
- `lib/lifecycle.js` `tickPlan` never checks for `<id>-SUMMARY.md`.

## Approach

Task 1 — YAML-safe names (bug 1)
- Templates: frontmatter lines become `name: {{PHASE_NAME_YAML}}` /
  `milestone: {{MILESTONE_NAME_YAML}}`; body lines keep raw placeholders.
- lifecycle.js: substitute `*_YAML` with a double-quoted YAML scalar
  (`JSON.stringify(name)`), using function replacers (so `$` in names is safe).
- milestone.js promoteMilestoneContext: quote `milestone:` the same way.
- frontmatter.js `parse`: when `yaml.parse` fails, retry once after quoting
  top-level `key: value` lines whose plain value contains `: ` (lenient repair
  so already-scaffolded PLAN.md files parse; `parseError` still reported).

Task 2 — repo-root-aware key-files (bug 2)
- git.js: add `topLevel({cwd})` -> `git rev-parse --show-toplevel` or null.
- milestone.js `_checkKeyFilesExist`: a path is present if it exists relative
  to the project root OR the git toplevel.
- milestone.js `_autoFillKeyFiles`: skip the project's own `.planning/` dir
  using its path relative to git toplevel (not a hard-coded `.planning/`).

Task 3 — tick guard
- `cp tick <id>` refuses when `<id>-SUMMARY.md` is missing (exit 1, hint to run
  `cp write-summary`), unless `--force`. `--undo` is never blocked.
- `bin/cp-hook.js` post-commit auto-tick passes `--force` (preserves its
  existing pre-summary auto-tick behavior).

Tests (TDD, existing files): test/unit-lifecycle.js or dryrun-scaffold-phase.js
(colon names round-trip + base-commit visible to audit), test/unit-libs.js
(lenient parse), dryrun-write-summary.js (nested project in git repo),
unit-tick-auto.js / dryrun-post-commit-tick.js (tick guard + hook --force).
Docs: CHANGELOG.md entry; `cp tick --help` text.

## Done-When

- Scaffolding milestone `v1: containerd` + phase `Phase 1: containerd mode`
  yields PLAN.md/DESIGN.md/REVIEW-LOG.md whose frontmatter parses with the exact
  names and `base-commit`; `cp audit` reports no `missing-base-commit`.
- An existing unquoted `name: Phase 1: x` PLAN.md parses via the lenient path.
- In a git repo with the cp project at `planning/a1/`, `cp write-summary` with
  key-files listed relative to repo root (and auto-filled ones) succeeds;
  genuinely missing paths are still blocked.
- `cp tick` without a SUMMARY fails; with `--force` or after write-summary it
  ticks; post-commit auto-tick still works.
- `npm test` passes.

## Out of scope

- Re-writing (migrating) existing PLAN.md files on disk.
- Deleted-file (`D`) entries in auto-filled key-files.
