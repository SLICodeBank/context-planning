---
name: writing-plans
description: "Write a cp PLAN.md: file map plus bite-sized TDD tasks with exact code, commands, and expected output, for an engineer with no context."
aliases: [plan, quick_design, "cp:manual/plan"]
last_synced: "2026-12-19"
upstream_sources:
  - repo: obra/superpowers
    path: skills/writing-plans/SKILL.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
  - repo: obra/superpowers
    path: skills/writing-plans/plan-document-reviewer-prompt.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
---

# Writing Plans

Write an implementation plan for a skilled engineer who has **zero context** for this codebase, its tools, or the problem domain, and who isn't strong at test design. Give them everything they need: which files each task touches, the code, the tests, the docs to check, and the exact commands with the output to expect. Keep tasks bite-sized. DRY. YAGNI. TDD. Commit often, following the git policy.

This phase writes the plan only. Do not implement anything.

## Inputs and output

- **Read first:**
  - The phase prompt.
  - The approved design it points to: the milestone `DESIGN.md` and `.planning/MILESTONE-CONTEXT.md`, the phase `DESIGN.md`, or a spec path.
  - `.planning/PROJECT.md`, the phase's row in `.planning/ROADMAP.md`, and `.planning/codebase/*.md` when present.
  - The code you will touch, plus uncommitted work: `git status --short --untracked-files=all` (`git diff` omits untracked files, so read every `??` file). Read-only git is fine unless your caller forbids git entirely; then read files directly.
- **Write to** the path the calling phase nominates in its prompt or `outputs:`. Use the default `.planning/phases/<NN-slug>/PLAN.md` only when that phase directory exists; never invent `<NN>`. If cp already scaffolded a PLAN.md, fill it in place and keep the fields cp stamped.
- **Returned structures.** If the phase asks you to return a structure, such as a fenced `json` block in your summary for `propose-phases` or the dev workflow's `plan` phase, put it exactly where the prompt says and write no PLAN.md. Other artifacts keep the same rules: exact shape and paths, no placeholders, verifiable criteria.
- **Write scope.** In supervised runs, write only under the phase's declared `outputs:`. If the work needs any other file, escalate, and report any stray write as `out_of_scope_writes`.
- **Quick-task DESIGN.md** (this skill is cp's default quick-design skill):
  - Settle Approach and Done When with the user, one question at a time (escalate through your caller if you can't ask directly; see "Asking the user"), and write them.
  - Set `status: ready` only after the user explicitly confirms the written file. A task description is not confirmation.
  - This gate overrides "Save and stop".
- **Asking the user.** Respect any user preference about how to ask. If you can't ask directly (e.g., you are a cp supervised sub-agent), escalate through your caller's channel. In cp, return `status: "escalating"` with the question in `next_user_question`, then stop until resumed. If there is no channel at all, record the question and your evidence in the phase summary, do NOT mark the phase complete, and stop. Silence is never approval.

## Scope check

If the design covers several independent subsystems, it should have been split during design. If it wasn't, propose separate plans, one per subsystem, each producing working, testable software on its own. Ask the user before splitting.

## PLAN.md frontmatter

```yaml
---
phase_num: "42"
phase_name: "slugify-titles"
tier: phase
status: pending
created: 2026-12-19
updated: 2026-12-19
base-commit: 9fceb02d0ae598e95dc970b74767f19372d61af8
expected_files:
  - lib/slugify.js
  - test/unit-slugify.js
  - package.json
must_haves:
  truths:
    - "slugify('Hello, World!') returns 'hello-world'"
  artifacts:
    - path: lib/slugify.js
      provides: "slugify(title)"
  key_links: []
---
```

- `phase_num` is a quoted string. `phase_name` is the phase slug. `tier` is `phase`.
- `status`: keep the value cp scaffolded. A new plan starts as `pending`.
- `base-commit`: the full 40-character SHA that `git rev-parse HEAD` prints when planning starts.
  - Never use the literal `HEAD`, a branch name, or a short SHA, because `HEAD` moves. `cp audit` flags missing or unknown base commits.
  - Keep a SHA that cp already stamped.
  - If you can't run git, use the SHA the prompt gives you. If it gives none, omit `base-commit` and say so in your summary; `cp reconcile --infer-shas --phase <N>` fills it in. Never write `HEAD` or guess.
- `expected_files`: every file outside `.planning/` that the plan creates or modifies, repo-relative, with forward slashes.
  - cp drops `.planning/` paths from the actual changes, so listing one always reports drift (audit `expected-vs-actual-drift`, a hard block under `--strict-expected`).
  - `[]` means no files are expected.
- `must_haves`: observable `truths`, `artifacts` (each a `path` and what it `provides`), and `key_links`, all checked after execution.

## Plan header

```markdown
# Plan 42: Slugify phase titles

> **For agentic workers:** execute task by task. Steps use checkbox (`- [ ]`) syntax. Skip commit steps in supervised runs, or when `cp.behavior.atomic_commits` is off and the prompt does not ask for commits.

**Goal:** Give phase directories stable, URL-safe names.

**Architecture:** A pure `slugify()` in `lib/slugify.js` with no dependencies, unit-tested and wired into `npm test`.

**Tech stack:** Node 18+, CommonJS, `assert`-based test scripts.

**Spec:** `.planning/phases/42-slugify-titles/DESIGN.md` (Decision, Testing Strategy).

---
```

## File structure

Before you define tasks, map every file you will create or modify to its one responsibility. This map locks in the decomposition.

| File | Change | Responsibility |
|---|---|---|
| `lib/slugify.js` | create | Pure title-to-slug conversion |
| `test/unit-slugify.js` | create | Unit tests for `slugify` |
| `package.json` | modify `scripts.test` | Run the new test in `npm test` |

- Give each file one clear responsibility and a well-defined interface. Prefer small, focused files: they are easier to hold in context and to edit reliably.
- Files that change together live together. Split by responsibility, not by technical layer.
- In an existing codebase, follow established patterns and don't restructure on your own. If a file you are modifying has grown unwieldy, a split in the plan is reasonable.
- This table, `expected_files`, and every task's **Files:** list must agree.

## Bite-sized tasks

Each step is one action that takes 2-5 minutes. Every behavior change follows the TDD cadence:

1. Write the failing test.
2. Run it and watch it fail for the expected reason.
3. Write the minimal code that makes it pass.
4. Run it and watch it pass.
5. Commit.

Write no production code before a failing test.

````markdown
### Task 1: slugify core

**Files:**
- Create: `lib/slugify.js`
- Create: `test/unit-slugify.js`

- [ ] **Step 1: Write the failing test and a compiling stub**

```js
// lib/slugify.js — stub, so the test fails on behavior rather than a missing module
'use strict';
function slugify() { throw new Error('not implemented'); }
module.exports = { slugify };
```

```js
// test/unit-slugify.js
const assert = require('assert');
const { slugify } = require('../lib/slugify');
assert.strictEqual(slugify('Hello, World!'), 'hello-world');
assert.strictEqual(slugify('  Multiple   spaces '), 'multiple-spaces');
console.log('unit-slugify: ok');
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `node test/unit-slugify.js`
Expected: exit 1 with `Error: not implemented`.

- [ ] **Step 3: Replace the stub with the minimal implementation**

```js
'use strict';
function slugify(title) {
  return String(title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
module.exports = { slugify };
```

- [ ] **Step 4: Run it and confirm it passes**

Run: `node test/unit-slugify.js`
Expected: `unit-slugify: ok`, exit 0.

- [ ] **Step 5: Commit (only when commits are enabled; skip in supervised runs)**

```bash
git add lib/slugify.js test/unit-slugify.js
git commit -m "cp(42-01): slugify core"
```

**Verify:** `node test/unit-slugify.js` exits 0.
````

- Every task ends with a `**Verify:**` line, the equivalent of `<verify>`: a command expected to pass, with its expected output.
- **Modify** lines name the exact location, either `path:123-145` or the function or key.
- Non-code tasks (config, docs, wiring) still show the exact content and a verify command, such as `node -e ...`, `grep`, or `npm test`, with its expected output.
- **Git policy.**
  - **Supervised runs:** neither you nor the executor runs state-changing git (add, commit, stash, reset, checkout/restore, revert, push). `cp checkpoint` commits the declared outputs, including this PLAN.md. Label commit steps "Commit (only when commits are enabled; skip in supervised runs)".
  - **Other runs:** one atomic commit per task when `.planning/config.json` sets `cp.behavior.atomic_commits` to true or the prompt says to commit. Commit this PLAN.md the same way.
  - **Commit message:** use the prompt's message, or else `cp(<NN>-<MM>): <task name>`. cp's tick hook and reconcile recognise only the `cp(NN-MM):` prefix.
  - **Always:** never push, and never discard work with `git checkout`, `reset`, or `stash`. To undo, edit the files.
- Some PLAN.md files use the XML task shape from cp's PLAN.md template: a `<tasks>` block of `<task>` elements, plus `<verification>` and `<success_criteria>` at the plan level. If the scaffold or the phase prompt uses that shape, keep it and map the content onto it:
  - files go in `<files>`
  - steps and code go in `<action>`
  - the command goes in `<verify>`
  - grep-checkable conditions go in `<acceptance_criteria>`

End the plan with two sections:

- `## Out of scope`: what the plan deliberately leaves out.
- `## Verify`: the equivalent of `<verification>`/`<success_criteria>`. List the full set of commands to run before declaring the plan complete: targeted tests, then the full suite or build. Include only commands expected to pass; leave out the intentional red (expected-to-fail) steps.

## No placeholders

Every step must contain the actual content the engineer needs. These are **plan failures**; never write them:

- "TBD", "TODO", "implement later", "fill in details"
- "Add appropriate error handling", "add validation", "handle edge cases"
- "Write tests for the above" without the test code
- "Similar to Task N". Repeat the code instead, because tasks get read out of order.
- Steps that say what to do without showing how. Every code step needs a code block.
- References to types, functions, or methods that no task defines
- `base-commit: HEAD`, or a command without its expected output

## Red flags

| Thought | Reality |
|---|---|
| "The engineer will figure out the edge cases" | They have zero context. Write the cases and the code. |
| "The tests are obvious" | Then they are quick to write. Show them. |
| "Same as Task 3" | Repeat the content. |
| "I'll start Task 1 to sanity-check the plan" | This phase writes the plan only. |
| "`HEAD` is fine for base-commit" | Paste the SHA that `git rev-parse HEAD` prints, or omit the field and say so. |

## Self-review

After writing the whole plan, check it against the design with fresh eyes. Run this checklist yourself:

1. **Spec coverage.** For each requirement in the design, point to the task that implements it. Add a task for any gap, and cut any task the design didn't ask for.
2. **Placeholder scan.** Search for every pattern in "No placeholders" and fix each one.
3. **Type and name consistency.** Signatures, property names, and paths in later tasks must match earlier tasks. `clearLayers()` in Task 3 but `clearFullLayers()` in Task 7 is a bug.
4. **File agreement.** The file map, `expected_files`, and the tasks' **Files:** lists match. `expected_files` has no `.planning/` paths. `base-commit` is 40 hex characters, or is omitted and the omission is noted.
5. **Decomposition and buildability.** Each task has clear boundaries, actionable steps, and a `**Verify:**` line with expected output. Could an engineer follow the plan without getting stuck?

Fix only what would make an implementer build the wrong thing or get stuck: a missing requirement, contradictory steps, placeholders, or vague tasks. Don't fix wording. Fix issues inline; no re-review loop is needed. If your harness can dispatch subagents, you may also give a fresh-context reviewer the plan, the design, and this checklist. Have it return **Approved** or **Issues Found**, listing each issue as `[Task N, Step M]: issue - why it matters`.

## Save and stop

Save the plan to the nominated path and report the path. Don't ask which execution approach to use, and don't start executing. The cp workflow decides what runs next. For a quick-task DESIGN.md, the confirmation gate above still applies.

**Summary.** In milestone runs, the stdin of `cp run mark-complete` overwrites the phase SUMMARY.md. Pipe the full summary (plan path, task count, base-commit, decisions, escalations) with the `invoked_skill:` line appended. If the PLAN.md has an `<output>` block, or the calling command writes the summary itself (e.g., `cp write-summary`), follow that and create no second summary. In supervised runs where SUMMARY.md isn't a declared output, return its content in your result, ending with the same `invoked_skill:` line so the supervisor can pipe it to `cp run mark-complete`.

## When you finish
Report what you did and its evidence in the phase summary. End your `cp run mark-complete` summary with the `invoked_skill:` line the wave instruction asked for (`cp:fallback/writing-plans` when you followed this fallback).
