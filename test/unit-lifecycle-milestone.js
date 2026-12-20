'use strict';

/**
 * Tests for lib/lifecycle.js — statusReport and completeMilestone (part 2 of 3;
 * see also unit-lifecycle.js and unit-lifecycle-scaffold.js).
 *
 * Verifies that:
 *   - statusReport finds the in-progress milestone and next pending plan
 *   - completeMilestone fails with structured reason if incomplete
 *   - completeMilestone produces correct actions list
 *   - completeMilestone dry-run doesn't touch disk
 *   - completeMilestone real run writes, collapses, clears, commits
 *   - completeMilestone honours MILESTONE-CONTEXT.md ownership
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');

const lifecycle = require('../lib/lifecycle');
const paths = require('../lib/paths');
const { ok, section, finish, freshProject } = require('./helpers/lifecycle-fixtures');

// ---------- statusReport ----------

section('statusReport');
{
  const root = freshProject('status');
  const s = lifecycle.statusReport(root);
  ok('ok=true', s.ok);
  ok('finds in-progress milestone "v0.1 Hi"', s.milestone === 'v0.1 Hi');
  ok('milestoneStatus=in-progress', s.milestoneStatus === 'in-progress');
  ok('one phase listed', s.phases.length === 1);
  ok('phase 1 has 0/2 plans done initially', s.phases[0].done === 0 && s.phases[0].total === 2);
  ok('nextPlan = 01-01', s.nextPlan && s.nextPlan.planId === '01-01');

  lifecycle.tickPlan(root, '01-01', { dryRun: false, force: true });
  const s2 = lifecycle.statusReport(root);
  ok('after tick 01-01: nextPlan = 01-02', s2.nextPlan.planId === '01-02');
  ok('after tick 01-01: 1/2 done', s2.phases[0].done === 1);

  lifecycle.tickPlan(root, '01-02', { force: true });
  const s3 = lifecycle.statusReport(root);
  ok('after both ticked: nextPlan=null', s3.nextPlan === null);
}

{
  // Missing roadmap
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cp-empty-'));
  const r = lifecycle.statusReport(root);
  ok('missing roadmap → ok:false', !r.ok && /missing/i.test(r.error));
}

// ---------- completeMilestone ----------

section('completeMilestone');
{
  // Incomplete → fails with structured reason
  const root = freshProject('incomplete');
  const r = lifecycle.completeMilestone(root, { noCommit: true });
  ok('incomplete returns ok:false reason:incomplete', !r.ok && r.reason === 'incomplete');
  ok('verify.reports has 1 phase', r.verify.reports.length === 1);
  ok('reports plansDone=0/2', r.verify.reports[0].plansDone === 0);
  ok('reports summariesMissing 01-01, 01-02', r.verify.reports[0].summariesMissing.length === 2);
}

{
  // Complete flow.
  const root = freshProject('complete');
  // v0.8 P3: pre-create src/a.js + src/b.js so the existence check passes.
  fs.mkdirSync(path.join(root, 'src'), { recursive: true });
  fs.writeFileSync(path.join(root, 'src', 'a.js'), '// stub\n');
  fs.writeFileSync(path.join(root, 'src', 'b.js'), '// stub\n');
  lifecycle.tickPlan(root, '01-01', { force: true });
  lifecycle.tickPlan(root, '01-02', { force: true });
  lifecycle.writeSummary(root, '01-01', { subsystem: 'g', tags: ['cli'], requires: [], provides: ['hello'], 'key-files': { created: ['src/a.js'], modified: [] }, 'requirements-completed': ['hello'], 'key-decisions': ['x'], 'patterns-established': [], duration: '2min' });
  lifecycle.writeSummary(root, '01-02', { subsystem: 'g', tags: ['cli'], requires: ['hello'], provides: ['bye'], 'key-files': { created: ['src/b.js'], modified: [] }, 'requirements-completed': ['bye'], 'key-decisions': [], 'patterns-established': ['p1'], duration: '1min' });

  // Dry-run first.
  const dry = lifecycle.completeMilestone(root, { dryRun: true, noCommit: true, noAudit: true });
  ok('dry-run ok=true', dry.ok);
  ok('dry-run dryRun=true', dry.dryRun === true);
  ok('dry-run did NOT write MILESTONES.md', !fs.existsSync(path.join(root, '.planning', 'MILESTONES.md')));
  ok('dry-run did NOT delete MILESTONE-CONTEXT.md', fs.existsSync(path.join(root, '.planning', 'MILESTONE-CONTEXT.md')));
  ok('dry-run actions length 5 (MILESTONES write + ROADMAP write + DESIGN write + STATE write + MC delete)', dry.actions.length === 5);
  ok('dry-run includes milestone DESIGN.md write',
    dry.actions.some((a) => a.kind === 'write' && /[\\/]milestones[\\/]v0-1-hi[\\/]DESIGN\.md$/.test(a.path)));

  // Real run.
  const real = lifecycle.completeMilestone(root, { noCommit: true, noAudit: true });
  ok('real run ok=true', real.ok);
  ok('milestone="v0.1 Hi"', real.milestone === 'v0.1 Hi');
  ok('aggregated subsystem=greet (singular -> array)', real.agg.subsystems.includes('g'));
  ok('aggregated 2 files created', real.agg.filesCreated.length === 2);
  ok('MILESTONES.md created', fs.existsSync(path.join(root, '.planning', 'MILESTONES.md')));
  const milestonesContent = fs.readFileSync(path.join(root, '.planning', 'MILESTONES.md'), 'utf8');
  ok('MILESTONES.md contains "v0.1 Hi  — shipped"', /v0\.1 Hi\s+—\s+shipped/.test(milestonesContent));
  ok('MILESTONE-CONTEXT.md deleted', !fs.existsSync(path.join(root, '.planning', 'MILESTONE-CONTEXT.md')));
  const roadmapAfter = fs.readFileSync(path.join(root, '.planning', 'ROADMAP.md'), 'utf8');
  ok('ROADMAP wrapped in <details>', /<details>[\s\S]*v0\.1 Hi[\s\S]*<\/details>/.test(roadmapAfter));
  const stateAfter = fs.readFileSync(path.join(root, '.planning', 'STATE.md'), 'utf8');
  ok('STATE Status -> Idle', /Status:\s+Idle/.test(stateAfter));
  ok('STATE Last activity references milestone', /Last activity:\s+\d{4}-\d{2}-\d{2}\s+—\s+shipped v0\.1 Hi/.test(stateAfter));

  // Idempotency on already-shipped: findMilestoneInRoadmap should still find it
  // (status reports as shipped); but verifyMilestoneComplete still ok=true →
  // completeMilestone will create a SECOND digest. That's user error and the
  // current behavior; just make sure we don't crash.
  const replay = lifecycle.completeMilestone(root, { name: 'v0.1 Hi', noCommit: true, noAudit: true });
  ok('replay does not crash (idempotent for caller)', replay.ok === true || replay.ok === false);
}

{
  // No current milestone case
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cp-noms-'));
  execSync('git init -q -b main', { cwd: root });
  execSync('git config user.email t@l && git config user.name t', { cwd: root });
  fs.mkdirSync(path.join(root, '.planning'), { recursive: true });
  fs.writeFileSync(path.join(root, '.planning', 'ROADMAP.md'), `# x\n\n## Phases\n\nno milestones here.\n`);
  const r = lifecycle.completeMilestone(root, { noCommit: true });
  ok('no current milestone → reason:no-current-milestone', !r.ok && r.reason === 'no-current-milestone');
  ok('hint present', typeof r.hint === 'string');
}

{
  // Explicit --name for unknown milestone
  const root = freshProject('badname');
  const r = lifecycle.completeMilestone(root, { name: 'v99 Nope', noCommit: true });
  ok('unknown name → reason:milestone-not-found', !r.ok && r.reason === 'milestone-not-found');
}

// ---------- completeMilestone: MILESTONE-CONTEXT.md ownership ----------

function completedProject(suffix, contextBody) {
  const root = freshProject(suffix);
  lifecycle.tickPlan(root, '01-01', { force: true });
  lifecycle.tickPlan(root, '01-02', { force: true });
  lifecycle.writeSummary(root, '01-01', { subsystem: 'g' });
  lifecycle.writeSummary(root, '01-02', { subsystem: 'g' });
  fs.writeFileSync(path.join(root, '.planning', 'MILESTONE-CONTEXT.md'), contextBody);
  return root;
}

section('completeMilestone: MILESTONE-CONTEXT.md owned by another milestone is left alone');
{
  const body = '# MILESTONE-CONTEXT\n\n> Active milestone: **v0.2 Next**\n> Slug: `v0-2-next`\n\nNext brainstorm.\n';
  const root = completedProject('ctx-foreign', body);
  const ctxPath = path.join(root, '.planning', 'MILESTONE-CONTEXT.md');
  const designPath = paths.milestoneDesignFile('v0.1 Hi', root);
  const r = lifecycle.completeMilestone(root, { noCommit: true, noAudit: true });
  ok('complete ok', r.ok === true);
  ok('MILESTONE-CONTEXT.md still exists, unchanged',
    fs.existsSync(ctxPath) && fs.readFileSync(ctxPath, 'utf8') === body);
  ok('v0.1 Hi DESIGN.md not created', !fs.existsSync(designPath));
  ok('no write/delete action touches the context or DESIGN.md',
    !r.actions.some((a) => (a.kind === 'write' || a.kind === 'delete') && (a.path === ctxPath || a.path === designPath)));
  const skip = r.actions.find((a) => a.kind === 'skip' && a.label === 'promote-milestone-context');
  ok('skip action names the owning milestone',
    !!skip && skip.path === ctxPath && skip.reason === 'MILESTONE-CONTEXT.md belongs to v0-2-next',
    JSON.stringify(skip));
}

section('completeMilestone: MILESTONE-CONTEXT.md owned by this milestone is promoted');
{
  const root = completedProject('ctx-own', '**Slug:** `v0-1-hi`\n\nQ: own brainstorm?\n');
  const ctxPath = path.join(root, '.planning', 'MILESTONE-CONTEXT.md');
  const designPath = paths.milestoneDesignFile('v0.1 Hi', root);
  const r = lifecycle.completeMilestone(root, { noCommit: true, noAudit: true });
  ok('complete ok', r.ok === true);
  ok('promoted into v0.1 Hi DESIGN.md',
    fs.existsSync(designPath) && fs.readFileSync(designPath, 'utf8').includes('Q: own brainstorm?'));
  ok('MILESTONE-CONTEXT.md deleted', !fs.existsSync(ctxPath));
}

section('completeMilestone: partial --name promotes into the resolved milestone DESIGN.md');
{
  const root = completedProject('ctx-partial', '# Milestone Context: v0.1 Hi\n\nQ: partial name?\n');
  const ctxPath = path.join(root, '.planning', 'MILESTONE-CONTEXT.md');
  const designPath = paths.milestoneDesignFile('v0.1 Hi', root);
  const r = lifecycle.completeMilestone(root, { name: 'Hi', noCommit: true, noAudit: true });
  ok('complete ok', r.ok === true && r.milestone === 'v0.1 Hi');
  ok('promoted into v0.1 Hi DESIGN.md',
    fs.existsSync(designPath) && fs.readFileSync(designPath, 'utf8').includes('Q: partial name?'));
  ok('MILESTONE-CONTEXT.md deleted', !fs.existsSync(ctxPath));
}

section('completeMilestone: MILESTONE-CONTEXT.md without owner marker keeps legacy promote + delete');
{
  const root = completedProject('ctx-legacy', '# Brainstorm\n\nQ: legacy?\n');
  const ctxPath = path.join(root, '.planning', 'MILESTONE-CONTEXT.md');
  const designPath = paths.milestoneDesignFile('v0.1 Hi', root);
  const r = lifecycle.completeMilestone(root, { noCommit: true, noAudit: true });
  ok('complete ok', r.ok === true);
  ok('promoted into v0.1 Hi DESIGN.md',
    fs.existsSync(designPath) && fs.readFileSync(designPath, 'utf8').includes('Q: legacy?'));
  ok('MILESTONE-CONTEXT.md deleted', !fs.existsSync(ctxPath));
}

section('completeMilestone: 60-char slug cut with a trailing dash still matches its owner');
{
  const longName = 'v2.0 Supervisor dispatch contract and registry aware routin quick tasks';
  const dirSlug = paths.milestoneSlug(longName);
  ok('fixture slug is cut at 60 chars with a trailing dash', dirSlug.length === 60 && dirSlug.endsWith('-'), dirSlug);
  const headers = { slug: `> Slug: \`${dirSlug}\``, heading: `# Milestone Context: ${longName}` };
  for (const [form, header] of Object.entries(headers)) {
    const root = completedProject(`ctx-long-${form}`, `${header}\n\nQ: long ${form}?\n`);
    const roadmapPath = path.join(root, '.planning', 'ROADMAP.md');
    fs.writeFileSync(roadmapPath, fs.readFileSync(roadmapPath, 'utf8').replace('v0.1 Hi', longName));
    const ctxPath = path.join(root, '.planning', 'MILESTONE-CONTEXT.md');
    const designPath = paths.milestoneDesignFile(longName, root);
    const r = lifecycle.completeMilestone(root, { name: longName, noCommit: true, noAudit: true });
    ok(`${form}: complete ok`, r.ok === true && r.milestone === longName);
    ok(`${form}: promoted into the milestone DESIGN.md`,
      fs.existsSync(designPath) && fs.readFileSync(designPath, 'utf8').includes(`Q: long ${form}?`));
    ok(`${form}: MILESTONE-CONTEXT.md deleted`, !fs.existsSync(ctxPath));
  }
}

// ---------- commit integration ----------

section('completeMilestone w/ git commit');
{
  const root = freshProject('commit');
  lifecycle.tickPlan(root, '01-01', { force: true });
  lifecycle.tickPlan(root, '01-02', { force: true });
  lifecycle.writeSummary(root, '01-01', { subsystem: 'g' });
  lifecycle.writeSummary(root, '01-02', { subsystem: 'g' });
  const r = lifecycle.completeMilestone(root, { noAudit: true });
  ok('commit hash returned', typeof r.commit === 'string' && /^[0-9a-f]{6,}$/.test(r.commit));
  const log = execSync('git log -1 --format=%s', { cwd: root }).toString().trim();
  ok('commit message starts with "cp: /cp-complete-milestone"', log.startsWith('cp: /cp-complete-milestone'));
}

finish('unit-lifecycle-milestone');
