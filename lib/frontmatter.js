'use strict';

/**
 * YAML frontmatter reader/writer. Backed by the `yaml` package so it handles
 * the full GSD frontmatter shape (nested maps, lists, list-of-maps, inline
 * flow `[]` / `{}`, quoted strings, multiline literals, etc.).
 *
 * Returns `{ frontmatter, body, parseError }`, plus `repaired: true` when
 * recovering legacy unquoted scalars.
 */

const yaml = require('yaml');

const FENCE = '---';

function quoteScalar(value) {
  return JSON.stringify(String(value == null ? '' : value));
}

function split(content) {
  if (!content.startsWith(FENCE)) {
    return { fmText: '', body: content };
  }
  // First fence line, then locate the closing fence on its own line.
  const after = content.slice(FENCE.length);
  // Allow optional leading newline / whitespace after opening fence.
  const m = after.match(/^[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n?/);
  if (!m) return { fmText: '', body: content };
  const fmText = m[1];
  const body = after.slice(m[0].length);
  return { fmText, body };
}

function parse(content) {
  const { fmText, body } = split(content);
  let frontmatter = {};
  let parseError = null;
  if (fmText.trim()) {
    try {
      const parsed = yaml.parse(fmText);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        frontmatter = parsed;
      }
    } catch (e) {
      // Strict callers (e.g. `cp gsd-import`) still report the original error.
      parseError = e.message || String(e);
      const repairedText = fmText.replace(/^([A-Za-z0-9_-]+):[ \t]+(.+)$/gm, (line, key, value) => {
        if (/^["'[{|>&*!#]/.test(value)) return line;
        const commentAt = value.search(/(?<=[ \t])#/);
        const scalar = commentAt === -1 ? value : value.slice(0, commentAt);
        if (!scalar.includes(': ')) return line;
        const trimmed = scalar.trimEnd();
        const comment = commentAt === -1 ? '' : value.slice(trimmed.length);
        return `${key}: ${quoteScalar(trimmed)}${comment}`;
      });
      try {
        const parsed = yaml.parse(repairedText);
        if (parsed && Object.getPrototypeOf(parsed) === Object.prototype) {
          return { frontmatter: parsed, body, parseError, repaired: true };
        }
      } catch (_) { /* Keep empty frontmatter and the original error. */ }
    }
  }
  return { frontmatter, body, parseError };
}

function stringify(frontmatter, body) {
  const dumped = yaml
    .stringify(frontmatter || {}, {
      lineWidth: 0, // never wrap
      defaultStringType: 'PLAIN',
      defaultKeyType: 'PLAIN',
    })
    .replace(/\n$/, ''); // yaml.stringify always ends in a newline
  return `${FENCE}\n${dumped}\n${FENCE}\n${body || ''}`;
}

/** Get a single top-level frontmatter key. */
function get(content, key) {
  return parse(content).frontmatter[key];
}

/** Set a single top-level frontmatter key, returning the updated content. */
function set(content, key, value) {
  const { frontmatter, body } = parse(content);
  frontmatter[key] = value;
  return stringify(frontmatter, body);
}

module.exports = { parse, stringify, get, set, quoteScalar };
