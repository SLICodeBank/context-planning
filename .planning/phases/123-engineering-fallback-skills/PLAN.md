---
plan_id: "123"
phase_num: "123"
phase_name: "engineering-fallback-skills"
tier: phase
status: pending
created: 2026-12-19
updated: 2026-12-19
base-commit: f16b7be8d55bb77392762845d7a93e739342ac4b
expected_files:
  - lib/fallback-skills.js
  - test/unit-fallback-skills.js
  - templates/fallback-skills/THIRD_PARTY_NOTICES.md
  - templates/fallback-skills/brainstorming/SKILL.md
  - templates/fallback-skills/writing-plans/SKILL.md
  - templates/fallback-skills/subagent-driven-development/SKILL.md
  - templates/fallback-skills/test-driven-development/SKILL.md
  - templates/fallback-skills/code-review/SKILL.md
  - templates/fallback-skills/systematic-debugging/SKILL.md
  - templates/fallback-skills/verification-before-completion/SKILL.md
  - templates/fallback-skills/dispatching-parallel-agents/SKILL.md
---

# Plan 123: Eight cp-adapted engineering fallback skills + THIRD_PARTY_NOTICES

> **For agentic workers:** execute task by task (cp `execute` role) on branch
> `feat/v1.11-built-in-fallback-skills`, with one commit per task. The skill-authoring
> tasks (2–9) touch disjoint files, so they may be drafted in parallel. Drafting
> subagents never run git; the controller reviews each skill and commits it as its
> own task.

**Goal:** Ship eight bundled fallback skills under `templates/fallback-skills/`, adapted from `obra/superpowers`, plus the license notices and catalog checks that keep them valid.

**Architecture:**
- **One file per skill.** Each skill is a single self-contained `SKILL.md`, with no sibling files: the runtime only points agents at `SKILL.md`, and inline mode embeds only that body. Essential content from upstream supporting files (reviewer prompts, anti-pattern notes) is condensed into the body.
- **Frontmatter.** Follows spec §3.2 exactly.
- **Bodies.** Follow the spec §3.3 authoring rules.
- **Validation.** `lib/fallback-skills.js#validateFallbackSkill` gains a lint for leftover upstream-only references. `npm test` asserts the catalog is valid and complete.

**Tech stack:** Markdown + YAML frontmatter; Node test scripts.

**Spec:** `docs/superpowers/specs/2026-12-19-v1.11-built-in-fallback-skills-design.md` §3.1–§3.4, §5.

**Upstream source:**
- Local checkout: `C:\Users\sli\.copilot\installed-plugins\superpowers-marketplace\superpowers`, at commit `f2cbfbefebbfef77321e4c9abc9e949826bea9d7` (v5.1.0), MIT, Copyright (c) 2025 Jesse Vincent.
- Read `skills/<name>/` there for the source text.

## Authoring rules (apply to every skill in Tasks 2–9)

1. **Adapt, don't paste.** Keep the upstream methodology: iron laws, checklists, red-flag tables, rationalization tables, and process steps. Rewrite the wording for cp. Keep each body roughly 4–10 KB.
2. **End at the phase boundary.** Never tell the agent to invoke, chain to, or "use next" another skill. Never mention `superpowers:` skill names, `using-git-worktrees`, or `finishing-a-development-branch`. The cp workflow decides what runs next. When a skill needs a sub-discipline (for example TDD inside execution), summarize that discipline inline in two to four lines.
3. **Write where the phase says.** Write outputs to the paths the calling cp phase nominates (its prompt or `outputs:`). Only when none is named, use the cp defaults:
   - milestone design: `.planning/milestones/<slug>/DESIGN.md` + `.planning/MILESTONE-CONTEXT.md`
   - phase plan: `.planning/phases/<NN-slug>/PLAN.md`
   - phase summary: `.planning/phases/<NN-slug>/SUMMARY.md`
   - review log: `.planning/phases/<NN-slug>/REVIEW-LOG.md`
4. **Follow the calling command's git policy.** In a supervised run, never run git; `cp checkpoint` owns commits. Otherwise, make one atomic commit per task when `.planning/config.json` has `cp.behavior.atomic_commits: true`, or as the phase prompt directs. Never require git worktrees. Never push.
5. **Stay harness-neutral.** Don't name harness-specific tools such as `TodoWrite`, `Task tool`, or `AskUserQuestion`. Write "if your harness can dispatch subagents…" and "track the tasks in whatever checklist your harness offers".
6. **Use cp templates.** Plans follow `templates/PLAN.md` and existing phase plans (frontmatter `base-commit`, `expected_files`). Summaries follow `templates/SUMMARY.md`. Review entries follow `templates/REVIEW-LOG.md`, with headings of the form `## YYYY-MM-DD HH:MM — Plan NN-MM Task N — <reviewer-role>` appended below `<!-- REVIEW-LOG-ENTRIES-BELOW -->`.
7. **Close with an attestation reminder.** End every body with this section:
   ```
   ## When you finish
   Report what you did and its evidence in the phase summary. End your `cp run mark-complete` summary with the `invoked_skill:` line the wave instruction asked for (`cp:fallback/<id>` when you followed this fallback).
   ```
8. **Add no new upstream-only references.** The Task 1 lint rejects `superpowers:`, `docs/superpowers/`, `using-git-worktrees`, `git worktree add`, `finishing-a-development-branch`, `TodoWrite`, `.impeccable/`, and `npx impeccable`.

Frontmatter for every skill uses this shape, with values from each task:

```yaml
---
name: <id>
description: "<one sentence>"
aliases: [<from task>]
last_synced: "2026-12-19"
upstream_sources:
  - repo: obra/superpowers
    path: <path>
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
  # one entry per upstream file
---
```

---

### Task 1: Upstream-leftover lint + THIRD_PARTY_NOTICES.md

**Files:**
- Modify: `lib/fallback-skills.js`
- Modify: `test/unit-fallback-skills.js` (insert before `// ---- summary ----`)
- Create: `templates/fallback-skills/THIRD_PARTY_NOTICES.md`

- [ ] **Step 1: Failing test**

```js
ok('bundled body must not contain upstream-only references', () => {
  const f = fixture();
  writeSkill(f.builtinDir, 'leftover', validFm('leftover', ['leftover-alias']),
    '# Leftover\n\nNext, use superpowers:writing-plans and track it in TodoWrite.\n');
  const errors = fb.validateFallbackSkill(entryOf(f, 'leftover'), { bundled: true }).join('\n');
  assert.ok(/upstream skill reference/.test(errors), errors);
  assert.ok(/harness-specific tool name/.test(errors), errors);
});
```

- [ ] **Step 2: Confirm it fails.** Run: `node test/unit-fallback-skills.js`. Expected: 1 failed.

- [ ] **Step 3: Implement.** Add the following in `lib/fallback-skills.js`, after `SKILL_FILE`:

```js
// Upstream-only references that must not survive adaptation into a bundled
// skill (spec §3.3, §5).
const UPSTREAM_LEFTOVERS = [
  { re: /\bsuperpowers:/i, why: 'upstream skill reference (superpowers:...)' },
  { re: /docs\/superpowers\//i, why: 'upstream docs path' },
  { re: /using-git-worktrees|git worktree add/i, why: 'git worktree instruction' },
  { re: /finishing-a-development-branch/i, why: 'upstream branch-finishing chain' },
  { re: /\bTodoWrite\b/, why: 'harness-specific tool name' },
  { re: /\.impeccable\/|npx impeccable/i, why: 'external binary reference' },
];
```

and inside `validateFallbackSkill`, after the `sources.forEach(...)` block (bundled branch only):

```js
  for (const { re, why } of UPSTREAM_LEFTOVERS) {
    if (re.test(entry.body || '')) errors.push(`${where}: body contains ${why} (${re})`);
  }
```

- [ ] **Step 4: Create `templates/fallback-skills/THIRD_PARTY_NOTICES.md`:**
  - A title and intro: the bundled fallback skills are adapted from third-party work, used under the original licenses, and were modified for context-planning.
  - Section `## obra/superpowers`:
    - Source URL `https://github.com/obra/superpowers`, commit `f2cbfbefebbfef77321e4c9abc9e949826bea9d7` (v5.1.0).
    - The list of derived skills: brainstorming, writing-plans, subagent-driven-development, test-driven-development, code-review, systematic-debugging, verification-before-completion, dispatching-parallel-agents.
    - The statement "Modified: rewritten for cp's `.planning/` workflow; upstream skill chaining, worktree, and harness-specific instructions removed."
    - The full MIT license text from the checkout's `LICENSE`, verbatim, including `Copyright (c) 2025 Jesse Vincent`.

- [ ] **Step 5: Verify.** Run `node test/unit-fallback-skills.js`. Expected: `26 passed, 0 failed`.

- [ ] **Step 6: Commit.**
  `git add lib/fallback-skills.js test/unit-fallback-skills.js templates/fallback-skills/THIRD_PARTY_NOTICES.md`
  `git commit -m "feat(fallback-skills): lint upstream leftovers; add third-party notices"`

---

### Tasks 2–9: Author one skill each

For each task:
1. Read the listed upstream files.
2. Write `templates/fallback-skills/<id>/SKILL.md` with the given frontmatter, applying the authoring rules and the per-skill content requirements below.
3. Verify the skill: `node -e "const e=require('./lib/fallback-skills').validateBundledCatalog(); if(e.length){console.error(e.join('\n'));process.exit(1)}"` exits 0. Then confirm the body contains none of `superpowers:`, `TodoWrite`, `using-git-worktrees`, `git worktree add` (the same patterns as the Task 1 lint).
4. Commit: `git add templates/fallback-skills/<id>/SKILL.md` and `git commit -m "feat(fallback-skills): add <id> fallback skill"`.

#### Task 2: `brainstorming`
- **aliases:** `[brainstorm, "cp:manual/brainstorm"]`
- **description:** "Turn an idea into an approved design through one-question-at-a-time dialogue, 2-3 options, and section-by-section approval; writes the design to the files the calling cp phase names."
- **upstream:** `skills/brainstorming/SKILL.md`, `skills/brainstorming/spec-document-reviewer-prompt.md`
- **Must cover:**
  - The hard gate: no implementation before an approved design.
  - The "too simple to need a design" anti-pattern.
  - The ordered checklist: explore context (PROJECT.md, `.planning/codebase/*.md`, recent commits) → clarifying questions one at a time (multiple choice preferred) → 2–3 approaches with a recommendation → design in sections, each approved → write the design → self-review (placeholders, contradictions, scope, ambiguity) → ask the user to review.
  - Scope decomposition for multi-subsystem requests.
  - Design-for-isolation guidance.
  - Where to write: the paths from rule 3; for a milestone, both DESIGN.md (decision record) and MILESTONE-CONTEXT.md (locked-decisions table).
  - Ends at the boundary; drops the visual companion.

#### Task 3: `writing-plans`
- **aliases:** `[plan, quick_design, "cp:manual/plan"]`
- **description:** "Write a cp PLAN.md: file map plus bite-sized TDD tasks with exact code, commands, and expected output, for an engineer with no context."
- **upstream:** `skills/writing-plans/SKILL.md`, `skills/writing-plans/plan-document-reviewer-prompt.md`
- **Must cover:**
  - The scope check.
  - cp PLAN.md frontmatter: `phase_num`, `phase_name`, `tier: phase`, `status`, `base-commit`, and `expected_files`. `base-commit` is the full SHA from `git rev-parse HEAD`, never `HEAD`.
  - The header block (goal, architecture, tech stack, spec link) and the file-structure map.
  - Task structure with checkbox steps and the TDD step cadence.
  - The no-placeholders list.
  - Self-review: spec coverage, placeholder scan, type consistency.
  - Saves to the nominated path, then stops. No execution-choice question.

#### Task 4: `subagent-driven-development`
- **aliases:** `[execute, execute_simple, executing-plans, "cp:manual/execute", "cp:manual/execute_simple"]`
- **description:** "Execute a cp PLAN.md task by task — fresh subagent per task with spec and quality review when the harness supports subagents, sequential self-reviewed execution otherwise — then verify and write SUMMARY.md."
- **upstream:** `skills/subagent-driven-development/SKILL.md`, `…/implementer-prompt.md`, `…/spec-reviewer-prompt.md`, `…/code-quality-reviewer-prompt.md`, `skills/executing-plans/SKILL.md`
- **Must cover:**
  - Read the plan once and extract every task with its full text.
  - **Mode A (subagents available):**
    - A fresh implementer per task, given condensed prompt templates for implementer, spec reviewer, and quality reviewer.
    - Implementer statuses: DONE, DONE_WITH_CONCERNS, NEEDS_CONTEXT, BLOCKED.
    - Spec review before quality review, with re-review loops.
    - Never run parallel implementers on overlapping files.
  - **Mode B (no subagents):** execute tasks sequentially with a self-review checkpoint after each.
  - Stop on a blocker instead of guessing.
  - Git policy per rule 4. Record review rounds in REVIEW-LOG.md.
  - After the last task: a final whole-change review, the full test command, SUMMARY.md per template, and ROADMAP/STATE updates only when the calling phase asks.
  - Red flags.

#### Task 5: `test-driven-development`
- **aliases:** `[tdd, test, "cp:manual/tdd"]`
- **description:** "Red-green-refactor discipline: write a failing test, watch it fail for the right reason, write the minimal code to pass, refactor with tests green."
- **upstream:** `skills/test-driven-development/SKILL.md`, `skills/test-driven-development/testing-anti-patterns.md`
- **Must cover:**
  - The iron law (no production code without a failing test first; delete code written before its test).
  - RED → verify RED → GREEN → verify GREEN → REFACTOR, each with what "verify" means.
  - Good-test qualities.
  - The rationalizations table and red flags.
  - A condensed testing anti-patterns section: asserting on mocks, test-only methods in production code, mocking without understanding, incomplete mocks.
  - Use the project's test command: `cp.behavior.test_command` or the package scripts.

#### Task 6: `code-review`
- **aliases:** `[review, requesting-code-review, receiving-code-review, receive_review, "cp:manual/review", "cp:manual/receive_review"]`
- **description:** "Request and receive code review: review a diff against its plan with severity-ranked file:line findings, then evaluate feedback technically before changing code; records rounds in REVIEW-LOG.md."
- **upstream:** `skills/requesting-code-review/SKILL.md`, `skills/requesting-code-review/code-reviewer.md`, `skills/receiving-code-review/SKILL.md`
- **Must cover:**
  - **Part A, requesting a review:**
    - Base SHA from PLAN.md `base-commit` (or the milestone base); head SHA from HEAD.
    - A reviewer checklist: plan/must_haves compliance, correctness, tests, error handling, security, maintainability.
    - Critical/Important/Minor findings with `file:line`, and a verdict.
    - A self-contained reviewer prompt when subagents exist; otherwise review inline with a fresh read of the diff.
  - **Part B, receiving a review:**
    - Read → understand → verify against the code → evaluate → respond → implement one item at a time, testing each.
    - No performative agreement; push back with technical evidence; YAGNI checks; clarify unclear items before acting.
  - Record each round in REVIEW-LOG.md per rule 6.

#### Task 7: `systematic-debugging`
- **aliases:** `[debug, "cp:manual/debug"]`
- **description:** "Find the root cause before fixing: reproduce, compare against working code, test one hypothesis at a time, then fix with a regression test."
- **upstream:** `skills/systematic-debugging/SKILL.md`, `…/root-cause-tracing.md`, `…/defense-in-depth.md`, `…/condition-based-waiting.md`
- **Must cover:**
  - The iron law (no fixes without root-cause investigation).
  - The four phases: root-cause investigation, pattern analysis, hypothesis and testing, implementation with a failing regression test first.
  - The "3+ failed fixes → question the architecture and stop to discuss" rule.
  - The red-flags and rationalizations tables.
  - Condensed technique sections: backward root-cause tracing, defense-in-depth validation, condition-based waiting instead of sleeps.
  - Record the root cause and evidence in the phase summary.

#### Task 8: `verification-before-completion`
- **aliases:** `[verify, "cp:manual/verify"]`
- **description:** "Evidence before claims: run the proving command fresh and read its output before saying work is done, fixed, or passing."
- **upstream:** `skills/verification-before-completion/SKILL.md`
- **Must cover:**
  - The iron law.
  - The gate function: identify the command, run it fresh, read the full output and exit code, then claim.
  - The table of claims and the evidence each requires.
  - Red flags and the rationalization table.
  - The cp specifics: run every `<verify>` command in PLAN.md; check that a `cp run mark-complete` summary reflects real output; a delegated agent's success report is not evidence.

#### Task 9: `dispatching-parallel-agents`
- **aliases:** `[parallel, "cp:manual/parallel"]`
- **description:** "Split independent problems into focused subagent tasks with disjoint scopes, run them concurrently, then review and integrate the results."
- **upstream:** `skills/dispatching-parallel-agents/SKILL.md`
- **Must cover:**
  - When to use it and when not to.
  - The four-step pattern: identify independent domains → write focused, self-contained tasks with disjoint write scopes → dispatch concurrently → review the results, check for conflicts, then run the full verification.
  - Prompt structure, common mistakes, and an example.
  - The cp specifics: waves with `[parallel]` phases map to this pattern. In supervised runs, subagents don't run git. If the harness has no subagents, run the domains sequentially.

---

### Task 10: Bundled catalog completeness test + full suite

**Files:**
- Modify: `test/unit-fallback-skills.js` (insert before `// ---- summary ----`)

- [ ] **Step 1: Add the tests.**

```js
console.log('bundled catalog');

const BUNDLED_ALIASES = {
  'brainstorming': ['brainstorm', 'cp:manual/brainstorm'],
  'writing-plans': ['plan', 'quick_design', 'cp:manual/plan'],
  'subagent-driven-development': ['execute', 'execute_simple', 'executing-plans', 'cp:manual/execute', 'cp:manual/execute_simple'],
  'test-driven-development': ['tdd', 'test', 'cp:manual/tdd'],
  'code-review': ['review', 'requesting-code-review', 'receiving-code-review', 'receive_review', 'cp:manual/review', 'cp:manual/receive_review'],
  'systematic-debugging': ['debug', 'cp:manual/debug'],
  'verification-before-completion': ['verify', 'cp:manual/verify'],
  'dispatching-parallel-agents': ['parallel', 'cp:manual/parallel'],
};

ok('bundled catalog is valid', () => {
  assert.deepStrictEqual(fb.validateBundledCatalog(), []);
});

ok('bundled catalog ships every expected skill with its routing aliases', () => {
  const byId = new Map(fb.listFallbackSkills(null).map((e) => [e.id, e]));
  for (const [id, aliases] of Object.entries(BUNDLED_ALIASES)) {
    const entry = byId.get(id);
    assert.ok(entry, `missing bundled skill ${id}`);
    for (const a of aliases) assert.ok(entry.aliases.includes(a), `${id} missing alias ${a}`);
  }
});

ok('THIRD_PARTY_NOTICES covers every upstream repo', () => {
  const notices = fs.readFileSync(path.join(fb.builtinSkillsDir(), 'THIRD_PARTY_NOTICES.md'), 'utf8');
  const repos = new Set();
  for (const e of fb.listFallbackSkills(null)) for (const s of e.upstreamSources) repos.add(s.repo);
  assert.ok(repos.size > 0, 'no upstream repos recorded');
  for (const repo of repos) assert.ok(notices.includes(repo), `notices missing ${repo}`);
});
```

- [ ] **Step 2: Verify.** Run `node test/unit-fallback-skills.js`. Expected: `29 passed, 0 failed`.
- [ ] **Step 3: Check the package contents.** Run `npm pack --dry-run 2>&1 | rg fallback-skills`. Expected: all 8 `SKILL.md` files and `THIRD_PARTY_NOTICES.md` are listed.
- [ ] **Step 4: Commit.**
  `git add test/unit-fallback-skills.js`
  `git commit -m "test(fallback-skills): assert bundled catalog is valid and complete"`

## Must-haves

- 8 bundled skills, each one valid `SKILL.md`, carrying the exact routing aliases above.
- `validateBundledCatalog()` returns `[]`.
- `THIRD_PARTY_NOTICES.md` includes the full superpowers MIT text with its copyright line and a modification notice.
- No body contains upstream-only references, skill chaining, worktree instructions, or harness-specific tool names.
- `node test/unit-fallback-skills.js` passes (29 tests).

## Out of scope

- `ui-design` (phase 124).
- Runtime wiring (phase 125).
- Audit and doctor changes (phase 126).
- Sync script and docs (phase 127).

## Verify

```
node test/unit-fallback-skills.js
npm pack --dry-run
```
