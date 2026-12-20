---
name: test-driven-development
description: "Red-green-refactor discipline: write a failing test, watch it fail for the right reason, write the minimal code to pass, refactor with tests green."
aliases: [tdd, test, "cp:manual/tdd"]
last_synced: "2026-12-19"
upstream_sources:
  - repo: obra/superpowers
    path: skills/test-driven-development/SKILL.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
  - repo: obra/superpowers
    path: skills/test-driven-development/testing-anti-patterns.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
---

# Test-Driven Development

## Overview

Write the test first. Watch it fail. Write the minimal code that makes it pass. Clean up with the tests green.

**Core principle:** if you didn't watch the test fail, you don't know whether it tests the right thing.

**Violating the letter of these rules is violating their spirit.**

## When to use

Always, for every task that changes behavior: new features, bug fixes, refactors, behavior changes.

Exceptions need the user's explicit agreement: throwaway prototypes, generated code, configuration-only changes. Without that agreement there is no exception (see *When you need the user*).

Thinking "skip TDD just this once"? That is a rationalization. Stop.

## The iron law

```
NO PRODUCTION CODE WITHOUT A FAILING TEST FIRST
```

Wrote production code before its test? Delete it and start over from the test.

- Don't keep it as "reference".
- Don't "adapt" it while writing the tests.
- Don't look at it.
- Delete means delete. Implement fresh from the tests.

This applies only to code you wrote in this task. Pre-existing code is never deleted; cover it with tests before changing it. Delete by editing the files, never with `git checkout`, `git reset`, or `git stash`.

## Running the tests

- **Full suite:** `.planning/config.json` → `cp.behavior.test_command`; otherwise the project's package scripts or the runner cp auto-detects (`npm test`, `pytest`, `cargo test`, `go test ./...`). Run it once before you start so you know which failures already existed.
- **Task check:** also run the task's `<verify>` element or `**Verify:**` line, and plan-level `<verification>`, `<success_criteria>`, or `## Verify` checks when the phase asks. When re-verifying, don't re-run steps that are intentionally red (expected to fail).

Run the single test you're working on for fast feedback, then the full suite before calling a step green. Don't add a new test framework when one exists. No runner? Use a script that exits non-zero on failure, still watch it fail first, and ask before adding a framework.

## Red-green-refactor

```
RED → verify RED → GREEN → verify GREEN → REFACTOR → verify GREEN → next RED
```

### 1. RED: write one failing test

One behavior, a name that describes it, real code (mocks only when unavoidable).

```ts
test('retries a failing operation until it succeeds', async () => {
  let attempts = 0;
  const op = async () => { if (++attempts < 3) throw new Error('fail'); return 'ok'; };
  expect(await retry(op)).toBe('ok');
  expect(attempts).toBe(3);
});
```

Bad: `test('retry works')` that only asserts a mock was called three times. Vague name; it tests the mock, not the code.

### 2. Verify RED: watch it fail (mandatory)

Run the test. Confirm:

- It **fails** (an assertion, or your stub's "not implemented"); it doesn't **error** on syntax, imports, or typos.
- The failure message is the one you expected.
- It fails because the behavior is missing, not because the test is broken.

If the code under test doesn't exist yet, add only a compiling stub (for example, one that throws "not implemented"). RED is the resulting test failure, not a compile or import error.

Test passes? You're testing behavior that already exists; fix the test. Test errors? Fix the error and re-run until it fails for the right reason.

### 3. GREEN: minimal code

Write the simplest code that passes this test. No extra options, no features the test doesn't demand (YAGNI), no "while I'm here" refactors.

```ts
async function retry<T>(fn: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try { return await fn(); } catch (e) { if (i === 2) throw e; }
  }
}
```

### 4. Verify GREEN: watch it pass (mandatory)

Run the test, then the full suite. Confirm the new test passes, every other test still passes, and the output is clean (no new errors or warnings). Test fails? Fix the code, not the test. Other tests fail? Fix failures you caused. If tests were failing before your change, record them in the summary and leave them alone.

### 5. REFACTOR: clean up, stay green

Only after green: remove duplication, improve names, extract helpers. Re-run the tests after each change. Add no behavior; new behavior needs a new RED.

Then write the next failing test for the next behavior.

## Good tests

| Quality | Good | Bad |
|---|---|---|
| Minimal | One behavior. "and" in the name? Split it. | `validates email and domain and whitespace` |
| Clear | Name states the behavior | `test1` |
| Shows intent | Demonstrates the API you want | Obscures what the code should do |
| Real | Exercises real code | Asserts on what a mock did |

## Why order matters

A test written after the code passes immediately, and a test that passes immediately proves nothing: it may test the wrong thing, test the implementation instead of the behavior, or skip the edge cases you forgot. You never saw it catch a bug. Tests-after answer "what does this do?"; tests-first answer "what should this do?". Manual checks leave no record and can't be re-run. Deleting unverified code isn't waste; the time is already spent, and keeping code you can't trust is the real cost.

## Rationalizations

| Excuse | Reality |
|---|---|
| "Too simple to test" | Simple code breaks. The test takes 30 seconds. |
| "I'll test after" | Tests that pass immediately prove nothing. |
| "Tests after achieve the same goal" | After = "what does this do?" First = "what should this do?" |
| "Already manually tested" | Ad hoc isn't systematic. No record, can't re-run. |
| "Deleting hours of work is wasteful" | Sunk cost. Unverified code is technical debt. |
| "Keep it as reference, write tests first" | You'll adapt it, which is testing after. Delete it. |
| "Need to explore first" | Fine. Throw the exploration away, then start with a test. |
| "Hard to test" | Hard to test = hard to use. Simplify the design. |
| "TDD slows me down" | Debugging afterwards is slower. |
| "Existing code has no tests" | You're changing it. Add tests for the part you touch. |

## Red flags: stop and start over

- You wrote production code before its test.
- A new test passes on its first run.
- You can't explain why a test failed.
- Tests are planned for "later".
- "I already manually tested it."
- "Keep it as reference" or "adapt the existing code".
- "I already spent X hours on it; deleting is wasteful."
- "Just this once", "spirit, not ritual", "this case is different", "TDD is dogmatic, I'm being pragmatic".

All of these mean: delete the untested code you wrote in this task and restart from RED.

## Bugs: failing test first

Found a bug? Before touching the code, write a test that reproduces it and watch it fail with the bug's symptom. Then fix minimally and watch it pass. The test proves the fix and guards against regression. Never fix a bug without a test.

Example: "empty email accepted" → `expect(submit({ email: '' }).error).toBe('Email required')` fails with `got undefined` → add the check → passes.

## Testing anti-patterns

Mocks are tools to isolate, not things to test.

1. **Asserting on mock behavior.** Checking that a mock rendered or was called proves the mock works, not the code. Ask: "Am I testing real behavior or mock existence?" Unmock, or assert on the real unit's observable outcome.
2. **Test-only methods in production.** A `destroy()` or `reset()` used only by tests pollutes the API and is dangerous if called in production. Put it in test utilities. Ask: "Is this only used by tests? Does this class own this lifecycle?"
3. **Mocking without understanding.** Mocking a high-level method can remove a side effect the test relies on (such as the config write a duplicate check needs), so the test passes or fails for the wrong reason. Before mocking, ask what side effects the real method has and whether the test depends on them. If unsure, run with the real implementation first, then mock only the slow or external part, at the lowest level.
4. **Incomplete mocks.** A mock with only the fields you think you need hides structural assumptions; code that reads an omitted field fails only in integration. Mirror the real data structure completely.
5. **Tests as an afterthought.** "Implementation complete, ready for testing" isn't complete. Tests are part of the implementation.

Warning signs: mock setup longer than the test logic, mocking "to be safe", assertions on `*-mock` ids, tests that break when the mock changes. Ask whether a test with real components would be simpler.

## When stuck

| Problem | Do this |
|---|---|
| Don't know how to test it | Write the API you wish existed. Write the assertion first. Ask the user (see *When you need the user*). |
| Test too complicated | The design is too complicated. Simplify the interface. |
| Must mock everything | Code too coupled. Inject dependencies. |
| Huge setup | Extract helpers. Still huge? Simplify the design. |

## Verification checklist

Before calling the task done:

- [ ] Every new function or behavior has a test.
- [ ] You watched each test fail for the expected reason (missing behavior, not a typo).
- [ ] You wrote minimal code to pass each test.
- [ ] The full suite passes with clean output, apart from failures that existed before your change (recorded in the summary).
- [ ] Tests use real code; mocks only where unavoidable.
- [ ] Edge cases and error paths are covered.

Can't tick every box? You skipped TDD. Start over for the unticked part.

## When you need the user

Some steps say to ask the user. If you can't ask directly, escalate through your caller's channel: as a cp supervised sub-agent, return `status: "escalating"` with the question in `next_user_question`, then stop until resumed. If there is no channel, record the question and evidence in the phase summary, don't mark the phase complete, and stop. An unanswered question is never permission or approval: write no untested production code.

## Scope, outputs, and git

- **Write scope.** In supervised runs, write only under the phase's declared `outputs:`. If a task needs a file outside them, escalate. Report any stray write as `out_of_scope_writes`. If SUMMARY.md or REVIEW-LOG.md isn't a declared output, return its content in your result instead of writing it, ending with the same `invoked_skill:` line so the supervisor can pipe it to `cp run mark-complete`.
- **Summary.** If PLAN.md has an `<output>` block, or the calling command writes the summary itself (for example via `cp write-summary`), follow that and don't create a second summary file. Otherwise write to the path the phase nominates, by default `.planning/phases/<NN-slug>/SUMMARY.md`. In milestone runs, the stdin of `cp run mark-complete` overwrites that file, so pipe the full summary, not a short report. Record the evidence: each test's name, its failing output, and the passing run.
- **Git.** In supervised runs (workflow `supervised: true`; you are a sub-agent), never run state-changing git (add, commit, stash, reset, checkout/restore, revert, push); `cp checkpoint` commits the phase's declared outputs. Read-only git (status, diff, log, rev-parse) is fine unless your caller forbids git entirely. Outside supervised runs, make one atomic commit per task when `.planning/config.json` `cp.behavior.atomic_commits` is true or the phase prompt says so. Unless the prompt gives a message, use `cp(<NN>-<MM>): <task name>`; cp's commit hook and reconcile only recognise the `cp(NN-MM):` prefix. Work in the current checkout. Never push. Never discard work with `git checkout`, `git reset`, or `git stash`; undo by editing files.

## When you finish
Report what you did and its evidence in the phase summary. End your `cp run mark-complete` summary with the `invoked_skill:` line the wave instruction asked for (`cp:fallback/test-driven-development` when you followed this fallback).
