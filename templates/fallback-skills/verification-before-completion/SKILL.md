---
name: verification-before-completion
description: "Evidence before claims: run the proving command fresh and read its output before saying work is done, fixed, or passing."
aliases: [verify, "cp:manual/verify"]
last_synced: "2026-12-19"
upstream_sources:
  - repo: obra/superpowers
    path: skills/verification-before-completion/SKILL.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
---

# Verification Before Completion

Claiming work is complete without verifying it is dishonest, not efficient.

**Core principle:** Evidence before claims, always. Breaking the letter of this rule breaks its spirit too.

## The iron law

```
NO COMPLETION CLAIMS WITHOUT FRESH VERIFICATION EVIDENCE
```

If you have not run the proving command in this turn, you cannot claim that it passes. Earlier runs, other people's runs, and "it passed before my last edit" do not count.

## The gate function

```
BEFORE claiming any status or expressing satisfaction:

1. IDENTIFY  Which command proves this claim?
2. RUN       Execute the FULL command, fresh and complete, not a subset.
3. READ      Read the full output and the exit code. Count failures,
             errors, skips, and warnings.
4. VERIFY    Does the output actually support the claim?
             - NO:  state the real status, with the evidence.
             - YES: state the claim, with the evidence.
5. ONLY THEN make the claim.

Skipping any step is not verification. It is guessing out loud.
```

## Claims and the evidence they need

| Claim | Requires | Not sufficient |
|---|---|---|
| Tests pass | Test command output: 0 failures, exit 0 | An earlier run, "should pass" |
| Linter clean | Linter output: 0 errors | A partial check, extrapolation |
| Build succeeds | Build command: exit 0 | Linter passing, logs that "look fine" |
| Bug fixed | The original symptom, re-run, now passes | Code changed, so it is assumed fixed |
| Regression test works | Red-green cycle observed | The test passed once |
| Requirements met | Each must-have checked, one by one | Tests passing |
| Delegated agent finished | Its diff inspected and its verify commands re-run by you | The agent reported "success" |
| Phase complete | Every task check, plan-level check, and must-have passed in this turn | Tasks ticked, summary drafted |
| Milestone tests green | `cp run-verify <slug>` exited 0 after actually running tests | A "no test command detected" warning or a `skipped` result |

## Red flags: stop

- Wording like "should", "probably", "seems to", or "looks correct".
- Satisfaction before evidence: "Great!", "Perfect!", "Done!".
- About to commit, tick a plan, or run `cp run mark-complete` without having verified.
- Trusting a subagent's or a tool's success report.
- Relying on partial verification, or one test file standing in for the suite.
- Thinking "just this once", or being tired and wanting to be done.
- **Any wording that implies success when you have not run the proof.**

## Rationalizations

| Excuse | Reality |
|---|---|
| "It should work now." | Run the verification. |
| "I'm confident." | Confidence is not evidence. |
| "Just this once." | No exceptions. |
| "The linter passed." | A linter is not a compiler or a test suite. |
| "The agent said it succeeded." | Verify independently. |
| "I ran it before the last small edit." | The last edit invalidated that run. |
| "A partial check is enough." | A partial check proves nothing about the rest. |
| "Different wording, so the rule doesn't apply." | The spirit wins over the letter. |

## Key patterns

```
Tests:        ✅ run the suite → see "34 passed, 0 failed", exit 0 → "All 34 tests pass"
              ❌ "Should pass now" / "Looks correct"

Regression:   ✅ write test → run (pass) → undo the fix by editing → run (MUST FAIL) → restore → run (pass)
              ❌ "I added a regression test" with no red-green cycle

Build:        ✅ run build → exit 0 → "Build passes"
              ❌ "Linter passed, so it builds"

Requirements: ✅ re-read PLAN.md → checklist of must-haves → verify each → report gaps or completion
              ❌ "Tests pass, phase complete"

Delegation:   ✅ agent reports success → inspect the diff → re-run its checks → report the actual state
              ❌ forward the agent's report as fact
```

## cp specifics

### Find every proving command

Collect, in this order:
- Every check the calling phase prompt lists.
- From the phase `PLAN.md` (and any plan the prompt names):
  - Each task's check: a `<verify>` element or a `**Verify:**` line, plus its `<acceptance_criteria>` / `<done>` conditions.
  - The plan-level checks: `<verification>` or `<success_criteria>` blocks, or a `## Verify` section.
  - The must-haves: the `must_haves` frontmatter (truths, artifacts, key_links) or a "Must-haves" section.
- Quick and debug runs (for example `.planning/quick/<date>-<slug>/`) have no PLAN.md. Use the Done-When criteria in DESIGN.md and earlier phase summaries, such as the repro command.
- The project test command: `cp.behavior.test_command` in `.planning/config.json`, or else the package scripts (for example `npm test`).

### Run them fresh, in this turn

- Run each command exactly as written, in full, and read the whole output.
- If a command is written for another shell (bash vs PowerShell), translate it faithfully and say that you did.
- Do not re-run intentional red steps, which expect a failure (for example "confirm the new test fails"). Their green counterparts are the checks.
- A must-have with no command still needs evidence. Use a grep, a file check, or running the feature, and record which one you used.
- Build a PASS/FAIL checklist with one line per check and per must-have, each with its evidence.
- If anything fails, do not claim completion. Report the real status. Fix the failure only if the calling phase includes fixing; otherwise the failure is your result.

### Delegated work

A subagent's success report is a claim, not evidence:
- Inspect what changed with `git diff --stat`.
- `git diff` omits untracked files, so also run `git status --short --untracked-files=all` and read every `??` file in full.
- If git is off-limits, read the files themselves.
- Check that the changes match the task's scope, then re-run the task's checks yourself.

### Write scope, git, and escalation

- **Supervised runs** (workflow `supervised: true`, where you are a sub-agent):
  - Write only under the phase's declared `outputs:`. If you need a file outside them, escalate. Report any stray write as `out_of_scope_writes`. If SUMMARY.md is not a declared output, return its content in your result instead of writing it, ending with the same `invoked_skill:` line so the supervisor can pipe it to `cp run mark-complete`.
  - Never run state-changing git (add, commit, stash, reset, checkout/restore, revert, push); `cp checkpoint` commits the declared outputs.
  - Read-only git (status, diff, log, rev-parse) is fine unless your caller forbids git entirely. In that case, use the SHAs and diffs from your task input.
- **Other runs:**
  - Make one atomic commit per task when `.planning/config.json` has `cp.behavior.atomic_commits: true` or the phase prompt says so.
  - If the prompt gives no message, use `cp(<NN>-<MM>): <task name>`. cp's tick hook and reconcile only recognise that prefix.
  - Never push. Never discard work with `git checkout`, `reset` or `stash`; undo by editing files.
- **If you are unsure** whether the run is supervised, don't commit, and say so.
- **If you need an answer you can't get,** escalate through your caller's channel. A cp supervised sub-agent returns `status: "escalating"` with the question in `next_user_question`, then stops until resumed. If there is no channel, record the question and its evidence in the phase summary, do not mark the phase complete, and stop. Silence is never approval.

### The `cp run mark-complete` summary

The summary is a completion claim, so it must quote real output: the command, the counts, and the exit code. Paraphrase is not enough.

In milestone runs, the stdin of `cp run mark-complete` overwrites the phase SUMMARY.md. Pipe the full summary, with its verification evidence and the `invoked_skill:` line appended, not a short report. If PLAN.md has an `<output>` block, or the calling command writes the summary itself (for example via `cp write-summary`), follow that and create no second summary file.

```
Verification (run fresh this turn):
- npm test → "142 passing, 0 failing", exit 0
- npm run build → exit 0, no warnings
- Must-have "config loader rejects unknown keys" → node -e check printed "rejected: unknown key foo", exit 0
Not verified: <item> (<why>)
```

Write "tests pass" only next to the output that proves it. State anything you could not verify, and why.

### Milestone test gate

`cp run-verify <slug>` is the milestone `verify` gate. It runs the resolved test command (the `--command` override, then `cp.behavior.test_command`, then auto-detection) and passes the exit code through. Exit 0 counts only if tests actually ran. "No test command detected" and `skipped` (from `--skip`) both exit 0 without testing anything; report them as unverified.

### ROADMAP ticks

Never mark a plan `[x]` in `ROADMAP.md`, or let a tick be written for you, until the evidence above is recorded in the phase summary (default `.planning/phases/<NN-slug>/SUMMARY.md`, or wherever the phase directs). An unverified tick is a false claim that later phases build on.

## When to apply

Always apply this before:
- Any success or completion claim, including paraphrases and implications.
- Any expression of satisfaction about the state of the work.
- Committing, ticking a plan, writing `SUMMARY.md`, or running `cp run mark-complete`.
- Moving to the next task, or handing work to or accepting it from a subagent.

**Bottom line:** run the command, read the output, and only then claim the result. This is non-negotiable.

## When you finish
Report what you did and its evidence in the phase summary. End your `cp run mark-complete` summary with the `invoked_skill:` line the wave instruction asked for (`cp:fallback/verification-before-completion` when you followed this fallback).
