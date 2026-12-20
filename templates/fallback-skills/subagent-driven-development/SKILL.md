---
name: subagent-driven-development
description: "Execute a cp PLAN.md task by task — fresh subagent per task with spec and quality review when the harness supports subagents, sequential self-reviewed execution otherwise — then verify and write SUMMARY.md."
aliases: [execute, execute_simple, executing-plans, "cp:manual/execute", "cp:manual/execute_simple"]
last_synced: "2026-12-19"
upstream_sources:
  - repo: obra/superpowers
    path: skills/subagent-driven-development/SKILL.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
  - repo: obra/superpowers
    path: skills/subagent-driven-development/implementer-prompt.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
  - repo: obra/superpowers
    path: skills/subagent-driven-development/spec-reviewer-prompt.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
  - repo: obra/superpowers
    path: skills/subagent-driven-development/code-quality-reviewer-prompt.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
  - repo: obra/superpowers
    path: skills/executing-plans/SKILL.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
---

# Subagent-Driven Development (cp execute)

Execute a cp `PLAN.md` task by task, review every task, verify the whole change, and write the phase summary.

**Core principle:** a fresh, focused worker per task plus two-stage review (spec compliance, then code quality). Without subagents, do the same steps yourself with a self-review after every task.

**Iron law:** no task is done while it has open spec gaps or open Critical/Important issues, and the phase is not done until the full verification has run fresh and passed.

## Inputs, outputs, and git policy

- **Plan:** the `PLAN.md` the calling cp phase names, plus `.planning/config.json`.
- **Outputs:** write where the caller says. A PLAN.md `<output>` block names the summary file. If the calling command writes the summary itself (cp-execute-phase uses `cp write-summary`, producing `{NN-MM}-SUMMARY.md`), give it the facts and do not create a second summary. If nothing is named, use `.planning/phases/<NN-slug>/SUMMARY.md` and `REVIEW-LOG.md` in the same folder.
- **Supervised runs** (workflow `supervised: true`; you are a sub-agent): write only under the phase's declared `outputs:`; escalate if a task needs another file, and report stray writes as `out_of_scope_writes`. If `REVIEW-LOG.md` or the summary is not a declared output, return its content in your result instead, ending with the same `invoked_skill:` line so the supervisor can pipe it to `cp run mark-complete`.
- **Git:**
  - Supervised runs: never run state-changing git (add, commit, stash, reset, checkout/restore, revert, push); `cp checkpoint` commits the declared outputs. Read-only git (status, diff, log, rev-parse) is fine unless the caller forbids git entirely; then use the SHAs and diffs in your task input and read files directly.
  - Otherwise: one atomic commit per task when `cp.behavior.atomic_commits` is true or the phase prompt says so. Default message: `cp(<NN>-<MM>): <task name>`; cp's tick hook and reconcile recognise only that prefix.
  - Always: never push, never create branches, and never discard work with `git checkout`, `reset`, or `stash`; undo by editing files.
- **Escalation:** if you cannot ask the user, use the caller's channel: a supervised sub-agent returns `status: "escalating"` with the question in `next_user_question` and stops until resumed. With no channel, record the question and evidence in the phase summary, do not mark the phase complete, and stop. Silence is never approval.

## Step 1: Load the plan once

1. Read `PLAN.md` once. Extract every task (`<task>` blocks or `### Task N` sections) with its **full text**: files, read_first, steps, its check (a `<verify>` element or a `**Verify:**` line), acceptance criteria, done.
2. Capture plan context: objective, architecture, `must_haves`, `expected_files`, `<output>`, `base-commit`, and the plan-level checks (`<verification>`, `<success_criteria>`, or a `## Verify` section).
3. Review it critically. If a gap prevents starting (missing file, contradictory steps, undefined interface), escalate with specific questions.
4. Track tasks in whatever checklist your harness offers. When git reads are allowed, note the full `git rev-parse HEAD` SHA as the review base and the summary `base-commit`, unless the plan already records one.
5. Use **Mode A** if your harness can dispatch subagents, otherwise **Mode B**.

**Execute continuously:** no "should I continue?" check-ins or progress summaries. Stop only for an unresolvable blocker, a blocking ambiguity, or completion.

## Mode A: fresh subagent per task

For each task, in plan order:

1. Note the task base (the commit before this task). Dispatch an implementer (template below) with the full task text and scene-setting context pasted in.
2. Answer its questions completely, then handle its status (table below).
3. **Spec review** (template). On ❌, the implementer fixes and the spec reviewer re-reviews until ✅.
4. **Quality review**, only after spec ✅. Critical and Important issues are fixed and re-reviewed. The reviewer approves once only Minor issues remain; record those.
5. Log each review round (format below).
6. **Commit.** Implementers never run git. When commits are allowed, commit the task yourself after both reviews pass: one commit per task. In supervised runs, `cp checkpoint` commits; diffs stay cumulative, so point reviewers at the task's files.
7. Mark the task done and continue.

**Fix loops:** send findings to the same implementer if your harness can continue it, else to a fix subagent. Do not fix by hand in the controller; it pollutes your coordination context.

**Concurrency:** one implementer at a time by default. Run implementers in parallel only for tasks with disjoint files and no dependency between them. Parallel implementers never run git or the full suite; you still review and commit each task sequentially.

**Model choice:** the least capable model that can do the job. Cheap and fast for mechanical tasks (1–2 files, complete spec); standard for multi-file integration or debugging; most capable for design judgment and reviews.

### Handling implementer status

| Status | Action |
|---|---|
| `DONE` | Start the spec review. |
| `DONE_WITH_CONCERNS` | Resolve correctness or scope doubts before review; record mere observations and proceed. |
| `NEEDS_CONTEXT` | Answer its questions, supply the context, re-dispatch. |
| `BLOCKED` | Change something: add context, use a more capable model, split the task, or escalate if the plan is wrong. |

Never ignore an escalation or retry the same model on an unchanged prompt.

### Implementer prompt template

```
You are implementing Task N: <task name> of cp plan <NN-MM>.
## Task (full text)
<paste the whole task: files, steps, verify check, acceptance criteria>
## Context
<where it fits, dependencies, interfaces from earlier tasks, conventions>
Work from <directory>. Write only: <files>. Do not run git; the controller commits.
## Rules
- If anything is unclear, before or during work, stop and report NEEDS_CONTEXT
  with specific questions. Do not guess.
- Implement exactly the task; no extras (YAGNI). Follow existing patterns and the
  plan's file structure, one responsibility per file.
- New behavior is test-first: write the failing test, see it fail for the expected
  reason, write the minimal code to pass, refactor with tests green.
- Run the task's verify check and read the full output.
- Self-review: complete? overbuilt? names clear? tests check real behavior, not
  mocks? Fix what you find.
- Bad work is worse than none: escalate on architectural choices, code you cannot
  understand, or doubt about your approach.
## Report
Status, one of:
  DONE: complete, verified, no doubts.
  DONE_WITH_CONCERNS: complete, but you doubt correctness or scope, or a file grew
    beyond the plan's intent (say which).
  NEEDS_CONTEXT: you need information (list the questions).
  BLOCKED: you cannot finish (what you tried, what help you need).
Never report doubtful work as DONE. Then: what you did, checks run and results,
files changed (including new files), self-review findings.
```

### Spec-reviewer prompt template

```
Check whether an implementation matches its spec: nothing missing, nothing extra.
## Requested
<full task text>
## Implementer's claim
<implementer report>
## Do not trust the report; read the code
Run `git diff <task-base>` (commit before this task vs working tree) and
`git status --short --untracked-files=all`, and read every new (??) file in full.
<If git is forbidden: "Do not run git; read these files: <list>.">
Compare line by line with the requirements:
- Missing: requirements skipped, or claimed but not implemented.
- Extra: features, flags, or abstractions nobody asked for.
- Misread: the right feature built wrong, or the wrong problem solved.
Report "✅ Spec compliant" or "❌ Issues:" with file:line for each.
```

### Quality-reviewer prompt template

```
You are a senior code reviewer; spec compliance already passed. Judge build quality.
Task: <name and summary>. Plan: <PLAN.md path>, Task N.
Run `git diff <task-base>` and `git status --short --untracked-files=all`, and
read every new file in full. <If git is forbidden: "Read these files: <list>.">
Check: separation of concerns, error handling, edge cases, tests of real behavior,
the plan's file structure, files this change made oversized (ignore pre-existing
size), security, fit with surrounding code.
Output: Strengths | Issues (Critical / Important / Minor, each with file:line, what,
why, fix) | Verdict: approved (only Minor issues remain) or needs-revision.
Grade severity honestly. Never say "looks good" about code you did not read.
```

## Mode B: sequential execution with self-review

When your harness cannot dispatch subagents, for each task:

1. Mark it in progress, reread its full text, and follow each step exactly. New behavior is test-first: see the failing test fail for the right reason, write the minimal code, refactor green.
2. Run the task's `<verify>` or `**Verify:**` check; read the full output and exit code.
3. **Self-review checkpoint:** reread the task against your changes (`git diff <task-base>` plus untracked files, when git reads are allowed). Spec: every requirement met, nothing extra? Quality: names, error handling, edge cases, real-behavior tests, file focus? Fix and re-verify.
4. Log the checkpoint as `self-review (sequential mode)`, commit per the git policy, mark the task done, and continue.

**Stop and escalate** on a blocker (a missing dependency, an unclear instruction, a critical plan gap, a check that keeps failing); do not guess or force through. If the plan changes, return to Step 1.

## REVIEW-LOG entries

Unless the calling command appends entries itself, append each round to `REVIEW-LOG.md` below the `<!-- REVIEW-LOG-ENTRIES-BELOW -->` marker. If the file is missing, create it with a `# Review Log: Phase NN — <title>` heading followed by that marker. Each entry is the heading `## YYYY-MM-DD HH:MM — Plan NN-MM Task N — <reviewer-role>`, then **Verdict:** (approved | rejected | needs-revision), **Findings:** (bullets with file:line), and **Resolution:** (what changed; commit SHA if any) blocks, then `---`.

Use the plan id (for example `Plan 122-01 Task 3`). Roles: `spec-compliance (subagent)`, `code-quality (subagent)`, `self-review (sequential mode)`, `whole-phase reviewer (subagent)`. Put no em or en dash inside a role; the audit reads the text after the last one. Never log a reviewer that did not run.

## Step 2: Finish the phase

1. **Final whole-change review** from the phase base (diff plus untracked files) against `must_haves`, `expected_files`, and the plan-level checks. Use a capable reviewer subagent if available, else self-review. Log it as `Plan NN-MM final — <reviewer-role>`; fix and re-review its findings.
2. **Full verification, fresh, in this turn.** Re-run each task's final `<verify>`/`**Verify:**` check (not intentional red, expected-to-fail steps) and every plan-level check. Then run the full suite: `cp.behavior.test_command` if set, else the project's test script (for example `npm test`). Read the complete output and exit codes. Any failure means the phase is not done.
3. **Write the summary** where Inputs says; if the caller writes it, give it these facts instead.
   - Frontmatter: `phase`, `plan`, `subsystem`, `tags`, `requires`/`provides`/`affects`, `tech-stack`, `key-files` (`created`/`modified`), `key-decisions`, `patterns-established`, `requirements-completed`, `duration`, `completed`, `base-commit`, `end-commit` (supervised: from your input, or left for the supervisor).
   - Body: a bold one-line outcome; Performance (duration, start/end, task and file counts); Accomplishments; Task Commits; Files Created / Modified; Decisions Made; Deviations from Plan (each review-driven fix); Issues Encountered; Next Phase Readiness; Verification (commands and results).
4. Update `ROADMAP.md` or `STATE.md` only if the calling prompt asks; otherwise cp does it.
5. **Stop at the phase boundary**; the cp workflow decides what runs next. Supervised runs return JSON: `status`, `summary`, `artifacts`, plus `next_user_question` when escalating and `out_of_scope_writes` if any. In milestone runs, the stdin of `cp run mark-complete` overwrites the phase summary, so pipe the full summary with the `invoked_skill:` line appended, not a short report.

## Red flags

Never:

- Skip either review, or start the quality review before spec ✅.
- Move on with open spec gaps or Critical/Important issues, or skip the re-review after a fix.
- Let implementer self-review stand in for an independent review in Mode A.
- Make an implementer read the plan file instead of pasting its task text, or ignore its questions.
- Run overlapping implementers in parallel, or fix by hand in the controller.
- Pause for check-ins, guess past a blocker, or treat silence as approval.
- Claim the phase is done without a fresh, passing full verification.
- Run state-changing git in a supervised run, push, or discard work with checkout, reset, or stash.
- Log a review that did not happen.

## When you finish
Report what you did and its evidence in the phase summary. End your `cp run mark-complete` summary with the `invoked_skill:` line the wave instruction asked for (`cp:fallback/subagent-driven-development` when you followed this fallback).
