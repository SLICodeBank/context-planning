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

