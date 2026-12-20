---
phase: "125"
milestone: "v1.11 Built-in Fallback Skills"
created: 2026-12-19
schema_version: 1
---

# Review Log: Phase 125 — runtime-fallback-resolution

Append-only log of subagent review cycles during execution. Each entry is
written by the cp-execute-phase orchestrator after a review round
(spec-compliance or code-quality). The cp aggregator counts entries when
rolling up the milestone summary.

## How to append

The orchestrator (cp-execute-phase Step 4.5) appends a block per review:

```
## YYYY-MM-DD HH:MM — Plan NN-MM Task N — <reviewer-role>

**Verdict:** approved | rejected | needs-revision

**Findings:**

- <finding>

**Resolution:**

<what changed; commit SHA if applied>

---
```

## Entries

<!-- orchestrator appends below this marker; do not delete the marker -->
<!-- REVIEW-LOG-ENTRIES-BELOW -->

## 2026-12-19 16:40 — Plan 125-01 Tasks 2-4 — runtime code reviewer (code-review subagent)

**Verdict:** needs-revision

**Findings:**

- Medium: with `workflow_provider: manual`, routing keys resolved to `cp:manual/<key>`, were judged available, and got no fallback. The wave still said `invoke skill: cp:manual/plan`.
- Medium: the fallback catalog (9 SKILL.md files) and the provider probes were re-read for every phase. A 50-phase fan-out wave took about 14× longer, 1030 ms vs 72 ms.

**Resolution:**

- Any `cp:` routing result is now treated as unavailable, so it falls back with `requestedSkill: null`.
- `resolvePhaseSkill` takes `opts.cache`, which `formatInstruction` shares across the wave. The catalog is loaded once and passed through the new `resolveFallbackSkill(..., { entries })`, and `_providerProbe` caches detection and the catalog.
- Two regression tests added. Re-review approved: 112 ms vs 84 ms with fallback on vs off.

---

## 2026-12-19 16:55 — Plan 125-01 final — controller verification

**Verdict:** approved

**Findings:**

- Full `npm test`: exit 0. The new integration test passes 16/16, and the existing resolver and format tests are unchanged and passing.

**Resolution:**

None needed.

---
