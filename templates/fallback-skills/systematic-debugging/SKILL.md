---
name: systematic-debugging
description: "Find the root cause before fixing: reproduce, compare against working code, test one hypothesis at a time, then fix with a regression test."
aliases: [debug, "cp:manual/debug"]
last_synced: "2026-12-19"
upstream_sources:
  - repo: obra/superpowers
    path: skills/systematic-debugging/SKILL.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
  - repo: obra/superpowers
    path: skills/systematic-debugging/root-cause-tracing.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
  - repo: obra/superpowers
    path: skills/systematic-debugging/defense-in-depth.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
  - repo: obra/superpowers
    path: skills/systematic-debugging/condition-based-waiting.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
---

# Systematic Debugging

## Overview

Random fixes waste time and create new bugs. Quick patches hide the real problem.

**Core principle:** find the root cause before attempting any fix. A symptom fix is a failure. Violating the letter of this process is violating its spirit.

## The iron law

```
NO FIXES WITHOUT ROOT-CAUSE INVESTIGATION FIRST
```

Until Phase 1 is done, you may not propose a fix.

## When to use

Any technical problem: failing tests, bugs, unexpected behavior, performance problems, build failures, integration issues. Use it **especially** when you're under time pressure (systematic is faster than thrashing), when "one quick fix" looks obvious, when a fix has already failed, or when you don't fully understand the issue. Don't skip it because the issue looks simple; simple bugs have root causes too.

## The four phases

Finish each phase before starting the next.

### Phase 1: root-cause investigation

1. **Read the error completely:** full message, whole stack trace, every warning. Note file paths, line numbers, and error codes; the answer is often there.
2. **Reproduce consistently.** Write down the exact steps. Can't reproduce it reliably? Gather more data; don't guess.
3. **Check recent changes.** Diffs, recent commits, new dependencies, config changes, environment differences. Read-only git (`git status`, `git diff`, `git log`) is fine; `git diff <base>` omits untracked files, so also list `git status --short --untracked-files=all` and read every `??` file in full. If your caller forbids git, use the SHAs or diffs in your task input; read the PLAN.md base commit and `expected_files`, recent SUMMARY.md and REVIEW-LOG.md entries, and compare the files directly. Escalate only if git history is essential.
4. **Gather evidence across component boundaries.** When the failure crosses components (CI → build → signing, API → service → database), instrument before fixing:
   ```
   for each boundary:
     log what enters and what leaves
     check that env vars and config propagate
     dump the state at that layer
   run once → find WHERE it breaks → investigate that component
   ```
5. **Trace the data flow.** When the error is deep in a call stack, trace the bad value back to where it came from (see *Backward root-cause tracing*). Fix it at the source, not where it surfaced.

### Phase 2: pattern analysis

1. **Find working examples:** similar code in the same codebase that works.
2. **Compare against references completely.** If you're applying a pattern, read the reference implementation line by line. Don't skim.
3. **Identify differences.** List every difference between working and broken, however small. Don't assume "that can't matter."
4. **Understand dependencies:** the components, settings, environment, and assumptions the code relies on.

### Phase 3: hypothesis and testing

1. **One hypothesis.** Write it down: "I think X is the root cause because Y." Be specific.
2. **Minimal test.** Make the smallest change that tests it. Change one variable at a time; never several fixes at once.
3. **Verify before continuing.** Confirmed → Phase 4. Refuted → form a new hypothesis; don't stack another fix on top.
4. **Admit unknowns.** Say "I don't understand X." Don't pretend; research more or ask the user (see *When you need the user*).

### Phase 4: implementation

Fix the root cause, not the symptom.

1. **Failing regression test first.** Use the simplest reproduction: an automated test, or a one-off script that exits non-zero on failure if there's no framework. Write it, run it, and watch it fail for the bug's reason (not a typo); only then write the minimal fix and run it plus the full suite green. Full suite: `.planning/config.json` `cp.behavior.test_command`, otherwise package scripts or the auto-detected `npm test` / `pytest` / `cargo test` / `go test`. Also run the task's `<verify>` element or `**Verify:**` line; when re-verifying, skip steps that are intentionally red.
2. **Single fix.** Address the root cause. One change; no "while I'm here" improvements or bundled refactoring.
3. **Clean up, then verify.** Before the final verify, remove temporary instrumentation and experiments by editing the files. Defense-in-depth checks (below) belong to this fix; give each one a test. Then confirm the regression test passes, no other test broke, and the original symptom is gone.
4. **Fix didn't work?** Stop and count your attempts. Fewer than three: return to Phase 1 with the new information. **Three or more: stop fixing and question the architecture.**
5. **After 3+ failed fixes, question the architecture.** Signs: each fix exposes new shared state or coupling elsewhere, needs "massive refactoring", or creates new symptoms. Is the pattern fundamentally sound, or are you sticking with it out of inertia? This isn't a failed hypothesis; the architecture is wrong. **Stop and discuss with the user before attempting fix #4** (see *When you need the user*).

**"No root cause" found?** If the cause really is environmental, timing-dependent, or external, document what you investigated, add handling (retry, timeout, clear error), and add logging. Most such cases are incomplete investigations.

## Red flags: stop and return to Phase 1

- "Quick fix for now, investigate later." / "Just try changing X and see."
- "Change several things, then run the tests."
- "Skip the test, I'll verify manually."
- "It's probably X, let me fix that." / "I don't fully understand, but this might work."
- "The pattern says X, but I'll adapt it differently."
- Listing fixes before tracing the data flow.
- "One more fix attempt" after two or more have failed; each fix reveals a new problem elsewhere.

## Your human partner's signals

When you hear these, stop and return to Phase 1.

| They say | It means |
|---|---|
| "Is that not happening?" | You assumed without verifying. |
| "Will it show us...?" | You should have gathered evidence. |
| "Stop guessing." | You're proposing fixes without understanding. |
| "Think harder about this." | Question fundamentals, not symptoms. |
| "We're stuck?" | Your approach isn't working. |

## Rationalizations

| Excuse | Reality |
|---|---|
| "Issue is simple, no process needed" | Simple issues have root causes too. The process is fast for them. |
| "Emergency, no time for process" | Systematic debugging is faster than guess-and-check thrashing. |
| "Just try this first, then investigate" | The first fix sets the pattern. Do it right from the start. |
| "I'll write the test after the fix works" | Untested fixes don't stick. The test first proves it. |
| "Several fixes at once saves time" | You can't tell what worked, and you cause new bugs. |
| "Reference too long, I'll adapt the pattern" | Partial understanding guarantees bugs. Read all of it. |
| "I see the problem, let me fix it" | Seeing symptoms isn't understanding the root cause. |
| "One more fix attempt" (after 2+ failures) | 3+ failures means an architectural problem. Question the pattern. |

## Quick reference

| Phase | Activities | Done when |
|---|---|---|
| 1. Root cause | Read errors, reproduce, check changes, instrument boundaries, trace data | You know WHAT broke and WHY |
| 2. Pattern | Find working examples, compare completely, list differences | Differences identified |
| 3. Hypothesis | One theory, minimal test, one variable | Confirmed, or a new hypothesis |
| 4. Implementation | Failing regression test, single fix, verify | Bug gone, all tests pass |

## Technique: backward root-cause tracing

Bugs often surface deep in a call stack. Fixing where it errors treats the symptom; trace back instead:

1. **Symptom:** `config.json` appears in the repo root during the test run.
2. **Immediate cause:** `writeFile(join(dir, 'config.json'))` ran with `dir = ''`, which resolves to the current directory.
3. **Ask what called it, with what value:** `saveConfig('')` ← `Project.create(name, '')` ← a test passing `ctx.tempDir`.
4. **Keep going to the original trigger:** the test read `ctx.tempDir` at load time, before setup assigned it.
5. **Fix at the source:** make `tempDir` throw if it's read before setup. Then add defense in depth.

Can't trace by reading? Instrument just before the dangerous operation: log inputs, working directory, relevant env vars, and a stack trace (`new Error().stack`) to stderr (test loggers may be suppressed), then filter the output for the caller. Unknown test causing a side effect? Run test files one at a time and check after each.

## Technique: defense-in-depth validation

One check at the source can be bypassed by other code paths, refactors, or mocks. Validate at every layer the data passes through, so the bug becomes structurally impossible:

| Layer | Purpose | Example |
|---|---|---|
| Entry point | Reject invalid input at the API boundary | `Project.create` rejects an empty or missing directory |
| Business logic | Check the data makes sense for this operation | `saveConfig` refuses an empty `dir` |
| Environment guard | Refuse dangerous operations in specific contexts | During tests, refuse writes outside the temp directory |
| Debug instrumentation | Capture context for forensics | Log inputs, working directory, and stack before the write |

To apply it, trace the data flow, list every checkpoint, add a check at each, and test each layer by bypassing the one before it.

## Technique: condition-based waiting

Fixed sleeps make tests flaky: they pass on a fast machine and fail under load or in CI. Poll for the condition you actually care about, with a timeout:

```ts
async function waitFor<T>(cond: () => T | null | undefined | false, what: string, timeoutMs = 5000): Promise<T> {
  const start = Date.now();
  for (;;) {
    const v = cond(); // re-read fresh state on every poll
    if (v) return v;
    if (Date.now() - start > timeoutMs) throw new Error(`Timeout waiting for ${what} after ${timeoutMs}ms`);
    await new Promise((r) => setTimeout(r, 10));
  }
}
// before: await sleep(50); expect(getResult()).toBeDefined();
// after:  const result = await waitFor(() => getResult(), 'result');
```

Mistakes: polling too fast (1 ms burns CPU), no timeout (hangs forever), caching state outside the loop (stale). A fixed delay is right only for timed behavior (debounce, throttle, ticks): wait for the trigger first, base the delay on known timing, and comment why.

## When you need the user

Some steps say to ask the user. If you can't ask directly, escalate through your caller's channel: as a cp supervised sub-agent, return `status: "escalating"` with the question in `next_user_question`, then stop until resumed. If there is no channel, record the question and evidence (attempts, hypotheses, the architectural concern) in the phase summary, don't mark the phase complete, and stop. An unanswered question is never permission or approval: attempt no fix #4.

## Scope, outputs, and git

- **Write scope.** In supervised runs, write only under the phase's declared `outputs:`. If a fix needs a file outside them, escalate. Report any stray write as `out_of_scope_writes`. If SUMMARY.md or REVIEW-LOG.md isn't a declared output, return its content in your result instead of writing it, ending with the same `invoked_skill:` line so the supervisor can pipe it to `cp run mark-complete`.
- **Summary.** If PLAN.md has an `<output>` block, or the calling command writes the summary itself (for example via `cp write-summary`), follow that and don't create a second summary file. Otherwise write to the path the phase nominates, by default `.planning/phases/<NN-slug>/SUMMARY.md`. In milestone runs, the stdin of `cp run mark-complete` overwrites that file, so pipe the full summary, not a short report. Record the symptom, the root cause and the evidence that proved it (reproduction, logs, traces), rejected hypotheses, the regression test, the fix, and the verification output.
- **Git.** In supervised runs (workflow `supervised: true`; you are a sub-agent), never run state-changing git (add, commit, stash, reset, checkout/restore, revert, push); `cp checkpoint` commits the phase's declared outputs. Read-only git (status, diff, log, rev-parse) is fine unless your caller forbids git entirely. Outside supervised runs, make one atomic commit per task when `.planning/config.json` `cp.behavior.atomic_commits` is true or the phase prompt says so. Unless the prompt gives a message, use `cp(<NN>-<MM>): <task name>`; cp's commit hook and reconcile only recognise the `cp(NN-MM):` prefix. Work in the current checkout. Never push. Never discard work with `git checkout`, `git reset`, or `git stash`; undo by editing files.

## When you finish
Report what you did and its evidence in the phase summary. End your `cp run mark-complete` summary with the `invoked_skill:` line the wave instruction asked for (`cp:fallback/systematic-debugging` when you followed this fallback).
