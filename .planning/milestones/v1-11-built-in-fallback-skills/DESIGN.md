---
milestone_slug: "v1-11-built-in-fallback-skills"
milestone: "v1.11 Built-in Fallback Skills"
status: accepted
created: 2026-12-19
updated: 2026-12-19
deciders: [sli]
supersedes: []
superseded_by: null
---

# Design: v1.11 Built-in Fallback Skills

## Status

Accepted on 2026-12-19, and revised the same day after a code-grounded review.

- Full spec: `docs/superpowers/specs/2026-12-19-v1.11-built-in-fallback-skills-design.md`
- Review log: §9 of the spec

## Context

cp depends on an external workflow provider (default: `superpowers`) for rich procedural guidance. When that provider is absent, or lacks a requested skill such as UI design, waves degrade in two ways:

- **Non-loadable invoke directives.** The wave emits `invoke skill: cp:manual/<key>`, which is not a loadable skill. It can also emit a pinned name such as `writing-plans` that the harness cannot load.
- **Thin chain fallbacks.** The v1.10 chain falls back to three-sentence `manual.prompts` or a bare subagent-dispatch directive.

Constraints from `PROJECT.md`:

- GSD round-trip compatibility.
- No network at runtime.
- No runtime dependency beyond `yaml`.

User decisions from the brainstorm:

- Fallbacks are package-internal, with no harness clutter.
- Content is adapted to cp, with upstream attribution.
- Updates use provenance metadata, a maintainer script, and `.planning/fallback-skills/` overrides.

## Decision

Ship a **built-in fallback skill catalog**:

- **Bundled:** `templates/fallback-skills/<id>/SKILL.md`.
- **Project overrides:** `.planning/fallback-skills/<id>/SKILL.md`.
- **Resolver:** `lib/fallback-skills.js`, a pure filesystem resolver with exact id/alias lookup only.

How resolution and attestation work:

- **External skills still win whenever they are available.** "Available" means the owning provider is detected and the skill exists in its probe-able catalog.
- **Otherwise the wave keeps `invoke skill: <requested>` and adds a fallback.** It adds `fallback skill: cp:fallback/<id>` and `fallback path: <SKILL.md>`, so the harness uses the real skill if it can load it and the bundled guide otherwise.
- **Attestation accepts either name.** The audit compares each phase against its own `resolved_skill` / `requested_skill`.
- **Opt-out:** `cp.behavior.builtin_fallback_skills: false` restores v1.10 behavior exactly.

## Consequences

### Positive
- Workflows keep their full guidance when superpowers is not installed.
- Catalog gaps are filled even when superpowers is installed (for example `ui-design`).
- No duplicate skills in harness directories.
- Harness-first wave format: cp's heuristic detection never hides a skill the harness can actually load.
- Fixes the existing audit false positives: every phase was compared against the global execute skill.
- Updates are traceable through commit-SHA provenance, the `--diff` maintainer script, and per-project overrides.

### Negative
- Adds about 10 markdown files (9 skills plus `THIRD_PARTY_NOTICES.md`) to the npm tarball.
- Wave blocks contain machine-specific absolute paths for bundled skills.
- Harnesses that cannot read paths outside the workspace need `behavior.inline_fallback_skills: true`.
- Maintainers must periodically re-sync the adapted content.

### Neutral
- Built-in workflows (`milestone`, `dev`, `quick`, `debug`) need no changes.
- Legacy `manual.prompts` → `subagent-dispatch` remains the tier below the catalog. It still covers `finish`/`worktree` and unknown skills.

---

## Architecture

```
resolvePhaseSkill(phase.skill)
  ├─ external skill available? (provider detected AND skill in probe-able catalog)
  │    └─ yes → v1.10 behavior, unchanged
  └─ no, and behavior.builtin_fallback_skills !== false
       └─ resolveFallbackSkill([requested name, cp:manual/<key>, <key>])
            ├─ .planning/fallback-skills/*  (project)  ┐ exact id → exact alias
            └─ templates/fallback-skills/*  (builtin)  ┘ project beats builtin
            ├─ hit  → wave: invoke skill: <requested> (when real)
            │               fallback skill: cp:fallback/<id>
            │               fallback path: <SKILL.md>  (or inline body when configured)
            │         attestation: <requested> | cp:fallback/<id>
            └─ miss → v1.10 chain (manual-prompt → subagent-dispatch → pass-through)
```

## Components

| Component | Purpose | Interface | Depends on |
|---|---|---|---|
| `templates/fallback-skills/<id>/SKILL.md` (9) | cp-adapted playbooks (spec §3.4) | Markdown + frontmatter (`name`, `description`, `aliases`, `last_synced`, `upstream_sources[{repo,path,ref,license}]`) | none |
| `templates/fallback-skills/THIRD_PARTY_NOTICES.md` | MIT and Apache-2.0 license texts, copyright lines, modification notice | Markdown | none |
| `lib/fallback-skills.js` | Discover, merge overrides, validate, and resolve | `listFallbackSkills`, `resolveFallbackSkill`, `readFallbackSkillBody`, `validateFallbackSkill` | `fs`, `path`, `lib/paths`, `lib/frontmatter` |
| `lib/runtime.js` | Availability rule, fallback triggers, wave format, attestation persistence | `resolvePhaseSkill`, `formatInstruction`, `markPhaseComplete` | `lib/fallback-skills`, `lib/provider`, `lib/detect` |
| `lib/audit.js` | Per-phase attestation check (accepts `resolved_skill` or `requested_skill`); legacy records unchanged | `checkSkillResolvedButNotLoaded` | run-state JSON |
| `templates/config.json`, `lib/workflow-template-expand.js` | `parallel`/`ui_design` routing keys, `behavior.builtin_fallback_skills`, `behavior.inline_fallback_skills`, `CONFIG_FALLBACKS` entries | config schema v2 | none |
| `bin/commands/doctor.js` | Show `→ cp:fallback/<id>` per role; `--json` `fallbackSkill` | `cp doctor` | `lib/provider`, `lib/fallback-skills` |
| `scripts/sync-fallback-skills.js` (dev-only, not shipped) | `--check` validation and lint; `--diff` against local upstream checkouts by recorded `ref` | CLI | `lib/fallback-skills`, `git` |

## Data Flow

1. The workflow phase declares `skill:`, which can be a routing key, a pinned name, a literal, or a sigil.
2. `resolvePhaseSkill` applies the v1.10 rules, then the availability rule.
3. If the skill is unavailable and the switch is on, the candidate names (requested name, `cp:manual/<key>`, `<key>`) go to `resolveFallbackSkill`.
4. `formatInstruction` emits the harness-first block. `markPhaseComplete` persists `resolved_skill: cp:fallback/<id>` and `requested_skill`.
5. `cp audit` checks each phase's attestation against those persisted names.

## Error Handling

| Failure | Behavior |
|---|---|
| Malformed project override | Warn once and ignore the override; a builtin with the same id still resolves. |
| No external skill and no fallback match | v1.10 chain, unchanged. |
| Invalid bundled skill | `npm test` fails (validation). At runtime the entry is skipped with a warning. |
| Harness cannot read the fallback path | `behavior.inline_fallback_skills: true` inlines the body. |

## Testing Strategy

See spec §7. Unit tests cover catalog validation, overrides, precedence, and traversal safety. Integration tests run deterministically by monkey-patching detection rather than depending on host plugins, and cover:

- Provider not detected.
- Provider detected with missing catalog skills.
- Switch off (byte-identical to v1.10).
- Inline mode.
- Attestation and audit.
- `cp doctor`.

The full `npm test` suite must pass on CI without superpowers.

## Alternatives Considered

### Option A — Inline full guides via `manual.prompts`

**Pros:** Minimal runtime change.

**Cons:**
- Bloats `config.json` and every wave's stdout.
- Keyed by role instead of skill name.

**Verdict:** Rejected.

### Option B — Copy fallbacks into `.github/skills/` or `.planning/providers/`

**Pros:** Loadable through the harness skill tool.

**Cons:**
- Duplicates superpowers commands.
- Adds boilerplate to every repo's git tree.

**Verdict:** Rejected. `.planning/fallback-skills/` is only for opt-in overrides.

### Option C — Fuzzy or role-based fallback matching

**Pros:** Catches more misspelled or unmapped names.

**Cons:**
- The substring token matcher misfires on short tokens (`ui`).
- Roles are personas.
- Role-dependent results diverge between the instruction and the persisted attestation.

**Verdict:** Rejected. Lookup is exact id/alias, and aliases enumerate the common names.

## Open Questions

None.

## References

- Spec: `docs/superpowers/specs/2026-12-19-v1.11-built-in-fallback-skills-design.md`
- Upstream sources:
  - `obra/superpowers` — MIT, © 2025 Jesse Vincent, ref `f2cbfbef` (v5.1.0)
  - `pbakaus/impeccable` — Apache-2.0
  - `vercel-labs/agent-skills` (`web-design-guidelines`) and `vercel-labs/web-interface-guidelines` — MIT

## Brainstorm transcript

# MILESTONE-CONTEXT

> Active milestone: **v1.11 Built-in Fallback Skills**
> Slug: `v1-11-built-in-fallback-skills`
> Status: planning (post-brainstorm) — 2026-12-19

## One-paragraph framing

`context-planning` v1.11.0 ships a self-contained **Built-in Fallback Skill Catalog** (`templates/fallback-skills/<id>/SKILL.md`, overridable per project at `.planning/fallback-skills/<id>/SKILL.md`) so workflows have rich, structured procedural guidance whenever `superpowers` (or a custom/domain skill) is not installed or unavailable. Nine initial skills are adapted natively to `cp`'s `.planning/` artifacts: eight core engineering workflows adapted from `obra/superpowers` (`brainstorming`, `writing-plans`, `subagent-driven-development`, `test-driven-development`, `code-review`, `systematic-debugging`, `verification-before-completion`, `dispatching-parallel-agents`) plus `ui-design` synthesized from `pbakaus/impeccable` and `vercel-labs/agent-skills`. External skills still win when available (provider detected + skill in its catalog). Otherwise the wave keeps `invoke skill: <requested>` (harness-first) and adds `fallback skill: cp:fallback/<id>` + `fallback path:`; attestation accepts either name, and the audit compares each phase against its own `resolved_skill`/`requested_skill`. Upstream provenance (commit-SHA `ref`s), `THIRD_PARTY_NOTICES.md`, and a dev-only `scripts/sync-fallback-skills.js` support future updates.

## Hard constraints (inherited)

- GSD round-trip compatibility (`cp gsd-import` must remain clean).
- No external services / no network calls in `bin/` or `lib/` / no telemetry.
- Minimal runtime deps (`yaml` only); zero duplicate skill clutter in `.github/skills/`.
- Full `npm test` must pass on CI hosts without superpowers (Ubuntu + Windows).

## Locked decisions

| Topic | Decision |
|---|---|
| Delivery model | Package-internal `templates/fallback-skills/<id>/SKILL.md` + optional `.planning/fallback-skills/<id>/SKILL.md` overrides (no `.github/skills/` clutter) |
| Content authoring | Adapted to cp artifacts and templates; end at phase boundary (no skill chaining); follow calling command's git policy; no worktrees/external binaries |
| Licensing | `templates/fallback-skills/THIRD_PARTY_NOTICES.md` with full MIT (superpowers, Vercel) + Apache-2.0 (Impeccable) texts and modification notice |
| Update strategy | Frontmatter `upstream_sources[{repo,path,ref,license}]` + `last_synced`; dev-only `scripts/sync-fallback-skills.js --check / --diff`; project overrides |
| Initial catalog (9) | `brainstorming`, `writing-plans`, `subagent-driven-development`, `test-driven-development`, `code-review`, `systematic-debugging`, `verification-before-completion`, `dispatching-parallel-agents`, `ui-design` |
| Lookup | Exact id → exact alias only (project beats builtin). No fuzzy, no role matching |
| Availability rule | External skill available iff owning provider detected AND (no probe-able catalog OR skill exists); applied to routing-key, pinned, exact, and sigil paths |
| New routing keys | `parallel` → `dispatching-parallel-agents` (superpowers + manual); `ui_design` in manual only; `CONFIG_FALLBACKS` `ui_design_skill: ui-design` (strict) |
| Wave contract | Harness-first: `invoke skill: <requested>` (when real) + `fallback skill: cp:fallback/<id>` + `fallback path:`; `behavior.inline_fallback_skills` (default false) inlines body |
| Attestation & audit | Accept `<requested>` or `cp:fallback/<id>`; audit compares per phase against persisted `resolved_skill`/`requested_skill` (fixes existing execute-skill false positives); legacy records unchanged |
| Switch | `behavior.builtin_fallback_skills` (default true); `false` = exact v1.10 behavior |

## See also

- `.planning/milestones/v1-11-built-in-fallback-skills/DESIGN.md`
- `docs/superpowers/specs/2026-12-19-v1.11-built-in-fallback-skills-design.md`
- `PROJECT.md`, `ROADMAP.md`, `STATE.md`
