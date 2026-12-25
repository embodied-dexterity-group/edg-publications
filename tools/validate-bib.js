#!/usr/bin/env node
/*
 * Checks publications.bib before it reaches the website. Runs on every pull request
 * (.github/workflows/check-bib.yml) and can be run by hand:
 *
 *   node tools/validate-bib.js                      # checks publications.bib
 *   node tools/validate-bib.js some.bib             # checks another file
 *   node tools/validate-bib.js tools/test/bad.bib --expect-errors=9   # self-test
 *
 * Exits with status 1 when there are errors. Warnings are reported but do not fail.
 * Uses the same BibTeX reader as the website (assets/edg-publications.js).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const lib = require('../assets/edg-publications.js');

const CATEGORIES = ['journal', 'conference', 'preprint', 'thesis', 'patent', 'exhibit'];
const STANDARD = ['title', 'author', 'journal', 'booktitle', 'school', 'institution', 'howpublished', 'volume',
  'number', 'issue', 'pages', 'year', 'month', 'publisher', 'organization', 'address', 'editor', 'series',
  'edition', 'chapter', 'isbn', 'issn', 'doi', 'url', 'note', 'type', 'eprint', 'keywords', 'language'];
const WEBSITE = ['category', 'refereed', 'arxiv', 'preprint', 'pdf', 'video', 'code', 'html', 'preview',
  'award', 'press', 'abstract', 'abbr', 'annotation'];
const KNOWN = new Set(STANDARD.concat(WEBSITE));
const URL_FIELDS = ['url', 'pdf', 'video', 'code', 'html', 'press', 'preprint', 'preview'];
const REPO_PATH_OK = ['preview', 'pdf'];          // may point at a file in this repository
const SKIP_TYPES = /^(comment|string|preamble)$/i;

function validate(text, bibDir) {
  const errors = [];
  const warnings = [];
  const lines = text.split(/\r?\n/);
  // parseBib blanks out % comment lines before reading (keeping the line breaks), so its
  // positions refer to that blanked text; count lines in the same text.
  const blanked = text.replace(/^[ \t]*%.*$/gm, '');
  const lineAt = (index) => blanked.slice(0, index).split('\n').length;

  // ---- 1. where entries start, and whether each one's braces balance
  const starts = [];
  lines.forEach((l, n) => {
    const m = /^\s*@(\w+)\s*\{\s*([^,\s]*)/.exec(l);
    if (m && !SKIP_TYPES.test(m[1])) starts.push({ line: n + 1, key: m[2] || '(no key)' });
  });
  starts.forEach((s, k) => {
    const end = k + 1 < starts.length ? starts[k + 1].line - 1 : lines.length;
    let depth = 0;
    for (let n = s.line - 1; n < end; n++) {
      const l = lines[n];
      if (/^\s*%/.test(l)) continue;
      for (let i = 0; i < l.length; i++) {
        if (l[i] === '\\') { i++; continue; }
        if (l[i] === '{') depth++;
        else if (l[i] === '}') depth--;
      }
    }
    if (depth > 0) errors.push({ line: s.line, msg: `${s.key}: ${depth} "{" never closed. A field is probably missing its closing "}".` });
    if (depth < 0) errors.push({ line: s.line, msg: `${s.key}: ${-depth} extra "}". Check the fields of this entry.` });
  });

  // ---- 2. read it the way the website does
  const entries = lib.parseBib(text);
  if (entries.length < starts.length) {
    errors.push({ line: 1, msg: `Found ${starts.length} entries but could only read ${entries.length}. A broken entry is hiding the ones after it.` });
  }

  const seen = new Map();
  entries.forEach((e) => {
    const f = e.f;
    const line = lineAt(e.at);
    const err = (msg) => errors.push({ line, msg: `${e.key}: ${msg}` });
    const warn = (msg) => warnings.push({ line, msg: `${e.key}: ${msg}` });

    if (!/^[\w:.\-]+$/.test(e.key)) err('the entry key may only use letters, digits, _ - : and .');
    if (seen.has(e.key)) err(`the key is used twice (also on line ${seen.get(e.key)}). Every entry needs its own key.`);
    else seen.set(e.key, line);

    ['title', 'author', 'year', 'category'].forEach((k) => { if (!f[k]) err(`missing "${k}".`); });
    if (f.year && !/^\d{4}$/.test(f.year)) err(`year must be four digits, e.g. year = {2026} (found "${f.year}").`);
    if (f.month) {
      const m = lib.monthNum(f.month);
      if (!(m >= 1 && m <= 12)) err(`month should be jan, feb, ... dec or 1-12 (found "${f.month}").`);
    }
    if (f.category && CATEGORIES.indexOf(f.category) < 0) {
      err(`category must be one of ${CATEGORIES.join(', ')} (found "${f.category}").`);
    }
    if (f.refereed && !/^(true|false)$/.test(f.refereed)) warn('refereed should be {false} (or left out).');

    const status = [f.note, f.journal, f.booktitle, f.howpublished].join(' ');
    if (/under review|in preparation|in prep\b|submitted/i.test(status)) {
      err('only published or in-press work goes on the website. Add it once it is accepted.');
    }

    URL_FIELDS.forEach((k) => {
      const v = f[k];
      if (!v) return;
      const isPath = !/^[a-z][a-z0-9+.-]*:/i.test(v);
      if (isPath && REPO_PATH_OK.indexOf(k) >= 0) {
        const file = path.resolve(bibDir, v);
        if (!fs.existsSync(file)) err(`${k} points to "${v}", which is not in the repository. Upload the file or fix the path.`);
        else if (k === 'preview' && fs.statSync(file).size > 500 * 1024) warn(`${v} is ${(fs.statSync(file).size / 1024).toFixed(0)} KB; please keep thumbnails under 200 KB.`);
        return;
      }
      if (!lib.safeUrl(v)) err(`${k} must be a web link starting with https:// (found "${v}").`);
      else if (/^http:\/\//i.test(v)) warn(`${k} uses http://; use https:// if the site supports it.`);
    });

    if (f.doi) {
      if (/^https?:\/\//i.test(f.doi)) warn('write the DOI itself, e.g. doi = {10.1109/LRA.2024.3400148}, not a link.');
      else if (!/^10\.\d{4,9}\/\S+$/.test(f.doi)) warn(`"${f.doi}" does not look like a DOI (they start with 10.).`);
    }
    if (f.arxiv && !lib.ARXIV_ID.test(f.arxiv.replace(/^arxiv:\s*/i, ''))) {
      err(`arxiv should be just the arXiv number, e.g. arxiv = {2309.07360} (found "${f.arxiv}").`);
    }
    if (/\$\^\\(dagger|ddagger)\$/.test(f.author || '')) warn('remove CV-only marks like $^\\dagger$ from the author list.');
    Object.keys(f).forEach((k) => {
      if (!KNOWN.has(k)) warn(`unknown field "${k}" (a typo?). It will not show on the website.`);
    });
  });

  return { errors, warnings, count: entries.length };
}

// ------------------------------------------------------------------ command line
function main() {
  const args = process.argv.slice(2);
  const expect = args.find((a) => a.startsWith('--expect-errors='));
  const file = args.find((a) => !a.startsWith('--')) || path.join(__dirname, '..', 'publications.bib');
  const rel = path.relative(process.cwd(), file).replace(/\\/g, '/');
  const text = fs.readFileSync(file, 'utf8');
  const res = validate(text, path.dirname(path.resolve(file)));
  const inCI = !!process.env.GITHUB_ACTIONS && !expect;   // no annotations for the self-test
  const byLine = (a, b) => a.line - b.line;

  res.errors.sort(byLine).forEach((e) => {
    console.log(inCI ? `::error file=${rel},line=${e.line}::${e.msg}` : `ERROR   line ${e.line}: ${e.msg}`);
  });
  res.warnings.sort(byLine).forEach((w) => {
    console.log(inCI ? `::warning file=${rel},line=${w.line}::${w.msg}` : `warning line ${w.line}: ${w.msg}`);
  });
  console.log(`${rel}: ${res.count} entries, ${res.errors.length} error(s), ${res.warnings.length} warning(s).`);

  if (process.env.GITHUB_STEP_SUMMARY && !expect) {
    const rows = res.errors.map((e) => `| ❌ | ${e.line} | ${e.msg.replace(/\|/g, '\\|')} |`)
      .concat(res.warnings.map((w) => `| ⚠️ | ${w.line} | ${w.msg.replace(/\|/g, '\\|')} |`));
    const summary = [`### ${rel}: ${res.count} entries, ${res.errors.length} error(s), ${res.warnings.length} warning(s)`, '']
      .concat(rows.length ? ['| | Line | Problem |', '|---|---|---|'].concat(rows) : ['Everything looks good. ✅'])
      .join('\n');
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
  }

  if (expect) {
    const want = parseInt(expect.split('=')[1], 10);
    if (res.errors.length !== want) {
      console.log(`Self-test FAILED: expected ${want} errors, got ${res.errors.length}.`);
      process.exit(1);
    }
    console.log(`Self-test passed: the checker caught all ${want} planted errors.`);
    return;
  }
  process.exit(res.errors.length ? 1 : 0);
}

if (require.main === module) main();
module.exports = { validate };
