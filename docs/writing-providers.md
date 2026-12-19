# Writing a custom provider

A "provider" tells `cp` how to look up a skill for each workflow role.
Providers are defined in `.planning/config.json` (under the top-level `cp` key):

```json
{
  "workflow_provider": "my-provider",
  "providers": {
    "my-provider": {
      "description": "...",
      "detect": {
        "any_of": [".claude/plugins/my-thing", "some/sentinel/path"]
      },
      "skills": {
        "brainstorm": "my-brainstorm-skill",
        "plan":       "my-plan-skill",
        "execute":    "my-execute-skill",
        "review":     "my-review-skill",
        "finish":     "my-finish-skill",
        "worktree":   "my-worktree-skill",
        "tdd":        "my-tdd-skill",
        "debug":      "my-debug-skill",
        "verify":     "my-verify-skill"
      }
    }
  }
}
```

## Required roles

Only `brainstorm`, `plan`, and `execute` are strictly required. The
others enrich the workflow but cp will skip them gracefully if absent.

| Role | When cp invokes it |
|---|---|
| `brainstorm` | `/cp-new-project`, `/cp-new-milestone` — refine intent |
| `plan` | `/cp-plan-phase`, `/cp-quick` — produce a task list |
| `execute` | `/cp-execute-phase`, `/cp-quick` — do the work |
| `execute_simple` | optional, lighter alternative to `execute` |
| `review` | between tasks if your provider supports it |
| `finish` | when a milestone/phase ships |
| `worktree` | create an isolated branch before risky work |
| `tdd` | during execute, if test-driven cycle is desired |
| `debug` | when verification fails |
| `verify` | confirm Success Criteria after execute |
| `parallel` | split independent work across concurrent subagents |
| `ui_design` | design, refine, or review a user interface |

## Detection

`cp` uses `detect.any_of` paths to decide whether a provider is "installed".
A path can be:

- Project-relative (e.g. `.github/skills/brainstorming`)
- User-home-relative (e.g. `.claude/plugins/my-thing`)

The first match counts. If none match, cp falls back to the `manual` provider
when `behavior.fall_back_to_manual_if_provider_missing` is `true`.

You can also force detection with `"detect": { "always": true }` (this is
what the built-in `manual` provider does).

## The `manual` provider

`manual` is always detected (`"detect": { "always": true }`) and maps every
role to a `cp:manual/<key>` placeholder (`plan` → `cp:manual/plan`,
`ui_design` → `cp:manual/ui_design`, ...). The placeholders are not loadable
skills: cp resolves them by alias to its bundled fallback skills, so a `plan`
phase points the agent at `cp:fallback/writing-plans`
(`templates/fallback-skills/writing-plans/SKILL.md`). `finish` and `worktree`
have no fallback skill and keep the short inline prompts in
`manual.prompts`; those prompts are also the last resort when nothing else
resolves. See
[Built-in fallback skills](../README.md#built-in-fallback-skills) for the
catalog.

## Fallback skills for custom providers

Your provider doesn't have to cover every role. While
`cp.behavior.builtin_fallback_skills` is `true` (the default), cp attaches a
bundled fallback skill when:

- your provider isn't detected;
- it's detected but the mapped skill isn't in its catalog (checked only when
  cp can find the provider's `skills/` directory on disk);
- a workflow uses a routing key your provider doesn't map but another
  provider does (e.g. `parallel` or `ui_design`).

Lookup is exact and never fuzzy or role-based. The candidates are the mapped
skill name, `cp:manual/<key>`, and the key itself; an exact fallback id match
on any candidate beats an alias match. The wave still lists
`invoke skill: <your skill>` first, so an installed skill always wins; the
fallback is only the "if unavailable" branch.

To give a custom key its own fallback, add
`.planning/fallback-skills/<id>/SKILL.md` and list the key (or the mapped
skill name) in its `aliases:` frontmatter. Run `cp doctor` to see
`→ cp:fallback/<id>` next to each canonical role that would fall back.

## Adding a provider

1. Edit `.planning/config.json` (under the top-level `cp` key) and add your entry under `providers`.
2. Optionally set `workflow_provider` to your new entry.
3. Run `cp doctor` to confirm the detection passes.

There is no code to write — providers are pure config.
