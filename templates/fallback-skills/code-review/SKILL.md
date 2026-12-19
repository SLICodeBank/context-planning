---
name: code-review
description: "Request and receive code review: review a diff against its plan with severity-ranked file:line findings, then evaluate feedback technically before changing code; records rounds in REVIEW-LOG.md."
aliases: [review, requesting-code-review, receiving-code-review, receive_review, "cp:manual/review", "cp:manual/receive_review"]
last_synced: "2026-12-19"
upstream_sources:
  - repo: obra/superpowers
    path: skills/requesting-code-review/SKILL.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
  - repo: obra/superpowers
    path: skills/requesting-code-review/code-reviewer.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
  - repo: obra/superpowers
    path: skills/receiving-code-review/SKILL.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
---

# Code Review

This skill covers both sides of a review: **Part A** reviews a diff against its plan, **Part B** handles the feedback. Every round is recorded in `REVIEW-LOG.md`.

**Core principles:** Review early, review often. Verify before implementing. Technical correctness over social comfort.

## Ground rules for cp runs

- **Write scope.** Write where the calling phase nominates (prompt or `outputs:`). The default log for a phase review is `.planning/phases/<NN-slug>/REVIEW-LOG.md`; a milestone review records findings in its mark-complete summary. In a supervised run (workflow `supervised: true`, where you are a sub-agent):
  - Write only under the declared `outputs:`, and escalate if a fix needs anything else.
  - Report any stray write as `out_of_scope_writes`.
  - If REVIEW-LOG.md or SUMMARY.md is not a declared output, return its content in your result instead, ending with the same `invoked_skill:` line so the supervisor can pipe it to `cp run mark-complete`.
- **Git, supervised.** Never run state-changing git (add, commit, stash, reset, checkout/restore, revert, push); `cp checkpoint` commits the declared outputs. Read-only git (status, diff, log, rev-parse) is fine unless your caller forbids git entirely. In that case, use the SHAs and diffs from your task input and read files directly. If you are unsure whether the run is supervised, don't commit, and say so.
- **Git, otherwise.** One atomic commit per task (in Part B, per fix) when `.planning/config.json` has `cp.behavior.atomic_commits: true` or the phase prompt says so.
  - If no message is given, use `cp(<NN>-<MM>): <task name>`. cp's tick hook and reconcile only recognise that prefix.
  - Work in the current checkout. Never push.
  - Never discard work with `git checkout`, `reset` or `stash`; undo by editing files.
- **Can't ask the user?** Escalate through your caller's channel. A cp supervised sub-agent returns `status: "escalating"` with the question in `next_user_question`, then stops until resumed. With no channel, record the question and evidence in the phase summary, don't mark the phase complete, and stop. Silence is never approval.
- **Summary.** In milestone runs, the stdin of `cp run mark-complete` overwrites the phase SUMMARY.md. Pipe the full summary (verdict, findings, resolutions, evidence) with the `invoked_skill:` line appended. If PLAN.md has an `<output>` block, or the calling command writes the summary (for example `cp write-summary`), follow that and create no second summary file.

## Part A — Requesting or performing a review

### When to review

- **Mandatory:** after each plan task (before the next starts), after a phase's last task (whole-phase review), and before a milestone closes (the milestone `review` phase).
- **Valuable:** when stuck, before a risky refactor, after fixing a tricky bug. Never skip a review because the change "is simple".

### 1. Pin the range

- **BASE:** the phase `PLAN.md` frontmatter `base-commit` (full SHA); for one task, the commit before that task's first commit; for a milestone review, the milestone's first phase `base-commit`. A base named by the phase prompt wins. If none exists, say which base you used; never silently use `HEAD~1`.
- **HEAD:** `git rev-parse HEAD`. Read `git diff --stat BASE..HEAD`, then `git diff BASE..HEAD`.
- **Uncommitted work.** Supervised runs commit only at checkpoint, so diff the working tree with `git diff BASE`. `git diff` omits untracked files, so also list them with `git status --short --untracked-files=all` and read every `??` file in full.
- **No git allowed:** use the SHAs and diff from your task input, and read the changed files directly.

### 2. Gather the requirements

From `PLAN.md`, collect:
- The objective.
- Each task's check (a `<verify>` element or a `**Verify:**` line) with its `<acceptance_criteria>` / `<done>`.
- The plan-level checks: `<verification>` or `<success_criteria>`, or a `## Verify` section.
- The `must_haves` (truths, artifacts, key_links) or a "Must-haves" section.
- `expected_files` / `files_modified`, and any "Out of scope" list.

Read the phase `DESIGN.md` if it exists.

### 3. Review: subagent or inline

If your harness can dispatch subagents, dispatch a fresh reviewer with the prompt template below (crafted context, never your session history). Otherwise review inline from a fresh read of the full diff, not memory; open each changed file in context and run the tests yourself. Either way, follow the template's reading and calibration rules.

### Reviewer checklist

- **Plan compliance:** every must-have and task delivered; changed files match `expected_files` / `files_modified`; deviations justified or flagged; no scope creep. Problems in the plan itself are reported as plan issues.
- **Correctness and logic:** edge cases, empty or null input, off-by-one, error paths, state and ordering.
- **Design and performance:** integrates with the surrounding code; no needless regressions; migration and compatibility are handled when a schema, config, or file format changes.
- **Tests:** exercise real behavior (not mocks), would fail if the code broke, cover edge cases. Run the project test command (`cp.behavior.test_command`, or the package scripts) and quote the result.
- **Error handling:** failures surface with actionable messages; nothing is swallowed.
- **Security:** input validation, path traversal, injection, unsafe shell calls, secrets in code or logs.
- **Maintainability:** clear names, separation of concerns, DRY without premature abstraction, no dead code, related docs updated.
- **Cross-platform:** path separators, CRLF/LF, case-insensitive filesystems, shell quoting, Windows vs POSIX commands.

### Output format

```
### Strengths
- <specific, with file:line>

### Issues
#### Critical (must fix): bugs, security holes, data loss, broken functionality
#### Important (should fix): missing plan items, weak error handling, test gaps
#### Minor (nice to have): style, small optimizations, doc polish
1. <title> (path/to/file.js:42): <what is wrong>. Why: <impact>. Fix: <how>.

### Assessment
**Verdict:** approved | needs-revision | rejected
**Reasoning:** <1-2 technical sentences>
```

`approved` = no Critical or Important issues remain; `needs-revision` = fixable Critical or Important issues; `rejected` = wrong approach, so the work must be redone, not patched.

**Calibration:** rate severity by actual impact; not everything is Critical. Give specific, accurate praise, and always a clear verdict.

### Reviewer prompt template

Fill in the placeholders and send the block as the whole prompt:

```
You are a senior code reviewer. Review completed work against its plan
before issues cascade. Do not modify files. Run only read-only git, or
none if told so (then use the diff provided below and read files directly).

What was implemented: {DESCRIPTION}
Plan: read {PLAN_PATH}; scope {TASK_OR_SCOPE}. Check every must-have,
task check (<verify> or **Verify:**), and acceptance criterion in scope.
Range: git diff --stat {BASE_SHA}..{HEAD_SHA}; git diff {BASE_SHA}..{HEAD_SHA}
{If uncommitted: git diff {BASE_SHA}; git status --short
 --untracked-files=all; read every untracked (??) file in full.}

Check plan compliance, correctness and edge cases, design and
performance, tests that exercise real behavior (run: {TEST_COMMAND}),
error handling, security, maintainability, cross-platform behavior
(paths, line endings, shells).

Read every changed line before judging, and never call unread code fine.
Make no vague findings ("improve error handling"). Report problems in
the plan itself as plan issues.

Output: Strengths; Issues as Critical / Important / Minor, each with
file:line, what, why, fix; Verdict (approved | needs-revision | rejected)
with 1-2 sentences of reasoning. Rate by actual severity. Flag plan
deviations so the implementer can confirm whether they were intended.
```

### Acting on findings

If the calling phase only asks for a review, do not change code: report the findings and the verdict, mark the blockers, and stop. Otherwise, fix Critical issues immediately and Important ones before the next task or phase. Fix Minor ones or record them as deferred in the phase summary. If the reviewer is wrong, push back with evidence (Part B). Re-review after fixes until the verdict is `approved`; each round is its own REVIEW-LOG entry.

**Never:** ignore a Critical issue, proceed with an unfixed Important one, argue with valid technical feedback, or claim "approved on first pass" when no separate reviewer approved it.

## Part B — Receiving a review

Review feedback calls for technical evaluation, not emotional performance.

```
1. READ       the complete feedback without reacting
2. UNDERSTAND restate each item in your own words (or ask)
3. VERIFY     check it against the actual code
4. EVALUATE   is it technically sound for THIS codebase?
5. RESPOND    technical acknowledgment or reasoned pushback
6. IMPLEMENT  one item at a time, running tests after each
```

**Forbidden:** "You're absolutely right!", "Great point!", "Thanks for catching that!", or "Let me implement that now" before verifying. Instead restate the requirement, ask a specific question, push back with reasoning, or just do the work.

### Unclear items: clarify everything first

If any item is unclear, implement nothing yet; items are often related, and partial understanding produces wrong fixes. Say: "I understand 1, 2, 3 and 6; I need clarification on 4 and 5 first." If you cannot ask the user, escalate per the ground rules. In an unattended run, don't implement the item; record it as open.

### Source-specific handling

- **From the user:** trusted. Implement once you understand it; still ask when the scope is unclear.
- **From a reviewer subagent or external reviewer**, check first: Correct for this codebase? Breaks existing behavior? Is there a reason for the current code? Holds on every supported platform and version? Does the reviewer have full context? If you cannot verify it, say what you would need. If it conflicts with the user's earlier decisions, raise it with the user (or escalate).

### YAGNI check

When a reviewer asks to "implement this properly", search for real callers first. Unused: propose removing it. Used: implement it properly.

### Implementation order

Clarify unclear items, then fix blocking issues (breakage, security), simple fixes (typos, imports), then complex ones (logic, refactors). After each fix, re-run the affected task checks (skipping steps meant to fail, such as a TDD red step), then the full suite for regressions. Commit per fix only as the ground rules allow.

### When and how to push back

Push back when a suggestion breaks behavior, lacks context, violates YAGNI, is wrong for this stack, ignores compatibility constraints, or conflicts with the user's architecture decisions. Use technical reasoning, not defensiveness: cite the code, a test, or a command's output. Involve the user (or escalate) if it is architectural.

### Acknowledging correct feedback

Write "Fixed: <what changed> in `file:line`", or just fix it and let the diff show it. No gratitude. If your pushback was wrong, say so plainly ("Checked X; it does Y. Fixing.") and move on.

### Common mistakes

| Mistake | Fix |
|---|---|
| Performative agreement | State the requirement or just act |
| Blind implementation | Verify against the code first |
| Batching fixes without testing | One at a time, test each |
| Assuming the reviewer is right | Check whether it breaks things |
| Avoiding pushback | Technical correctness over comfort |
| Partial implementation | Clarify all items first |
| Proceeding without verifying | State the limitation; ask or escalate |

## Recording rounds in REVIEW-LOG.md

Scaffolded logs in `.planning/` already have their headings. If the log is missing and you may write it, create this skeleton:

```
---
phase: "<NN>"
milestone: "<milestone name>"
created: YYYY-MM-DD
schema_version: 1
---

# Review Log: Phase <NN> — <title>

## Entries

<!-- REVIEW-LOG-ENTRIES-BELOW -->
```

The log is append-only: never edit earlier entries or remove the marker. Append one block per round below the marker:

```
## YYYY-MM-DD HH:MM — Plan NN-MM Task N — <reviewer-role>

**Verdict:** approved | rejected | needs-revision

**Findings:**

- Important: <issue> (`file:line`)

**Resolution:**

<per finding: fixed (commit SHA, or "uncommitted; supervised run"), pushed back (evidence), or deferred (where recorded)>

---
```

- For a whole-phase review, use `final` in place of `Task N`.
- Record milestone findings in the mark-complete summary. Append a REVIEW-LOG entry only if `outputs:` names one, with `Plan <NN> final` in the heading.
- Name the reviewer role honestly and specifically, e.g. `code-quality reviewer (subagent)` or `spec-compliance (inline, fresh diff read)`. `cp audit` reads the role after the last em or en dash, so keep both out of the role. It treats `self`, `inline`, `orchestrator`, `orchestrator (inline)`, or an empty role as no real reviewer. Never present an inline review as a subagent one.

## When you finish
Report what you did and its evidence in the phase summary. End your `cp run mark-complete` summary with the `invoked_skill:` line the wave instruction asked for (`cp:fallback/code-review` when you followed this fallback).
