'use strict';

/**
 * Shared fixtures for the unit-lifecycle*.js test files: pass/fail
 * counters, a temp demo project, and a stderr capture helper.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');

let passed = 0, failed = 0;
function ok(label, cond, detail) {
  if (cond) { console.log(`  ✓ ${label}`); passed++; }
  else { console.log(`  ✗ ${label}${detail ? ' — ' + detail : ''}`); failed++; }
}
function section(title) { console.log(`\n=== ${title} ===`); }

function finish(name) {
  console.log(`\n${name}: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exitCode = 1;
}

// ---------- fixture: build a complete demo project in a temp dir ----------

function freshProject(suffix = '') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `cp-lifecycle-${suffix}-`));
  execSync('git init -q -b main', { cwd: dir });
  execSync('git config user.email t@l', { cwd: dir });
  execSync('git config user.name t', { cwd: dir });
  fs.mkdirSync(path.join(dir, '.planning', 'phases', '01-greet'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.planning', 'ROADMAP.md'), `---
project: demo
---
# demo

## Phases

### 🚧 v0.1 Hi (In Progress)

Goal: test.

### Phase 1: Greet

- [ ] 01-01: hello
- [ ] 01-02: bye

`);
  fs.writeFileSync(path.join(dir, '.planning', 'phases', '01-greet', 'PLAN.md'), `---
phase: 1
name: Greet
plans: [01-01, 01-02]
---
# Phase 1

## Plans
- [ ] 01-01: hello
- [ ] 01-02: bye
`);
  // Minimal STATE.md (only the sections updatePosition touches).
  fs.writeFileSync(path.join(dir, '.planning', 'STATE.md'), `# State

## Current Position

Phase: 1 of 1
Plan: 1 of 2
Status: in-progress
Last activity: 2026-01-01 — start

Progress: [██░░░░░░░░] 20%

## Session Continuity

Last session: 2026-01-01
Stopped at: start
Resume file: None
`);
  fs.writeFileSync(path.join(dir, '.planning', 'MILESTONE-CONTEXT.md'), '# v0.1 Hi context\n');
  execSync('git add -A && git commit -q -m scaffold', { cwd: dir });
  return dir;
}

/**
 * Build a fixture where PLAN.md carries a base-commit and the working
 * tree has new commits modifying both source files and .planning/ files.
 * Returns the project root.
 */
function projectWithBaseCommit(suffix) {
  const root = freshProject(`autofill-${suffix}`);
  // Seed a tracked README.md so we can test the modify path below.
  fs.writeFileSync(path.join(root, 'README.md'), '# initial\n');
  execSync('git add -A && git commit -q -m "seed readme"', { cwd: root });
  const baseSha = execSync('git rev-parse HEAD', { cwd: root, encoding: 'utf8' }).trim();
  // Stamp base-commit into PLAN.md.
  const planPath = path.join(root, '.planning', 'phases', '01-greet', 'PLAN.md');
  const orig = fs.readFileSync(planPath, 'utf8');
  fs.writeFileSync(
    planPath,
    orig.replace(/^---\n/, `---\nbase-commit: ${baseSha}\n`)
  );
  execSync('git add -A && git commit -q -m "stamp base"', { cwd: root });
  // Now produce real source-file changes between baseSha and HEAD.
  fs.mkdirSync(path.join(root, 'lib'), { recursive: true });
  fs.writeFileSync(path.join(root, 'lib', 'new.js'), 'module.exports = 1;\n');
  fs.writeFileSync(path.join(root, 'README.md'), '# touched\n');
  fs.appendFileSync(path.join(root, '.planning', 'STATE.md'), '\n# touched\n');
  execSync('git add -A && git commit -q -m "phase work"', { cwd: root });
  return { root, baseSha };
}

function captureStderr(fn) {
  const origWrite = process.stderr.write.bind(process.stderr);
  const captured = [];
  process.stderr.write = (chunk, ...rest) => {
    captured.push(String(chunk));
    return true;
  };
  try { fn(); } finally { process.stderr.write = origWrite; }
  return captured.join('');
}

module.exports = { ok, section, finish, freshProject, projectWithBaseCommit, captureStderr };
