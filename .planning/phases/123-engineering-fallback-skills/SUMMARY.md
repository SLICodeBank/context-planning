---
phase: 123-engineering-fallback-skills
plan: "01"
subsystem: fallback-skills
tags: [fallback-skills, content, licensing]
requires: [phase 122 lib/fallback-skills.js]
provides: [templates/fallback-skills/{brainstorming,writing-plans,subagent-driven-development,test-driven-development,code-review,systematic-debugging,verification-before-completion,dispatching-parallel-agents}/SKILL.md, templates/fallback-skills/THIRD_PARTY_NOTICES.md, upstream-leftover lint]
affects: [phase 124 ui-design-fallback-skill, phase 125 runtime-fallback-resolution, phase 127 fallback-sync-docs-release]
tech-stack:
  added: []
  patterns: [single self-contained SKILL.md per fallback skill, cross-cutting authoring rules C1-C8]
key-files:
  created: [templates/fallback-skills/THIRD_PARTY_NOTICES.md, templates/fallback-skills/brainstorming/SKILL.md, templates/fallback-skills/writing-plans/SKILL.md, templates/fallback-skills/subagent-driven-development/SKILL.md, templates/fallback-skills/test-driven-development/SKILL.md, templates/fallback-skills/code-review/SKILL.md, templates/fallback-skills/systematic-debugging/SKILL.md, templates/fallback-skills/verification-before-completion/SKILL.md, templates/fallback-skills/dispatching-parallel-agents/SKILL.md]
  modified: [lib/fallback-skills.js, test/unit-fallback-skills.js, docs/superpowers/specs/2026-12-19-v1.11-built-in-fallback-skills-design.md]
key-decisions:
  - "Supervised sub-agents: no state-changing git; read-only git allowed unless the caller forbids git"
  - "Default commit message cp(<NN>-<MM>): <task name> (the prefix cp's tick hook and reconcile recognise)"
  - "Can't ask the user: escalate (status escalating + next_user_question) or record, leave the phase incomplete, and stop"
  - "Pipe the full summary into cp run mark-complete (it overwrites SUMMARY.md in milestone runs)"
patterns-established: [upstream_sources pinned to obra/superpowers@f2cbfbef with license per file]
requirements-completed: [spec §3.1, §3.2, §3.3, §3.4 (8 of 9 skills), §5 lint]
duration: 180min
completed: 2026-12-19
base-commit: f16b7be8d55bb77392762845d7a93e739342ac4b
end-commit: c1183d5
---

# Phase 123: engineering-fallback-skills Summary

**Eight cp-adapted engineering fallback skills (10–15 KB each), adapted from obra/superpowers 5.1.0 (MIT), with THIRD_PARTY_NOTICES, an upstream-leftover lint, and catalog completeness tests. All pass.**

## Accomplishments

- **Skills.** brainstorming, writing-plans, subagent-driven-development (absorbs executing-plans and the three prompt templates), test-driven-development, code-review (requesting + receiving), systematic-debugging, verification-before-completion, and dispatching-parallel-agents. Each is a single self-contained SKILL.md with exact routing aliases (`cp:manual/<key>` etc.) and provenance pinned to commit `f2cbfbef`.
- **Adapted to cp's real behavior.** The skills follow:
  - the supervised sub-agent contract (no state-changing git, declared-outputs write scope, escalation JSON);
  - the `cp(NN-MM):` commit prefix;
  - mark-complete overwriting SUMMARY.md;
  - the quick-task design confirmation gate;
  - `expected_files` listing only paths outside `.planning/`;
  - the `sham-review-log` role parsing;
  - `cp run-verify --skip` and the no-command case both counting as unverified.

  None of them chain into another skill.
- **Licensing.** THIRD_PARTY_NOTICES.md reproduces the full MIT text (© 2025 Jesse Vincent) with a modification notice.
- **Validation.** `validateFallbackSkill` lints bundled bodies for leftovers: `superpowers:` references, `docs/superpowers/`, worktree instructions, branch-finishing chains, `TodoWrite`, and Impeccable binaries. Tests assert the catalog is valid, aliases are complete, and the notices cover every repo.

## Deviations from plan

- **Sizes.** Several bodies run 12–13 KB, above the planned ~10 KB, to carry the cp-specific rules the reviewers required.
- **Spec §3.3.** Now records the cross-cutting rules; the §3.4 writing-plans row describes the `### Task N` + `**Verify:**` shape.
- **Plan check.** The plan's verify regex was corrected to the lint patterns. The original `worktree` match fired on compliant text such as "Never require worktrees".
- **Review rounds.** Four parallel skill reviews plus a cross-skill consistency review; details are in REVIEW-LOG.md.

## Verification

- `node test/unit-fallback-skills.js`: 29 passed, 0 failed.
- `validateBundledCatalog()`: [] (valid).
- `npm pack --dry-run`: lists all 8 SKILL.md files and THIRD_PARTY_NOTICES.md.

invoked_skill: subagent-driven-development
