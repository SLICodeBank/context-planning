'use strict';

/**
 * v1.11 integration tests: runtime resolution of built-in fallback skills
 * (spec §4.3) and the harness-first wave format (spec §4.5).
 *
 * Host plugin state is simulated by monkey-patching detection and catalog
 * probes, so results never depend on what happens to be installed.
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const detect = require('../lib/detect');
const provider = require('../lib/provider');
const runtime = require('../lib/runtime');
const workflow = require('../lib/workflow');
const fallbackSkills = require('../lib/fallback-skills');

let pass = 0;
let fail = 0;

function ok(label, fn) {
  try {
    fn();
    console.log(`  ✓ ${label}`);
    pass += 1;
  } catch (e) {
    console.error(`  ✗ ${label}`);
    console.error(`    ${e.message}`);
    fail += 1;
  }
}

const SP_CATALOG = [
  'brainstorming', 'dispatching-parallel-agents', 'executing-plans',
  'receiving-code-review', 'requesting-code-review', 'subagent-driven-development',
  'systematic-debugging', 'test-driven-development', 'verification-before-completion',
  'writing-plans',
];

const orig = {
  detect: detect.detectProviderAtAnyHarness,
  list: provider.listProviderSkills,
  exists: provider.skillExists,
};

function withHost(installed, catalogs, fn) {
  detect.detectProviderAtAnyHarness = (cfg, name) => {
    const p = cfg && cfg.cp && cfg.cp.providers && cfg.cp.providers[name];
    if (p && p.detect && p.detect.always === true) {
      return { name, installed: true, via: '_builtin', source: 'always' };
    }
    return { name, installed: installed.includes(name) };
  };
  provider.listProviderSkills = (name) =>
    (installed.includes(name) ? (catalogs[name] || []).slice() : []);
  provider.skillExists = (name, skill) => provider.listProviderSkills(name).includes(skill);
  try {
    fn();
  } finally {
    detect.detectProviderAtAnyHarness = orig.detect;
    provider.listProviderSkills = orig.list;
    provider.skillExists = orig.exists;
  }
}

function noProvider(fn) {
  withHost([], {}, fn);
}

function superpowersWithout(missing, fn) {
  withHost(['superpowers'], { superpowers: SP_CATALOG.filter((s) => !missing.includes(s)) }, fn);
}

function makeProject(behavior) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cp-fbrt-'));
  fs.mkdirSync(path.join(dir, '.planning'), { recursive: true });
  const cfg = { cp: { workflow_provider: 'superpowers', behavior: behavior || {} } };
  fs.writeFileSync(path.join(dir, '.planning', 'config.json'), JSON.stringify(cfg, null, 2));
  return dir;
}

function resolve(dir, skill, role) {
  return runtime.resolvePhaseSkill(skill, { projectDir: dir, phaseRole: role });
}

function wave(dir, phases, extra) {
  const tpl = { meta: { workflow: 'test' }, phases };
  return runtime.formatInstruction(tpl, phases, 0, Object.assign(
    { projectDir: dir, slug: 'fb', totalWaves: 1, silenceWarnings: true },
    extra || {}
  ));
}

const PLAN_PHASE = { id: 'p1', role: 'planner', skill: 'plan', prompt: 'Plan it.\n' };

// Silence config auto-heal chatter from loadConfig.
const origStderr = process.stderr.write;
process.stderr.write = (chunk) => (/^cp: refreshed/.test(String(chunk)) ? true : origStderr.call(process.stderr, chunk));

console.log('\nintegration-fallback-skills-runtime:');
console.log('resolution: provider not detected');

ok('routing key keeps the manual placeholder and gains its fallback', () => noProvider(() => {
  const r = resolve(makeProject(), 'plan');
  assert.strictEqual(r.source, 'routing-key');
  assert.strictEqual(r.name, 'cp:manual/plan');
  assert.strictEqual(r.fallbackSkill.id, 'writing-plans');
  assert.strictEqual(r.requestedSkill, 'writing-plans');
}));

ok('pinned provider skill keeps its name and gains a fallback', () => noProvider(() => {
  const r = resolve(makeProject(), 'subagent-driven-development');
  assert.strictEqual(r.source, 'pinned');
  assert.strictEqual(r.name, 'subagent-driven-development');
  assert.strictEqual(r.fallbackSkill.id, 'subagent-driven-development');
  assert.strictEqual(r.requestedSkill, 'subagent-driven-development');
}));

ok('pinned manual placeholder gets a fallback but no requested skill', () => noProvider(() => {
  const r = resolve(makeProject(), 'cp:manual/review');
  assert.strictEqual(r.source, 'pinned');
  assert.strictEqual(r.fallbackSkill.id, 'code-review');
  assert.strictEqual(r.requestedSkill, null);
}));

ok('unknown literal with a fallback resolves; without one it passes through', () => noProvider(() => {
  const dir = makeProject();
  const r = resolve(dir, 'ui-design');
  assert.strictEqual(r.source, 'fallback-skill');
  assert.strictEqual(r.missSource, 'provider-missing');
  assert.strictEqual(r.fallbackSkill.id, 'ui-design');
  assert.strictEqual(r.requestedSkill, 'ui-design');
  const p = runtime.resolvePhaseSkill('nonsense-xyz', { projectDir: dir, warningsOut: [] });
  assert.strictEqual(p.source, 'pass-through');
  assert.strictEqual(p.fallbackSkill, undefined);
}));

ok('routing key only another provider maps falls back by key', () => noProvider(() => {
  const r = resolve(makeProject(), 'ui_design');
  assert.strictEqual(r.source, 'routing-key');
  assert.strictEqual(r.fallbackSkill.id, 'ui-design');
  assert.strictEqual(r.requestedSkill, null);
}));

ok('workflow_provider manual still gets fallbacks for routing keys', () => noProvider(() => {
  const dir = makeProject();
  const cfgPath = path.join(dir, '.planning', 'config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  cfg.cp.workflow_provider = 'manual';
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));
  const r = resolve(dir, 'plan');
  assert.strictEqual(r.name, 'cp:manual/plan');
  assert.strictEqual(r.fallbackSkill.id, 'writing-plans');
  assert.strictEqual(r.requestedSkill, null);
  const out = wave(dir, [PLAN_PHASE]);
  assert.ok(!/^ {2}invoke skill:/m.test(out), out);
  assert.ok(/^ {2}fallback skill: cp:fallback\/writing-plans$/m.test(out), out);
}));

console.log('resolution: provider detected');

ok('available routing key is unchanged', () => superpowersWithout([], () => {
  const r = resolve(makeProject(), 'plan');
  assert.strictEqual(r.name, 'writing-plans');
  assert.strictEqual(r.fallbackSkill, undefined);
}));

ok('routing key whose mapped skill is missing falls back', () => superpowersWithout(['writing-plans'], () => {
  const r = resolve(makeProject(), 'plan');
  assert.strictEqual(r.source, 'routing-key');
  assert.strictEqual(r.name, 'writing-plans');
  assert.strictEqual(r.fallbackSkill.id, 'writing-plans');
  assert.strictEqual(r.requestedSkill, 'writing-plans');
}));

ok('skill missing from the catalog falls back (literal and sigil)', () => superpowersWithout([], () => {
  const dir = makeProject();
  const lit = resolve(dir, 'ui-design', 'designer');
  assert.strictEqual(lit.source, 'fallback-skill');
  assert.strictEqual(lit.missSource, 'exact-missing');
  assert.strictEqual(lit.missingFrom, 'superpowers');
  assert.strictEqual(lit.fallbackSkill.id, 'ui-design');
  const sig = resolve(dir, '(ui-design)', 'designer');
  assert.strictEqual(sig.source, 'fallback-skill');
  assert.strictEqual(sig.missSource, 'fuzzy-miss');
  assert.strictEqual(sig.requestedSkill, 'ui-design');
}));

ok('builtin_fallback_skills: false keeps v1.10 behavior', () => noProvider(() => {
  const dir = makeProject({ builtin_fallback_skills: false });
  const r = resolve(dir, 'plan');
  assert.strictEqual(r.name, 'cp:manual/plan');
  assert.strictEqual(r.fallbackSkill, undefined);
  const out = wave(dir, [PLAN_PHASE]);
  assert.ok(/^ {2}invoke skill: cp:manual\/plan$/m.test(out), out);
  assert.ok(!/fallback skill|cp:fallback|fallback path/.test(out), out);
}));

ok('unmapped routing key that the active catalog ships is not hidden', () => {
  const dir = makeProject();
  const cfgPath = path.join(dir, '.planning', 'config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  cfg.cp.workflow_provider = 'myprov';
  cfg.cp.providers = cfg.cp.providers || {};
  cfg.cp.providers.myprov = { plugin_shape: { dir_name: 'myprov', required_subdirs: [] }, detect: { any_of: [] }, skills: {} };
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));
  withHost(['myprov'], { myprov: ['debug'] }, () => {
    const r = resolve(dir, 'debug');
    assert.strictEqual(r.name, 'debug');
    assert.strictEqual(r.fallbackSkill, undefined);
  });
  withHost(['myprov'], { myprov: [] }, () => {
    const r = resolve(dir, 'debug');
    assert.strictEqual(r.fallbackSkill.id, 'systematic-debugging');
    assert.strictEqual(r.requestedSkill, 'debug', 'unprobeable catalog: still try the real skill first');
  });
});

console.log('wave format');

ok('harness-first block lists the requested skill and the fallback', () => noProvider(() => {
  const out = wave(makeProject(), [PLAN_PHASE]);
  const fbPath = path.join(fallbackSkills.builtinSkillsDir(), 'writing-plans', 'SKILL.md');
  assert.ok(/^ {2}invoke skill: writing-plans$/m.test(out), out);
  assert.ok(/^ {2}fallback skill: cp:fallback\/writing-plans$/m.test(out), out);
  assert.ok(out.includes(`  fallback path: ${fbPath}`), out);
  assert.ok(/\[resolution\] fallback: .*if your harness cannot load "writing-plans"/.test(out), out);
  assert.ok(/'fallback skill: <id>'/.test(out), out);
  assert.ok(/^ {4}invoked_skill: writing-plans$/m.test(out), out);
  assert.ok(/^ {4}invoked_skill: cp:fallback\/writing-plans$/m.test(out), out);
  assert.ok(!/\(source: /.test(out), out);
}));

ok('placeholder-only fallback omits the phase invoke line', () => noProvider(() => {
  const out = wave(makeProject(), [{ id: 'r1', role: 'reviewer', skill: 'cp:manual/review', prompt: 'Review.\n' }]);
  assert.ok(!/^ {2}invoke skill:/m.test(out), out);
  assert.ok(/^ {2}fallback skill: cp:fallback\/code-review$/m.test(out), out);
  assert.ok(/\[resolution\] fallback: .*; read the fallback path and follow it/.test(out), out);
  assert.ok(/^ {4}invoked_skill: cp:fallback\/code-review$/m.test(out), out);
}));

ok('inline mode embeds the fallback body', () => noProvider(() => {
  const out = wave(makeProject({ inline_fallback_skills: true }), [PLAN_PHASE]);
  assert.ok(/\[fallback-skill id="writing-plans"\]/.test(out), out);
  assert.ok(/\[\/fallback-skill\]/.test(out), out);
  assert.ok(/## When you finish/.test(out), 'fallback body is embedded');
}));

ok('verbose mode keeps provenance and adds the fallback origin', () => noProvider(() => {
  const out = wave(makeProject(), [PLAN_PHASE], { verbose: true });
  assert.ok(/skill: cp:manual\/plan \(source: routing-key\)/.test(out), out);
  assert.ok(/fallback skill: cp:fallback\/writing-plans \(origin: builtin\)/.test(out), out);
}));

ok('project override is the fallback the wave points at', () => noProvider(() => {
  const dir = makeProject();
  const override = path.join(dir, '.planning', 'fallback-skills', 'writing-plans', 'SKILL.md');
  fs.mkdirSync(path.dirname(override), { recursive: true });
  fs.writeFileSync(override, '# Team planning rules\n');
  const out = wave(dir, [PLAN_PHASE], { verbose: true });
  assert.ok(out.includes(`fallback path: ${override}`), out);
  assert.ok(/\(origin: project\)/.test(out), out);
}));

console.log('built-in workflows');

ok('every skill phase of the built-in workflows gets a fallback without a provider', () => noProvider(() => {
  const dir = makeProject();
  for (const name of ['milestone', 'dev', 'quick', 'debug', 'docs']) {
    const tpl = workflow.loadTemplate(name, { projectDir: dir });
    const skilled = tpl.phases.filter((p) => p.skill);
    assert.ok(skilled.length > 0, `${name} has skill phases`);
    for (const p of skilled) {
      const r = resolve(dir, p.skill, p.role);
      assert.ok(r.fallbackSkill, `${name}/${p.id} (${p.skill}) has no fallback`);
    }
  }
}));

process.stderr.write = origStderr;
console.log(`\nintegration-fallback-skills-runtime: ${pass} passed, ${fail} failed\n`);
if (fail > 0) process.exit(1);
