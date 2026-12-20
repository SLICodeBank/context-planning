'use strict';

/**
 * v1.11 unit tests for lib/fallback-skills.js — catalog listing,
 * project overrides, exact resolution, and validation.
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const fb = require('../lib/fallback-skills');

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

function tmp(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeSkill(rootDir, id, fmText, body) {
  const dir = path.join(rootDir, id);
  fs.mkdirSync(dir, { recursive: true });
  const head = fmText == null ? '' : `---\n${fmText}\n---\n`;
  fs.writeFileSync(path.join(dir, 'SKILL.md'), head + (body == null ? `# ${id}\n\nSteps.\n` : body));
}

function captureStderr(fn) {
  const orig = process.stderr.write;
  let out = '';
  process.stderr.write = (chunk) => { out += String(chunk); return true; };
  try { fn(); } finally { process.stderr.write = orig; }
  return out;
}

function validFm(id, aliases) {
  return [
    `name: ${id}`,
    `description: "${id} fallback"`,
    `aliases: [${aliases.map((a) => JSON.stringify(a)).join(', ')}]`,
    'last_synced: "2026-12-19"',
    'upstream_sources:',
    '  - repo: obra/superpowers',
    `    path: skills/${id}/SKILL.md`,
    '    ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7',
    '    license: MIT',
  ].join('\n');
}

function fixture() {
  const builtinDir = tmp('cp-fb-builtin-');
  const projectDir = tmp('cp-fb-project-');
  writeSkill(builtinDir, 'writing-plans', validFm('writing-plans', ['plan', 'cp:manual/plan']));
  writeSkill(builtinDir, 'code-review', validFm('code-review', ['review', 'cp:manual/review']));
  return {
    builtinDir,
    projectDir,
    projectSkills: path.join(projectDir, '.planning', 'fallback-skills'),
  };
}

function ids(entries) {
  return entries.map((e) => e.id);
}

console.log('\nunit-fallback-skills:');
console.log('listFallbackSkills');

ok('lists builtin skills sorted by id with parsed frontmatter', () => {
  const f = fixture();
  const list = fb.listFallbackSkills(f.projectDir, { builtinDir: f.builtinDir });
  assert.deepStrictEqual(ids(list), ['code-review', 'writing-plans']);
  const wp = list[1];
  assert.strictEqual(wp.origin, 'builtin');
  assert.strictEqual(wp.name, 'writing-plans');
  assert.strictEqual(wp.description, 'writing-plans fallback');
  assert.deepStrictEqual(wp.aliases, ['plan', 'cp:manual/plan']);
  assert.strictEqual(wp.lastSynced, '2026-12-19');
  assert.strictEqual(wp.upstreamSources[0].ref, 'f2cbfbefebbfef77321e4c9abc9e949826bea9d7');
  assert.strictEqual(wp.path, path.join(f.builtinDir, 'writing-plans', 'SKILL.md'));
  assert.ok(/# writing-plans/.test(wp.body));
  assert.ok(!/^---/.test(wp.body), 'body must not include frontmatter');
});

ok('project skill with the same id shadows the builtin', () => {
  const f = fixture();
  writeSkill(f.projectSkills, 'writing-plans', 'name: writing-plans\naliases: [plan]', '# team plan\n');
  const list = fb.listFallbackSkills(f.projectDir, { builtinDir: f.builtinDir });
  assert.deepStrictEqual(ids(list), ['code-review', 'writing-plans']);
  const wp = list.find((e) => e.id === 'writing-plans');
  assert.strictEqual(wp.origin, 'project');
  assert.ok(/team plan/.test(wp.body));
});

ok('project-only skill without frontmatter extends the catalog', () => {
  const f = fixture();
  writeSkill(f.projectSkills, 'deploy-checklist', null, '# Deploy\n');
  const list = fb.listFallbackSkills(f.projectDir, { builtinDir: f.builtinDir });
  const deploy = list.find((e) => e.id === 'deploy-checklist');
  assert.ok(deploy, 'deploy-checklist listed');
  assert.strictEqual(deploy.origin, 'project');
  assert.strictEqual(deploy.name, 'deploy-checklist');
  assert.deepStrictEqual(deploy.aliases, []);
});

ok('malformed project override is ignored with a warning; builtin stays', () => {
  const f = fixture();
  writeSkill(f.projectSkills, 'writing-plans', 'name: [unclosed', '# broken\n');
  let list;
  const err = captureStderr(() => {
    list = fb.listFallbackSkills(f.projectDir, { builtinDir: f.builtinDir });
  });
  assert.ok(/malformed/.test(err), `expected malformed warning, got: ${err}`);
  assert.strictEqual(list.find((e) => e.id === 'writing-plans').origin, 'builtin');
});

ok('folders without SKILL.md or with invalid ids are skipped', () => {
  const f = fixture();
  fs.mkdirSync(path.join(f.builtinDir, 'empty-dir'));
  writeSkill(f.builtinDir, 'Bad_Name', validFm('Bad_Name', ['bad']));
  let list;
  const err = captureStderr(() => {
    list = fb.listFallbackSkills(f.projectDir, { builtinDir: f.builtinDir });
  });
  assert.deepStrictEqual(ids(list), ['code-review', 'writing-plans']);
  assert.ok(/Bad_Name/.test(err), `expected invalid-id warning, got: ${err}`);
});

ok('missing catalog directories yield an empty list', () => {
  const projectDir = tmp('cp-fb-empty-');
  const list = fb.listFallbackSkills(projectDir, { builtinDir: path.join(projectDir, 'nope') });
  assert.deepStrictEqual(list, []);
});

ok('BOM-prefixed SKILL.md keeps its frontmatter', () => {
  const f = fixture();
  const dir = path.join(f.projectSkills, 'bom-skill');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'SKILL.md'), '\uFEFF---\nname: bom-skill\naliases: [bom]\n---\n# BOM\n');
  const entry = fb.listFallbackSkills(f.projectDir, { builtinDir: f.builtinDir }).find((e) => e.id === 'bom-skill');
  assert.deepStrictEqual(entry.aliases, ['bom']);
  assert.ok(!/---/.test(entry.body), 'body must not include frontmatter');
});

ok('unclosed frontmatter fence is malformed; builtin stays', () => {
  const f = fixture();
  writeSkill(f.projectSkills, 'writing-plans', null, '---\nname: writing-plans\naliases: [plan]\n# no closing fence\n');
  let list;
  const err = captureStderr(() => {
    list = fb.listFallbackSkills(f.projectDir, { builtinDir: f.builtinDir });
  });
  assert.ok(/unclosed frontmatter fence/.test(err), `expected unclosed warning, got: ${err}`);
  assert.strictEqual(list.find((e) => e.id === 'writing-plans').origin, 'builtin');
});

ok('wrong-case skill file is skipped with a warning', () => {
  const f = fixture();
  const dir = path.join(f.projectSkills, 'lower-case');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'skill.md'), '# lower\n');
  let list;
  const err = captureStderr(() => {
    list = fb.listFallbackSkills(f.projectDir, { builtinDir: f.builtinDir });
  });
  assert.ok(!list.some((e) => e.id === 'lower-case'));
  assert.ok(/rename the skill file to SKILL\.md/.test(err), err);
});

ok('empty frontmatter block is accepted as no frontmatter', () => {
  const f = fixture();
  const dir = path.join(f.projectSkills, 'empty-fm');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'SKILL.md'), '---\r\n---\r\n# Empty\r\n');
  const entry = fb.listFallbackSkills(f.projectDir, { builtinDir: f.builtinDir }).find((e) => e.id === 'empty-fm');
  assert.ok(entry, 'empty-fm listed');
  assert.ok(/^# Empty/.test(entry.body), entry && entry.body);
});

console.log('resolveFallbackSkill');

ok('exact id match', () => {
  const f = fixture();
  const r = fb.resolveFallbackSkill(['writing-plans'], f.projectDir, { builtinDir: f.builtinDir });
  assert.strictEqual(r.entry.id, 'writing-plans');
  assert.strictEqual(r.matchKind, 'id');
});

ok('alias match, including cp:manual/<key>', () => {
  const f = fixture();
  const r = fb.resolveFallbackSkill(['cp:manual/review'], f.projectDir, { builtinDir: f.builtinDir });
  assert.strictEqual(r.entry.id, 'code-review');
  assert.strictEqual(r.matchKind, 'alias');
});

ok('id match on a later name beats alias match on an earlier name', () => {
  const f = fixture();
  const r = fb.resolveFallbackSkill(['plan', 'code-review'], f.projectDir, { builtinDir: f.builtinDir });
  assert.strictEqual(r.entry.id, 'code-review');
  assert.strictEqual(r.matchKind, 'id');
});

ok('project alias beats builtin alias', () => {
  const f = fixture();
  writeSkill(f.projectSkills, 'team-review', 'aliases: [review]', '# team review\n');
  const r = fb.resolveFallbackSkill(['review'], f.projectDir, { builtinDir: f.builtinDir });
  assert.strictEqual(r.entry.id, 'team-review');
  assert.strictEqual(r.entry.origin, 'project');
});

ok('body-only project override keeps the builtin aliases', () => {
  const f = fixture();
  writeSkill(f.projectSkills, 'writing-plans', null, '# team plan\n');
  const opts = { builtinDir: f.builtinDir };
  for (const name of ['cp:manual/plan', 'plan']) {
    const r = fb.resolveFallbackSkill([name], f.projectDir, opts);
    assert.ok(r, `${name} should resolve`);
    assert.strictEqual(r.entry.origin, 'project');
    assert.ok(/team plan/.test(r.entry.body));
  }
});

ok('a single string name is accepted', () => {
  const f = fixture();
  const r = fb.resolveFallbackSkill('plan', f.projectDir, { builtinDir: f.builtinDir });
  assert.strictEqual(r.entry.id, 'writing-plans');
});

ok('a preloaded catalog is used instead of rescanning', () => {
  const f = fixture();
  const entries = fb.listFallbackSkills(f.projectDir, { builtinDir: f.builtinDir });
  fs.rmSync(path.join(f.builtinDir, 'writing-plans'), { recursive: true, force: true });
  const r = fb.resolveFallbackSkill(['plan'], f.projectDir, { builtinDir: f.builtinDir, entries });
  assert.strictEqual(r.entry.id, 'writing-plans');
});

ok('unknown, empty, and path-like names do not resolve', () => {
  const f = fixture();
  const opts = { builtinDir: f.builtinDir };
  assert.strictEqual(fb.resolveFallbackSkill(['nope'], f.projectDir, opts), null);
  assert.strictEqual(fb.resolveFallbackSkill([], f.projectDir, opts), null);
  assert.strictEqual(fb.resolveFallbackSkill(['../code-review'], f.projectDir, opts), null);
  assert.strictEqual(fb.resolveFallbackSkill(['code-review/../writing-plans'], f.projectDir, opts), null);
});

console.log('validateFallbackSkill / validateFallbackCatalog');

function entryOf(f, id) {
  return fb.listFallbackSkills(f.projectDir, { builtinDir: f.builtinDir }).find((e) => e.id === id);
}

ok('valid bundled skill has no errors', () => {
  const f = fixture();
  assert.deepStrictEqual(fb.validateFallbackSkill(entryOf(f, 'writing-plans'), { bundled: true }), []);
});

ok('bundled skill reports each missing required field', () => {
  const f = fixture();
  writeSkill(f.builtinDir, 'bare', 'name: other', '# bare\n');
  const errors = fb.validateFallbackSkill(entryOf(f, 'bare'), { bundled: true }).join('\n');
  for (const field of ['name', 'description', 'aliases', 'last_synced', 'upstream_sources']) {
    assert.ok(errors.includes(field), `expected an error about ${field}:\n${errors}`);
  }
});

ok('upstream sources need repo/path/ref/license and a SHA ref', () => {
  const f = fixture();
  const fmText = [
    'name: loose',
    'description: "x"',
    'aliases: [loose-alias]',
    'last_synced: "2026-12-19"',
    'upstream_sources:',
    '  - repo: obra/superpowers',
    '    path: skills/x/SKILL.md',
    '    ref: main',
  ].join('\n');
  writeSkill(f.builtinDir, 'loose', fmText);
  const errors = fb.validateFallbackSkill(entryOf(f, 'loose'), { bundled: true }).join('\n');
  assert.ok(/ref must be a commit SHA/.test(errors), errors);
  assert.ok(/license is required/.test(errors), errors);
});

ok('numeric ref reports that it must be quoted', () => {
  const f = fixture();
  writeSkill(f.builtinDir, 'numeric', validFm('numeric', ['numeric-alias']).replace(
    'ref: f2cbfbefebbfef77321e4c9abc9e949826bea9d7', 'ref: 1234567'));
  const errors = fb.validateFallbackSkill(entryOf(f, 'numeric'), { bundled: true }).join('\n');
  assert.ok(/ref must be a quoted string/.test(errors), errors);
  assert.ok(!/ref is required/.test(errors), errors);
});

ok('project skill only needs a non-empty body', () => {
  const f = fixture();
  writeSkill(f.projectSkills, 'notes', null, '# Notes\n');
  writeSkill(f.projectSkills, 'blank', null, '   \n');
  assert.deepStrictEqual(fb.validateFallbackSkill(entryOf(f, 'notes'), { bundled: false }), []);
  const errors = fb.validateFallbackSkill(entryOf(f, 'blank'), { bundled: false }).join('\n');
  assert.ok(/body is empty/.test(errors), errors);
});

ok('catalog rejects duplicate aliases and aliases equal to another id', () => {
  const f = fixture();
  writeSkill(f.builtinDir, 'alpha', validFm('alpha', ['shared', 'code-review']));
  writeSkill(f.builtinDir, 'beta', validFm('beta', ['shared']));
  const entries = fb.listFallbackSkills(f.projectDir, { builtinDir: f.builtinDir });
  const errors = fb.validateFallbackCatalog(entries, { bundled: true }).join('\n');
  assert.ok(/"shared" is also claimed by "alpha"/.test(errors), errors);
  assert.ok(/alias "code-review" is another skill's id/.test(errors), errors);
});

ok('bundled body must not contain upstream-only references', () => {
  const f = fixture();
  writeSkill(f.builtinDir, 'leftover', validFm('leftover', ['leftover-alias']),
    '# Leftover\n\nNext, use superpowers:writing-plans and track it in TodoWrite.\n');
  const errors = fb.validateFallbackSkill(entryOf(f, 'leftover'), { bundled: true }).join('\n');
  assert.ok(/upstream skill reference/.test(errors), errors);
  assert.ok(/harness-specific tool name/.test(errors), errors);
});

ok('bundled validation reports folders the loader drops', () => {
  const f = fixture();
  writeSkill(f.builtinDir, 'broken-yaml', 'name: [unclosed', '# broken\n');
  writeSkill(f.builtinDir, 'unclosed', null, '---\nname: unclosed\n# no fence\n');
  fs.mkdirSync(path.join(f.builtinDir, 'no-file'));
  fs.mkdirSync(path.join(f.builtinDir, 'wrong-case'));
  fs.writeFileSync(path.join(f.builtinDir, 'wrong-case', 'skill.md'), '# x\n');
  fs.mkdirSync(path.join(f.builtinDir, 'Bad_Id'));
  let errors;
  const err = captureStderr(() => {
    errors = fb.validateBundledCatalog({ builtinDir: f.builtinDir }).join('\n');
  });
  for (const name of ['broken-yaml', 'unclosed', 'no-file', 'wrong-case', 'Bad_Id']) {
    assert.ok(errors.includes(name), `expected an error about ${name}:\n${errors}`);
  }
  assert.ok(!/writing-plans|code-review/.test(errors), `valid skills must not be reported:\n${errors}`);
  assert.strictEqual(err, '', 'collected errors must not also be printed as warnings');
});

ok('project override name mismatch uses the folder id', () => {
  const f = fixture();
  writeSkill(f.projectSkills, 'code-review', 'name: other', '# team review\n');
  let entry;
  captureStderr(() => { entry = entryOf(f, 'code-review'); });
  assert.strictEqual(entry.name, 'code-review');
});

console.log('bundled catalog');

const BUNDLED_ALIASES = {
  'brainstorming': ['brainstorm', 'cp:manual/brainstorm'],
  'writing-plans': ['plan', 'quick_design', 'cp:manual/plan'],
  'subagent-driven-development': ['execute', 'execute_simple', 'executing-plans', 'cp:manual/execute', 'cp:manual/execute_simple'],
  'test-driven-development': ['tdd', 'test', 'cp:manual/tdd'],
  'code-review': ['review', 'requesting-code-review', 'receiving-code-review', 'receive_review', 'cp:manual/review', 'cp:manual/receive_review'],
  'systematic-debugging': ['debug', 'cp:manual/debug'],
  'verification-before-completion': ['verify', 'cp:manual/verify'],
  'dispatching-parallel-agents': ['parallel', 'cp:manual/parallel'],
  'ui-design': ['ui', 'ui_design', 'frontend-design', 'web-design-guidelines', 'impeccable', 'cp:manual/ui_design'],
};

ok('bundled catalog is valid', () => {
  assert.deepStrictEqual(fb.validateBundledCatalog(), []);
});

ok('bundled catalog ships every expected skill with its routing aliases', () => {
  const byId = new Map(fb.listFallbackSkills(null).map((e) => [e.id, e]));
  for (const [id, aliases] of Object.entries(BUNDLED_ALIASES)) {
    const entry = byId.get(id);
    assert.ok(entry, `missing bundled skill ${id}`);
    for (const a of aliases) assert.ok(entry.aliases.includes(a), `${id} missing alias ${a}`);
  }
});

ok('THIRD_PARTY_NOTICES covers every upstream repo', () => {
  const notices = fs.readFileSync(path.join(fb.builtinSkillsDir(), 'THIRD_PARTY_NOTICES.md'), 'utf8');
  const repos = new Set();
  for (const e of fb.listFallbackSkills(null)) for (const s of e.upstreamSources) repos.add(s.repo);
  assert.ok(repos.size > 0, 'no upstream repos recorded');
  for (const repo of repos) assert.ok(notices.includes(repo), `notices missing ${repo}`);
});

// ---- summary ----
console.log(`\nunit-fallback-skills: ${pass} passed, ${fail} failed\n`);
if (fail > 0) process.exit(1);
