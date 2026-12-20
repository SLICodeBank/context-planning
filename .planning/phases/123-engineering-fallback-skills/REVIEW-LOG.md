---
phase: "123"
milestone: "v1.11 Built-in Fallback Skills"
created: 2026-12-19
schema_version: 1
---

# Review Log: Phase 123 — engineering-fallback-skills

Append-only log of subagent review cycles during execution. Each entry is
written by the cp-execute-phase orchestrator after a review round
(spec-compliance or code-quality). The cp aggregator counts entries when
rolling up the milestone summary.

## How to append

The orchestrator (cp-execute-phase Step 4.5) appends a block per review:

```
## YYYY-MM-DD HH:MM — Plan NN-MM Task N — <reviewer-role>

**Verdict:** approved | rejected | needs-revision

**Findings:**

- <finding>

**Resolution:**

<what changed; commit SHA if applied>

---
```

## Entries

<!-- orchestrator appends below this marker; do not delete the marker -->
<!-- REVIEW-LOG-ENTRIES-BELOW -->

## 2026-12-19 13:10 — Plan 123-01 Task 1 — spec-compliance (controller, diff vs PLAN)

**Verdict:** approved

**Findings:**

- The lint code and test match PLAN Task 1. `THIRD_PARTY_NOTICES.md` carries the full superpowers MIT text, the copyright line and a modification notice. 26 tests pass.

**Resolution:**

None needed (ee151dd).

---

## 2026-12-19 13:40 — Plan 123-01 Tasks 2-9 — skill reviewer A brainstorming and writing-plans (general-purpose subagent)

**Verdict:** needs-revision

**Findings:**

- **brainstorming:** no way to ask the user when running as a supervised sub-agent. Contradictory git rules. A duplicate decisions section against the MILESTONE-CONTEXT template. Template paths that assume the project contains cp's `templates/`.
- **writing-plans:** quick-task design gate (explicit user confirmation before `status: ready`) was missing. `expected_files` listed `.planning/` paths, which always report drift. Git precedence was ambiguous. No route for `base-commit` when git can't run. Smaller gaps: returned-structure phases, the artifacts shape, the scope-creep check, and verify vocabulary.

**Resolution:**

The author fixed all findings and applied cross-cutting rules C1–C8.

---

## 2026-12-19 13:40 — Plan 123-01 Tasks 2-9 — skill reviewer B subagent-driven-development and dispatching-parallel-agents (general-purpose subagent)

**Verdict:** needs-revision

**Findings:**

- **Default commit prefix:** it was invisible to cp's tick hook and reconcile. They need `cp(NN-MM):`.
- **Empty review diffs:** the controller committed after review, so reviewers diffed nothing.
- **Supervised writes:** write scope and the return-JSON fields were missing.
- **Summary handling:** `<output>` blocks and caller-written summaries were ignored, and mark-complete stdin overwrites SUMMARY.md.
- **Parallel work:** implementers could run git concurrently, `[parallel]` write scope was undefined, and parallel `cp run mark-complete` calls race on run state.

**Resolution:**

All fixed. Implementers no longer run git; the controller commits after reviews. Reviewers diff the working tree and read untracked files. Supervised scope and JSON fields added. Summaries are piped in full. Mark-complete runs one at a time.

---

## 2026-12-19 13:40 — Plan 123-01 Tasks 2-9 — skill reviewer C test-driven-development and systematic-debugging (general-purpose subagent)

**Verdict:** needs-revision

**Findings:**

- **Can't ask the user:** the agent could grant itself an exception, and the two skills handled this differently.
- **"Delete the code" was too broad:** it could hit pre-existing code, and nothing banned checkout, reset or stash.
- **Smaller gaps:** test-command order, pre-existing failures, a compiling stub for RED, no test runner, cleanup of debugging instrumentation, and dropped red flags.

**Resolution:**

All fixed. Both skills now share the escalate-or-stop rule; an unanswered question is never permission. The delete rule covers only code written in the task, and deletion is done by editing files. Everything else was addressed.

---

## 2026-12-19 13:40 — Plan 123-01 Tasks 2-9 — skill reviewer D code-review and verification-before-completion (general-purpose subagent)

**Verdict:** needs-revision

**Findings:**

- **Untracked files:** uncommitted reviews missed them.
- **Review-only phases:** they must not edit code.
- **Audit role parsing:** the skill described it imprecisely.
- **Smaller gaps:** milestone logging, verdict definitions, calibration rules, the design/performance checklist, a debug/quick-run verify source, and `cp run-verify --skip` treated as unverified.

**Resolution:**

All fixed.

---

## 2026-12-19 14:20 — Plan 123-01 final — cross-skill consistency reviewer (general-purpose subagent)

**Verdict:** approved

**Findings:**

- **Contradiction:** writing-plans' example expected an import error as RED, but TDD requires a compiling stub. (Important)
- **Attestation:** supervised returned summaries lacked the `invoked_skill:` line. (Minor)
- **dispatching-parallel-agents:** its own git and write scope, and per-phase attestation, were not covered. (Minor)
- **Commit labels:** they ignored `atomic_commits: false`. (Minor)

**Resolution:**

All four were fixed by the controller and approved on re-review; `validateBundledCatalog()` is valid. Skills committed e7bb4c2..84a4519 and the completeness test in Task 10. 29 tests pass.

---
