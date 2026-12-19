---
plan_id: "124"
phase_num: "124"
phase_name: "ui-design-fallback-skill"
tier: phase
status: pending
created: 2026-12-19
updated: 2026-12-19
base-commit: 19f6e44999636ce20c8a6707666742d8e14d016d
expected_files:
  - templates/fallback-skills/ui-design/SKILL.md
  - templates/fallback-skills/THIRD_PARTY_NOTICES.md
  - test/unit-fallback-skills.js
---

# Plan 124: ui-design fallback skill synthesized from Impeccable + Vercel guidelines

> **For agentic workers:** execute task by task on branch `feat/v1.11-built-in-fallback-skills`, with one commit per task. A drafting subagent never runs git; the controller reviews and commits.

**Goal:** Ship `templates/fallback-skills/ui-design/SKILL.md`, a framework-agnostic UI design and review playbook, and extend the license notices and catalog tests to cover it.

**Architecture:**
- **One self-contained `SKILL.md`.** It synthesizes:
  - Impeccable's craft rules: design-director stance, surface modes, "the brief wins", refinement vs redesign, the craft floor and critique.
  - Vercel's Web Interface Guidelines: a concrete, checkable rule list with terse `file:line` review output.
- **cp-native.** Design decisions and tokens go to the phase's nominated outputs, or to DESIGN.md by default. No Impeccable engine binary, `.impeccable/` files, or browser server is required. Rendered-output checks are used when the harness can render or screenshot; otherwise the skill reasons from code and asks the user.
- **Cross-cutting authoring rules.** Follows spec §3.3 rules 1–7, the same rules the phase 123 skills follow (C1–C8 in that phase's review log).

**Spec:** `docs/superpowers/specs/2026-12-19-v1.11-built-in-fallback-skills-design.md` §3.3–§3.4.

**Upstream (read at these refs):**

| Repo | Ref | License | Files |
|---|---|---|---|
| `pbakaus/impeccable` | `46fe6de8d5e75961bf8c950f2b6126ca9044c7a6` | Apache-2.0, Copyright 2025 Paul Bakaus | `skill/SKILL.src.md`, `skill/reference/craft-floor.md`, `skill/reference/critique-rubric.md`, `skill/reference/audit.md`, `skill/reference/polish.md`, `skill/reference/mode-persuade.md`, `skill/reference/mode-operate.md`, `skill/reference/mode-read.md` |
| `vercel-labs/web-interface-guidelines` | `434b7f91364665f2f733b310ec54809bf8f37937` | MIT, Copyright (c) 2025 Vercel Labs | `command.md` |
| `vercel-labs/agent-skills` | `18e8440f8e9eebe072fe1617bf19af957e942a97` | MIT (declared in README; no LICENSE file at this ref) | `skills/web-design-guidelines/SKILL.md` |

Fetch files with `gh api repos/<repo>/contents/<path>?ref=<ref> --jq .content` and decode the base64. The license texts are saved in the session folder: `impeccable-LICENSE.txt`, `impeccable-NOTICE.md`, `wig-LICENSE.txt`.

---

### Task 1: Extend THIRD_PARTY_NOTICES.md

**Files:** Modify `templates/fallback-skills/THIRD_PARTY_NOTICES.md`.

- [ ] **Step 1: Append `## pbakaus/impeccable`.** It contains:
  - Source `https://github.com/pbakaus/impeccable`, commit `46fe6de8d5e75961bf8c950f2b6126ca9044c7a6`, and license Apache-2.0.
  - Derived skill `ui-design`.
  - A modification statement: "Modified: condensed and rewritten as a framework-agnostic cp fallback skill; Impeccable's engine binary, `.impeccable/` project files, live browser tooling, and command routing removed; combined with Vercel's Web Interface Guidelines."
  - The copyright line `Copyright 2025 Paul Bakaus`.
  - A NOTICE note: "Impeccable's NOTICE.md attributes third-party material (iOS/Android platform references derived from ehmo/platform-design-skills, browser-extension fonts, consent rules); none of that material is used in `ui-design`."
  - The full Apache License 2.0 text in a fenced block, copied verbatim from `impeccable-LICENSE.txt`.
- [ ] **Step 2: Append `## vercel-labs/web-interface-guidelines` and `## vercel-labs/agent-skills`.**
  - Each gives its source URL, commit, license MIT, derived skill `ui-design`, and the modification statement "Modified: rules condensed and grouped for cp's ui-design fallback."
  - The web-interface-guidelines section carries the full MIT text from `wig-LICENSE.txt`, which includes `Copyright (c) 2025 Vercel Labs`.
  - The agent-skills section states "License: MIT, as declared in the repository README (no LICENSE file at this commit)" and refers to the MIT terms above.
- [ ] **Step 3: Update the intro bullet list** so it also names these repos.
- [ ] **Step 4: Verify.** Run `node test/unit-fallback-skills.js`. Expected: `29 passed, 0 failed`.
- [ ] **Step 5: Commit.**
  `git add templates/fallback-skills/THIRD_PARTY_NOTICES.md`
  `git commit -m "docs(fallback-skills): add Impeccable and Vercel third-party notices"`

**Verify:** the notices file contains `pbakaus/impeccable`, `Apache License`, `Copyright 2025 Paul Bakaus`, `vercel-labs/web-interface-guidelines`, `vercel-labs/agent-skills`, and `Copyright (c) 2025 Vercel Labs`.

---

### Task 2: Author `ui-design` and extend the catalog test

**Files:**
- Create: `templates/fallback-skills/ui-design/SKILL.md`
- Modify: `test/unit-fallback-skills.js`

- [ ] **Step 1: Failing test.** Add this entry to `BUNDLED_ALIASES` in `test/unit-fallback-skills.js`:

```js
  'ui-design': ['ui', 'ui_design', 'frontend-design', 'web-design-guidelines', 'impeccable', 'cp:manual/ui_design'],
```

- [ ] **Step 2: Run the test and confirm it fails.** Run `node test/unit-fallback-skills.js`. Expected: 1 failure, `missing bundled skill ui-design`.

- [ ] **Step 3: Write `templates/fallback-skills/ui-design/SKILL.md`** with this frontmatter (exact):

```yaml
---
name: ui-design
description: "Design, refine, or review a user interface with a clear point of view: surface-appropriate ambition, a craft-floor checklist, and Web Interface Guidelines compliance; records design decisions and tokens in DESIGN.md."
aliases: [ui, ui_design, frontend-design, web-design-guidelines, impeccable, "cp:manual/ui_design"]
last_synced: "2026-12-19"
upstream_sources:
  - repo: pbakaus/impeccable
    path: skill/SKILL.src.md
    ref: 46fe6de8d5e75961bf8c950f2b6126ca9044c7a6
    license: Apache-2.0
  - repo: pbakaus/impeccable
    path: skill/reference/craft-floor.md
    ref: 46fe6de8d5e75961bf8c950f2b6126ca9044c7a6
    license: Apache-2.0
  - repo: pbakaus/impeccable
    path: skill/reference/critique-rubric.md
    ref: 46fe6de8d5e75961bf8c950f2b6126ca9044c7a6
    license: Apache-2.0
  - repo: pbakaus/impeccable
    path: skill/reference/audit.md
    ref: 46fe6de8d5e75961bf8c950f2b6126ca9044c7a6
    license: Apache-2.0
  - repo: pbakaus/impeccable
    path: skill/reference/polish.md
    ref: 46fe6de8d5e75961bf8c950f2b6126ca9044c7a6
    license: Apache-2.0
  - repo: pbakaus/impeccable
    path: skill/reference/mode-persuade.md
    ref: 46fe6de8d5e75961bf8c950f2b6126ca9044c7a6
    license: Apache-2.0
  - repo: pbakaus/impeccable
    path: skill/reference/mode-operate.md
    ref: 46fe6de8d5e75961bf8c950f2b6126ca9044c7a6
    license: Apache-2.0
  - repo: pbakaus/impeccable
    path: skill/reference/mode-read.md
    ref: 46fe6de8d5e75961bf8c950f2b6126ca9044c7a6
    license: Apache-2.0
  - repo: vercel-labs/web-interface-guidelines
    path: command.md
    ref: 434b7f91364665f2f733b310ec54809bf8f37937
    license: MIT
  - repo: vercel-labs/agent-skills
    path: skills/web-design-guidelines/SKILL.md
    ref: 18e8440f8e9eebe072fe1617bf19af957e942a97
    license: MIT
---
```

The body must cover the following, in roughly this order, with an aim of about 10–14 KB:

1. **When to use.**
   - Use it for new UI, redesigns, refinement/polish, and critique/audit of web or app interfaces, including components, forms, dashboards, landing pages, settings, empty states, and design systems.
   - Do not use it for backend-only work.
   - If the harness can load a real UI design skill such as `impeccable`, `frontend-design`, or `web-design-guidelines`, the wave instruction names it. This file is for when that skill is unavailable.
2. **Stance and core principles** (Impeccable):
   - Act as a design director: production-grade work with a clear point of view.
   - Finish the job.
   - Scale ambition to the surface mode: Persuade and Experience get bold, distinct work; Operate and Read get precision and restraint, using familiar patterns.
   - The brief wins: pinned aesthetics, fonts, and palettes override your taste.
   - Refinement preserves the existing identity; redesign replaces it. Never split the difference, and ask before changing factual copy or adding claims.
3. **Context first.**
   - Read the brief, the project's design system (`DESIGN.md` or the tokens and components in the repo), the surface and audience, and the constraints.
   - Identify the surface mode, then pick one track: new work, refine, or critique/audit.
   - If key facts are missing, ask one question at a time and escalate per C3.
4. **New-work and refine workflow.** Shape (purpose, hierarchy, primary action), choose or extend tokens, build with real content and every state, verify, iterate.
   - Verify rendered output at shipped sizes when the harness can render or screenshot. Otherwise, reason from the code and list what the user should check visually.
5. **Craft floor checklist** (Impeccable). A failure on any item means the work isn't done:
   - **Hierarchy and composition:** one clear primary action, intentional alignment and grid, and a consistent spacing scale.
   - **Typography:** type scale, line length, line height, pairing, and numeric alignment.
   - **Color:** roles, contrast, and restraint; no default gradients.
   - **Motion:** purposeful and interruptible; honors reduced motion.
   - **Copy:** UX copy that is clear and specific; no placeholder text.
   - **States:** empty, loading, error, success, disabled, and long-content/overflow.
   - **Responsive behavior.**
   - **AI-slop red flags:** generic hero gradients, emoji-as-icons, card soup, centered everything, ornamental blobs, inconsistent radii, meaningless icons, and lorem ipsum.
6. **Web Interface Guidelines checklist** (Vercel; condensed and grouped):
   - **Accessibility:** semantic elements, labels, alt text, visible focus, keyboard reachability, ARIA only when needed, contrast.
   - **Forms:** real labels, correct input types and autocomplete, no blocked paste, inline validation, submit states, and focus on the first error.
   - **Interactions:** hit targets, hover/active/focus/disabled states, and no layout shift.
   - **Motion:** `prefers-reduced-motion`; animate transform and opacity.
   - **Layout and content:** truncation, long words, i18n, and tabular numbers.
   - **Images and performance:** sized media, lazy loading, font loading.
   - **Navigation and state:** URLs reflect state; links are links and buttons are buttons.
   - **Theming:** dark mode and `color-scheme`.
   - **Touch.**
   - Phrase each rule as a checkable statement.
7. **Critique / audit output.**
   - Report findings as terse `file:line — rule — fix` lines, grouped by severity (Critical, Important, Minor).
   - Include a short "what works" section and a verdict.
   - For audits, cover both checklists (5 and 6).
   - Write no code unless the phase asks for fixes.
8. **Record decisions.**
   - Write design decisions and tokens to the phase's nominated outputs (default: the phase or project `DESIGN.md`).
   - Use a tokens table covering color roles, type scale, spacing, radius, elevation, and motion durations, with the rationale and the chosen surface mode.
9. **cp rules** (spec §3.3, phase 123 rules C1–C8):
   - **Phase boundary and harness neutrality:** end at the phase boundary; stay harness-neutral; no `.impeccable/` or `npx impeccable`.
   - **Supervised git and writes:** no state-changing git; write only to declared outputs; escalate when you can't ask the user.
   - **Summary:** pipe the full summary, including the `invoked_skill:` line, into mark-complete.
   - **Commits:** commit per task when enabled, with the default message `cp(<NN>-<MM>): <task name>`. Never push, and never discard work with checkout, reset, or stash.
10. **Closing.** End with the exact section:
   ```
   ## When you finish
   Report what you did and its evidence in the phase summary. End your `cp run mark-complete` summary with the `invoked_skill:` line the wave instruction asked for (`cp:fallback/ui-design` when you followed this fallback).
   ```

Write the checklist items in your own words. Do not copy long passages verbatim.

- [ ] **Step 4: Verify.** Run `node test/unit-fallback-skills.js`. Expected: `29 passed, 0 failed`. `validateBundledCatalog()` returns `[]`.
- [ ] **Step 5: Commit.**
  `git add templates/fallback-skills/ui-design/SKILL.md test/unit-fallback-skills.js`
  `git commit -m "feat(fallback-skills): add ui-design fallback skill"`

**Verify:** `node test/unit-fallback-skills.js` exits 0, and `npm pack --dry-run` lists `templates/fallback-skills/ui-design/SKILL.md`.

## Must-haves

- `ui-design` is valid, carries the six aliases above, and records provenance pinned to commit SHAs with the correct licenses.
- THIRD_PARTY_NOTICES.md includes the full Apache-2.0 text with Impeccable's copyright and a modification notice, and the MIT text with Vercel Labs' copyright.
- The body covers surface modes, the craft floor, the Web Interface Guidelines checklist, critique output, token recording, and the cp rules. It requires no external binaries or browser servers.

## Verify

```
node test/unit-fallback-skills.js
npm pack --dry-run
```
