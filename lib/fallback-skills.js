'use strict';

/**
 * Built-in fallback skill catalog (v1.11).
 *
 * Bundled skills live in templates/fallback-skills/<id>/SKILL.md. A project
 * can shadow or extend them in .planning/fallback-skills/<id>/SKILL.md.
 *
 * Lookup is exact id, then exact alias — never fuzzy or role-based — and
 * entries are found by scanning, never by joining a requested name onto a
 * path, so a name like `../x` cannot escape the catalog.
 */

const fs = require('fs');
const path = require('path');
const { pluginRoot } = require('./paths');
const frontmatter = require('./frontmatter');

const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const SHA_RE = /^[0-9a-f]{7,40}$/;
const EMPTY_FRONTMATTER_RE = /^---[ \t]*\r?\n---[ \t]*(?:\r?\n|$)/;
const SKILL_FILE = 'SKILL.md';

// Upstream-only references that must not survive adaptation into a bundled
// skill (spec §3.3, §5).
const UPSTREAM_LEFTOVERS = [
  { re: /\bsuperpowers:/i, why: 'upstream skill reference (superpowers:...)' },
  { re: /docs\/superpowers\//i, why: 'upstream docs path' },
  { re: /using-git-worktrees|git worktree add/i, why: 'git worktree instruction' },
  { re: /finishing-a-development-branch/i, why: 'upstream branch-finishing chain' },
  { re: /\bTodoWrite\b/, why: 'harness-specific tool name' },
  { re: /\.impeccable\/|npx impeccable/i, why: 'external binary reference' },
];

function builtinSkillsDir() {
  return path.join(pluginRoot(), 'templates', 'fallback-skills');
}

function projectSkillsDir(projectDir) {
  return path.join(projectDir, '.planning', 'fallback-skills');
}

const warned = new Set();
function warnOnce(message) {
  if (warned.has(message)) return;
  warned.add(message);
  process.stderr.write(`cp: ${message}\n`);
}

function stringList(value) {
  const list = Array.isArray(value) ? value : (value == null ? [] : [value]);
  return list.filter((v) => typeof v === 'string' && v.trim()).map((v) => v.trim());
}

/**
 * Report a folder the loader skips. Runtime callers get a one-time stderr
 * warning; validators pass `errors` to collect the problem instead.
 */
function dropped(errors, message, { warn = true } = {}) {
  if (errors) errors.push(message);
  else if (warn) warnOnce(message);
}

function loadEntry(rootDir, id, origin, errors) {
  const dir = path.join(rootDir, id);
  const file = path.join(dir, SKILL_FILE);
  let names;
  try {
    names = fs.readdirSync(dir);
  } catch (_) {
    return null;
  }
  // Require the exact file name so case-insensitive filesystems behave like
  // case-sensitive ones.
  if (!names.includes(SKILL_FILE)) {
    if (names.some((n) => n.toLowerCase() === SKILL_FILE.toLowerCase())) {
      dropped(errors, `ignoring fallback skill folder ${dir}: rename the skill file to ${SKILL_FILE}`);
    } else {
      dropped(errors, `ignoring fallback skill folder ${dir}: no ${SKILL_FILE}`, { warn: false });
    }
    return null;
  }
  let content;
  try {
    content = fs.readFileSync(file, 'utf8');
  } catch (e) {
    dropped(errors, `ignoring fallback skill ${file}: ${e.message}`);
    return null;
  }
  if (content.charCodeAt(0) === 0xfeff) content = content.slice(1);
  // lib/frontmatter's split() needs a newline before the closing fence, so it
  // misses an empty `---\n---` block; strip that block here.
  content = content.replace(EMPTY_FRONTMATTER_RE, '');
  const parsed = frontmatter.parse(content);
  if (parsed.parseError && !parsed.repaired) {
    dropped(errors, `ignoring fallback skill ${file}: malformed frontmatter (${parsed.parseError})`);
    return null;
  }
  if (content.startsWith('---') && parsed.body === content) {
    dropped(errors, `ignoring fallback skill ${file}: malformed frontmatter (unclosed frontmatter fence)`);
    return null;
  }
  const fm = parsed.frontmatter || {};
  const declaredName = typeof fm.name === 'string' ? fm.name.trim() : '';
  if (origin === 'project' && declaredName && declaredName !== id) {
    warnOnce(`fallback skill ${file}: name "${declaredName}" differs from folder "${id}"; using "${id}"`);
  }
  return {
    id,
    name: id,
    description: typeof fm.description === 'string' ? fm.description.trim() : '',
    aliases: stringList(fm.aliases),
    lastSynced: fm.last_synced == null ? null : String(fm.last_synced),
    upstreamSources: Array.isArray(fm.upstream_sources) ? fm.upstream_sources : [],
    origin,
    path: file,
    body: parsed.body,
    frontmatter: fm,
  };
}

function scanSkillsDir(rootDir, origin, errors) {
  let dirents;
  try {
    dirents = fs.readdirSync(rootDir, { withFileTypes: true });
  } catch (_) {
    return [];
  }
  const entries = [];
  for (const d of dirents) {
    if (!d.isDirectory()) {
      // Follow symlinked skill folders; skip everything else.
      if (!d.isSymbolicLink()) continue;
      try {
        if (!fs.statSync(path.join(rootDir, d.name)).isDirectory()) continue;
      } catch (_) {
        continue;
      }
    }
    if (!ID_RE.test(d.name)) {
      dropped(errors, `ignoring fallback skill folder ${path.join(rootDir, d.name)}: id must match ${ID_RE}`);
      continue;
    }
    const entry = loadEntry(rootDir, d.name, origin, errors);
    if (entry) entries.push(entry);
  }
  return entries;
}

/**
 * List the merged catalog: builtin entries, shadowed by project entries
 * with the same id. Sorted by id.
 *
 * @param {string} projectDir
 * @param {{ builtinDir?: string, errors?: string[] }} [opts] - when `errors`
 *   is given, skipped folders are collected there instead of warned about.
 */
function listFallbackSkills(projectDir, opts) {
  const builtinDir = (opts && opts.builtinDir) || builtinSkillsDir();
  const errors = opts && opts.errors;
  const byId = new Map();
  for (const e of scanSkillsDir(builtinDir, 'builtin', errors)) byId.set(e.id, e);
  if (projectDir) {
    for (const e of scanSkillsDir(projectSkillsDir(projectDir), 'project', errors)) {
      // An override keeps the builtin's aliases so routing keys such as
      // cp:manual/<key> still reach the customized skill.
      const base = byId.get(e.id);
      if (base) e.aliases = Array.from(new Set(e.aliases.concat(base.aliases)));
      byId.set(e.id, e);
    }
  }
  return Array.from(byId.values()).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/**
 * Resolve the first matching fallback skill for an ordered list of names.
 * An exact id match on any name beats an alias match; within alias
 * matches, project entries beat builtin entries.
 *
 * @param {string|string[]} names
 * @param {string} projectDir
 * @param {{ builtinDir?: string, entries?: object[] }} [opts] - `entries` is a
 *   catalog already returned by listFallbackSkills, to avoid rescanning.
 * @returns {{ entry: object, matchKind: 'id'|'alias' } | null}
 */
function resolveFallbackSkill(names, projectDir, opts) {
  const wanted = stringList(names);
  if (wanted.length === 0) return null;
  const entries = (opts && Array.isArray(opts.entries)) ? opts.entries : listFallbackSkills(projectDir, opts);
  for (const name of wanted) {
    const hit = entries.find((e) => e.id === name);
    if (hit) return { entry: hit, matchKind: 'id' };
  }
  const projectFirst = entries
    .filter((e) => e.origin === 'project')
    .concat(entries.filter((e) => e.origin === 'builtin'));
  for (const name of wanted) {
    const hit = projectFirst.find((e) => e.aliases.includes(name));
    if (hit) return { entry: hit, matchKind: 'alias' };
  }
  return null;
}

/**
 * Validate one catalog entry. Project entries only need a valid id and a
 * non-empty body; bundled entries must carry full provenance (spec §3.2).
 *
 * @param {object} entry
 * @param {{ bundled?: boolean }} [opts]
 * @returns {string[]} errors
 */
function validateFallbackSkill(entry, opts) {
  if (!entry || typeof entry !== 'object') return ['entry must be an object'];
  const bundled = !!(opts && opts.bundled);
  const where = entry.path || entry.id || '(unknown)';
  const errors = [];
  if (!ID_RE.test(entry.id || '')) errors.push(`${where}: id "${entry.id}" must match ${ID_RE}`);
  if (typeof entry.body !== 'string' || !entry.body.trim()) errors.push(`${where}: body is empty`);
  if (!bundled) return errors;

  const fm = entry.frontmatter || {};
  if (fm.name !== entry.id) errors.push(`${where}: frontmatter name must equal folder id "${entry.id}"`);
  if (!entry.description) errors.push(`${where}: description is required`);
  if (!entry.aliases || entry.aliases.length === 0) errors.push(`${where}: aliases must list at least one name`);
  if (!entry.lastSynced) errors.push(`${where}: last_synced is required`);
  const sources = entry.upstreamSources || [];
  if (sources.length === 0) errors.push(`${where}: upstream_sources must list at least one source`);
  sources.forEach((src, i) => {
    for (const key of ['repo', 'path', 'ref', 'license']) {
      if (src && key === 'ref' && typeof src.ref === 'number') {
        errors.push(`${where}: upstream_sources[${i}].ref must be a quoted string (YAML parsed it as a number)`);
      } else if (!src || typeof src[key] !== 'string' || !src[key].trim()) {
        errors.push(`${where}: upstream_sources[${i}].${key} is required`);
      }
    }
    if (src && typeof src.ref === 'string' && src.ref.trim() && !SHA_RE.test(src.ref.trim())) {
      errors.push(`${where}: upstream_sources[${i}].ref must be a commit SHA`);
    }
  });
  for (const { re, why } of UPSTREAM_LEFTOVERS) {
    if (re.test(entry.body || '')) errors.push(`${where}: body contains ${why} (${re})`);
  }
  return errors;
}

/**
 * Validate a whole catalog: every entry, plus alias uniqueness and
 * "no alias equals another skill's id".
 *
 * @param {object[]} entries
 * @param {{ bundled?: boolean }} [opts]
 * @returns {string[]} errors
 */
function validateFallbackCatalog(entries, opts) {
  const errors = [];
  const ids = new Set(entries.map((e) => e.id));
  const aliasOwner = new Map();
  for (const entry of entries) {
    errors.push(...validateFallbackSkill(entry, opts));
    for (const alias of entry.aliases || []) {
      if (alias !== entry.id && ids.has(alias)) {
        errors.push(`${entry.path}: alias "${alias}" is another skill's id`);
      }
      const owner = aliasOwner.get(alias);
      if (owner && owner !== entry.id) {
        errors.push(`${entry.path}: alias "${alias}" is also claimed by "${owner}"`);
      } else if (!owner) {
        aliasOwner.set(alias, entry.id);
      }
    }
  }
  return errors;
}

/**
 * Validate the bundled catalog end to end: folders the loader would skip
 * (bad id, missing or wrong-case SKILL.md, malformed frontmatter) are errors
 * here, followed by the per-skill and cross-skill checks.
 *
 * @param {{ builtinDir?: string }} [opts]
 * @returns {string[]} errors
 */
function validateBundledCatalog(opts) {
  const errors = [];
  const entries = listFallbackSkills(null, { builtinDir: opts && opts.builtinDir, errors });
  return errors.concat(validateFallbackCatalog(entries, { bundled: true }));
}

module.exports = {
  ID_RE,
  builtinSkillsDir,
  projectSkillsDir,
  listFallbackSkills,
  resolveFallbackSkill,
  validateFallbackSkill,
  validateFallbackCatalog,
  validateBundledCatalog,
};
