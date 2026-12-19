---
phase: 122-fallback-catalog-loader
plan: "01"
subsystem: fallback-skills
tags: [fallback-skills, catalog, validation, config]
requires: []
provides: [lib/fallback-skills.js listFallbackSkills/resolveFallbackSkill/validateFallbackSkill/validateFallbackCatalog/validateBundledCatalog, cp.behavior.builtin_fallback_skills, cp.behavior.inline_fallback_skills]
affects: [phase 123 engineering-fallback-skills, phase 124 ui-design-fallback-skill, phase 125 runtime-fallback-resolution, phase 127 fallback-sync-docs-release]
tech-stack:
  added: []
  patterns: [scan-based catalog lookup with project-over-builtin shadowing]
key-files:
  created: [lib/fallback-skills.js, test/unit-fallback-skills.js]
  modified: [templates/config.json, .planning/config.json, package.json, docs/superpowers/specs/2026-12-19-v1.11-built-in-fallback-skills-design.md]
key-decisions:
  - "Project overrides inherit the bundled skill's aliases (union) so cp:manual/<key> still resolves"
  - "Entry name is always the folder id"
  - "validateBundledCatalog reports folders the loader skips; runtime keeps skip-with-warning"
patterns-established: [opts.builtinDir test injection, opts.errors collector instead of stderr]
requirements-completed: [spec §3.1, §3.2, §4.1, §4.2]
duration: 150min
completed: 2026-12-19
base-commit: b27b1aa3645230212cf1ea97efd8e03f96b668d4
end-commit: a6f870f
---

# Phase 122: fallback-catalog-loader Summary

**`lib/fallback-skills.js` discovers, merges, resolves (exact id → alias), and validates fallback skills; two `cp.behavior` switches added; 25 unit tests; full `npm test` green.**

## Accomplishments

- Catalog listing: builtin `templates/fallback-skills/<id>/SKILL.md` shadowed by project `.planning/fallback-skills/<id>/SKILL.md`. Overrides inherit builtin aliases. Scan-based, so no requested name is ever joined onto a path.
- Robust loading: UTF-8 BOM stripped, empty `---\n---` accepted, and unclosed or malformed frontmatter skipped with a one-time warning. Only an exact `SKILL.md` filename counts, and ids must match `^[a-z0-9][a-z0-9-]*$`.
- Exact resolution: an id match on any name beats an alias match; for aliases, project beats builtin.
- Validation: per skill (§3.2 provenance rules, including a clear error for an unquoted numeric `ref`), per catalog (alias uniqueness, alias ≠ another id), and `validateBundledCatalog` (also reports folders the loader drops).
- `cp.behavior.builtin_fallback_skills: true` and `inline_fallback_skills: false` added to `templates/config.json`; this repo's `.planning/config.json` was auto-merged. The test is wired into `npm test`.

## Deviations from plan

- Six review rounds found real issues. Each fix landed with a regression test (a0474ae, 4bd913f, 08019a9, 8d3f2e9, a6f870f); details are in REVIEW-LOG.md. Test count went from 17 planned to 25.
- API changes from spec §4.1 (spec updated): no `readFallbackSkillBody` (entries carry `body`); added `validateFallbackCatalog` and `validateBundledCatalog`; `opts.builtinDir` / `opts.errors`.

## Notes for next phases

- Phase 123/124 bundled-catalog tests should call `fb.validateBundledCatalog()` and assert `[]`.
- Phase 127 `--check` should reuse `validateBundledCatalog`.

## Verification

- `node test/unit-fallback-skills.js`: 25 passed, 0 failed.
- `npm test` (at 3e61dfc): exit 0. Later commits only touched `lib/fallback-skills.js` and its test.

invoked_skill: subagent-driven-development
