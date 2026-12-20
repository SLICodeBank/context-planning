'use strict';

/**
 * Tests for the dev-only parallel test runner scripts/run-tests.js.
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const SCRIPT = path.join(__dirname, '..', 'scripts', 'run-tests.js');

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

function run(root, args) {
  const env = { ...process.env };
  delete env.CP_TEST_JOBS;
  const r = spawnSync(process.execPath, [SCRIPT, '--root', root].concat(args), { encoding: 'utf8', env });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cp-run-tests-'));
const helperRan = path.join(root, 'helper-ran');
fs.mkdirSync(path.join(root, 'test', 'helpers'), { recursive: true });
fs.writeFileSync(path.join(root, 'test', 'a-pass.js'), "console.log('A_PASS_OUTPUT');\n");
fs.writeFileSync(path.join(root, 'test', 'b-fail.js'),
  "console.log('B_FAIL_STDOUT_MARKER');\nconsole.error('B_FAIL_STDERR_MARKER');\nprocess.exit(1);\n");
fs.writeFileSync(path.join(root, 'test', 'helpers', 'x.js'),
  `require('fs').writeFileSync(${JSON.stringify(helperRan)}, 'ran');\nprocess.exit(1);\n`);

try {
  ok('a failing file fails the run and is reported with its full output', () => {
    const r = run(root, ['--jobs', '2']);
    assert.strictEqual(r.code, 1, r.out);
    assert.ok(/^ok\s+\d+\.\ds test\/a-pass\.js$/m.test(r.out), r.out);
    assert.ok(/^FAIL\s+\d+\.\ds test\/b-fail\.js$/m.test(r.out), r.out);
    assert.ok(r.out.includes('B_FAIL_STDOUT_MARKER') && r.out.includes('B_FAIL_STDERR_MARKER'), r.out);
    assert.ok(!r.out.includes('A_PASS_OUTPUT'), 'output of passing files stays hidden');
    assert.ok(/^1 passed, 1 failed in \d+\.\ds \(jobs 2\)$/m.test(r.out), r.out);
  });

  ok('files under test/ subdirectories are never run', () => {
    run(root, ['--serial']);
    assert.ok(!fs.existsSync(helperRan), 'test/helpers/x.js was run');
  });

  ok('a filter selects matching files only (case-insensitive)', () => {
    const r = run(root, ['A-PASS']);
    assert.strictEqual(r.code, 0, r.out);
    assert.ok(/test\/a-pass\.js/.test(r.out) && !/b-fail/.test(r.out), r.out);
    assert.ok(/^1 passed, 0 failed in /m.test(r.out), r.out);
  });

  ok('a filter matching nothing exits 1', () => {
    const r = run(root, ['no-such-test']);
    assert.strictEqual(r.code, 1, r.out);
    assert.ok(/no test files matching "no-such-test"/.test(r.out), r.out);
  });

  ok('a bad --jobs value exits 1', () => {
    const r = run(root, ['--jobs', '0', 'a-pass']);
    assert.strictEqual(r.code, 1, r.out);
    assert.ok(/--jobs must be a positive integer/.test(r.out), r.out);
  });
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}

console.log(`\nunit-run-tests: ${pass} passed, ${fail} failed\n`);
if (fail > 0) process.exit(1);
