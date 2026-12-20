'use strict';

/**
 * Tests for lib/lifecycle.js — scaffolding and the completeMilestone gates
 * (part 3 of 3; see also unit-lifecycle.js and unit-lifecycle-milestone.js).
 *
 * Verifies that:
 *   - scaffoldMilestone and scaffoldPhase write the expected ROADMAP/PLAN shape
 *   - _priorPhaseAudit and the scaffoldPhase guard catch missing SUMMARYs
 *   - completeMilestone audit gate blocks, warns and bypasses as configured
 *   - completeMilestone regenerates the STATE.md banner after close
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');

const lifecycle = require('../lib/lifecycle');
const audit = require('../lib/audit');
const fm = require('../lib/frontmatter');
const paths = require('../lib/paths');
const milestone = require('../lib/milestone');
const { ok, section, finish, freshProject, captureStderr } = require('./helpers/lifecycle-fixtures');

// ---------- scaffoldMilestone ----------

section('scaffoldMilestone');
{
  const root = freshProject('sm-base');
  // Clear out the seeded milestone so we can scaffold a fresh one.
  fs.writeFileSync(path.join(root, '.planning', 'ROADMAP.md'),
    '# demo\n\n## Phases\n\n## Progress\n\n');
  const r = lifecycle.scaffoldMilestone(root, 'v0.2 Greet v2');
  ok('ok=true on first add', r.ok);
  ok('milestone name preserved', r.milestone === 'v0.2 Greet v2');
  ok('status defaults to in-progress', r.status === 'in-progress');
  ok('two actions emitted', r.actions.length === 2);
  const content = fs.readFileSync(path.join(root, '.planning', 'ROADMAP.md'), 'utf8');
  ok('heading injected with 🚧 emoji + (In Progress) suffix',
    content.includes('### 🚧 v0.2 Greet v2 (In Progress)'));
  // Round-trip: lib/milestone parser sees it.
  const found = milestone.findMilestoneInRoadmap(content, 'v0.2 Greet v2');
  ok('round-trip via findMilestoneInRoadmap', found && found.status === 'in-progress');
}

section('scaffoldMilestone refuses duplicate');
{
  const root = freshProject('sm-dup');
  // freshProject already has "v0.1 Hi" in-progress.
  const r = lifecycle.scaffoldMilestone(root, 'v0.1 Hi');
  ok('ok=false with reason:milestone-exists', !r.ok && r.reason === 'milestone-exists');
  ok('returns existing milestone meta', r.milestone === 'v0.1 Hi' && r.status === 'in-progress');
}

section('scaffoldMilestone --planned');
{
  const root = freshProject('sm-planned');
  fs.writeFileSync(path.join(root, '.planning', 'ROADMAP.md'),
    '# demo\n\n## Phases\n\n');
  const r = lifecycle.scaffoldMilestone(root, 'v0.5 Future', { status: 'planned' });
  ok('planned status accepted', r.ok && r.status === 'planned');
  const content = fs.readFileSync(path.join(root, '.planning', 'ROADMAP.md'), 'utf8');
  ok('emoji is 📋 with (Planned) suffix',
    content.includes('### 📋 v0.5 Future (Planned)'));
}

section('scaffoldMilestone --dry-run');
{
  const root = freshProject('sm-dry');
  fs.writeFileSync(path.join(root, '.planning', 'ROADMAP.md'),
    '# demo\n\n## Phases\n\n');
  const r = lifecycle.scaffoldMilestone(root, 'v0.3', { dryRun: true });
  ok('dryRun ok=true', r.ok && r.dryRun);
  const content = fs.readFileSync(path.join(root, '.planning', 'ROADMAP.md'), 'utf8');
  ok('disk unchanged in dry-run', !content.includes('v0.3'));
}

section('scaffoldMilestone errors on missing ## Phases');
{
  const root = freshProject('sm-no-phases');
  fs.writeFileSync(path.join(root, '.planning', 'ROADMAP.md'), '# demo\n\nno phases section\n');
  let threw = false;
  try { lifecycle.scaffoldMilestone(root, 'v1'); } catch (e) { threw = /no\s+`## Phases`/.test(e.message); }
  ok('throws with clear message when ## Phases missing', threw);
}

// v0.9 P36 regression: scaffoldMilestone must insert at the END of the
// `## Phases` section, not at the top. The top-insert bug caused
// complete-milestone to scoop all prior content into the new milestone.
section('scaffoldMilestone inserts at end of ## Phases section');
{
  const root = freshProject('sm-tail');
  // Seed roadmap with a prior collapsed milestone + loose phase heading +
  // a later `## Progress` H2 so we can verify the new heading lands
  // between the last sibling and the next H2 boundary.
  fs.writeFileSync(path.join(root, '.planning', 'ROADMAP.md'),
    '# demo\n\n## Phases\n\n' +
    '<details>\n<summary>✅ v0.1 Past (Phases 1-2) — SHIPPED 2026-05-01</summary>\n\n' +
    '### Phase 1: old\n\n### Phase 2: old\n\n</details>\n\n' +
    '## Progress\n\n- something\n');
  const r = lifecycle.scaffoldMilestone(root, 'v0.2 Next');
  ok('scaffold ok', r.ok);
  const content = fs.readFileSync(path.join(root, '.planning', 'ROADMAP.md'), 'utf8');
  const newIdx = content.indexOf('### 🚧 v0.2 Next');
  const detailsCloseIdx = content.lastIndexOf('</details>');
  const progressIdx = content.indexOf('## Progress');
  ok('new heading appears AFTER existing </details> block',
    newIdx > detailsCloseIdx);
  ok('new heading appears BEFORE the next ## H2',
    newIdx < progressIdx && newIdx !== -1);
}

// ---------- scaffoldPhase ----------

section('scaffoldPhase happy path');
{
  const root = freshProject('sp-base');
  // Remove the seeded phase 1 dir so we can scaffold a phase 2.
  const r = lifecycle.scaffoldPhase(root, '2', { name: 'Ship It', plans: 3 });
  ok('ok=true', r.ok);
  ok('phaseNum echoed', r.phaseNum === '2');
  ok('milestone resolved to active', r.milestone === 'v0.1 Hi');
  ok('plans list returned', JSON.stringify(r.plans) === '["02-01","02-02","02-03"]');
  ok('four actions emitted (ROADMAP + PLAN + DESIGN + REVIEW-LOG)', r.actions.length === 4);
  ok('phase dir created', fs.existsSync(r.phaseDir) && r.phaseDir.endsWith('02-ship-it'));
  ok('PLAN.md created', fs.existsSync(path.join(r.phaseDir, 'PLAN.md')));
  const planContent = fs.readFileSync(path.join(r.phaseDir, 'PLAN.md'), 'utf8');
  const planFm = fm.parse(planContent).frontmatter;
  ok('PLAN.md frontmatter has phase + milestone',
    planFm.phase === '2' && planFm.milestone === 'v0.1 Hi');
  ok('PLAN.md lists generated plans',
    planContent.includes('- [ ] 02-01:') && planContent.includes('- [ ] 02-03:'));
  // ROADMAP got the phase heading + checkboxes.
  const rmap = fs.readFileSync(path.join(root, '.planning', 'ROADMAP.md'), 'utf8');
  ok('ROADMAP has new ### Phase 2: heading', rmap.includes('### Phase 2: Ship It'));
  ok('ROADMAP has 02-01..02-03 checkboxes',
    rmap.includes('- [ ] 02-01: TBD') && rmap.includes('- [ ] 02-03: TBD'));
}

section('scaffoldPhase preserves colon-bearing names and the base-commit');
{
  const root = freshProject('sp-base-commit');
  const milestoneName = 'v1: containerd';
  const phaseName = 'Phase 1: containerd mode';
  ok('milestone scaffold succeeds', lifecycle.scaffoldMilestone(root, milestoneName).ok);
  const r = lifecycle.scaffoldPhase(root, '3', { name: phaseName, milestone: milestoneName, plans: 1 });
  ok('scaffold ok', r.ok);
  for (const [label, file] of [
    ['phase PLAN', path.join(r.phaseDir, 'PLAN.md')],
    ['phase DESIGN', path.join(r.phaseDir, 'DESIGN.md')],
    ['phase REVIEW-LOG', path.join(r.phaseDir, 'REVIEW-LOG.md')],
    ['milestone DESIGN', paths.milestoneDesignFile(milestoneName, root)],
  ]) {
    const parsed = fm.parse(fs.readFileSync(file, 'utf8'));
    ok(`${label} parses without repair`, parsed.parseError === null && parsed.repaired === undefined);
    ok(`${label} preserves the milestone name`, parsed.frontmatter.milestone === milestoneName);
  }

  const planContent = fs.readFileSync(path.join(r.phaseDir, 'PLAN.md'), 'utf8');
  const planFm = fm.parse(planContent).frontmatter;
  ok('PLAN frontmatter preserves the phase name', planFm.name === phaseName);
  const head = execSync('git rev-parse HEAD', { cwd: root, encoding: 'utf8' }).trim();
  ok('base-commit matches `git rev-parse HEAD` of repo', planFm['base-commit'] === head);
  ok('template comment line stripped after stamping',
    !planContent.includes('# base-commit stamped by'));
  ok('other frontmatter keys preserved',
    planFm.phase === '3' && planFm.status === 'in-progress');
  const auditResult = audit.runAudit(root, { phase: '3' });
  ok('audit does not report missing-base-commit',
    !auditResult.findings.some((f) => f.id === 'missing-base-commit'));
}

section('scaffoldPhase omits base-commit cleanly when git unavailable');
{
  // Simulate "no git" by pointing scaffold at a non-git tmp dir that has
  // a complete cp .planning skeleton but no git history.
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cp-no-git-'));
  fs.mkdirSync(path.join(root, '.planning'), { recursive: true });
  fs.writeFileSync(path.join(root, '.planning', 'ROADMAP.md'),
    '# demo\n\n## Phases\n\n### \uD83D\uDEA7 v0.1 Hi (In Progress)\n\nGoal: t.\n\n');
  const r = lifecycle.scaffoldPhase(root, '1', { name: 'Solo', plans: 1 });
  ok('scaffold ok in non-git dir', r.ok);
  const planContent = fs.readFileSync(path.join(r.phaseDir, 'PLAN.md'), 'utf8');
  ok('PLAN.md has no base-commit field', !/^base-commit:/m.test(planContent));
  ok('template comment retained (signals git was unavailable)',
    planContent.includes('# base-commit stamped by'));
}

section('scaffoldPhase decimal phase number');
{
  const root = freshProject('sp-decimal');
  const r = lifecycle.scaffoldPhase(root, '1.5', { name: 'Hotfix', plans: 1 });
  ok('ok=true for decimal', r.ok);
  ok('plan id uses decimal phase', r.plans[0] === '1.5-01');
  ok('dir name preserves decimal', path.basename(r.phaseDir) === '1.5-hotfix');
}

section('scaffoldPhase refuses duplicate phase number');
{
  const root = freshProject('sp-dup');
  // Phase 1 dir already exists in fixture.
  const r = lifecycle.scaffoldPhase(root, '1', { name: 'Greet again' });
  ok('ok=false with reason:phase-exists', !r.ok && r.reason === 'phase-exists');
}

section('scaffoldPhase fails when no active milestone');
{
  const root = freshProject('sp-no-ms');
  fs.writeFileSync(path.join(root, '.planning', 'ROADMAP.md'),
    '# demo\n\n## Phases\n\n## Progress\n\n');
  // Use a fresh phase number (the seeded 01-greet would trigger phase-exists first).
  const r = lifecycle.scaffoldPhase(root, '9', { name: 'X' });
  ok('reason:no-active-milestone', !r.ok && r.reason === 'no-active-milestone');
}

section('scaffoldPhase --milestone selects by name');
{
  const root = freshProject('sp-target');
  // Add a second planned milestone.
  lifecycle.scaffoldMilestone(root, 'v0.2 Later', { status: 'planned' });
  const r = lifecycle.scaffoldPhase(root, '5', { name: 'Future', milestone: 'v0.2', plans: 1 });
  ok('targets the named milestone, not the active one',
    r.ok && r.milestone === 'v0.2 Later');
}

section('scaffoldPhase --dry-run');
{
  const root = freshProject('sp-dry');
  const r = lifecycle.scaffoldPhase(root, '7', { name: 'D', plans: 1, dryRun: true });
  ok('dryRun ok=true', r.ok && r.dryRun);
  ok('phase dir NOT created in dry-run', !fs.existsSync(r.phaseDir));
  const rmap = fs.readFileSync(path.join(root, '.planning', 'ROADMAP.md'), 'utf8');
  ok('ROADMAP unchanged in dry-run', !rmap.includes('### Phase 7:'));
}

section('scaffold + tick + complete round-trip');
{
  const root = freshProject('sp-roundtrip');
  // Replace seeded ROADMAP with an empty Phases shape, then scaffold from scratch.
  fs.writeFileSync(path.join(root, '.planning', 'ROADMAP.md'),
    '# demo\n\n## Phases\n\n## Progress\n\n');
  // Remove seeded phase dir
  fs.rmSync(path.join(root, '.planning', 'phases', '01-greet'), { recursive: true, force: true });
  // Scaffold
  let r = lifecycle.scaffoldMilestone(root, 'v0.1 Round');
  ok('scaffold milestone ok', r.ok);
  r = lifecycle.scaffoldPhase(root, '1', { name: 'Only', plans: 1 });
  ok('scaffold phase ok', r.ok);
  // Tick the only plan
  lifecycle.tickPlan(root, '01-01', { force: true });
  // Write a SUMMARY so complete-milestone passes verification
  lifecycle.writeSummary(root, '01-01', { subsystem: 'only' });
  // Complete
  const cm = lifecycle.completeMilestone(root, { noCommit: true, noAudit: true });
  ok('complete-milestone succeeds on scaffolded shape', cm.ok);
}

// ---------- end scaffolding tests ----------

// ---------- v0.8 P6 (Phase 22): _priorPhaseAudit + scaffoldPhase guard ----------

section('_priorPhaseAudit: returns null when no prior phase exists');
{
  const root = freshProject('p6-noprior');
  // Seeded phase is 01-greet; query phase '1' → no prior.
  const audit = lifecycle._priorPhaseAudit(root, '1');
  ok('null when N == smallest phase', audit === null,
    `got ${JSON.stringify(audit)}`);
}

section('_priorPhaseAudit: returns null when phases/ missing');
{
  const root = freshProject('p6-nophasesdir');
  fs.rmSync(path.join(root, '.planning', 'phases'), { recursive: true, force: true });
  const audit = lifecycle._priorPhaseAudit(root, '2');
  ok('null when phases/ missing', audit === null);
}

section('_priorPhaseAudit: empty ticked when no x checkboxes');
{
  const root = freshProject('p6-noticks');
  // Add phase 2 so that querying '3' finds phase '2' (which has no plans
  // ticked in freshProject defaults).
  lifecycle.scaffoldPhase(root, '2', { name: 'Two', plans: 1 });
  const audit = lifecycle._priorPhaseAudit(root, '3');
  ok('priorPhase = "2"', audit && audit.priorPhase === '2',
    `got ${JSON.stringify(audit)}`);
  ok('ticked is empty', audit.ticked.length === 0);
  ok('no missing summaries', audit.missingSummaries.length === 0);
}

section('_priorPhaseAudit: detects ticked-without-summary plans');
{
  const root = freshProject('p6-drift');
  // Tick both seeded plans without writing SUMMARY.
  lifecycle.tickPlan(root, '01-01', { force: true });
  lifecycle.tickPlan(root, '01-02', { force: true });
  // Add phase 2 so the audit for phase 3 sees phase 2... but wait, we want
  // the audit for phase 2 to see phase 1. Use phase '2'.
  const audit = lifecycle._priorPhaseAudit(root, '2');
  ok('priorPhase = "1"', audit && audit.priorPhase === '1');
  ok('both plans ticked', audit.ticked.length === 2,
    `ticked=${JSON.stringify(audit.ticked)}`);
  ok('both summaries missing', audit.missingSummaries.length === 2);
  ok('missing list correct', audit.missingSummaries.includes('01-01') && audit.missingSummaries.includes('01-02'));
}

section('_priorPhaseAudit: clear after SUMMARYs written');
{
  const root = freshProject('p6-clean');
  lifecycle.tickPlan(root, '01-01', { force: true });
  lifecycle.tickPlan(root, '01-02', { force: true });
  lifecycle.writeSummary(root, '01-01', { subsystem: 'g', 'key-decisions': ['d'] });
  lifecycle.writeSummary(root, '01-02', { subsystem: 'g', 'key-decisions': ['d'] });
  const audit = lifecycle._priorPhaseAudit(root, '2');
  ok('no missing summaries when all SUMMARY files exist', audit.missingSummaries.length === 0,
    `missing=${JSON.stringify(audit.missingSummaries)}`);
}

section('scaffoldPhase refuses when prior phase has missing SUMMARYs');
{
  const root = freshProject('p6-refuse');
  lifecycle.tickPlan(root, '01-01', { force: true });
  // No SUMMARY written. Try to scaffold phase 2.
  const r = lifecycle.scaffoldPhase(root, '2', { name: 'Two', plans: 1 });
  ok('not ok', !r.ok);
  ok('reason = prior-phase-incomplete', r.reason === 'prior-phase-incomplete',
    `reason=${r.reason}`);
  ok('priorPhase = 1', r.priorPhase === '1');
  ok('missingSummaries includes 01-01', r.missingSummaries.includes('01-01'));
  ok('actions empty', r.actions.length === 0);
  // Verify ROADMAP NOT mutated
  const roadmap = fs.readFileSync(path.join(root, '.planning', 'ROADMAP.md'), 'utf8');
  ok('ROADMAP unchanged (no Phase 2 heading)', !/^### Phase 2:/m.test(roadmap));
  // Verify no phase 2 dir
  const phaseDirs = fs.readdirSync(path.join(root, '.planning', 'phases'));
  ok('no phase 2 dir created', !phaseDirs.some((d) => /^02-/.test(d)));
}

section('scaffoldPhase succeeds when prior phase fully summarised');
{
  const root = freshProject('p6-allow');
  lifecycle.tickPlan(root, '01-01', { force: true });
  lifecycle.tickPlan(root, '01-02', { force: true });
  lifecycle.writeSummary(root, '01-01', { subsystem: 'g', 'key-decisions': ['d'] });
  lifecycle.writeSummary(root, '01-02', { subsystem: 'g', 'key-decisions': ['d'] });
  const r = lifecycle.scaffoldPhase(root, '2', { name: 'Two', plans: 1 });
  ok('ok', r.ok, `${JSON.stringify(r)}`);
  ok('phaseNum = 2', r.phaseNum === '2');
}

section('scaffoldPhase --force bypasses the audit');
{
  const root = freshProject('p6-force');
  lifecycle.tickPlan(root, '01-01', { force: true });
  // Don't write SUMMARY. Force should still let it through.
  const r = lifecycle.scaffoldPhase(root, '2', { name: 'Two', plans: 1, force: true });
  ok('ok with --force', r.ok, `${JSON.stringify(r)}`);
}

section('scaffoldPhase first phase (no prior) succeeds even without summaries');
{
  const root = freshProject('p6-firstphase');
  // Wipe seeded phase 1 dir so phase 1 is brand-new.
  fs.rmSync(path.join(root, '.planning', 'phases', '01-greet'), { recursive: true, force: true });
  // Also need to clear the seeded `### Phase 1:` from ROADMAP so it's not "phase exists"
  // Rebuild ROADMAP empty-shape:
  fs.writeFileSync(path.join(root, '.planning', 'ROADMAP.md'),
    '# demo\n\n## Phases\n\n### 🚧 v0.1 Hi (In Progress)\n\n## Progress\n\n');
  const r = lifecycle.scaffoldPhase(root, '1', { name: 'First', plans: 1 });
  ok('ok for first phase', r.ok, `${JSON.stringify(r)}`);
}


// ---------- v0.8 P7 (Phase 23): completeMilestone audit gate ----------

function setupCompletableProject(suffix) {
  const root = freshProject('p7-' + suffix);
  fs.mkdirSync(path.join(root, 'src'), { recursive: true });
  fs.writeFileSync(path.join(root, 'src', 'a.js'), '// a\n');
  fs.writeFileSync(path.join(root, 'src', 'b.js'), '// b\n');
  lifecycle.tickPlan(root, '01-01', { force: true });
  lifecycle.tickPlan(root, '01-02', { force: true });
  lifecycle.writeSummary(root, '01-01', { subsystem: 'g', tags: [], requires: [], provides: ['hi'], 'key-files': { created: ['src/a.js'], modified: [] }, 'requirements-completed': ['hi'], 'key-decisions': ['x'], 'patterns-established': [], duration: '1m' });
  lifecycle.writeSummary(root, '01-02', { subsystem: 'g', tags: [], requires: [], provides: ['bye'], 'key-files': { created: ['src/b.js'], modified: [] }, 'requirements-completed': ['bye'], 'key-decisions': ['y'], 'patterns-established': [], duration: '1m' });
  return root;
}

section('completeMilestone audit gate: refuses on MEDIUM (default)');
{
  // freshProject seeds PLAN.md WITHOUT base-commit → audit fires missing-base-commit MEDIUM.
  const root = setupCompletableProject('mediumblock');
  const r = lifecycle.completeMilestone(root, { noCommit: true });
  ok('ok=false', !r.ok);
  ok('reason audit-failed', r.reason === 'audit-failed');
  ok('blockingSeverity MEDIUM', r.blockingSeverity === 'MEDIUM');
  ok('audit present', r.audit && r.audit.summary.medium >= 1);
  ok('no actions', r.actions.length === 0);
  ok('MILESTONES.md NOT created', !fs.existsSync(path.join(root, '.planning', 'MILESTONES.md')));
}

section('completeMilestone audit gate: --audit-warn allows MEDIUM');
{
  const root = setupCompletableProject('mediumwarn');
  const r = lifecycle.completeMilestone(root, { noCommit: true, auditWarn: true });
  ok('ok=true', r.ok, JSON.stringify(r).slice(0, 300));
  ok('audit recorded in result', r.audit && r.audit.summary.medium >= 1);
}

section('completeMilestone audit gate: noAudit bypasses');
{
  const root = setupCompletableProject('noauditbypass');
  const r = lifecycle.completeMilestone(root, { noCommit: true, noAudit: true });
  ok('ok=true', r.ok);
  ok('audit.skipped=true', r.audit && r.audit.skipped === true);
}

section('completeMilestone audit gate: HIGH blocks even with auditWarn');
{
  // Plant a HIGH: tick without SUMMARY. Use a project where verifyMilestoneComplete
  // ALSO fails — but we expect verify to refuse first. So instead, hand-craft
  // by ticking + summarising properly, then plant a stray ticked-without-summary
  // in a fake second phase OUTSIDE the milestone (audit is repo-wide).
  const root = setupCompletableProject('highblock');
  // Build a fake out-of-milestone phase 02 with a ticked plan and no summary.
  fs.mkdirSync(path.join(root, '.planning', 'phases', '02-extra'), { recursive: true });
  fs.writeFileSync(path.join(root, '.planning', 'phases', '02-extra', 'PLAN.md'),
    '---\nphase: "2"\nname: Extra\nbase-commit: ' + execSync('git rev-parse HEAD', { cwd: root }).toString().trim() + '\n---\n# Phase 2\n\n## Plans\n- [x] 02-01: stray\n');
  const r = lifecycle.completeMilestone(root, { noCommit: true, auditWarn: true });
  ok('ok=false', !r.ok);
  ok('reason audit-failed', r.reason === 'audit-failed');
  ok('blockingSeverity HIGH', r.blockingSeverity === 'HIGH');
  ok('audit has HIGH', r.audit.summary.high >= 1);
}

section('completeMilestone audit-error: runAudit throw → reason audit-error');
{
  const root = setupCompletableProject('audit-error');
  const audit = require('../lib/audit');
  const orig = audit.runAudit;
  audit.runAudit = function () { throw new Error('boom from test'); };
  try {
    const r = lifecycle.completeMilestone(root, { noCommit: true });
    ok('ok=false', !r.ok);
    ok('reason audit-error', r.reason === 'audit-error');
    ok('auditError captured', /boom from test/.test(r.auditError || ''));
    ok('no actions on audit-error', r.actions.length === 0);
  } finally {
    audit.runAudit = orig;
  }
}


// ---------- Bug C: STATE.md banner regeneration after complete-milestone ----------

section('completeMilestone: regenerates STATE.md derived banner after close (Bug C)');
{
  const root = setupCompletableProject('bugc-banner');
  const r = lifecycle.completeMilestone(root, { noCommit: true, noAudit: true });
  ok('complete-milestone ok', r.ok === true);
  const stateAfter = fs.readFileSync(path.join(root, '.planning', 'STATE.md'), 'utf8');
  // After close: no active milestone → deriveState returns idle with Phase: -
  ok('STATE banner shows Idle status', /Status:\s+Idle/.test(stateAfter));
  ok('STATE banner shows Phase: - (regenerated, not stale "0 (ready for next milestone)")',
    /^Phase:\s+-$/m.test(stateAfter));
  // totalPlans may be 2 from collapsed phases; Plan: 0 (the stale manual update) should not appear
  ok('STATE banner does NOT show stale Plan: 0', !/^Plan:\s+0$/m.test(stateAfter));
  ok('STATE banner shows Current focus: -', /^Current focus:\s+-$/m.test(stateAfter));
  ok('STATE banner shows Progress 0%', /Progress:.*0%/.test(stateAfter));
}

section('completeMilestone: warns stderr on regen failure, still exits ok (Bug C)');
{
  const root = setupCompletableProject('bugc-regen-throw');
  const state = require('../lib/state');
  const origRegen = state.regenerate;
  state.regenerate = () => { throw new Error('injected regen failure'); };
  let r;
  const stderr = captureStderr(() => {
    r = lifecycle.completeMilestone(root, { noCommit: true, noAudit: true });
  });
  state.regenerate = origRegen;
  ok('still ok=true when regen throws', r.ok === true);
  ok('stderr contains warning', /state regen failed/i.test(stderr),
    `stderr=${JSON.stringify(stderr)}`);
  ok('stderr names close-milestone context', /close-milestone/.test(stderr));
  ok('stderr includes error message', /injected regen failure/.test(stderr));
}

finish('unit-lifecycle-scaffold');
