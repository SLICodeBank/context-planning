# Summary: 2026-12-19-fix-pre-merge-issues-stale-roadmap-v1-9-v1-10-in-progress-he

Completed: 2026-12-20T01:25:58.481Z

## Outcome

Done. Everything blocking `cp complete-milestone` for v1.9, v1.10 and v1.11 is fixed, along with the pre-existing bugs found on the way.

- **Single ✓.** `lib/project-update.js` `mark-validated` no longer writes "✓ ✓" (d051078).
- **MILESTONE-CONTEXT ownership.** `lib/milestone.js` and `lib/lifecycle.js` now leave MILESTONE-CONTEXT.md alone when it belongs to another milestone. Slugs are compared in a canonical form, which fixes the 60-character trailing-dash mismatch (7aafbfb, 6697764). Completion also uses the canonical milestone name from ROADMAP.
- **Audit hint.** `lib/audit.js` invalid-base-commit now gives a valid fix (54c6f7a).
- **Planning data.** Base commits for phases 105, 114 and 115 are now valid SHAs. The hand-added `Plans:` checkboxes under v1.11 phases 122–127 are removed (0f7b103).
- **Docs.** README Status says v1.11, and CHANGELOG 1.11.0 lists the fixes (c28caac, 12023a2).
- **Backlog.** Captured as inbox #9 (quick-run slug split) and #10 (reconcile and invalid base commits).

Verification:
- Full npm test exit 0; targeted tests rerun after the review fix.
- cplan audit: 0 HIGH, 0 MEDIUM.
- complete-milestone --dry-run exits 0 for all three milestones.
