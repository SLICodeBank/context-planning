# review (milestone code review)

Scope: `git diff 29aeec0..db0f349` (branch `feat/v1.11-built-in-fallback-skills`), reviewed by a dedicated
milestone reviewer subagent using the requesting-code-review template.

**Final verdict: Ready to merge — Yes.**

Findings and resolution:
- Important 1 — the per-phase attestation audit flagged legacy and `cp:manual/*` records as new MEDIUM
  findings after upgrade. Fixed in b4ac281:
  - Records now carry `attestation_version: 2`.
  - The per-phase check runs only for v2 records or where the v1.10 gate already applied.
  - `cp:manual/*` placeholders are skipped.
  - Covered by fixtures 15–16.
- Important 2 — an unmapped routing key known to another provider hid a skill that the active provider
  ships. Fixed in b4ac281:
  - The `_providerProbe` catalog check passes the name through unchanged.
  - An unprobe-able catalog keeps `requestedSkill`.
  - Regression test added.
- Minor items, all fixed (b4ac281, 126a98b, db0f349):
  - The legend line applies only on fallback waves.
  - The cached provider probe is used.
  - Symlinked skill folders are followed.
  - Dead `readInvokedSkill` removed.
  - Docs corrected:
    - doctor `(no mapping)` text;
    - `--diff` documented as a diffstat plus upstream HEAD;
    - audit scope;
    - the switch-off wording narrowed to "skill resolution and wave output".
- Not done (accepted by the reviewer): a byte-identical switch-off snapshot against a v1.10 baseline.
  The reviewer compared the output manually and it was identical.

Blockers before finalize: none. Full `npm test` is green after the fixes.

invoked_skill: requesting-code-review

