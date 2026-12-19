---
plan_id: "125"
phase_num: "125"
phase_name: "runtime-fallback-resolution"
tier: phase
status: pending
created: 2026-12-19
updated: 2026-12-19
base-commit: efb70efca224b309821f45fb87f707befcb64dcd
expected_files:
  - lib/runtime.js
  - lib/workflow-template-expand.js
  - templates/config.json
  - test/integration-fallback-skills-runtime.js
  - package.json
---

# Plan 125: Runtime availability rule, fallback triggers, and harness-first wave format

> **For agentic workers:** execute task by task on branch `feat/v1.11-built-in-fallback-skills`, with one commit per task. This is a multi-file integration task, so give it to the most capable implementer.

**Goal:** Wire the bundled fallback catalog into `lib/runtime.js`. Whenever an external skill is unavailable, the wave keeps `invoke skill: <requested>` (harness-first) and adds `fallback skill: cp:fallback/<id>` and `fallback path:`. Attestation accepts either name. With `cp.behavior.builtin_fallback_skills: false`, the wave is unchanged from v1.10.

**Architecture:**
- **Availability rule (spec §4.3).** A provider skill is available when its provider is detected and the skill is either in the provider's probe-able catalog, or the provider has no catalog to probe.
- **New result fields.** `resolvePhaseSkill` keeps its existing `name`/`source` contract (so the existing tests and verbose output stay stable) and adds `fallbackSkill`, `fallbackReason`, and `requestedSkill` when it attaches a fallback. A new source `fallback-skill` covers catalog misses and unknown literals that resolve to a fallback.
- **Wave layout.** `formatInstruction` resolves all phases first, then adds a legend line only when the wave contains a fallback.
- **Test isolation.** Detection is read through the `detect` and `provider` module objects, so tests can monkey-patch host state.

**Spec:** `docs/superpowers/specs/2026-12-19-v1.11-built-in-fallback-skills-design.md` §4.3–§4.5.

## Behavior table

`requestedSkill` is `null` for `cp:` placeholders and sigils.

| Path | v1.10 result | v1.11 addition |
|---|---|---|
| routing key, provider not detected | `name: cp:manual/<key>`, source `routing-key` | fallback via `[mapped, cp:manual/<key>, <key>]`; `requestedSkill` = mapped |
| routing key, provider detected, mapped skill missing from its catalog | invokes the missing skill | fallback via `[name, cp:manual/<key>, <key>]`; `requestedSkill` = name |
| routing key unmapped by the active provider but known to another provider (e.g. `ui_design` under manual) | falls through | source `routing-key` with fallback via `[cp:manual/<key>, <key>]`, `requestedSkill: null` (only on a hit) |
| pinned, no owning provider available, or a `cp:manual/*` literal | `invoke skill: <name>` | name/source unchanged; fallback via `[name]` |
| exact-missing or fuzzy-miss (`_chainFallback`) | manual-prompt → subagent-dispatch | try the catalog first → source `fallback-skill`; on a miss, the legacy chain |
| unknown literal, active provider not detected | pass-through + warning | try the catalog → source `fallback-skill`, `missSource: 'provider-missing'`; on a miss, pass-through |

---

### Task 1: Routing keys and config fallbacks

**Files:**
- Modify: `templates/config.json`
- Modify: `lib/workflow-template-expand.js`

- [ ] **Step 1: Add skill mappings in `templates/config.json`.**
  - `cp.providers.superpowers.skills`: add `"parallel": "dispatching-parallel-agents"`.
  - `cp.providers.manual.skills`: add `"parallel": "cp:manual/parallel"` and `"ui_design": "cp:manual/ui_design"`.
  - `cp.providers.echo-provider.skills`: add `"parallel": "echo"` and `"ui_design": "echo"`.
- [ ] **Step 2: Add config fallbacks.** In `lib/workflow-template-expand.js` `CONFIG_FALLBACKS`, add:
  ```js
    // v1.11: keys with a bundled fallback skill.
    'provider.parallel_skill': 'dispatching-parallel-agents',
    'provider.ui_design_skill': 'ui-design',
  ```
- [ ] **Step 3: Verify.**
  - Run `node -e "const c=require('./templates/config.json').cp.providers;if(c.superpowers.skills.parallel!=='dispatching-parallel-agents'||c.manual.skills.ui_design!=='cp:manual/ui_design')process.exit(1)"`. Expected: exit 0.
  - Run `node test/unit-workflow-toplevel-params.js` and `node test/unit-merge.js`. Expected: both pass.
- [ ] **Step 4: Commit.** Include `.planning/config.json` if cp auto-merged the new keys into it: `feat(fallback): add parallel and ui_design routing keys`.

**Verify:** `node test/unit-merge.js` exits 0.

### Task 2: Failing integration tests

**Files:** Create `test/integration-fallback-skills-runtime.js`.

- [ ] **Step 1: Write the test file.**
  - Simulate host plugin state by monkey-patching `detect.detectProviderAtAnyHarness`, `provider.listProviderSkills`, and `provider.skillExists`. A provider with `detect.always` stays detected.
  - Each project writes `.planning/config.json` with `cp.workflow_provider: superpowers` plus any `behavior` overrides; `loadConfig` merges the defaults.

  Resolution, provider not detected:
  - `plan` → `routing-key`, `cp:manual/plan`, fallback `writing-plans`, requested `writing-plans`.
  - Pinned `subagent-driven-development` → fallback with the same requested name.
  - `cp:manual/review` → fallback `code-review`, requested `null`.
  - `ui-design` → `fallback-skill`.
  - `nonsense-xyz` → `pass-through`, no fallback.
  - `ui_design` → fallback `ui-design`, requested `null`.

  Resolution, superpowers detected:
  - With the full catalog, `plan` has no fallback.
  - Without `writing-plans` in the catalog, `plan` falls back.
  - `ui-design` → `fallback-skill` with `missSource: exact-missing` and `missingFrom: superpowers`.
  - `(ui-design)` → `fallback-skill` with `missSource: fuzzy-miss` and requested `ui-design`.

  Switch off: no fallback, and the wave shows `invoke skill: cp:manual/plan` with no `fallback skill` or `cp:fallback` text.

  Wave format:
  - `invoke skill: writing-plans`, `fallback skill: cp:fallback/writing-plans`, `fallback path: <builtin>/writing-plans/SKILL.md`.
  - A `[resolution] fallback: … if your harness cannot load "writing-plans"` line.
  - The `'fallback skill: <id>'` legend line.
  - Both attestation lines (`invoked_skill: writing-plans` and `invoked_skill: cp:fallback/writing-plans`).
  - No `(source:` provenance in default mode.
  - A placeholder-only fallback has no phase `invoke skill:` line.

  Other modes:
  - **Inline mode:** `[fallback-skill id="writing-plans"] … [/fallback-skill]`, with the body included.
  - **Verbose mode:** `skill: cp:manual/plan (source: routing-key)` plus `fallback skill: cp:fallback/writing-plans (origin: builtin)`.
  - **Project override:** `fallback path:` points at `.planning/fallback-skills/writing-plans/SKILL.md`, with `(origin: project)`.

  Built-in workflows (`milestone`, `dev`, `quick`, `debug`, `docs`): with no provider detected, every phase that has a `skill` gets a fallback.

- [ ] **Step 2: Wire the file into `npm test`.** Append ` && node test/integration-fallback-skills-runtime.js` to `scripts.test`.
- [ ] **Step 3: Confirm it fails.** Run `node test/integration-fallback-skills-runtime.js`. Expected: the fallback assertions fail, since `fallbackSkill` is undefined.

**Verify:** the new file exits non-zero before Task 3.

### Task 3: Runtime resolution

**Files:** Modify `lib/runtime.js`.

- [ ] **Step 1: Add requires.** `const detect = require('./detect');` and `const fallbackSkills = require('./fallback-skills');`.
- [ ] **Step 2: Add helpers above `resolvePhaseSkill`:**

```js
// ---------- v1.11 built-in fallback skills ----------

/** True unless cp.behavior.builtin_fallback_skills is explicitly false. */
function _fallbackEnabled(cfg) {
  return provider.cpGet(cfg, 'behavior.builtin_fallback_skills', true) !== false;
}

/**
 * Spec §4.3: a provider skill is available when the provider is detected and
 * it either has no probe-able catalog or ships the named skill.
 */
function _skillAvailable(providerName, skillName, cfg, projectDir) {
  if (!detect.detectProviderAtAnyHarness(cfg, providerName).installed) return false;
  const catalog = provider.listProviderSkills(providerName, cfg, projectDir);
  return catalog.length === 0 || provider.skillExists(providerName, skillName, cfg, projectDir);
}

/** A name a harness could actually load — not a cp placeholder or a sigil. */
function _loadableName(name) {
  return typeof name === 'string' && name !== '' && !/^cp:/.test(name) && !/[()]/.test(name)
    ? name
    : null;
}

/** Return `result` with a matching fallback skill attached, if one exists. */
function _withFallback(result, names, requestedSkill, reason, projectDir) {
  const hit = fallbackSkills.resolveFallbackSkill(names, projectDir);
  if (!hit) return result;
  return Object.assign({}, result, {
    fallbackSkill: hit.entry,
    fallbackReason: reason,
    requestedSkill: _loadableName(requestedSkill),
  });
}
```

- [ ] **Step 3: Implement the behavior table in `resolvePhaseSkill` and `_chainFallback`.**
  - `_chainFallback(name, phaseRole, projectDir, missSource, ctx)` takes `ctx = { fallbackOn, activeName }`. It tries `_withFallback({ name, source: 'fallback-skill', missSource, role }, [name], name, reason)` first.
  - The pinned branch collects every owning provider before deciding.
  - The unknown-literal branch checks the catalog only when the active provider is not detected.
- [ ] **Step 4: Run and partly verify.** Run `node test/integration-fallback-skills-runtime.js`. Expected: the resolution tests pass; the wave-format tests still fail.
- [ ] **Step 5: Run the existing tests.** `node test/unit-resolve-phase-skill.js`, `node test/unit-runtime-resolution-chain.js`, `node test/integration-format-instruction-skills.js`. Expected: all pass.

### Task 4: Harness-first wave format

**Files:** Modify `lib/runtime.js#formatInstruction`.

- [ ] **Step 1: Resolve all phases up front.** Resolve every phase before the legend. If any phase has `fallbackSkill`, add these legend lines after the `'skill: (none)'` line:

```
  'fallback skill: <id>' → use it when the invoke skill is unavailable (or none is
                            listed): read 'fallback path' and follow that SKILL.md.
```

- [ ] **Step 2: Print the per-phase lines** for a phase with `fallbackSkill`.

  Default mode:
  - `invoke skill: <requestedSkill>`, only when `requestedSkill` is set.
  - `fallback skill: cp:fallback/<id>`.
  - `fallback path: <entry.path>`.
  - The resolution line: `[resolution] fallback: <reason>; if your harness cannot load "<requested>", read the fallback path and follow it`. Without a requested skill: `…; read the fallback path and follow it`.
  - The attestation:
    ```
    [attestation] End your mark-complete summary with one line naming the skill you
    followed — the loaded skill or the fallback:
        invoked_skill: <requested>          (only when requested is set)
        invoked_skill: cp:fallback/<id>
    ```

  Verbose mode: the legacy `skill: … (source: …)` line, then `fallback skill: cp:fallback/<id> (origin: <origin>)` and `fallback path: <path>`.
- [ ] **Step 3: Inline mode.** When `cp.behavior.inline_fallback_skills === true`, append `[fallback-skill id="<id>"]\n<body>\n[/fallback-skill]` to the prompt body.
- [ ] **Step 4: Run.** Run `node test/integration-fallback-skills-runtime.js`. Expected: all pass.
- [ ] **Step 5: Full suite.** Run `npm test`. Expected: exit 0.
- [ ] **Step 6: Commit** (Tasks 2–4 may land as one commit per task): `feat(runtime): resolve built-in fallback skills with harness-first wave format`.

## Must-haves

- With no provider detected, every skill phase in the built-in workflows resolves to a fallback.
- When the provider is detected, skills missing from its catalog fall back, and available skills are untouched.
- The harness-first wave block shows the requested skill and the fallback; attestation accepts either.
- With `builtin_fallback_skills: false`, the wave contains no fallback lines.
- Inline, verbose, and project-override modes work.
- `npm test` passes.

## Verify

```
node test/integration-fallback-skills-runtime.js
npm test
```
