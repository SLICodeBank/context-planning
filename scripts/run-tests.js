#!/usr/bin/env node
'use strict';

/**
 * Parallel test runner for `npm test` (dev-only; not shipped in the npm
 * package). Runs every top-level <root>/test/*.js as its own `node <file>`
 * process, several at a time, and buffers each file's output so results
 * never interleave.
 *
 *   node scripts/run-tests.js [--jobs N | --serial] [--root <dir>] [filter...]
 *
 *   --jobs N      Number of files to run at once (or env CP_TEST_JOBS).
 *                 Default: max(1, min(8, CPU count - 1)).
 *   --serial      Same as --jobs 1.
 *   --root <dir>  Project root holding test/. Default: this repo.
 *   filter...     Run only files whose name contains any filter
 *                 (case-insensitive substring).
 *
 * Subdirectories of test/ (fixtures, helpers) are never run. Files start
 * largest-first as a rough longest-first proxy. Exits 1 when a file fails,
 * when no file matches, or on a bad argument.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const USAGE = 'Usage: node scripts/run-tests.js [--jobs N | --serial] [--root <dir>] [filter...]';

function defaultJobs() {
  const cpus = typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length;
  return Math.max(1, Math.min(8, cpus - 1));
}

function parseJobs(value, source) {
  if (!/^\d+$/.test(String(value)) || Number(value) < 1) {
    throw new Error(`${source} must be a positive integer, got ${JSON.stringify(value)}`);
  }
  return Number(value);
}

function parseArgs(argv, env) {
  const opts = { jobs: null, root: path.resolve(__dirname, '..'), filters: [], help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--serial') opts.jobs = 1;
    else if (a === '--jobs' || a === '-j') {
      if (i + 1 >= argv.length) throw new Error(`${a} needs a value`);
      opts.jobs = parseJobs(argv[++i], a);
    } else if (a.startsWith('--jobs=')) opts.jobs = parseJobs(a.slice('--jobs='.length), '--jobs');
    else if (a === '--root') {
      if (i + 1 >= argv.length) throw new Error('--root needs a value');
      opts.root = path.resolve(argv[++i]);
    } else if (a.startsWith('--root=')) opts.root = path.resolve(a.slice('--root='.length));
    else if (a.startsWith('-')) throw new Error(`unknown option ${a}`);
    else opts.filters.push(a.toLowerCase());
  }
  if (opts.jobs === null) {
    opts.jobs = env.CP_TEST_JOBS ? parseJobs(env.CP_TEST_JOBS, 'CP_TEST_JOBS') : defaultJobs();
  }
  return opts;
}

function discover(root, filters) {
  const dir = path.join(root, 'test');
  const files = fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.js'))
    .filter((e) => filters.length === 0 || filters.some((f) => e.name.toLowerCase().includes(f)))
    .map((e) => ({ name: e.name, size: fs.statSync(path.join(dir, e.name)).size }));
  files.sort((a, b) => b.size - a.size || a.name.localeCompare(b.name));
  return files.map((f) => `test/${f.name}`);
}

function runFile(root, rel) {
  return new Promise((resolve) => {
    const started = Date.now();
    const chunks = [];
    const child = spawn(process.execPath, [rel], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (c) => chunks.push(c));
    child.stderr.on('data', (c) => chunks.push(c));
    child.on('error', (err) => chunks.push(Buffer.from(`\n[run-tests] failed to start: ${err.message}\n`)));
    child.on('close', (code, signal) => {
      resolve({
        rel,
        code,
        signal,
        ok: code === 0,
        secs: (Date.now() - started) / 1000,
        output: Buffer.concat(chunks).toString('utf8'),
      });
    });
  });
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2), process.env);
  } catch (e) {
    console.error(`run-tests: ${e.message}\n${USAGE}`);
    return 1;
  }
  if (opts.help) {
    console.log(USAGE);
    return 0;
  }

  let files;
  try {
    files = discover(opts.root, opts.filters);
  } catch (e) {
    console.error(`run-tests: cannot read ${path.join(opts.root, 'test')}: ${e.message}`);
    return 1;
  }
  if (files.length === 0) {
    const what = opts.filters.length ? ` matching ${opts.filters.map((f) => JSON.stringify(f)).join(', ')}` : '';
    console.error(`run-tests: no test files${what} in ${path.join(opts.root, 'test')}`);
    return 1;
  }

  const jobs = Math.min(opts.jobs, files.length);
  const started = Date.now();
  const results = [];
  let next = 0;
  async function worker() {
    while (next < files.length) {
      const r = await runFile(opts.root, files[next++]);
      results.push(r);
      console.log(`${(r.ok ? 'ok' : 'FAIL').padEnd(4)} ${r.secs.toFixed(1).padStart(4)}s ${r.rel}`);
    }
  }
  await Promise.all(Array.from({ length: jobs }, worker));

  const failures = results.filter((r) => !r.ok);
  for (const r of failures) {
    const why = r.signal ? `signal ${r.signal}` : `exit ${r.code}`;
    console.log(`\n----- FAIL ${r.rel} (${why}) -----`);
    process.stdout.write(r.output.endsWith('\n') || r.output === '' ? r.output : `${r.output}\n`);
  }
  const wall = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`\n${results.length - failures.length} passed, ${failures.length} failed in ${wall}s (jobs ${jobs})`);
  return failures.length ? 1 : 0;
}

main().then((code) => { process.exitCode = code; });
