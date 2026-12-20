---
plan_id: "122"
phase_num: "122"
phase_name: "fallback-catalog-loader"
tier: phase
status: pending
created: 2026-12-19
updated: 2026-12-19
base-commit: b27b1aa3645230212cf1ea97efd8e03f96b668d4
expected_files:
  - lib/fallback-skills.js
  - test/unit-fallback-skills.js
  - templates/config.json
  - .planning/config.json
  - package.json
---

# Plan 122: Fallback catalog loader, validator, and behavior switches

> **For agentic workers:** execute task by task (cp `execute` role).
> Make one commit per task on branch `feat/v1.11-built-in-fallback-skills`.
> Steps use checkbox (`- [ ]`) syntax.

**Goal:** Add `lib/fallback-skills.js` (discover, override, resolve, and validate fallback skills). Add the two `cp.behavior` switches. Do not wire anything into the runtime yet; that is phase 125.

**Architecture:**
- **Pure filesystem module.** Built only on `lib/paths.pluginRoot()` and `lib/frontmatter.parse()`.
- **Discovery by scanning.** It scans `templates/fallback-skills/*/SKILL.md` (builtin) and `.planning/fallback-skills/*/SKILL.md` (project; project entries shadow builtin ones by id).
- **Exact lookup only.** Id, then alias; no fuzzy and no role matching. A requested name is never `path.join`ed.
- **Test injection.** `opts.builtinDir` lets tests substitute fixture directories.

**Tech stack:** Node ≥18, CommonJS, `yaml` (through `lib/frontmatter`), `assert`-based test scripts.

**Spec:** `docs/superpowers/specs/2026-12-19-v1.11-built-in-fallback-skills-design.md` §3.1, §3.2, §4.1, §4.2.

**Deviations from spec §4.1 (intentional):**
- **No `readFallbackSkillBody(entry)`.** Each entry already carries `body`, so a wrapper would be a trivial accessor.
- **Added `validateFallbackCatalog(entries, opts)`.** It runs the cross-skill checks (alias uniqueness, alias ≠ another id); `validateFallbackSkill` stays per-entry.
- **`listFallbackSkills` and `resolveFallbackSkill` accept `opts.builtinDir`.** This lets tests avoid depending on bundled content, which arrives in phases 123–124.

## File structure

| File | Change | Responsibility |
|---|---|---|
| `lib/fallback-skills.js` | create | Catalog scan, override merge, exact resolution, validation |
| `test/unit-fallback-skills.js` | create | Temp-dir fixture tests for the module |
| `templates/config.json` | modify `cp.behavior` | Add `builtin_fallback_skills: true` and `inline_fallback_skills: false` |
| `.planning/config.json` | auto-merged | `mergeCpDefaults` adds the two keys on the next `cp` invocation |
| `package.json` | modify `scripts.test` | Append `node test/unit-fallback-skills.js` |

Entry shape returned by the module:

```js
{
  id,              // folder name, matches /^[a-z0-9][a-z0-9-]*$/
  name,            // frontmatter name, or id when absent
  description,     // '' when absent
  aliases,         // string[]
  lastSynced,      // string | null
  upstreamSources, // array (raw frontmatter objects)
  origin,          // 'builtin' | 'project'
  path,            // absolute path to SKILL.md
  body,            // markdown body without frontmatter
  frontmatter,     // raw parsed frontmatter object
}
```

---

### Task 1: Catalog listing and overrides

**Files:**
- Create: `lib/fallback-skills.js`
- Create: `test/unit-fallback-skills.js`

- [ ] **Step 1: Write the failing test file**

Create `test/unit-fallback-skills.js`:

```js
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

// ---- summary ----
console.log(`\nunit-fallback-skills: ${pass} passed, ${fail} failed\n`);
if (fail > 0) process.exit(1);
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `node test/unit-fallback-skills.js`
Expected: exits non-zero with `Cannot find module '../lib/fallback-skills'`.

- [ ] **Step 3: Implement listing in `lib/fallback-skills.js`**

```js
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
const SKILL_FILE = 'SKILL.md';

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

function loadEntry(rootDir, id, origin) {
  const file = path.join(rootDir, id, SKILL_FILE);
  let content;
  try {
    content = fs.readFileSync(file, 'utf8');
  } catch (_) {
    return null;
  }
  const parsed = frontmatter.parse(content);
  if (parsed.parseError && !parsed.repaired) {
    warnOnce(`ignoring fallback skill ${file}: malformed frontmatter (${parsed.parseError})`);
    return null;
  }
  const fm = parsed.frontmatter || {};
  const declaredName = typeof fm.name === 'string' ? fm.name.trim() : '';
  if (origin === 'project' && declaredName && declaredName !== id) {
    warnOnce(`fallback skill ${file}: name "${declaredName}" differs from folder "${id}"; using "${id}"`);
  }
  return {
    id,
    name: declaredName || id,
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

function scanSkillsDir(rootDir, origin) {
  let dirents;
  try {
    dirents = fs.readdirSync(rootDir, { withFileTypes: true });
  } catch (_) {
    return [];
  }
  const entries = [];
  for (const d of dirents) {
    if (!d.isDirectory()) continue;
    if (!ID_RE.test(d.name)) {
      warnOnce(`ignoring fallback skill folder ${path.join(rootDir, d.name)}: id must match ${ID_RE}`);
      continue;
    }
    const entry = loadEntry(rootDir, d.name, origin);
    if (entry) entries.push(entry);
  }
  return entries;
}

/**
 * List the merged catalog: builtin entries, shadowed by project entries
 * with the same id. Sorted by id.
 *
 * @param {string} projectDir
 * @param {{ builtinDir?: string }} [opts]
 */
function listFallbackSkills(projectDir, opts) {
  const builtinDir = (opts && opts.builtinDir) || builtinSkillsDir();
  const byId = new Map();
  for (const e of scanSkillsDir(builtinDir, 'builtin')) byId.set(e.id, e);
  if (projectDir) {
    for (const e of scanSkillsDir(projectSkillsDir(projectDir), 'project')) byId.set(e.id, e);
  }
  return Array.from(byId.values()).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

module.exports = {
  ID_RE,
  builtinSkillsDir,
  projectSkillsDir,
  listFallbackSkills,
};
```

- [ ] **Step 4: Run the test and confirm it passes**

Run: `node test/unit-fallback-skills.js`
Expected: `unit-fallback-skills: 6 passed, 0 failed`, exit 0.

- [ ] **Step 5: Commit**

```bash
git add lib/fallback-skills.js test/unit-fallback-skills.js
git commit -m "feat(fallback): list built-in and project fallback skills"
```

---

### Task 2: Exact resolution (id, then alias)

**Files:**
- Modify: `lib/fallback-skills.js`
- Modify: `test/unit-fallback-skills.js` (insert before `// ---- summary ----`)

- [ ] **Step 1: Add failing resolution tests**

Insert before `// ---- summary ----`:

```js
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

ok('a single string name is accepted', () => {
  const f = fixture();
  const r = fb.resolveFallbackSkill('plan', f.projectDir, { builtinDir: f.builtinDir });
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
```

- [ ] **Step 2: Run and confirm failure**

Run: `node test/unit-fallback-skills.js`
Expected: the 6 new tests fail with `fb.resolveFallbackSkill is not a function`; exit 1.

- [ ] **Step 3: Implement `resolveFallbackSkill`**

Add above `module.exports` in `lib/fallback-skills.js`:

```js
/**
 * Resolve the first matching fallback skill for an ordered list of names.
 * An exact id match on any name beats an alias match; within alias
 * matches, project entries beat builtin entries.
 *
 * @param {string|string[]} names
 * @param {string} projectDir
 * @param {{ builtinDir?: string }} [opts]
 * @returns {{ entry: object, matchKind: 'id'|'alias' } | null}
 */
function resolveFallbackSkill(names, projectDir, opts) {
  const wanted = stringList(names);
  if (wanted.length === 0) return null;
  const entries = listFallbackSkills(projectDir, opts);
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
```

Add `resolveFallbackSkill,` to `module.exports`.

- [ ] **Step 4: Run and confirm pass**

Run: `node test/unit-fallback-skills.js`
Expected: `12 passed, 0 failed`.

- [ ] **Step 5: Commit**

```bash
git add lib/fallback-skills.js test/unit-fallback-skills.js
git commit -m "feat(fallback): resolve fallback skills by exact id or alias"
```

---

### Task 3: Validation (per skill and per catalog)

**Files:**
- Modify: `lib/fallback-skills.js`
- Modify: `test/unit-fallback-skills.js` (insert before `// ---- summary ----`)

- [ ] **Step 1: Add failing validation tests**

```js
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
```

- [ ] **Step 2: Run and confirm failure**

Run: `node test/unit-fallback-skills.js`
Expected: the 5 new tests fail with `fb.validateFallbackSkill is not a function`; exit 1.

- [ ] **Step 3: Implement validation**

Add `const SHA_RE = /^[0-9a-f]{7,40}$/;` next to `ID_RE`. Then add these functions above `module.exports`:

```js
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
      if (!src || typeof src[key] !== 'string' || !src[key].trim()) {
        errors.push(`${where}: upstream_sources[${i}].${key} is required`);
      }
    }
    if (src && typeof src.ref === 'string' && src.ref.trim() && !SHA_RE.test(src.ref.trim())) {
      errors.push(`${where}: upstream_sources[${i}].ref must be a commit SHA`);
    }
  });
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
```

Add `validateFallbackSkill,` and `validateFallbackCatalog,` to `module.exports`.

- [ ] **Step 4: Run and confirm pass**

Run: `node test/unit-fallback-skills.js`
Expected: `17 passed, 0 failed`.

- [ ] **Step 5: Commit**

```bash
git add lib/fallback-skills.js test/unit-fallback-skills.js
git commit -m "feat(fallback): validate fallback skill frontmatter and catalog aliases"
```

---

### Task 4: Behavior switches and npm test wiring

**Files:**
- Modify: `templates/config.json` (`cp.behavior`)
- Modify: `package.json` (`scripts.test`)
- Auto-modified: `.planning/config.json`

- [ ] **Step 1: Add the switches to `templates/config.json`**

Replace the `behavior` block:

```json
    "behavior": {
      "atomic_commits": true,
      "fall_back_to_manual_if_provider_missing": true,
      "auto_update_state_after_phase": true,
      "auto_tick_roadmap_after_phase": true,
      "gsd_compat_mode": true,
      "builtin_fallback_skills": true,
      "inline_fallback_skills": false
    }
```

- [ ] **Step 2: Wire the test into `npm test`**

In `package.json`, change the end of `scripts.test` from
`... && node test/integration-milestone-verify-gate.js"` to
`... && node test/integration-milestone-verify-gate.js && node test/unit-fallback-skills.js"`.

- [ ] **Step 3: Confirm the repo config auto-merges**

Run: `node bin/cp.js doctor --quiet`
Expected stderr: `cp: refreshed .planning/config.json with behavior.builtin_fallback_skills = true, behavior.inline_fallback_skills = false`.

Then run:
`node -e "const c=require('./.planning/config.json').cp.behavior; if(c.builtin_fallback_skills!==true||c.inline_fallback_skills!==false) process.exit(1)"`
Expected: exit 0.

- [ ] **Step 4: Run the full suite**

Run: `npm test`
Expected: exit 0; the last block prints `unit-fallback-skills: 17 passed, 0 failed`.

- [ ] **Step 5: Commit**

```bash
git add templates/config.json package.json .planning/config.json
git commit -m "feat(fallback): add builtin/inline fallback skill switches and wire tests"
```

---

## Must-haves (verified after execution)

- `lib/fallback-skills.js` exports `listFallbackSkills`, `resolveFallbackSkill`, `validateFallbackSkill`, `validateFallbackCatalog`, `builtinSkillsDir`, `projectSkillsDir`, and `ID_RE`.
- Uses no runtime dependency beyond `fs`, `path`, `lib/paths`, and `lib/frontmatter`.
- Has no `path.join` on requested names; lookup scans the catalog only.
- `templates/config.json` sets `cp.behavior.builtin_fallback_skills: true` and `inline_fallback_skills: false`.
- `npm test` passes, including `test/unit-fallback-skills.js` (17 tests).

## Out of scope

- **Phases 123–124:** bundled skill content, `THIRD_PARTY_NOTICES.md`, and bundled-catalog validation tests.
- **Phase 125:** runtime wiring, wave format, and config routing keys.
- **Phase 126:** attestation and audit, `cp doctor`.
- **Phase 127:** sync script and docs.

## Verify

```
node test/unit-fallback-skills.js
npm test
```
