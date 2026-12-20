#!/usr/bin/env node
'use strict';

/**
 * Maintainer helper for the bundled fallback skills (dev-only; not shipped in
 * the npm package). It never touches the network: point --diff at local
 * checkouts of the upstream repositories you have cloned or pulled.
 *
 *   node scripts/sync-fallback-skills.js --check [--dir <catalog-dir>]
 *       Validate every bundled skill (frontmatter, provenance, upstream
 *       leftovers, folders the loader would skip) and confirm
 *       THIRD_PARTY_NOTICES.md covers every upstream repo. Exit 1 on errors.
 *
 *   node scripts/sync-fallback-skills.js --diff [--source <owner/repo>=<checkout>]... [--dir <catalog-dir>]
 *       For every upstream source a bundled skill records, show what changed
 *       in the upstream file since the pinned `ref`, so a maintainer can
 *       review and refresh the adaptation. The superpowers plugin checkout
 *       under ~/.copilot/installed-plugins is used automatically when present.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const fb = require('../lib/fallback-skills');

const DEFAULT_CHECKOUTS = {
  'obra/superpowers': path.join(os.homedir(), '.copilot', 'installed-plugins', 'superpowers-marketplace', 'superpowers'),
};

const USAGE = [
  'Usage:',
  '  node scripts/sync-fallback-skills.js --check [--dir <catalog-dir>]',
  '  node scripts/sync-fallback-skills.js --diff [--source <owner/repo>=<checkout>]... [--dir <catalog-dir>]',
].join('\n');

function parseArgs(argv) {
  const opts = { mode: null, dir: fb.builtinSkillsDir(), sources: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--check' || a === '--diff') opts.mode = a.slice(2);
    else if (a === '--dir') opts.dir = path.resolve(argv[++i] || '');
    else if (a === '--source') {
      const spec = argv[++i] || '';
      const eq = spec.indexOf('=');
      if (eq <= 0) throw new Error(`--source expects <owner/repo>=<checkout>, got "${spec}"`);
      opts.sources[spec.slice(0, eq)] = path.resolve(spec.slice(eq + 1));
    } else if (a === '-h' || a === '--help') opts.mode = 'help';
    else throw new Error(`unknown argument: ${a}`);
  }
  return opts;
}

function check(dir) {
  const errors = fb.validateBundledCatalog({ builtinDir: dir });
  const noticesPath = path.join(dir, 'THIRD_PARTY_NOTICES.md');
  let notices = null;
  try {
    notices = fs.readFileSync(noticesPath, 'utf8');
  } catch (_) {
    errors.push(`${noticesPath}: missing`);
  }
  if (notices !== null) {
    const repos = new Set();
    for (const e of fb.listFallbackSkills(null, { builtinDir: dir })) {
      for (const s of e.upstreamSources) if (s && typeof s.repo === 'string') repos.add(s.repo);
    }
    for (const repo of repos) {
      if (!notices.includes(repo)) errors.push(`${noticesPath}: no notice for upstream repo ${repo}`);
    }
  }
  return errors;
}

function git(checkout, args) {
  return execFileSync('git', ['-C', checkout].concat(args), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function diff(dir, explicitSources) {
  const sources = Object.assign({}, explicitSources);
  for (const [repo, checkout] of Object.entries(DEFAULT_CHECKOUTS)) {
    if (!sources[repo] && fs.existsSync(path.join(checkout, '.git'))) sources[repo] = checkout;
  }
  const rows = [];
  for (const e of fb.listFallbackSkills(null, { builtinDir: dir })) {
    for (const s of e.upstreamSources) {
      const row = { skill: e.id, repo: s.repo, path: s.path, ref: s.ref };
      const checkout = sources[s.repo];
      if (!checkout) {
        rows.push(Object.assign(row, { status: 'no-checkout' }));
        continue;
      }
      try {
        const head = git(checkout, ['rev-parse', 'HEAD']).trim();
        const stat = git(checkout, ['diff', '--stat', `${s.ref}..HEAD`, '--', s.path]).trim();
        rows.push(Object.assign(row, { status: stat ? 'changed' : 'unchanged', head, detail: stat }));
      } catch (err) {
        const msg = String((err && err.stderr) || (err && err.message) || err).trim().split('\n')[0];
        rows.push(Object.assign(row, { status: 'error', detail: msg }));
      }
    }
  }
  return rows;
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    console.error(USAGE);
    process.exit(2);
  }
  if (opts.mode === 'help') {
    console.log(USAGE);
    return;
  }
  if (opts.mode === 'check') {
    const errors = check(opts.dir);
    if (errors.length) {
      for (const e of errors) console.error(`✗ ${e}`);
      console.error(`\n${errors.length} problem(s) in ${opts.dir}`);
      process.exit(1);
    }
    console.log(`✓ fallback skill catalog is valid (${opts.dir})`);
    return;
  }
  if (opts.mode === 'diff') {
    const rows = diff(opts.dir, opts.sources);
    const counts = {};
    for (const r of rows) {
      counts[r.status] = (counts[r.status] || 0) + 1;
      const head = r.head ? ` (upstream HEAD ${r.head.slice(0, 12)})` : '';
      console.log(`${r.status.padEnd(11)} ${r.skill.padEnd(30)} ${r.repo}:${r.path}@${String(r.ref).slice(0, 12)}${head}`);
      if (r.status === 'changed' || r.status === 'error') {
        for (const line of String(r.detail).split('\n')) console.log(`            ${line}`);
      }
    }
    console.log(`\n${Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(', ') || 'no upstream sources'}`);
    return;
  }
  console.error(USAGE);
  process.exit(2);
}

if (require.main === module) main();

module.exports = { parseArgs, check, diff };
