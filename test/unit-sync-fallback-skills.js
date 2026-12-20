'use strict';

/**
 * v1.11 tests for the dev-only maintainer script scripts/sync-fallback-skills.js.
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const SCRIPT = path.join(__dirname, '..', 'scripts', 'sync-fallback-skills.js');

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

function run(args) {
  const r = spawnSync(process.execPath, [SCRIPT].concat(args), { encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

function tmp(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function git(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

function writeSkill(dir, id, ref, upstreamPath, body) {
  const skillDir = path.join(dir, id);
  fs.mkdirSync(skillDir, { recursive: true });
  fs.writeFileSync(path.join(skillDir, 'SKILL.md'), [
    '---',
    `name: ${id}`,
    `description: "${id} fallback"`,
    `aliases: [${id}-alias]`,
    'last_synced: "2026-12-19"',
    'upstream_sources:',
    '  - repo: acme/upstream',
    `    path: ${upstreamPath}`,
    `    ref: ${ref}`,
    '    license: MIT',
    '---',
    body || `# ${id}\n\nSteps.\n`,
  ].join('\n'));
}

console.log('\nunit-sync-fallback-skills:');

ok('--check passes on the bundled catalog', () => {
  const r = run(['--check']);
  assert.strictEqual(r.code, 0, r.out);
  assert.ok(/catalog is valid/.test(r.out), r.out);
});

ok('--check fails on a broken catalog and missing notices', () => {
  const dir = tmp('cp-sync-bad-');
  writeSkill(dir, 'leftover', 'f2cbfbefebbfef77321e4c9abc9e949826bea9d7', 'skills/x/SKILL.md',
    '# Leftover\n\nThen use superpowers:writing-plans.\n');
  const r = run(['--check', '--dir', dir]);
  assert.strictEqual(r.code, 1, r.out);
  assert.ok(/upstream skill reference/.test(r.out), r.out);
  assert.ok(/THIRD_PARTY_NOTICES\.md: missing/.test(r.out), r.out);
});

ok('--diff reports upstream files changed since the pinned ref', () => {
  const upstream = tmp('cp-sync-up-');
  git(upstream, ['init', '-q', '-b', 'main']);
  git(upstream, ['config', 'user.email', 't@l']);
  git(upstream, ['config', 'user.name', 't']);
  git(upstream, ['config', 'commit.gpgsign', 'false']);
  fs.mkdirSync(path.join(upstream, 'skills'), { recursive: true });
  fs.writeFileSync(path.join(upstream, 'skills', 'a.md'), 'a v1\n');
  fs.writeFileSync(path.join(upstream, 'skills', 'b.md'), 'b v1\n');
  git(upstream, ['add', '-A']);
  git(upstream, ['commit', '-q', '-m', 'v1']);
  const pinned = git(upstream, ['rev-parse', 'HEAD']);
  fs.writeFileSync(path.join(upstream, 'skills', 'a.md'), 'a v2\n');
  git(upstream, ['commit', '-q', '-am', 'v2']);

  const dir = tmp('cp-sync-cat-');
  writeSkill(dir, 'alpha', pinned, 'skills/a.md');
  writeSkill(dir, 'beta', pinned, 'skills/b.md');
  const r = run(['--diff', '--dir', dir, '--source', `acme/upstream=${upstream}`]);
  assert.strictEqual(r.code, 0, r.out);
  assert.ok(/^changed\s+alpha\s+acme\/upstream:skills\/a\.md/m.test(r.out), r.out);
  assert.ok(/^unchanged\s+beta\s+acme\/upstream:skills\/b\.md/m.test(r.out), r.out);
});

ok('--diff marks sources without a local checkout', () => {
  const dir = tmp('cp-sync-nock-');
  writeSkill(dir, 'gamma', 'f2cbfbefebbfef77321e4c9abc9e949826bea9d7', 'skills/g.md');
  const r = run(['--diff', '--dir', dir]);
  assert.strictEqual(r.code, 0, r.out);
  assert.ok(/^no-checkout\s+gamma/m.test(r.out), r.out);
});

console.log(`\nunit-sync-fallback-skills: ${pass} passed, ${fail} failed\n`);
if (fail > 0) process.exit(1);
