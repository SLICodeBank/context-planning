---
phase: 124-ui-design-fallback-skill
plan: "01"
subsystem: fallback-skills
tags: [fallback-skills, ui, licensing]
requires: [phase 122 lib/fallback-skills.js, phase 123 notices file]
provides: [templates/fallback-skills/ui-design/SKILL.md, Impeccable and Vercel third-party notices]
affects: [phase 125 runtime-fallback-resolution, phase 127 fallback-sync-docs-release]
tech-stack:
  added: []
  patterns: [Apache-2.0 + MIT derivative attribution in THIRD_PARTY_NOTICES]
key-files:
  created: [templates/fallback-skills/ui-design/SKILL.md]
  modified: [templates/fallback-skills/THIRD_PARTY_NOTICES.md, test/unit-fallback-skills.js]
key-decisions:
  - "ui-design requires user approval of the design direction before building; DESIGN.md goes proposed → accepted"
  - "vercel-labs/agent-skills has no LICENSE file; cited as README-declared MIT and covered by the web-interface-guidelines MIT text"
requirements-completed: [spec §3.4 ui-design, §3.1 notices]
duration: 60min
completed: 2026-12-19
base-commit: 19f6e44999636ce20c8a6707666742d8e14d016d
end-commit: eba0843
---

# Phase 124: ui-design-fallback-skill Summary

**A framework-agnostic `ui-design` fallback skill combining Impeccable's craft rules with Vercel's Web Interface Guidelines, with the Apache-2.0 and MIT notices it needs.**

## Accomplishments

- `templates/fallback-skills/ui-design/SKILL.md` (16.7 KB). It covers:
  - Stance and the surface modes (Persuade/Experience vs Operate/Read); the brief wins; refinement vs redesign.
  - Context first, then a new-work/refine workflow with a design-direction approval gate and render-or-reason verification.
  - The craft-floor checklist with AI-slop flags.
  - A nine-group Web Interface Guidelines checklist.
  - Terse `file:line — rule — fix` critique output by severity, with a verdict.
  - Tokens and decisions recorded in DESIGN.md.
  - The shared cp rules: supervised git and write scope, escalation, commit policy, and full-summary piping.
- **Provenance:** pinned to `pbakaus/impeccable@46fe6de8` (Apache-2.0), `vercel-labs/web-interface-guidelines@434b7f91` (MIT) and `vercel-labs/agent-skills@18e8440f` (MIT).
- **THIRD_PARTY_NOTICES.md** gains the full Apache-2.0 text with Paul Bakaus's copyright and a modification notice. It also notes that Impeccable's NOTICE material isn't used, and adds the Vercel Labs MIT text.
- **Catalog test:** now asserts the `ui-design` aliases (`ui`, `ui_design`, `frontend-design`, `web-design-guidelines`, `impeccable`, `cp:manual/ui_design`).

## Deviations

- The file is 16.7 KB, above the planned ~14 KB, because of the reviewer-required approval gate and checks.

## Verification

- `node test/unit-fallback-skills.js`: 29 passed, 0 failed; `validateBundledCatalog()` returns [].
- `npm pack --dry-run` lists `templates/fallback-skills/ui-design/SKILL.md`.

invoked_skill: subagent-driven-development
