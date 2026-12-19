---
phase: "122"
milestone: "v1.11 Built-in Fallback Skills"
created: 2026-12-19
schema_version: 1
---

# Review Log: Phase 122 — fallback-catalog-loader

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

## 2026-12-19 11:05 — Plan 122-01 Task 1 — spec-compliance (controller, byte-diff vs PLAN)

**Verdict:** approved

**Findings:**

- `lib/fallback-skills.js` and `test/unit-fallback-skills.js` match the PLAN code blocks byte-for-byte (CRLF-normalized).

**Resolution:**

None needed (fd8c8b9).

---

## 2026-12-19 11:10 — Plan 122-01 Task 1 — code-quality reviewer (code-review subagent)

**Verdict:** needs-revision

**Findings:**

- Important: a UTF-8 BOM or an unclosed `---` fence made frontmatter silently load as body text. A project override could then hide a builtin and drop its aliases.
- Minor: on case-insensitive filesystems a `skill.md` file was loaded; on Linux it was skipped silently.

**Resolution:**

The BOM is now stripped, unclosed fences are treated as malformed, and only an exact `SKILL.md` counts (a wrong-case file is warned about). Three regression tests added (a0474ae).

---

## 2026-12-19 11:20 — Plan 122-01 Task 1 — code-quality re-reviewer (code-review subagent)

**Verdict:** needs-revision

**Findings:**

- Medium: an empty `---\n---` frontmatter block was mislabelled "unclosed" and skipped.

**Resolution:**

The empty block is stripped before parsing, and a regression test was added (4bd913f).

---

## 2026-12-19 11:30 — Plan 122-01 Task 2 — code-quality reviewer (code-review subagent)

**Verdict:** needs-revision

**Findings:**

- High: a body-only project override replaced the builtin entry and its aliases, so `cp:manual/plan` and `plan` stopped resolving.

**Resolution:**

Overrides now inherit the builtin's aliases (union). Regression test added and spec §3.2 updated (08019a9). The Task 2 spec check passed verbatim.

---

## 2026-12-19 11:45 — Plan 122-01 Task 3 — code-quality reviewer (code-review subagent)

**Verdict:** needs-revision

**Findings:**

- Medium: YAML parses an unquoted all-digit short SHA as a number, and validation reported the misleading "ref is required".

**Resolution:**

Validation now reports "ref must be a quoted string (YAML parsed it as a number)". Regression test added (8d3f2e9). The Task 3 spec check passed verbatim.

---

## 2026-12-19 12:10 — Plan 122-01 Task 4 — spec-compliance (controller, diff inspection)

**Verdict:** approved

**Findings:**

- `templates/config.json` and `.planning/config.json` add only `builtin_fallback_skills: true` and `inline_fallback_skills: false`. `package.json` appends `node test/unit-fallback-skills.js`. Full `npm test` exits 0.

**Resolution:**

None needed (3e61dfc).

---

## 2026-12-19 12:40 — Plan 122-01 final — whole-phase reviewer (code-review subagent)

**Verdict:** needs-revision

**Findings:**

- Medium: bundled-catalog validation only saw entries the loader kept, so a broken bundled folder (bad YAML, unclosed fence, missing or wrong-case `SKILL.md`, invalid id) passed silently. That contradicts spec §5 and §6.
- Medium: a project override whose `name` differed from its folder logged "using folder id", but the entry kept the declared name.

**Resolution:**

- Added `validateBundledCatalog(opts)`, which collects skipped folders as errors through `listFallbackSkills(…, { errors })`.
- Entry `name` is now always the folder id.
- Two regression tests added (25 total); spec §3.2, §4.1, §5 and §6 updated.

---
