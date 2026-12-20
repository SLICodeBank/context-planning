---
name: dispatching-parallel-agents
description: "Split independent problems into focused subagent tasks with disjoint scopes, run them concurrently, then review and integrate the results."
aliases: [parallel, "cp:manual/parallel"]
last_synced: "2026-12-19"
upstream_sources:
  - repo: obra/superpowers
    path: skills/dispatching-parallel-agents/SKILL.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
---

# Dispatching Parallel Agents (cp parallel)

When you face two or more problems that share no state and no ordering, working through them one at a time wastes time. Give each one to its own focused agent, run the agents concurrently, then review and integrate what they return.

**Core principle:** one agent per independent problem domain, each with a disjoint write scope. Concurrency is safe only when the scopes are truly separate.

Each agent starts with none of your session's context or history. You construct exactly what it needs: focused instructions, the relevant evidence, and a defined output. That keeps each agent on task and keeps your own context free for coordination.

## When to use

Use this pattern when all of the following hold:

- You have 2+ problems: test files failing for different root causes, separate subsystems, or independent `[parallel]` phases in one cp wave.
- Each problem can be understood without context from the others.
- No shared state: the agents would not edit the same files, need the same mutable resource (a database, port, or fixture directory), or depend on each other's output.

**Do not use it when:**

- **The failures are related.** Fixing one might fix the others, so investigate them together first.
- **You need the whole system picture.** Understanding the problem requires seeing everything at once.
- **You are debugging exploratorily.** If you don't yet know what's broken, find out before you split the work.
- **State is shared.** Agents would edit the same files or contend for the same resources. Run those pieces sequentially.

## The pattern

### 1. Identify independent domains

Group the work by what is broken or what is being built, not by symptom count. For example:

- `parser.test.js`: tokenizer edge cases.
- `cache.test.js`: eviction timing.
- `cli.test.js`: flag parsing.

Fixing the tokenizer cannot change eviction or flag parsing, so these are three domains. If two candidate domains touch the same file, merge them into one domain or order them sequentially.

### 2. Write focused, self-contained tasks with disjoint write scopes

Each task states the following:

- **Scope:** exactly which files or directories the agent may modify, and which it may only read. The write scopes of all agents must not overlap.
- **Goal:** one concrete, checkable outcome, such as "these 3 tests pass" or "phase outputs written".
- **Context:** everything needed, pasted in: error messages, test names, relevant excerpts, the phase prompt verbatim. Never assume the agent shares your history.
- **Constraints:** what not to touch, banned shortcuts ("do not just raise timeouts"), and the git rule for this run.
- **Expected output:** the exact shape of the report: root cause, files changed, the verification command and its result, and concerns.

### 3. Dispatch concurrently

If your harness can dispatch subagents, launch all the tasks at once rather than waiting on each one in turn. Use a cheaper model for mechanical fixes and a more capable one for tasks that need judgment. While the agents run, do not edit files inside any agent's write scope.

### 4. Review and integrate

When the agents return:

1. **Read every report.** Understand what changed and why.
2. **Check for conflicts.** Did any agent write outside its scope or edit the same code as another? Did two fixes make contradictory assumptions? Resolve conflicts yourself or re-dispatch one focused follow-up.
3. **Spot-check the work.** Agents make systematic errors, so read the actual changes, not the summaries. `git diff <base>` omits untracked files, so also run `git status --short --untracked-files=all` and read every `??` file in full. If git is forbidden, read the reported files directly.
4. **Run full verification fresh.** Run the whole test suite (`cp.behavior.test_command` if set, otherwise the project's test script) and the checks the phase names: `<verify>` elements, `**Verify:**` lines, or plan-level `<verification>`, `<success_criteria>`, or `## Verify` sections. Skip intentional red (expected-to-fail) steps. Read the full output and exit code. Individual green results do not prove the combination works.
5. **Record what happened.** Note each domain, its result, any conflicts, and the final verification evidence in the output the calling phase nominates (a PLAN.md `<output>` block counts). If the calling command writes the summary itself, give it these facts instead of creating a second file. If nothing is named, use `.planning/phases/<NN-slug>/SUMMARY.md`. In milestone runs, the stdin of `cp run mark-complete` overwrites the phase summary, so pipe the full summary with the `invoked_skill:` line appended, not a short report.

## Agent prompt structure

Good prompts are **focused** (one domain), **self-contained** (all needed context pasted in), and **specific about output**.

```
Fix the 3 failing tests in test/cache.test.js:
1. "evicts least-recently-used entry" - expected key "b" evicted, got "a"
2. "respects ttl after touch" - entry expired 50ms early
3. "reports size after clear" - expected 0, got 2

Scope: you may modify lib/cache.js and test/cache.test.js only.
Read anything else, but do not change it.

Your task:
1. Read the tests and work out what each one verifies.
2. Find the root cause: a real bug, or a test that encodes stale behavior?
3. Fix the cause. Do NOT just raise timeouts or loosen assertions.
4. Run: node test/cache.test.js

Git: do not run git commands.
Return: root cause, files changed, the test command output summary,
and any concerns.
```

## Common mistakes

| Mistake | Better |
|---|---|
| Too broad: "fix all the tests", and the agent gets lost | Specific: "fix test/cache.test.js" |
| No context: "fix the race condition" | Paste the error messages, test names, and file paths |
| No constraints, so the agent refactors everything | "Modify only these files; do not change the public API" |
| Overlapping scopes: two agents both "may edit lib/" | Disjoint file lists, or merge the domains |
| Vague output: "fix it" | "Return the root cause, files changed, and the verify result" |
| Trusting the summaries | Check for conflicts, spot-check diffs, and run the full suite |

## cp specifics

- **`[parallel]` waves.** A cp wave that lists several phases under `[parallel]` is this pattern; each phase is one domain.
  - Give each subagent the wave's Global directives and `[contract]` legend, plus its own phase block verbatim.
  - Derive its write scope from the phase's declared outputs, or else from the phase PLAN.md `expected_files` / `files_modified`. Run phases whose scopes overlap sequentially.
  - Shared files such as `ROADMAP.md` and `STATE.md` are yours: subagents leave them alone, and you update them after integration.
  - Each subagent returns its summary ending with its own `invoked_skill:` line, naming the skill that phase actually followed. After verification, run each phase's `cp run mark-complete` yourself, one at a time; concurrent calls race on run state. Pipe each phase's summary as returned; add a `cp:fallback/dispatching-parallel-agents` line only to a phase whose own wave instruction sent it to this skill.
- **Supervised runs.** Neither you nor your subagents run state-changing git (add, commit, stash, reset, checkout/restore, revert, push); `cp checkpoint` commits the declared outputs. Read-only git (status, diff, log) is fine unless the caller forbids git entirely. You write only under your own phase's declared `outputs:`. Each subagent writes only under its declared `outputs:`, escalates if it needs another file, and returns structured JSON: `status` (`complete` | `failed` | `escalating`), `summary`, `artifacts`, `next_user_question` when escalating, and `out_of_scope_writes` for stray writes. Content meant for an undeclared file such as `REVIEW-LOG.md` goes in the result, not on disk.
- **Escalation.** Subagents never ask the user directly; they escalate through the caller's channel and stop until resumed. If you have no channel either, record the question and evidence in the phase summary, do not mark the phase complete, and stop. Silence is never approval.
- **Other runs.** Concurrent agents must not run state-changing git; their commits would interleave. After integration and verification, follow the calling command's git policy: one atomic commit per domain or task when `cp.behavior.atomic_commits` is true or the phase prompt asks, with the default message `cp(<NN>-<MM>): <task name>`. Never discard work with `git checkout`, `reset`, or `stash`; undo by editing files. Never push; all agents share the current checkout.
- **No subagents.** If your harness cannot dispatch subagents, work through the same domains sequentially, in the same order, with the same scopes and expected outputs. Finish and record each domain before starting the next, then run the same integration review and full verification.
- **Phase boundary.** Stop after integration and verification. The cp workflow decides what runs next.

## Red flags

- Dispatching before checking that write scopes are disjoint.
- Splitting failures that might share a root cause.
- Prompts that say "see above" or rely on your conversation history.
- Declaring success from agent summaries without running the full suite.
- Letting a subagent run state-changing git in a supervised run, or letting concurrent agents commit.
- Running `cp run mark-complete` for several phases at once.

## When you finish
Report what you did and its evidence in the phase summary. End your `cp run mark-complete` summary with the `invoked_skill:` line the wave instruction asked for (`cp:fallback/dispatching-parallel-agents` when you followed this fallback).
