# Third-Party Notices — context-planning fallback skills

The fallback skills bundled in this directory (`templates/fallback-skills/`)
are adapted from third-party work and used under the terms of the original
licenses reproduced below. Each skill's `SKILL.md` frontmatter records its
exact upstream sources (`upstream_sources`: repo, path, commit `ref`,
license) and the date it was last synced (`last_synced`).

## obra/superpowers

- Source: https://github.com/obra/superpowers
- Commit: `f2cbfbefebbfef77321e4c9abc9e949826bea9d7` (superpowers 5.1.0)
- License: MIT
- Derived fallback skills: `brainstorming`, `writing-plans`,
  `subagent-driven-development`, `test-driven-development`, `code-review`,
  `systematic-debugging`, `verification-before-completion`,
  `dispatching-parallel-agents`
- Modified: rewritten for cp's `.planning/` workflow; upstream skill
  chaining, worktree, and harness-specific instructions removed; several
  upstream skills and supporting files condensed into single `SKILL.md`
  files.

```
MIT License

Copyright (c) 2025 Jesse Vincent

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
