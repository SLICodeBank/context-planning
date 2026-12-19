---
name: brainstorming
description: "Turn an idea into an approved design through one-question-at-a-time dialogue, 2-3 options, and section-by-section approval; writes the design to the files the calling cp phase names."
aliases: [brainstorm, "cp:manual/brainstorm"]
last_synced: "2026-12-19"
upstream_sources:
  - repo: obra/superpowers
    path: skills/brainstorming/SKILL.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
  - repo: obra/superpowers
    path: skills/brainstorming/spec-document-reviewer-prompt.md
    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7
    license: MIT
---

# Brainstorming: Idea to Approved Design

Turn an idea into an approved design through collaborative dialogue. Understand the project, ask one question at a time, compare approaches, and present the design section by section. Write it to the files the calling cp phase names and get the user's sign-off on the written design. Then stop; the cp workflow decides what runs next.

<HARD-GATE>
Do NOT write code, scaffold anything, edit source files, write an implementation plan, or take any other implementation action until you have presented a design and the user has approved it. This applies to EVERY request, however simple it looks. The only files this phase writes are the design outputs.
</HARD-GATE>

## Anti-pattern: "This is too simple to need a design"

Every request goes through this process: a todo list, a single-function utility, a config change. "Simple" work is where unexamined assumptions waste the most effort. The design can be short (a few sentences for truly simple work), but you MUST present it and get approval.

## Checklist

Track each item in whatever checklist your harness offers and complete them in order:

1. **Explore context**: a read-only look at the project.
2. **Check scope**: decompose if the request spans independent subsystems.
3. **Ask clarifying questions**: one per message, multiple choice preferred.
4. **Propose 2-3 approaches**: trade-offs plus your recommendation.
5. **Present the design in sections**: get approval after each.
6. **Write the design** to the phase's nominated outputs.
7. **Self-review the written design** and fix issues inline.
8. **User reviews the written design**: revise until approved.
9. **Stop at the phase boundary.**

Loops: a rejected section goes back to step 5. Changes requested at step 8 go back to step 6.

## 1. Explore context

Before asking anything, read what already exists:

- The phase prompt and its `outputs:`: what the phase wants and where it goes.
- `.planning/PROJECT.md` (vision, requirements, constraints), `.planning/ROADMAP.md`, `.planning/STATE.md`.
- `.planning/codebase/*.md` when the codebase has been mapped (stack, architecture, conventions, testing, concerns).
- Any already-scaffolded output file and earlier designs under `.planning/milestones/`.
- Recent commits (`git log --oneline -15`) and uncommitted work (`git status --short --untracked-files=all`; `git diff` omits untracked files). Read-only git is fine unless your caller forbids git entirely; then read files directly.

Don't ask questions the files already answer.

## 2. Check scope

Assess size before detailed questions. A request might describe several independent subsystems, such as "a platform with chat, file storage, billing, and analytics". If so, say so at once; don't refine details of something that must be split first. Help the user decompose it: name the independent pieces, how they relate, and the build order. Then brainstorm the first piece through the normal flow. Record the rest as follow-ups (for a milestone, in the proposed phase breakdown). Each piece gets its own design, plan, and implementation cycle.

## 3. Ask clarifying questions

- Ask the user, and respect any user preference about how to ask (for example, plain chat instead of a question widget).
- **One question per message.** If a topic needs more exploration, split it into several questions.
- **If you can't ask the user directly** (e.g., a cp supervised sub-agent must not call the user-question tool), send each question, section approval, and the final review request through your caller's escalation channel (cp: return `status: "escalating"` with the question in `next_user_question`), then stop and continue when resumed. If there is no channel at all, record the question and your evidence in the phase summary, do NOT mark the phase complete, and stop. Silence is never approval.
- **Prefer multiple choice**: A/B/C, each with a one-line consequence. Open-ended is fine when the options aren't knowable.
- Focus on purpose, users, constraints, success criteria, and explicit non-goals.
- A short task description from the user is a starting point, not approval.

## 4. Propose 2-3 approaches

Present 2-3 genuinely different approaches with trade-offs. Lead with your recommendation and explain why. Apply YAGNI: strip features nobody asked for. Keep the rejected options, because they become "Alternatives Considered".

## 5. Present the design in sections

- Once you understand what you're building, present the design one section at a time. Scale each section to its complexity: a few sentences if it is straightforward, up to 200-300 words if it is nuanced.
- Cover architecture, components, data flow, error handling, and testing.
- After each section, ask whether it looks right. If not, revise it and present it again. If something doesn't make sense, go back to clarifying questions.

**Design for isolation and clarity.** Break the system into units. Each unit has one clear purpose and a well-defined interface, and can be understood and tested on its own. For each unit, answer three questions: what does it do, how is it used, and what does it depend on? Rework the boundaries if a reader must open a unit's internals to understand it, or if its internals can't change without breaking consumers. Small, focused files are easier to reason about and edit reliably. A file that keeps growing is usually doing too much.

**Working in existing codebases.** Explore the current structure first and follow existing patterns. Some existing problems may affect this work, such as an oversized file, unclear boundaries, or tangled responsibilities. Include targeted improvements for those in the design. Don't propose unrelated refactoring.

## 6. Write the design

**Where to write.** The calling phase's prompt and `outputs:` win, so write exactly those paths. Use these cp defaults only when no path is named:

| Scope | Default outputs |
|---|---|
| Milestone | `.planning/milestones/<slug>/DESIGN.md` + `.planning/MILESTONE-CONTEXT.md` |
| Phase | `.planning/phases/<NN-slug>/DESIGN.md` |

In supervised runs, write only under the phase's declared `outputs:`. If the work needs any other file, escalate instead, and report any stray write as `out_of_scope_writes`.

**What to write.** If cp already scaffolded a file, fill it in place and keep its frontmatter keys.

- **DESIGN.md** is a decision record in the shape of cp's DESIGN.md template (scaffolded copies already carry its headings):
  - Sections: Status, Context, Decision, and Consequences; then Architecture, Components (name, purpose, interface, dependencies), Data Flow, Error Handling, and Testing Strategy.
  - Under Alternatives Considered, give each rejected approach with its verdict. Then add Open Questions and References.
  - Write `status: proposed`. Change it to `accepted` and add "Accepted on YYYY-MM-DD" after the user approves the written design.
- **MILESTONE-CONTEXT.md** (milestones only), in the shape of cp's MILESTONE-CONTEXT template:
  - Sections: Goals, In Scope, Out of Scope (with the reason for each exclusion), Constraints, and Proposed Phase Breakdown (2-10 phases that can each ship on their own).
  - Record decisions in a `## Locked decisions` table (`| Topic | Decision |`), one row per decision the user explicitly agreed to. The table replaces the template's `## Decisions Captured` list, so the file has only one decisions section.
- **A quick task's DESIGN.md** needs Approach and Done When, with observable criteria. Set `status: ready` only after the user explicitly confirms the written file.

**Git.** Follow the calling command's policy:

- **Supervised runs** (workflow `supervised: true`, including when you are its sub-agent): never run state-changing git (add, commit, stash, reset, checkout/restore, revert, push). `cp checkpoint` commits the phase's declared outputs.
- **Other runs:** commit the design files in one atomic commit when `.planning/config.json` sets `cp.behavior.atomic_commits` to true or the phase prompt says to commit. Use the prompt's message, or else `cp(<NN>-<MM>): <task name>`; cp's tick hook and reconcile recognise only the `cp(NN-MM):` prefix.
- **Always:** never push, and never discard work with `git checkout`, `reset`, or `stash`. To undo, edit the files.

## 7. Self-review the written design

Read the files with fresh eyes:

| Check | Look for |
|---|---|
| Completeness | "TBD", "TODO", `{...}` placeholders, leftover template comments, empty sections |
| Consistency | Sections that contradict each other, an architecture that doesn't match the features, DESIGN.md and MILESTONE-CONTEXT.md disagreeing |
| Clarity | A requirement two people could build differently: pick one reading and state it |
| Scope | Too broad for one implementation plan: decompose it |
| YAGNI | Features nobody asked for, speculative extension points, over-engineering |

Fix only issues that would cause real problems during planning: a missing section, a contradiction, or a requirement open to two readings. Don't polish wording. Fix issues inline; no re-review loop is needed. If your harness can dispatch subagents, you may also give a fresh-context reviewer the files and this table. Have it return **Approved** or **Issues Found**, listing each issue as `[section]: issue - why it matters for planning`. Fix the real issues it raises.

## 8. User reviews the written design

Ask (escalating through your caller if you can't ask directly): "Design written to `<paths>`. Please review it and tell me what to change before this phase completes." Wait for the answer. If the user asks for changes, edit, run the self-review again, and ask again. Continue only after explicit approval of the written document. Approval of an earlier section does not count, and silence or an unanswered question is never approval.

## 9. Stop at the phase boundary

Once the user approves the written design, you are done. Do not write an implementation plan, scaffold anything, start coding, or start another skill. The cp workflow decides what runs next.

**Summary.** In milestone runs, the stdin of `cp run mark-complete` overwrites the phase SUMMARY.md. Pipe the full summary (outputs written, decisions locked, approvals received) with the `invoked_skill:` line appended, not a short report. If the calling command writes the summary itself (e.g., `cp write-summary`), follow it and don't create a second summary file. In supervised runs where SUMMARY.md isn't a declared output, return its content in your result instead of writing it, ending with the same `invoked_skill:` line so the supervisor can pipe it to `cp run mark-complete`.

## Red flags: stop and return to the checklist

| Thought | Reality |
|---|---|
| "The request is detailed enough to skip questions" | Detailed is not agreed. Confirm purpose, constraints, and success criteria. |
| "It's just a config change" | The design is short, but the gate is the same. |
| "I'll ask everything at once to save time" | Ask one per message. A batch of questions gets partial answers. |
| "There's only one sensible approach" | Name 2-3 anyway. The comparison surfaces hidden constraints. |
| "A quick prototype will inform the design" | A prototype is implementation. Get past the gate first. |
| "The user liked the idea, so the design is approved" | Approval comes section by section, then on the written file. |
| "No answer came back, so I'll assume yes" | Silence is never approval. Escalate and stop. |
| "The planner can settle the open questions" | Resolve them now, or mark each one deferred with the reason. |

## Key principles

One question at a time. Multiple choice preferred. YAGNI ruthlessly. Explore 2-3 alternatives before settling. Validate incrementally: per section, then the written file. Be flexible and go back to clarify when something doesn't fit.

## When you finish
Report what you did and its evidence in the phase summary. End your `cp run mark-complete` summary with the `invoked_skill:` line the wave instruction asked for (`cp:fallback/brainstorming` when you followed this fallback).
