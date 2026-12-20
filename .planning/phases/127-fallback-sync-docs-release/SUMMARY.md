---
phase: 127-fallback-sync-docs-release
plan: "01"
subsystem: release
tags: [fallback-skills, docs, release, tooling]
requires: [phases 122-126]
provides: [scripts/sync-fallback-skills.js --check/--diff, v1.11 docs, CHANGELOG 1.11.0, version 1.11.0]
affects: []
tech-stack:
  added: []
  patterns: [dev-only maintainer script outside package files]
key-files:
  created: [scripts/sync-fallback-skills.js, test/unit-sync-fallback-skills.js]
  modified: [README.md, docs/writing-providers.md, docs/architecture.md, commands/cp/workflow-run.md, commands/cp/execute-phase.md, commands/cp/new-project.md, templates/config.json, CHANGELOG.md, package.json, package-lock.json]
key-decisions:
  - "Sync script is offline: --diff reads local upstream checkouts (auto-detects the superpowers plugin checkout)"
  - "Version bumped without tag/publish; release needs explicit user approval"
requirements-completed: [spec §5, §8 phase 5]
duration: 70min
completed: 2026-12-19
base-commit: eaf3bdec5f4284f70d409e53e8eeaa4b8482e6c9
end-commit: b8a3f09
---

# Phase 127: fallback-sync-docs-release Summary

**A maintainer script for refreshing the bundled fallbacks, docs for the new behavior everywhere the old manual fallback was described, and 1.11.0 release prep. Nothing is published.**

## Accomplishments

- **`scripts/sync-fallback-skills.js`** (dev-only):
  - `--check` runs `validateBundledCatalog` plus notices coverage.
  - `--diff` reports changed, unchanged and no-checkout per upstream source since its pinned `ref`.
  - 4 tests.
- **Docs:**
  - README "Built-in fallback skills" section, with a real sample wave.
  - `writing-providers.md`: the manual provider and custom-provider fallbacks; also fixes a stale config path.
  - `architecture.md`.
  - `workflow-run` Step 3: fallback is automatic, with no approval prompt.
  - `execute-phase` / `new-project`: follow `cp:fallback/<id>`.
  - The `manual` provider description in `templates/config.json`.
- **Release prep:** CHANGELOG [1.11.0], three PROJECT.md key decisions, version 1.11.0. Not tagged, published or pushed.

## Verification

- `node test/unit-sync-fallback-skills.js`: 4/4 pass.
- `npm test`: exit 0.
- `node bin/cp.js --version`: 1.11.0.

invoked_skill: subagent-driven-development
