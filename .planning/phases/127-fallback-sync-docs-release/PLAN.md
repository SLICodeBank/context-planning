---
plan_id: "127"
phase_num: "127"
phase_name: "fallback-sync-docs-release"
tier: phase
status: pending
created: 2026-12-19
updated: 2026-12-19
base-commit: eaf3bdec5f4284f70d409e53e8eeaa4b8482e6c9
expected_files:
  - scripts/sync-fallback-skills.js
  - test/unit-sync-fallback-skills.js
  - package.json
  - README.md
  - docs/writing-providers.md
  - docs/architecture.md
  - commands/cp/workflow-run.md
  - commands/cp/execute-phase.md
  - commands/cp/new-project.md
  - CHANGELOG.md
---

# Plan 127: Maintainer sync script, docs, CHANGELOG, and 1.11.0 release prep

> **For agentic workers:** execute task by task on branch `feat/v1.11-built-in-fallback-skills`, with one commit per task. Do not publish to npm, tag, or push without explicit user approval.

**Goal:** Ship the dev-only maintainer script for refreshing the bundled fallback skills, update every doc that described the old manual-provider fallback, and prepare the 1.11.0 release notes and version bump.

**Spec:** §5 (sync script) and §8 phase 5.

---

### Task 1: `scripts/sync-fallback-skills.js` + tests

**Files:**
- Create: `scripts/sync-fallback-skills.js`
- Create: `test/unit-sync-fallback-skills.js`
- Modify: `package.json` (`scripts.test`)

- [ ] **Step 1: Write the failing test.** `test/unit-sync-fallback-skills.js` runs the script as a child process and covers four cases:
  1. `--check` on the bundled catalog exits 0 and prints "catalog is valid".
  2. `--check --dir <broken>` exits 1, reports the upstream-leftover lint, and reports `THIRD_PARTY_NOTICES.md: missing`.
  3. `--diff --dir <cat> --source acme/upstream=<temp git repo>` builds a repo with two commits, where only `skills/a.md` changed after the pinned ref. It must report `changed alpha …a.md` and `unchanged beta …b.md`.
  4. `--diff` with no checkout reports `no-checkout`.
- [ ] **Step 2: Confirm it fails.** Run `node test/unit-sync-fallback-skills.js`. Expected: it fails because the script is missing.
- [ ] **Step 3: Implement the script.**
  - **`--check`:** `validateBundledCatalog({ builtinDir })`, plus notices coverage for every upstream repo. Exit 1 on errors.
  - **`--diff`:** for each `upstream_sources` entry, run `git -C <checkout> diff --stat <ref>..HEAD -- <path>` and print the upstream HEAD.
    - The superpowers plugin checkout under `~/.copilot/installed-plugins` is detected automatically.
    - No network access.
  - **Exports:** `parseArgs`, `check`, `diff`.
  - `scripts/` is outside `package.json` `files`, so the script is not shipped.
- [ ] **Step 4: Wire the test into `npm test`.** Append ` && node test/unit-sync-fallback-skills.js` to `scripts.test`.
- [ ] **Step 5: Verify.**
  - `node test/unit-sync-fallback-skills.js` passes 4/4.
  - `node scripts/sync-fallback-skills.js --diff` lists the superpowers sources as `unchanged`; it runs offline against the local plugin checkout.
- [ ] **Step 6: Commit.** `feat(scripts): add sync-fallback-skills maintainer check/diff script`.

### Task 2: Docs

**Files:**
- `README.md`
- `docs/writing-providers.md`
- `docs/architecture.md`
- `commands/cp/workflow-run.md`
- `commands/cp/execute-phase.md`
- `commands/cp/new-project.md`

- [ ] **README.md:**
  - New section "Built-in fallback skills". It covers:
    - what the skills are, and the 9 skills and their routing aliases;
    - when they trigger: provider missing, a skill missing from the provider's catalog, or `workflow_provider: manual`;
    - the harness-first wave format, with a sample block;
    - project overrides in `.planning/fallback-skills/<id>/SKILL.md`, including alias inheritance;
    - the `behavior.builtin_fallback_skills` and `behavior.inline_fallback_skills` switches;
    - attestation (`invoked_skill: cp:fallback/<id>`);
    - licensing (THIRD_PARTY_NOTICES.md);
    - maintainer refresh with `node scripts/sync-fallback-skills.js`.
  - Update the intro, line 50, line 275, the provider table at lines 476–479, and line 642, so the `manual` fallback is described as resolving to bundled fallback skills, with the inline prompts as the last resort.
- [ ] **docs/writing-providers.md:**
  - Rewrite "The `manual` provider" section. The old claim that it has no skills mappings is stale: it maps every role to `cp:manual/<key>`, and those placeholders resolve to bundled fallback skills.
  - Add "Fallback skills for custom providers". A routing key the provider doesn't map, or a skill missing from its catalog, falls back automatically. Authors can add project skills under `.planning/fallback-skills/`.
  - Add the `parallel` and `ui_design` roles to the roles table.
- [ ] **docs/architecture.md:** Update the "Always runnable" principle and the resolution example to mention `cp:fallback/<id>` and the catalog layer (`lib/fallback-skills.js`, `templates/fallback-skills/`).
- [ ] **commands/cp/workflow-run.md Step 3:** Fallback is now automatic. A phase whose skill is unavailable shows `fallback skill: cp:fallback/<id>`. Read the `fallback path` and follow it; don't ask the user to approve manual fallback. Ask only when neither a skill nor a fallback resolves (`skill: (none)` without a prompt).
- [ ] **commands/cp/execute-phase.md:54 and commands/cp/new-project.md:58:** When the provider is `manual` or unavailable, follow the bundled fallback skill (`cp:fallback/<id>`, path shown by the wave or by `cp doctor`). Don't improvise inline steps.
- [ ] **Verify:**
  - `node test/unit-command-help.js` and `node test/unit-installers.js` pass.
  - `rg -n "has no \`skills\` mappings" docs` finds nothing.
- [ ] **Commit:** `docs(v1.11): document built-in fallback skills`.

### Task 3: CHANGELOG, PROJECT key decisions, version 1.11.0

**Files:**
- `CHANGELOG.md`
- `package.json`
- `.planning/PROJECT.md`

- [ ] **CHANGELOG:** `## [1.11.0] - 2026-12-19 — Built-in Fallback Skills`.
  - **Added:**
    - the catalog and its 9 skills;
    - lookup by exact id or alias, and project overrides;
    - the harness-first wave format;
    - the two `behavior` switches;
    - the `parallel` and `ui_design` routing keys;
    - doctor fallback hints;
    - the sync script;
    - THIRD_PARTY_NOTICES.
  - **Changed:**
    - per-phase attestation audit;
    - run-state `requested_skill`;
    - the `resolvePhaseSkill` result fields.
  - **Fixed:**
    - execute-skill false positives in `skill-resolved-but-not-loaded`;
    - fan-out child attestations never persisting on Windows (`::` in file names);
    - `workflow_provider: manual` emitting non-loadable `invoke skill: cp:manual/*`.
  - **Tests:** list the new test files and counts.
- [ ] **PROJECT.md Key Decisions:** add 3 rows:
  - package-internal fallbacks;
  - the harness-first fallback format;
  - exact id/alias lookup.

  Also update the "Last updated" footer.
- [ ] **package.json:** version `1.11.0`.
- [ ] **Verify:** `npm test` exits 0, and `node bin/cp.js --version` prints `1.11.0`.
- [ ] **Commit:** `chore(release): 1.11.0`.

No `npm publish`, tag, or push. Those need explicit user approval.

## Must-haves

- `scripts/sync-fallback-skills.js --check` and `--diff` work offline and are tested.
- Every doc that described the manual fallback is updated, and nothing still claims the manual provider has no skills mappings.
- CHANGELOG [1.11.0] is written and `package.json` is at 1.11.0. Nothing is published.

## Verify

```
node test/unit-sync-fallback-skills.js
npm test
node bin/cp.js --version
```
