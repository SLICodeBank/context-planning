# Quick task: fix pre-merge issues before completing v1.9–v1.11

Slug: 2026-12-19-fix-pre-merge-issues-stale-roadmap-v1-9-v1-10-in-progress-he
Created: 2026-12-20T00:12:38.550Z
Status: ready (confirmed by user 2026-12-19: "yes, go ahead")

## Goal

Clear every issue that blocks or distorts `cp complete-milestone` for v1.9, v1.10 and v1.11, and fix the
pre-existing bugs found on the way. Afterwards the three milestones can be archived cleanly, and the branch
can be pushed and opened as a PR.

## Findings

| # | Issue | Evidence | Blocks completion? |
|---|---|---|---|
| 1 | Stale "(In Progress)" ROADMAP headings for v1.9 and v1.10. `cp status` reports v1.9. | `cp complete-milestone` was never run for v1.9 or v1.10. | It is the reason to complete all three. |
| 2 | 3 HIGH `invalid-base-commit` findings: phase 105 (`0000…`), 114 (`HEAD`), 115 (`HEAD`). | Dry-run: "blocked by cp audit … blocking on HIGH". `reconcile --infer-shas` skips them as "already set", and for 105 it would pick the v1.9.0 release commit. | Yes, all three milestones. |
| 3 | v1.11 phases 122–127 have the hand-written ROADMAP `Plans:` checkboxes I added in "ROADMAP tick" commits. The verifier then expects `122-01-SUMMARY.md`. | `lib/milestone.js#verifyMilestoneComplete`: since v1.5, a phase with no checkboxes plus a phase-level SUMMARY.md is valid. | Yes, v1.11. |
| 4 | `promoteMilestoneContext` ignores ownership. Completing v1.9 would append v1.11's MILESTONE-CONTEXT.md into v1.9's DESIGN.md, then delete it. | `lib/milestone.js:373`, `lib/lifecycle.js:1304`. | It would corrupt data. |
| 5 | `mark-validated` writes a double "✓ ✓". | `lib/project-update.js:138`: the second regex backtracks past the first ✓. | No. |
| 6 | The audit's `invalid-base-commit` fix hint uses a flag that doesn't exist (`cp reconcile --rebase-sha`). | `lib/audit.js:186`. | No. |
| 7 | The README Status section still says v1.8. | `README.md:794`. | No. |

## Approach (one commit per task, `fix`/`docs`/`chore` prefixes)

**T1 — project-update single ✓** (`lib/project-update.js`, `test/unit-project-update.js`)
- Replace both regexes with one normalizing replace: `moved.replace(/^\s*-\s*(?:✓\s*)?/, '- ✓ ')`.
- Add a test section `mark-validated writes exactly one ✓`:
  - a bold bullet must become `- ✓ **New feature X**: foo bar baz — v1.3`;
  - a plain bullet must become `- ✓ plain item — v1.3`;
  - an already-ticked bullet must not gain a second ✓.
- The test must fail before the fix.

**T2 — MILESTONE-CONTEXT ownership guard** (`lib/milestone.js`, `lib/lifecycle.js`, `test/unit-lifecycle.js` or `test/dryrun-complete-milestone.js`)
- Add `milestoneContextOwner(body)`. It reads the first ~20 lines and returns the slug from a `Slug: \`<slug>\`` line, or `paths.milestoneSlug(name)` from a `# Milestone Context: <name>` heading, or `null` if neither is present.
- If the owner is set and differs from the slug being completed:
  - `promoteMilestoneContext` returns `{ skipped: true, reason, contextPath }`;
  - `completeMilestone` pushes a `skip` action (`MILESTONE-CONTEXT.md belongs to <owner>`) and neither promotes nor deletes.
- No owner marker keeps today's legacy behavior.
- Tests:
  - a mismatched owner leaves both the context and DESIGN.md untouched;
  - a matching owner is promoted and deleted;
  - no marker uses the legacy promote path.

**T3 — accurate audit hint** (`lib/audit.js`, `test/unit-audit.js`)
- Change the `invalid-base-commit` fix text to: `set base-commit in PLAN.md to the commit before the phase's first change (or delete the line and run cp reconcile <N> --infer-shas)`.
- Add one assertion to the existing invalid-base-commit section that the hint names `--infer-shas` and not `--rebase-sha`.

**T4 — planning data repair** (`.planning/phases/{105,114,115}-*/PLAN.md`, `.planning/ROADMAP.md`)
- Set `base-commit` to the parent of each phase's first implementation commit:
  - 105 → `a3e7e0c2e63c8c467601e040fc7f7826dcc2ee20`;
  - 114 → `b268c557b9297781c2e076568c84a78ceb18abb4` (its PLAN commit);
  - 115 → `87e75e801633a8a255147651c4c401f996f7721e` (its PLAN commit).
- Remove the six hand-added `Plans:` blocks under phases 122–127. Their content already lives in each phase SUMMARY.md and in git history.

**T5 — docs** (`README.md`, `CHANGELOG.md`)
- README Status: "cp is on **v1.11**".
- Add a `### Fixed` list to CHANGELOG [1.11.0] covering T1–T3.

**Then (outside this quick task, per the user's order):**
1. Run the full `npm test`.
2. Run `/cp-complete-milestone` for v1.9, then v1.10, then v1.11. Doing them in order fixes issue 1, and with T2 in place v1.11's context is promoted into its own DESIGN.md.
3. Push the branch and open a PR.

## Done-When

- [ ] `node test/unit-project-update.js` passes, including the new exact-line section (which failed before T1).
- [ ] The new MILESTONE-CONTEXT ownership tests pass (they failed before T2).
- [ ] `node test/unit-audit.js` passes with the hint assertion.
- [ ] `cplan audit` reports 0 HIGH and 0 MEDIUM.
- [ ] `cplan complete-milestone "<name>" --dry-run` exits 0 for v1.9, v1.10 and v1.11, and the v1.9/v1.10 action lists don't write or delete MILESTONE-CONTEXT.md.
- [ ] The README Status section says v1.11, and CHANGELOG [1.11.0] lists the fixes.
- [ ] The full `npm test` passes.

## Out of scope (proposed backlog)

- **Quick run vs `quick-setup` slug split.** `cp run quick` names its folder with the local date and a 60-character cap. `cp quick-setup` uses the UTC date and a 40-character cut with a trailing dash. The engine never fills `{{slug_with_date}}`/`{{task_description}}`. So every quick task gets two folders; this happened on 12-17 and again today, and both times they were merged by hand.
- **`cp reconcile --infer-shas`.** It skips non-SHA `base-commit` values (`HEAD`, `0000…`), and it infers the base from the first commit that touched the phase folder, which for 105 was the release commit.
