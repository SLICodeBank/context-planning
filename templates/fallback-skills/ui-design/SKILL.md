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

# UI Design

Design, refine, or review an interface with a clear point of view: pick the surface mode and track, work to the craft floor and the Web Interface Guidelines, record decisions and tokens in DESIGN.md, then stop. In a cp run, read §8 before writing anything.

**Core principles:** The brief wins. Scale ambition to the surface. Finish the job.

## When to use

- New UI, redesigns, polish, and critiques or audits of web and app interfaces: components, forms, dashboards, landing pages, settings, empty states, and design systems. Not for backend-only work.
- If your harness can load a real UI design skill (`impeccable`, `frontend-design`, `web-design-guidelines`), the wave instruction names it; this file is the fallback when none is available.

## 1. Stance and principles

- **Act as a design director:** production-grade work with a clear point of view, grounded in what the product and its users need.
- **Finish the job.** Every state, real content, every supported size. Name any asset only the user can supply.
- **The brief wins.** Pinned aesthetics, fonts, palettes, or references beat your taste and this file's defaults (never an accessibility minimum, never hate or extremist emblems as ornament).
- **Refinement preserves; redesign replaces.** Refinement keeps the identity, behavior, copy, and everything out of scope. Redesign keeps product truth (content, function, constraints) and replaces the look and, once approved, its DESIGN.md record. Never split the difference. If the concept itself is wrong, recommend a redesign.
- **Ask before changing factual copy or adding claims.**
- **Scale ambition to the surface mode,** chosen from the surface, not the product: a pricing page is Persuade, the same product's settings are Operate.

| Mode | The visitor… | Ambition |
|---|---|---|
| Persuade | decides and acts (landing, pricing) | Bold, distinct; a one-line offer and the real primary action working in the first viewport |
| Experience | is inside the work (portfolio, gallery) | Bold; the work leads, chrome recedes |
| Operate | completes a task (app, dashboard) | Precision and restraint: standard controls; identity through type, palette, density, and one signature move |
| Read | wants to understand (docs, articles) | Restraint: a calm 65–75-character column and standard navigation; identity lives in the frame (masthead, nav, headings) |

Restraint is not gray with one accent; color still does real jobs (state, data, selection).

## 2. Context first

1. Read the brief: the phase prompt, PLAN.md, and `outputs:`.
2. Read the design system: any DESIGN.md (phase, milestone, or project), token sources, shared components, and neighboring screens. A missing DESIGN.md alone does not make a project greenfield.
3. Note the surface, audience, use scene (it decides light or dark), devices, framework, brand rules, and accessibility target (default WCAG 2.2 AA).
4. Name the surface mode and one track: **new work**, **refine**, or **critique/audit**.
5. Missing a fact that changes the outcome? Ask one question at a time, multiple choice preferred, or escalate per §8. Don't ask what the files answer.

## 3. New work and refinement

1. **Shape:** the purpose, the one primary action, the reading order. For new work or a redesign, state one direction: type, palette, density, signature move. If the brief or PLAN.md does not already fix the direction, present it with the alternatives you rejected and get the user's approval before building (ask or escalate per §8).
2. **Tokens:** reuse existing tokens and add only genuinely reusable values. Fix drift at its source (a missing token, a one-off component, a local defect). No hard-coded colors.
3. **Build** with the project's framework and components and real content (real labels, plausible data, realistic lengths): every state, breakpoint, and keyboard path.
4. **Verify** against §4 and §5 and run the project's lint and tests. If your harness can render or screenshot, check shipped sizes (phone and desktop), each theme, empty and very long content, and tab order. Otherwise inspect committed screenshot or visual-regression fixtures and check they are current; failing that, reason from the code and list visual checks for the user. Never claim a check you didn't do.
5. **Iterate:** broken tasks and inaccessible paths first, then missing states, hierarchy and responsive drift, visual polish, and cleanup. Finish with a clean diff.

## 4. Craft floor

Run this before calling any UI work done, small refinements included. Any failure means the work isn't done.

- **Hierarchy:** one dominant primary action per view; one leading element, the rest supporting or muted; a grid and one spacing scale (tight groups, generous separation); about four choices per decision before grouping.
- **Typography:** a real scale, same role same style; body lines of 65–75 characters with comfortable leading; at most two families, paired on purpose, monospace only for code or data; tabular numerals where numbers are compared.
- **Color:** every color from a named role (background, surface, text, muted, primary, accent, border, focus, status); text contrast 4.5:1, large text and UI or focus indicators 3:1, in every theme; sparing accent; never meaning by color alone; no default gradients, gradient text, or decorative glass.
- **Motion:** each animation has a job; short (UI feedback roughly 100–300 ms), eased out, interruptible, and starting from visible content; a reduced-motion alternative still shows the change.
- **Copy:** the product's own words; controls name their action; errors say how to recover; empty states say how to start; no placeholder text or invented claims.
- **States:** hover, focus, active, disabled, loading, empty, error, success; long names, many items, longer translations, and missing data don't break the layout.
- **Responsive:** no horizontal scroll from 320px up; layouts reflow rather than shrink; 200% zoom holds; touch targets about 44px.
- **AI-slop red flags** (rewrite unless the brief chose it): generic hero gradients; ornamental blobs; emoji as icons; meaningless or mixed icons; card soup (identical icon-heading-text cards, cards in cards); everything centered; the same fade-up on every section; big-number hero metrics; eyebrow/kicker labels above headings; inconsistent radii; one-sided stripes on rounded boxes; lorem ipsum or fake testimonials.

Last, coverage: every brief requirement present and findable within seconds.

## 5. Web Interface Guidelines

HTML and CSS terms; apply equivalents elsewhere. Each clause is pass/fail.

- **Accessibility:** `<button>` for actions, `<a href>` for navigation, no clickable `<div>`; semantic elements and ordered headings before ARIA, plus a skip link; every control has an accessible name (`aria-label` on icon-only buttons, decorative icons `aria-hidden`); images have `alt` (`""` if decorative); async updates use a polite live region; full keyboard operation with no traps; visible `:focus-visible` focus, never removed without a replacement or hidden under sticky bars; contrast per §4.
- **Forms:** every input has a clickable `<label>` (a placeholder is not a label; an `aria-label` only for self-evident controls, such as a search field with a search button); correct `type`, `inputmode`, and `autocomplete`; paste is never blocked; submit stays enabled until the request starts, then shows progress; errors are inline, the first gets focus, input is kept; unsaved changes warn before leaving.
- **Interactions:** targets at least 24px (44px for touch) with no dead zones; hover, active, and focus more prominent than rest; disabled looks disabled; destructive actions confirm or offer undo; images, fonts, and async content cause no layout shift.
- **Motion:** `prefers-reduced-motion` is honored; animate `transform`/`opacity` (color/filter only when smooth), never layout properties (`width`, `height`, `top`, `margin`), never `transition: all`; autoplay motion longer than 5 s can be paused, stopped, or hidden.
- **Layout and content:** long text truncates or wraps and long words break (`overflow-wrap`, `min-width: 0` in flex); empty data shows an empty state; dates and numbers use `Intl`; layouts survive longer translated strings; on pages that declare `dir="rtl"`, directional styles use logical properties (`margin-inline-*`, `inset-inline-*`, `text-align: start`), leaving direction-neutral centering such as `left: 50%; transform: translateX(-50%)` alone; numeric columns use `tabular-nums`; "…" not "..."; full-bleed layouts respect safe-area insets.
- **Images and performance:** images have explicit dimensions; below-fold images lazy-load, the hero loads first; critical fonts preload with `font-display: swap`; lists over ~50 items are virtualized; no layout reads during render.
- **Navigation and state:** the URL holds filters, tabs, pagination, and open panels; links are links and buttons are buttons.
- **Theming:** dark mode sets `color-scheme` and a matching `theme-color`; all colors come from tokens, so themes switch fully.
- **Touch:** `touch-action: manipulation`; `overscroll-behavior: contain` in modals and drawers; gestures have tap and keyboard alternatives; zoom is never disabled.

## 6. Critique and audit

1. Read the files in scope (the files the phase names, else UI files changed since PLAN.md `base-commit` plus untracked files; ask or escalate only if neither exists), the design system, and the brief; name the mode.
2. Apply §4 and §5 to every file, judge whether the ambition fits the mode, and walk the main task as two or three relevant users (expert, first-timer, keyboard or screen-reader user, stress tester, distracted phone user).
3. Verify each finding at its line. Report a systemic pattern once.
4. Report with no preamble, one `file:line — rule — fix` line per finding:

```
## Verdict
needs-revision. Operate mode; one Critical failure on the main flow.
## Critical
src/Toolbar.tsx:42 — icon-only button has no name — add aria-label
## Important
src/Form.tsx:18 — error shown by color only — add inline text
## Minor
src/Card.tsx:67 — transition: all — list the properties
## What works
- src/theme.css — full color roles, AA in both themes
## Not checked
- 320px layout (no renderer)
```

**Critical** blocks a task, loses data, fails WCAG AA on a primary path, or breaks a supported size. **Important** is a visible gap in states, usability, accessibility, or consistency. **Minor** is polish; keep it short. **Verdict:** `approved` (no Critical or Important), `needs-revision`, or `rejected` (wrong approach or mode).

Write no code unless the phase asks for fixes; then fix Critical and Important, re-check, and report what remains. Put the report where the phase nominates, otherwise in the phase summary.

## 7. Record decisions

Write decisions and tokens to the phase's nominated outputs; the default is `.planning/phases/<NN-slug>/DESIGN.md`. Change a project design-system DESIGN.md only when the phase may write it and the user approved the change; keep its existing structure. Fill a scaffolded file in place, keeping its frontmatter and headings: Context (brief, audience, constraints), Decision (surface mode, track, direction), Alternatives Considered, and a `## Design tokens` section. Fill or mark N/A every other scaffold heading; leave no `{…}` or `<!-- -->` placeholders.

```
Source: src/styles/tokens.css. Mode: Operate. Track: refine.
| Group | Tokens and values | Rationale |
|---|---|---|
| Color roles | bg #0f1115, surface #171a21, text #e6e8ee, muted #9aa3b2, primary #4c8dff, focus #8ab4ff, danger #f05252 | muted 7.4:1 on bg |
| Type scale | sans Inter, mono JetBrains Mono; 12/14/16/20/24px; leading 1.5 | dense tables |
| Spacing | 4px base: 4 8 12 16 24 32 | |
| Radius | sm 4px, md 8px, pill 999px | |
| Elevation | shadow-1 0 1px 2px #0006, shadow-2 0 4px 12px #0008 | |
| Motion | fast 150ms, base 250ms; ease-out | reduced: fade only |
```

Refinement updates only what changed; a redesign replaces the old direction and tokens. Critique-only phases record no tokens. Keep `status: proposed` until the user approves the direction; on approval set `status: accepted` and write "Accepted on YYYY-MM-DD" under Status.

## 8. Ground rules for cp runs

- **Phase boundary.** Never invoke or chain another skill; the cp workflow decides what runs next.
- **Harness-neutral.** Needs no design-engine binary, Impeccable's CLI or project files, or browser server; names no harness tools. Render, screenshot, or use subagents only if your harness offers it.
- **Write scope.** Write where the calling phase nominates (prompt or `outputs:`). In a supervised run (workflow `supervised: true`, where you are a sub-agent), write only under the declared `outputs:` and escalate if the work needs anything else; report any stray write as `out_of_scope_writes`. If DESIGN.md or SUMMARY.md is not a declared output, return its content in your result, ending with the same `invoked_skill:` line so the supervisor can pipe it to `cp run mark-complete`.
- **Git, supervised.** Never run state-changing git (add, commit, stash, reset, checkout/restore, revert, push); `cp checkpoint` commits the declared outputs. Read-only git (status, diff, log) is fine unless your caller forbids git entirely. If you are unsure whether the run is supervised, don't commit, and say so.
- **Git, otherwise.** One atomic commit per task when `.planning/config.json` has `cp.behavior.atomic_commits: true` or the phase prompt says so. If no message is given, use `cp(<NN>-<MM>): <task name>`; cp's tick hook and reconcile only recognise that prefix. Never push. Never discard work with `git checkout`, `reset` or `stash`; undo by editing files.
- **Can't ask the user?** Escalate through your caller's channel. A cp supervised sub-agent returns `status: "escalating"` with the question in `next_user_question`, then stops until resumed. With no channel, record the question and evidence in the phase summary, don't mark the phase complete, and stop. Silence is never approval.
- **Summary.** In milestone runs, `cp run mark-complete` stdin overwrites the phase SUMMARY.md. Pipe the full summary (mode, track, files changed, checklist results, evidence, visual checks left for the user) with the `invoked_skill:` line appended. If PLAN.md has an `<output>` block, or the calling command writes the summary (for example `cp write-summary`), follow that and create no second summary file.

## When you finish
Report what you did and its evidence in the phase summary. End your `cp run mark-complete` summary with the `invoked_skill:` line the wave instruction asked for (`cp:fallback/ui-design` when you followed this fallback).
