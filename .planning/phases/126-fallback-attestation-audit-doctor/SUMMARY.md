---
phase: 126-fallback-attestation-audit-doctor
plan: "01"
subsystem: attestation
tags: [fallback-skills, audit, doctor, attestation, windows]
requires: [phase 125 resolvePhaseSkill fallback fields]
provides: [run-state requested_skill + cp:fallback resolved_skill, URI-encoded run-state file names, per-phase skill-resolved-but-not-loaded check, cp doctor fallbackSkill per role]
affects: [phase 127 docs/CHANGELOG]
tech-stack:
  added: []
  patterns: [per-phase attestation records checked against resolved/requested skill]
key-files:
  created: []
  modified: [lib/runtime.js, lib/audit.js, bin/commands/doctor.js, test/integration-mark-complete-invoked-skill.js, test/integration-audit-skill-resolved-but-not-loaded.js, test/dryrun-doctor.js]
key-decisions:
  - "Run-state file names are encodeURIComponent(phaseId): fan-out child ids (child-plan::x) previously failed silently on Windows"
  - "Records with resolved_skill are audited per phase regardless of the execute-skill gate; legacy records unchanged"
requirements-completed: [spec §4.6, §4.7]
duration: 60min
completed: 2026-12-19
base-commit: e73d64906894992b1654688a99b5808506beca52
end-commit: 5498965
---

# Phase 126: fallback-attestation-audit-doctor Summary

**Fallback attestations can now be audited end to end. Records note what the wave asked for, the audit checks each phase against its own skill, and `cp doctor` shows which fallback each role would use.**

## Accomplishments

- **Run-state records:** `markPhaseComplete` writes `resolved_skill: cp:fallback/<id>` and `requested_skill` when a fallback applied. Run-state file names are URI-encoded, so fan-out child attestations, which were silently lost on Windows, now persist.
- **Audit (`checkSkillResolvedButNotLoaded`):** checks each phase against `{resolved_skill, requested_skill}`. This removes the false positives where brainstorm and plan phases were compared to the execute skill: MEDIUM findings on this repo dropped from 4 to 1. A LOW `(inline-fallback)` finding names the bundled fallback that was available. Legacy records are unchanged.
- **`cp doctor`:** adds the `parallel` and `ui_design` roles. It shows `→ cp:fallback/<id>` in the full and `--quiet` output and `fallbackSkill` in `--json`. On this machine, `ui_design → cp:fallback/ui-design`, because superpowers is installed but has no UI skill.

## Deviations

- Tasks 1 and 2 were committed together (958fe20) because both changes sit in the same function.

## Verification

- `integration-mark-complete-invoked-skill` 20/20, `integration-audit-skill-resolved-but-not-loaded` 26/26, `dryrun-doctor` 62/62.
- `npm test` exit 0.

invoked_skill: subagent-driven-development
