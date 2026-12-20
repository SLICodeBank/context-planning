'use strict';

/**
 * Tests for lib/lifecycle.js — the v0.2 high-level CLI wrappers (part 1 of 3;
 * see also unit-lifecycle-milestone.js and unit-lifecycle-scaffold.js).
 *
 * Verifies that:
 *   - parsePlanId validates and normalises leading zeros
 *   - tickPlan updates BOTH ROADMAP and phase PLAN.md
 *   - tickPlan is idempotent
 *   - tickPlan --undo un-ticks
 *   - writeSummary writes the correct filename (no slug)
 *   - writeSummary normalises snake_case -> kebab-case aliases
 *   - writeSummary refuses to overwrite without overwrite:true
 *   - writeSummary fills phase/plan/completed defaults
 *   - writeSummary auto key-files, file-existence block and expected-vs-actual
 *     drift (v0.8 P2/P3/P5)
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');

const lifecycle = require('../lib/lifecycle');
const fm = require('../lib/frontmatter');
const milestone = require('../lib/milestone');
const { ok, section, finish, freshProject, projectWithBaseCommit, captureStderr } = require('./helpers/lifecycle-fixtures');

// ---------- parsePlanId ----------

section('parsePlanId');
ok('parses "01-02"', JSON.stringify(lifecycle.parsePlanId('01-02')) === JSON.stringify({ phaseNum: '1', planSeq: '02', id: '01-02' }));
ok('parses "10-03"', lifecycle.parsePlanId('10-03').phaseNum === '10');
ok('parses decimal "2.1-04"', lifecycle.parsePlanId('2.1-04').phaseNum === '2.1');
let threw = false;
try { lifecycle.parsePlanId('garbage'); } catch { threw = true; }
ok('throws on garbage', threw);

// ---------- tickPlan ----------

section('tickPlan');
{
  const root = freshProject('tick');
  const roadmapPath = path.join(root, '.planning', 'ROADMAP.md');
  const phaseDir = path.join(root, '.planning', 'phases', '01-greet');
  const planPath = path.join(phaseDir, 'PLAN.md');
  const roadmapBefore = fs.readFileSync(roadmapPath, 'utf8');
  const planBefore = fs.readFileSync(planPath, 'utf8');
  for (const dryRun of [false, true]) {
    let err = null;
    try { lifecycle.tickPlan(root, '01-01', { dryRun }); } catch (e) { err = e; }
    ok(`missing SUMMARY throws with recovery instructions (dryRun=${dryRun})`,
      err && err.message === 'Plan 01-01 has no 01-01-SUMMARY.md. Run `cp write-summary 01-01 --from <json>` first, or pass --force to tick anyway.',
      err?.message || 'no error thrown');
  }
  ok('missing SUMMARY leaves ROADMAP unchanged', fs.readFileSync(roadmapPath, 'utf8') === roadmapBefore);
  ok('missing SUMMARY leaves PLAN.md unchanged', fs.readFileSync(planPath, 'utf8') === planBefore);

  const r1 = lifecycle.tickPlan(root, '01-01', { force: true });
  ok('returns 2 actions (ROADMAP + phase PLAN)', r1.actions.length === 2);
  ok('ROADMAP changed', r1.roadmapChanged);
  ok('phase PLAN changed', r1.planChanged);
  const roadmapContent = fs.readFileSync(roadmapPath, 'utf8');
  ok('force ticks 01-01 without a SUMMARY', /-\s+\[x\]\s+01-01:/.test(roadmapContent));

  const r2 = lifecycle.tickPlan(root, '01-01', { force: true });
  ok('idempotent (no actions on repeat)', r2.actions.length === 0);

  const r3 = lifecycle.tickPlan(root, '01-01', { done: false });
  ok('done:false reverts without a SUMMARY', r3.actions.length === 2);
  const after = fs.readFileSync(roadmapPath, 'utf8');
  ok('ROADMAP has [ ] after un-tick', /-\s+\[ \]\s+01-01:/.test(after));

  let err = null;
  try { lifecycle.tickPlan(root, '99-99'); } catch (e) { err = e; }
  ok('errors on unknown phase', err && /not found/i.test(err.message));

  fs.writeFileSync(path.join(phaseDir, '01-02-SUMMARY.md'), '# Summary 01-02\n');
  const dry = lifecycle.tickPlan(root, '01-02', { dryRun: true });
  ok('dry-run returns actions without writing', dry.actions.length === 2);
  const stillClean = fs.readFileSync(roadmapPath, 'utf8');
  ok('dry-run did not write ROADMAP', !/-\s+\[x\]\s+01-02:/.test(stillClean));
  const ticked = lifecycle.tickPlan(root, '01-02');
  ok('ticks with a SUMMARY and no force', ticked.roadmapChanged && ticked.planChanged);
}

// ---------- writeSummary ----------

section('writeSummary');
{
  const root = freshProject('summary');
  // v0.8 P3: create the files this test references so existence check passes.
  fs.mkdirSync(path.join(root, 'src'), { recursive: true });
  fs.writeFileSync(path.join(root, 'src', 'a.js'), '// stub\n');
  fs.writeFileSync(path.join(root, 'src', 'b.js'), '// stub\n');

  // Write with kebab-case keys.
  const r1 = lifecycle.writeSummary(root, '01-01', {
    subsystem: 'greet',
    tags: ['cli'],
    'requirements-completed': ['say hello'],
    'key-files': { created: ['src/a.js'], modified: [] },
    duration: '2min',
  });
  ok('writes 01-01-SUMMARY.md (no slug)', /01-01-SUMMARY\.md$/.test(r1.path));
  const s1 = fm.parse(fs.readFileSync(r1.path, 'utf8'));
  ok('preserves subsystem (singular)', s1.frontmatter.subsystem === 'greet');
  ok('preserves key-files.created', s1.frontmatter['key-files'].created[0] === 'src/a.js');
  ok('backfills phase=1', s1.frontmatter.phase === 1);
  ok('backfills plan="01-01"', s1.frontmatter.plan === '01-01');
  ok('backfills completed (today)', typeof s1.frontmatter.completed === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s1.frontmatter.completed));

  // Write with snake_case keys → should normalise.
  const r2 = lifecycle.writeSummary(root, '01-02', {
    subsystems: ['greet'],            // singular alias
    tags: ['cli'],
    files_created: ['src/b.js'],      // -> key-files.created
    files_modified: ['src/a.js'],     // -> key-files.modified
    requirements_completed: ['say bye'],
    key_decisions: ['use console.log'],
    patterns_established: ['one file per cmd'],
    tech_stack: { added: ['node'] },
    duration: '1min',
  });
  const s2 = fm.parse(fs.readFileSync(r2.path, 'utf8'));
  ok('subsystems:[greet] -> subsystem:"greet"', s2.frontmatter.subsystem === 'greet');
  ok('files_created -> key-files.created', s2.frontmatter['key-files'].created[0] === 'src/b.js');
  ok('files_modified -> key-files.modified', s2.frontmatter['key-files'].modified[0] === 'src/a.js');
  ok('requirements_completed -> kebab', s2.frontmatter['requirements-completed'][0] === 'say bye');
  ok('key_decisions -> kebab', Array.isArray(s2.frontmatter['key-decisions']));
  ok('patterns_established -> kebab', Array.isArray(s2.frontmatter['patterns-established']));
  ok('tech_stack -> kebab', s2.frontmatter['tech-stack'].added[0] === 'node');

  // Refuses overwrite by default.
  let err = null;
  try { lifecycle.writeSummary(root, '01-01', { subsystem: 'x' }); } catch (e) { err = e; }
  ok('refuses overwrite without flag', err && /already exists/.test(err.message));

  // Overwrite works.
  const r3 = lifecycle.writeSummary(root, '01-01', { subsystem: 'updated' }, { overwrite: true });
  const s3 = fm.parse(fs.readFileSync(r3.path, 'utf8'));
  ok('overwrite:true rewrites', s3.frontmatter.subsystem === 'updated');

  // Dry-run.
  const root2 = freshProject('summary-dry');
  const dry = lifecycle.writeSummary(root2, '01-01', { subsystem: 'x' }, { dryRun: true });
  ok('dry-run returns path without writing', dry.action === 'dryrun' && !fs.existsSync(dry.path));

  // Body override.
  const r4 = lifecycle.writeSummary(root2, '01-01', { subsystem: 'y' }, { body: '# Custom body\n' });
  const s4Raw = fs.readFileSync(r4.path, 'utf8');
  ok('custom body honoured', /# Custom body/.test(s4Raw));
}

section('writeSummary stamps end-commit on SUMMARY.md (v0.8 P1)');
{
  const root = freshProject('summary-end-commit');
  const r = lifecycle.writeSummary(root, '01-01', {
    subsystem: 'foo',
    'key-decisions': ['decided x'],
  });
  const parsed = fm.parse(fs.readFileSync(r.path, 'utf8')).frontmatter;
  ok('end-commit field present', typeof parsed['end-commit'] === 'string',
    `frontmatter: ${JSON.stringify(parsed).slice(0, 200)}`);
  ok('end-commit is a 40-char hex SHA',
    typeof parsed['end-commit'] === 'string' && /^[0-9a-f]{40}$/i.test(parsed['end-commit']));
  const head = execSync('git rev-parse HEAD', { cwd: root, encoding: 'utf8' }).trim();
  ok('end-commit matches `git rev-parse HEAD`', parsed['end-commit'] === head);

  // Caller-supplied end-commit is respected (not overwritten).
  const r2 = lifecycle.writeSummary(root, '01-02', {
    subsystem: 'foo',
    'end-commit': 'feedfeedfeedfeedfeedfeedfeedfeedfeedfeed',
  });
  const parsed2 = fm.parse(fs.readFileSync(r2.path, 'utf8')).frontmatter;
  ok('caller-supplied end-commit is preserved',
    parsed2['end-commit'] === 'feedfeedfeedfeedfeedfeedfeedfeedfeedfeed');
}

section('writeSummary omits end-commit cleanly in a non-git directory');
{
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cp-ws-no-git-'));
  fs.mkdirSync(path.join(root, '.planning', 'phases', '01-only'), { recursive: true });
  fs.writeFileSync(path.join(root, '.planning', 'phases', '01-only', 'PLAN.md'),
    '---\nphase: "1"\nname: Only\n---\n# Phase 1\n');
  const r = lifecycle.writeSummary(root, '01-01', { subsystem: 'x' });
  const parsed = fm.parse(fs.readFileSync(r.path, 'utf8')).frontmatter;
  ok('end-commit field absent in non-git dir', !('end-commit' in parsed));
  // Existing v0.7 SUMMARY without end-commit parses cleanly via fm.parse.
  ok('SUMMARY still parses (forward-compat)', parsed.phase === 1 && parsed.plan === '01-01');
}

// ---------- v0.8 P2: auto key-files at write-time ----------

section('writeSummary auto-fills key-files from git diff (v0.8 P2)');
{
  const { root } = projectWithBaseCommit('happy');
  let result;
  const stderr = captureStderr(() => {
    result = lifecycle.writeSummary(root, '01-01', {
      subsystem: 'greet',
      'key-decisions': ['decided x'],
    });
  });
  const parsed = fm.parse(fs.readFileSync(result.path, 'utf8')).frontmatter;
  const kf = parsed['key-files'] || {};
  ok('key-files.created includes lib/new.js',
    Array.isArray(kf.created) && kf.created.includes('lib/new.js'),
    `created=${JSON.stringify(kf.created)}`);
  ok('key-files.modified includes README.md',
    Array.isArray(kf.modified) && kf.modified.includes('README.md'),
    `modified=${JSON.stringify(kf.modified)}`);
  ok('.planning/ files filtered out',
    !(kf.created || []).some((p) => p.startsWith('.planning/')) &&
    !(kf.modified || []).some((p) => p.startsWith('.planning/')),
    `kf=${JSON.stringify(kf)}`);
  ok('stderr notice emitted',
    /cp: key-files auto-filled \(\d+ files/.test(stderr),
    `stderr=${JSON.stringify(stderr)}`);
  ok('writeSummary result includes autoFill summary',
    result.autoFill && typeof result.autoFill.added === 'number' && result.autoFill.added > 0);
}

section('writeSummary auto-fill unions with caller-supplied key-files');
{
  const { root } = projectWithBaseCommit('union');
  // v0.8 P3 would block lib/caller.js + docs/preset.md (caller phantoms);
  // this test cares about union semantics, not existence — opt out.
  const result = lifecycle.writeSummary(root, '01-01', {
    subsystem: 'greet',
    'key-decisions': ['x'],
    'key-files': {
      created: ['lib/caller.js', 'lib/new.js'], // overlap with diff
      modified: ['docs/preset.md'],
    },
  }, { checkFileExistence: false });
  const kf = fm.parse(fs.readFileSync(result.path, 'utf8')).frontmatter['key-files'];
  // Caller arrays preserved; diff entries appended without duplicates.
  ok('caller created entries preserved', kf.created.includes('lib/caller.js'));
  ok('lib/new.js de-duped (single occurrence)',
    kf.created.filter((p) => p === 'lib/new.js').length === 1);
  ok('caller modified preserved', kf.modified.includes('docs/preset.md'));
  ok('diff modified merged in', kf.modified.includes('README.md'));
}

section('writeSummary { autoKeyFiles: false } opts out (v0.8 P2)');
{
  const { root } = projectWithBaseCommit('opt-out');
  let stderr;
  const result = (() => {
    let r;
    stderr = captureStderr(() => {
      r = lifecycle.writeSummary(root, '01-01', {
        subsystem: 'greet',
        'key-decisions': ['x'],
      }, { autoKeyFiles: false });
    });
    return r;
  })();
  const parsed = fm.parse(fs.readFileSync(result.path, 'utf8')).frontmatter;
  ok('no key-files written when caller did not supply any',
    !parsed['key-files'] || (
      (!parsed['key-files'].created || parsed['key-files'].created.length === 0) &&
      (!parsed['key-files'].modified || parsed['key-files'].modified.length === 0)
    ),
    `kf=${JSON.stringify(parsed['key-files'])}`);
  ok('no auto-fill stderr notice on opt-out',
    !/auto-filled/.test(stderr), `stderr=${JSON.stringify(stderr)}`);
  ok('result.autoFill.added === 0', result.autoFill && result.autoFill.added === 0);
}

section('writeSummary silently skips auto-fill when PLAN.md has no base-commit');
{
  // freshProject's PLAN.md has no base-commit by default.
  const root = freshProject('autofill-no-base');
  let stderr;
  const r = (() => {
    let res;
    stderr = captureStderr(() => {
      res = lifecycle.writeSummary(root, '01-01', {
        subsystem: 'greet',
        'key-decisions': ['x'],
      });
    });
    return res;
  })();
  ok('no stderr notice when base-commit absent',
    !/auto-filled/.test(stderr), `stderr=${JSON.stringify(stderr)}`);
  ok('result.autoFill.added === 0', r.autoFill && r.autoFill.added === 0);
}

// ---------- v0.8 P3 (Phase 19): file-existence hard-block ----------

section('writeSummary blocks phantom path in key-files.created (v0.8 P3)');
{
  const root = freshProject('p3-phantom-created');
  let err = null;
  try {
    lifecycle.writeSummary(root, '01-01', {
      subsystem: 'x',
      'key-decisions': ['x'],
      'key-files': { created: ['lib/phantom.js'], modified: [] },
    });
  } catch (e) { err = e; }
  ok('throws ValidationError', err && err.name === 'ValidationError',
    `err=${err && err.message}`);
  ok('error message mentions missing on disk',
    err && /missing on disk/.test(err.message));
  ok('error message names lib/phantom.js',
    err && /lib\/phantom\.js \(created\)/.test(err.message),
    `msg=${err && err.message}`);
  ok('error message suggests --no-file-check',
    err && /--no-file-check/.test(err.message));
}

section('writeSummary blocks phantom path in key-files.modified (v0.8 P3)');
{
  const root = freshProject('p3-phantom-modified');
  let err = null;
  try {
    lifecycle.writeSummary(root, '01-01', {
      subsystem: 'x',
      'key-decisions': ['x'],
      'key-files': { created: [], modified: ['docs/missing.md'] },
    });
  } catch (e) { err = e; }
  ok('throws ValidationError on modified phantom', err && err.name === 'ValidationError');
  ok('names docs/missing.md (modified)',
    err && /docs\/missing\.md \(modified\)/.test(err.message));
}

section('writeSummary error message lists ALL missing paths (v0.8 P3)');
{
  const root = freshProject('p3-multi');
  let err = null;
  try {
    lifecycle.writeSummary(root, '01-01', {
      subsystem: 'x',
      'key-decisions': ['x'],
      'key-files': {
        created: ['lib/a.js', 'lib/b.js'],
        modified: ['c.md'],
      },
    });
  } catch (e) { err = e; }
  ok('all three phantoms named', err &&
    /lib\/a\.js/.test(err.message) &&
    /lib\/b\.js/.test(err.message) &&
    /c\.md/.test(err.message),
    `msg=${err && err.message}`);
}

section('writeSummary { checkFileExistence: false } opts out (v0.8 P3)');
{
  const root = freshProject('p3-opt-out');
  const r = lifecycle.writeSummary(root, '01-01', {
    subsystem: 'x',
    'key-decisions': ['x'],
    'key-files': { created: ['lib/phantom.js'], modified: [] },
  }, { checkFileExistence: false });
  const parsed = fm.parse(fs.readFileSync(r.path, 'utf8')).frontmatter;
  ok('summary written despite phantom path', r.action === 'written');
  ok('phantom path preserved in frontmatter',
    parsed['key-files'] && parsed['key-files'].created.includes('lib/phantom.js'));
}

section('writeSummary passes when all key-files exist (v0.8 P3)');
{
  const root = freshProject('p3-happy');
  fs.mkdirSync(path.join(root, 'lib'), { recursive: true });
  fs.writeFileSync(path.join(root, 'lib', 'real.js'), 'module.exports = 1;\n');
  fs.writeFileSync(path.join(root, 'README.md'), '# r\n');
  let err = null;
  let r;
  try {
    r = lifecycle.writeSummary(root, '01-01', {
      subsystem: 'x',
      'key-decisions': ['x'],
      'key-files': { created: ['lib/real.js'], modified: ['README.md'] },
    });
  } catch (e) { err = e; }
  ok('no error when paths exist', !err, err && err.message);
  ok('summary written', r && r.action === 'written');
}

section('writeSummary auto-fill entries never trigger P3 block');
{
  const { root } = projectWithBaseCommit('p3-autofill');
  // No caller-supplied key-files; auto-fill should pick up real diff entries.
  let err = null;
  let r;
  try {
    r = lifecycle.writeSummary(root, '01-01', {
      subsystem: 'x',
      'key-decisions': ['x'],
    });
  } catch (e) { err = e; }
  ok('no error — auto-fill entries are diff-derived', !err, err && err.message);
  const parsed = fm.parse(fs.readFileSync(r.path, 'utf8')).frontmatter;
  ok('summary has key-files',
    parsed['key-files'] && (parsed['key-files'].created.length + parsed['key-files'].modified.length) > 0);
}

section('writeSummary blocks caller phantom even alongside valid auto-fill');
{
  const { root } = projectWithBaseCommit('p3-mixed');
  let err = null;
  try {
    lifecycle.writeSummary(root, '01-01', {
      subsystem: 'x',
      'key-decisions': ['x'],
      'key-files': { created: ['lib/phantom-mixed.js'], modified: [] },
    });
  } catch (e) { err = e; }
  ok('throws on caller phantom despite valid auto-fill entries',
    err && err.name === 'ValidationError');
  ok('error names the phantom only (auto-fill entries are real)',
    err && /lib\/phantom-mixed\.js/.test(err.message) &&
    !/lib\/new\.js/.test(err.message),
    `msg=${err && err.message}`);
}

section('_checkKeyFilesExist helper is pure (no mutation)');
{
  const root = freshProject('p3-helper-pure');
  const input = {
    'key-files': { created: ['lib/phantom.js'], modified: [] },
  };
  const before = JSON.stringify(input);
  const result = milestone._checkKeyFilesExist(input, root);
  ok('helper returns { missing: [...] }', Array.isArray(result.missing));
  ok('1 missing entry', result.missing.length === 1);
  ok('missing entry has path + kind',
    result.missing[0].path === 'lib/phantom.js' && result.missing[0].kind === 'created');
  ok('input not mutated', JSON.stringify(input) === before);
}

section('_checkKeyFilesExist opts out cleanly');
{
  const root = freshProject('p3-helper-opt-out');
  const result = milestone._checkKeyFilesExist(
    { 'key-files': { created: ['lib/phantom.js'], modified: [] } },
    root,
    { checkFileExistence: false }
  );
  ok('opt-out returns empty missing', result.missing.length === 0);
}

// ---------- v0.8 P5: plan-time expected-key-files (Phase 21) ----------

section('_extractExpectedKeyFiles helper');
{
  const root = freshProject('p5-extract');
  const phaseDir = path.join(root, '.planning', 'phases', '01-greet');
  // Default fixture PLAN.md has no expected-key-files → null.
  ok('no field → null', milestone._extractExpectedKeyFiles(phaseDir, '01-01') === null);

  // Flat array shape.
  const planPath = path.join(phaseDir, 'PLAN.md');
  fs.writeFileSync(planPath, `---\nphase: 1\nname: Greet\nplans: [01-01]\nexpected-key-files:\n  - lib/foo.js\n  - test/foo.js\n  - lib/foo.js\n---\n# Phase 1\n`);
  const flat = milestone._extractExpectedKeyFiles(phaseDir, '01-01');
  ok('flat array returned', Array.isArray(flat) && flat.length === 2, `got ${JSON.stringify(flat)}`);
  ok('flat array deduped', flat.includes('lib/foo.js') && flat.includes('test/foo.js'));

  // Object shape — own plan only (no other SUMMARYs).
  fs.writeFileSync(planPath, `---\nphase: 1\nname: Greet\nexpected-key-files:\n  01-01:\n    - lib/a.js\n  01-02:\n    - lib/b.js\n---\n# Phase 1\n`);
  const objMine = milestone._extractExpectedKeyFiles(phaseDir, '01-01');
  ok('object: only own plan when no other SUMMARYs', objMine.length === 1 && objMine[0] === 'lib/a.js',
    `got ${JSON.stringify(objMine)}`);

  // Object shape — sibling plan's SUMMARY exists → union.
  fs.writeFileSync(path.join(phaseDir, '01-02-SUMMARY.md'), '---\nphase: 1\n---\n# sib\n');
  const objUnion = milestone._extractExpectedKeyFiles(phaseDir, '01-01');
  ok('object: unions sibling plan with existing SUMMARY', objUnion.length === 2 && objUnion.includes('lib/a.js') && objUnion.includes('lib/b.js'));

  // Malformed (not array/object) → null.
  fs.writeFileSync(planPath, `---\nphase: 1\nexpected-key-files: "not an array"\n---\n`);
  ok('string scalar → null (malformed)', milestone._extractExpectedKeyFiles(phaseDir, '01-01') === null);

  // Missing PLAN.md → null.
  ok('missing PLAN.md → null', milestone._extractExpectedKeyFiles(path.join(root, 'no-such'), '01-01') === null);
}

section('_diffExpectedVsActual helper');
{
  // Match.
  const a = milestone._diffExpectedVsActual(['lib/a.js', 'lib/b.js'], {
    'key-files': { created: ['lib/a.js'], modified: ['lib/b.js'] },
  });
  ok('match: no unexpected', a.unexpected.length === 0);
  ok('match: no missing', a.missingExpected.length === 0);

  // Unexpected.
  const b = milestone._diffExpectedVsActual(['lib/a.js'], {
    'key-files': { created: ['lib/a.js', 'lib/b.js'], modified: [] },
  });
  ok('unexpected: lib/b.js flagged', b.unexpected.length === 1 && b.unexpected[0] === 'lib/b.js');
  ok('unexpected: no missing', b.missingExpected.length === 0);

  // Missing expected.
  const c = milestone._diffExpectedVsActual(['lib/a.js', 'lib/b.js'], {
    'key-files': { created: ['lib/a.js'], modified: [] },
  });
  ok('missing: lib/b.js flagged', c.missingExpected.length === 1 && c.missingExpected[0] === 'lib/b.js');

  // Both.
  const d = milestone._diffExpectedVsActual(['lib/a.js', 'lib/c.js'], {
    'key-files': { created: ['lib/a.js'], modified: ['lib/d.js'] },
  });
  ok('both: 1 unexpected, 1 missing', d.unexpected.length === 1 && d.missingExpected.length === 1);

  // .planning/ paths filtered from actual side.
  const e = milestone._diffExpectedVsActual(['lib/a.js'], {
    'key-files': { created: ['lib/a.js'], modified: ['.planning/STATE.md'] },
  });
  ok('.planning/ paths ignored', e.unexpected.length === 0);

  // null expected → both empty (disabled).
  const f = milestone._diffExpectedVsActual(null, { 'key-files': { created: ['lib/a.js'], modified: [] } });
  ok('null expected → diff empty', f.unexpected.length === 0 && f.missingExpected.length === 0);
}

section('writeSummary records expected-vs-actual drift (v0.8 P5)');
{
  const { root } = projectWithBaseCommit('p5-drift');
  // Add expected-key-files mismatch: claim only lib/x.js but actual has lib/new.js + README.md.
  const planPath = path.join(root, '.planning', 'phases', '01-greet', 'PLAN.md');
  const orig = fs.readFileSync(planPath, 'utf8');
  fs.writeFileSync(planPath, orig.replace(/^---\n/, '---\nexpected-key-files:\n  - lib/x.js\n'));
  execSync('git add -A && git commit -q -m "add expected-key-files"', { cwd: root });

  let result;
  const stderr = captureStderr(() => {
    result = lifecycle.writeSummary(root, '01-01', { 'key-decisions': ['x'] });
  });
  ok('writeSummary returns expectedDrift object', result.expectedDrift && typeof result.expectedDrift === 'object');
  ok('unexpected includes lib/new.js', result.expectedDrift.unexpected.includes('lib/new.js'));
  ok('missingExpected includes lib/x.js', result.expectedDrift.missingExpected.includes('lib/x.js'));
  ok('stderr has drift notice', /expected-vs-actual drift/.test(stderr), `stderr=${JSON.stringify(stderr)}`);
  // key-decisions should now include the drift sentence appended.
  const written = fm.parse(fs.readFileSync(result.path, 'utf8')).frontmatter;
  ok('key-decisions includes drift sentence',
    Array.isArray(written['key-decisions']) &&
    written['key-decisions'].some((d) => /expected-vs-actual drift/.test(d)),
    `got ${JSON.stringify(written['key-decisions'])}`);
}

section('writeSummary silent when no expected-key-files');
{
  const { root } = projectWithBaseCommit('p5-silent');
  let result;
  const stderr = captureStderr(() => {
    result = lifecycle.writeSummary(root, '01-01', { 'key-decisions': ['x'] });
  });
  ok('expectedDrift is null', result.expectedDrift === null);
  ok('no drift notice', !/expected-vs-actual drift/.test(stderr));
}

section('writeSummary silent when expected matches actual');
{
  const { root } = projectWithBaseCommit('p5-match');
  // Set expected to exactly the files the fixture changes: lib/new.js + README.md.
  const planPath = path.join(root, '.planning', 'phases', '01-greet', 'PLAN.md');
  const orig = fs.readFileSync(planPath, 'utf8');
  fs.writeFileSync(planPath, orig.replace(/^---\n/,
    '---\nexpected-key-files:\n  - lib/new.js\n  - README.md\n'));
  execSync('git add -A && git commit -q -m "expected matches"', { cwd: root });
  let result;
  const stderr = captureStderr(() => {
    result = lifecycle.writeSummary(root, '01-01', { 'key-decisions': ['x'] });
  });
  ok('expectedDrift is null', result.expectedDrift === null);
  ok('no drift notice in stderr', !/expected-vs-actual drift/.test(stderr));
}

section('writeSummary --strict-expected throws on drift');
{
  const { root } = projectWithBaseCommit('p5-strict');
  const planPath = path.join(root, '.planning', 'phases', '01-greet', 'PLAN.md');
  const orig = fs.readFileSync(planPath, 'utf8');
  fs.writeFileSync(planPath, orig.replace(/^---\n/, '---\nexpected-key-files:\n  - lib/x.js\n'));
  execSync('git add -A && git commit -q -m "drift"', { cwd: root });
  let thrown = null;
  try {
    captureStderr(() => {
      lifecycle.writeSummary(root, '01-01', { 'key-decisions': ['x'] }, { strictExpected: true });
    });
  } catch (e) { thrown = e; }
  ok('throws when --strict-expected and drift present', thrown !== null);
  ok('error is ValidationError', thrown && thrown instanceof milestone.ValidationError);
  ok('error message mentions drift', thrown && /expected-vs-actual drift/.test(thrown.message));
}

section('writeSummary { expectedCheck: false } opts out');
{
  const { root } = projectWithBaseCommit('p5-opt-out');
  const planPath = path.join(root, '.planning', 'phases', '01-greet', 'PLAN.md');
  const orig = fs.readFileSync(planPath, 'utf8');
  fs.writeFileSync(planPath, orig.replace(/^---\n/, '---\nexpected-key-files:\n  - lib/x.js\n'));
  execSync('git add -A && git commit -q -m "drift"', { cwd: root });
  let result;
  const stderr = captureStderr(() => {
    result = lifecycle.writeSummary(root, '01-01', { 'key-decisions': ['x'] }, { expectedCheck: false });
  });
  ok('opt-out: expectedDrift is null', result.expectedDrift === null);
  ok('opt-out: no stderr notice', !/expected-vs-actual drift/.test(stderr));
  const written = fm.parse(fs.readFileSync(result.path, 'utf8')).frontmatter;
  ok('opt-out: key-decisions not appended', !written['key-decisions'].some((d) => /expected-vs-actual drift/.test(d)));
}

finish('unit-lifecycle');
