---
phase: 125-runtime-fallback-resolution
plan: "01"
subsystem: runtime
tags: [fallback-skills, runtime, wave-format]
requires: [phase 122 lib/fallback-skills.js, phases 123-124 bundled catalog]
provides: [resolvePhaseSkill fallbackSkill/fallbackReason/requestedSkill, source fallback-skill, harness-first wave block, inline/verbose fallback output, parallel + ui_design routing keys]
affects: [phase 126 attestation/audit/doctor, phase 127 docs]
tech-stack:
  added: []
  patterns: [per-wave resolution cache (opts.cache), single availability rule (_skillAvailable)]
key-files:
  created: [test/integration-fallback-skills-runtime.js]
  modified: [lib/runtime.js, lib/fallback-skills.js, lib/workflow-template-expand.js, templates/config.json, test/unit-fallback-skills.js, package.json]
key-decisions:
  - "Existing name/source contracts unchanged; fallback info is added fields, so v1.10 consumers and tests keep working"
  - "Harness-first: keep invoke skill <requested> when loadable; cp: placeholders and sigils never become requested skills"
  - "Fallback catalog and provider probes cached per wave via opts.cache (no global cache)"
requirements-completed: [spec §4.2, §4.3, §4.4, §4.5]
duration: 120min
completed: 2026-12-19
base-commit: efb70efca224b309821f45fb87f707befcb64dcd
end-commit: cf6c803
---

# Phase 125: runtime-fallback-resolution Summary

**`cp run` waves now point agents at a bundled fallback skill whenever an external skill is unavailable, without hiding a real skill the harness can load.**

## Accomplishments

- **Availability rule (spec §4.3).** It applies to every resolution path:
  - routing keys, both when the provider isn't detected and when the mapped skill is missing from its catalog;
  - routing keys known only to another provider;
  - pinned names, including `cp:manual/*` placeholders;
  - catalog misses, via the new `fallback-skill` source ahead of manual-prompt and subagent-dispatch;
  - unknown literals when no provider is detected;
  - `workflow_provider: manual`.
- **Wave format.**
  - The legend gains a fallback line only when the wave uses a fallback.
  - Each affected phase shows `invoke skill: <requested>` (when loadable), `fallback skill: cp:fallback/<id>`, `fallback path:`, and a `[resolution] fallback:` line.
  - The attestation accepts either name.
  - Inline mode embeds the body as `[fallback-skill id=…]`.
  - Verbose mode adds origin and path lines.
- **Switch.** With `behavior.builtin_fallback_skills: false`, waves contain no fallback lines.
- **Config.**
  - The `parallel` key is added to superpowers, manual and echo.
  - The `ui_design` key is added to manual and echo.
  - `CONFIG_FALLBACKS` gains `parallel_skill` and `ui_design_skill` (strict `ui-design`).
- **Performance.** The catalog and provider probes are read once per wave; a 50-phase wave runs at about the same speed with fallback on or off.

## Verification

- `node test/integration-fallback-skills-runtime.js`: 16 passed. With detection mocked to "no provider", every skill phase in the milestone, dev, quick, debug and docs workflows gets a fallback.
- `npm test`: exit 0.

invoked_skill: subagent-driven-development
