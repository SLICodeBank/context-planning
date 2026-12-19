---
plan_id: "126"
phase_num: "126"
phase_name: "fallback-attestation-audit-doctor"
tier: phase
status: pending
created: 2026-12-19
updated: 2026-12-19
base-commit: e73d64906894992b1654688a99b5808506beca52
expected_files:
  - lib/runtime.js
  - lib/audit.js
  - bin/commands/doctor.js
  - test/integration-mark-complete-invoked-skill.js
  - test/integration-audit-skill-resolved-but-not-loaded.js
  - test/dryrun-doctor.js
---

# Plan 126: Attestation persistence, per-phase audit, and cp doctor fallback reporting

> **For agentic workers:** execute task by task on branch `feat/v1.11-built-in-fallback-skills`, with one commit per task and each step test-first.

**Goal:** Make fallback attestations auditable end to end. Specifically:
- `markPhaseComplete` records what the wave asked for.
- `cp audit` compares each phase against its own resolved or requested skill.
- `cp doctor` shows which fallback skill each role would use.

**Architecture:**
- **Run-state files** (`.planning/.run-state/<slug>/<phase>.json`) gain `requested_skill`, and store `resolved_skill: cp:fallback/<id>` when a fallback applies. File names are URI-encoded. Fan-out child ids such as `child-plan::x` contain `:`, which Windows forbids in filenames. Before this fix, those writes failed silently, so child-phase attestations were never recorded.
- **`checkSkillResolvedButNotLoaded`** checks records that carry `resolved_skill` per phase, whatever the execute-skill gate says. Legacy records keep today's behavior.
- **`cp doctor`** adds the `parallel` and `ui_design` roles, plus a `→ cp:fallback/<id>` hint (and `fallbackSkill` in `--json`).

**Spec:** §4.6, §4.7.

---

### Task 1: Encode run-state file names

**Files:** `lib/runtime.js`, `lib/audit.js`, `test/integration-mark-complete-invoked-skill.js`

- [ ] **Step 1: Failing test.** In a new section, call `runtime._writeInvokedSkillState(slug, 'child-plan::item-1', 'writing-plans', 'writing-plans', dir)`.
  - Assert that `.planning/.run-state/<slug>/child-plan%3A%3Aitem-1.json` exists and holds `invoked_skill: writing-plans`.
  - Assert that `audit.checkSkillResolvedButNotLoaded` reports mismatches with the decoded phase id `child-plan::item-1`. Use a mismatched record for this.
- [ ] **Step 2: Implement.**
  - Add `function _runStateFile(projectDir, slug, phaseId) { return path.join(projectDir, '.planning', '.run-state', slug, `${encodeURIComponent(phaseId)}.json`); }`. Use it in `_writeInvokedSkillState`.
  - Export `_writeInvokedSkillState` for tests.
  - In `lib/audit.js`, decode the phase id: `let phaseId = phaseFile.slice(0, -5); try { phaseId = decodeURIComponent(phaseId); } catch (_) {}`.
- [ ] **Step 3: Run tests.** `node test/integration-mark-complete-invoked-skill.js` and `node test/integration-audit-skill-resolved-but-not-loaded.js` pass.
- [ ] **Step 4: Commit.** `fix(attestation): encode run-state file names so fan-out child phases persist on Windows`.

### Task 2: Persist fallback resolution in run-state

**Files:** `lib/runtime.js`, `test/integration-mark-complete-invoked-skill.js`

- [ ] **Step 1: Failing tests.**
  - A phase with `skill: cp:manual/execute` (a placeholder, so it falls back on any host) must yield run-state `resolved_skill: cp:fallback/subagent-driven-development`, with no `requested_skill`.
  - A phase with `skill: ui-design` under `workflow_provider: no-such-provider` must yield `resolved_skill: cp:fallback/ui-design` and `requested_skill: ui-design`.
- [ ] **Step 2: Implement.** In `markPhaseComplete`:
  - `resolved = phaseSkillResult.fallbackSkill ? 'cp:fallback/' + id : (existing)`
  - `requested = phaseSkillResult.fallbackSkill ? phaseSkillResult.requestedSkill : null`

  `_writeInvokedSkillState(..., requested)` sets `requested_skill` when it is non-null and deletes a stale one otherwise.
- [ ] **Step 3: Run the tests; they pass.** **Step 4: Commit** `feat(attestation): record fallback and requested skills in run-state`.

### Task 3: Per-phase audit check

**Files:** `lib/audit.js`, `test/integration-audit-skill-resolved-but-not-loaded.js`

- [ ] **Step 1: Failing fixtures** (records written directly):
  1. `resolved_skill: cp:fallback/ui-design`, invoked `cp:fallback/ui-design`, with a non-reviewer-bearing execute skill: no finding.
  2. `resolved_skill: cp:fallback/writing-plans`, `requested_skill: writing-plans`, invoked `writing-plans`: no finding.
  3. resolved `brainstorming`, invoked `brainstorming`, with a reviewer-bearing execute skill: no finding. This is today's false positive.
  4. resolved `writing-plans`, invoked `brainstorming`: one MEDIUM mismatch naming the accepted skills.
  5. resolved `cp:fallback/code-review`, invoked `(inline-fallback)`: LOW.
  6. resolved `writing-plans`, invoked `<unrecorded>`: MEDIUM.

  Existing fixtures 1–7 must keep their results.
- [ ] **Step 2: Implement** in `checkSkillResolvedButNotLoaded`:
  - Resolve the execute skill as today, but don't return early. Compute `legacyGate = isReviewerBearingSkill(executeSkill)`.
  - For each record, read `requested_skill`, then branch:
    - **`resolved_skill` is `(absent)`:** skip.
    - **Record has any other `resolved_skill`:** check it per phase. The accepted names are `[resolved_skill, requested_skill]`, normalized.
      - `<unrecorded>` → MEDIUM.
      - `(inline-fallback)` → LOW. If resolved is `cp:fallback/*`, the message names the bundled skill.
      - Not in accepted → MEDIUM mismatch.
    - **Otherwise (legacy record):** skip unless `legacyGate`, then use the existing execute-skill comparison.
- [ ] **Step 3: Run tests.** `node test/integration-audit-skill-resolved-but-not-loaded.js` and `node test/unit-audit.js` pass.
- [ ] **Step 4: Commit.** `fix(audit): check skill attestations per phase against resolved/requested skills`.

### Task 4: cp doctor fallback reporting

**Files:** `bin/commands/doctor.js`, `test/dryrun-doctor.js`

- [ ] **Step 1: Failing test.** Add a fixture with `cp.workflow_provider: no-such-provider`.
  - `doctor --json`: `roles.plan.fallbackSkill === 'cp:fallback/writing-plans'`, `roles.ui_design.fallbackSkill === 'cp:fallback/ui-design'`, and `roles.parallel` is present.
  - Human output contains `→ cp:fallback/writing-plans`.
  - `--quiet` contains `ui_design`.
- [ ] **Step 2: Implement.**
  - Add one `ROLES` const with the `parallel` and `ui_design` roles.
  - Add `fallbackFor(role, rr, cfg, root, entries)`. It returns null when `behavior.builtin_fallback_skills === false`, or when the resolved skill is available. Unavailable means:
    - `rr.fallback` or `!rr.installed`;
    - no skill, or a `cp:` skill;
    - a probe-able catalog that lacks the skill.

    For an unavailable skill, it calls `resolveFallbackSkill([skill, 'cp:manual/'+role, role], root, { entries })` and returns `cp:fallback/<id>`.
  - Load the catalog once per run.
  - Output: `--json` adds `fallbackSkill` (string or null). Human and `--quiet` lines append ` → cp:fallback/<id>`.
- [ ] **Step 3: Run tests.** `node test/dryrun-doctor.js` passes.
- [ ] **Step 4: Commit.** `feat(doctor): show built-in fallback skills per role`.

### Task 5: Full suite

- [ ] Run `npm test`. Expected: exit 0.

## Must-haves

- Fan-out child attestations persist on Windows, and the audit reports them by their real phase ids.
- Run-state records `cp:fallback/<id>` and `requested_skill`.
- The audit accepts either name per phase, never flags a phase against the execute skill when the record carries `resolved_skill`, and leaves legacy records unchanged.
- `cp doctor` shows the fallback per role in all three output modes.

## Verify

```
node test/integration-mark-complete-invoked-skill.js
node test/integration-audit-skill-resolved-but-not-loaded.js
node test/dryrun-doctor.js
npm test
```
