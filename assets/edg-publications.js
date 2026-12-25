/*!
 * EDG publications list
 * Renders a BibTeX file into a year-grouped publication list with
 * type filters, search, and Abs / Bib / PDF / arXiv / Code / Video buttons.
 *
 * Usage: <div class="edg-pubs" data-src="URL-of-publications.bib"></div>
 *   or embed the .bib text in <script type="text/plain" id="edg-pubs-data">.
 * Optional attributes on the container:
 *   data-highlight="Stuart, H"   author(s) to bold, "Last, First-initial"; separate several with ;
 *   data-updated="March 2026"   text for the "Last updated" line
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------- BibTeX
  function parseBib(src) {
    src = src.replace(/^[ \t]*%.*$/gm, '');            // drop comment lines
    var out = [], i = 0, n = src.length;
    for (;;) {
      var at = src.indexOf('@', i);
      if (at < 0) break;
      var head = /^@(\w+)\s*\{\s*([^,\s]+)\s*,/.exec(src.slice(at, at + 300));
      if (!head) { i = at + 1; continue; }
      var type = head[1].toLowerCase();
      if (type === 'comment' || type === 'string' || type === 'preamble') { i = at + 1; continue; }
      var p = at + head[0].length, fields = {};
      while (p < n) {
        while (p < n && /[\s,]/.test(src[p])) p++;
        if (src[p] === '}') { p++; break; }
        var fm = /^([\w-]+)\s*=\s*/.exec(src.slice(p, p + 100));
        if (!fm) { var nl = src.indexOf('\n', p); p = nl < 0 ? n : nl; continue; }
        var name = fm[1].toLowerCase(), val = '', s, d, c;
        p += fm[0].length;
        if (src[p] === '{') {
          d = 0; s = p;
          for (; p < n; p++) {
            c = src[p];
            if (c === '\\') { p++; continue; }
            if (c === '{') d++;
            else if (c === '}') { d--; if (d === 0) { p++; break; } }
          }
          val = src.slice(s + 1, p - 1);
        } else if (src[p] === '"') {
          s = ++p; d = 0;
          for (; p < n; p++) {
            c = src[p];
            if (c === '\\') { p++; continue; }
            if (c === '{') d++; else if (c === '}') d--;
            else if (c === '"' && d === 0) break;
          }
          val = src.slice(s, p); p++;
        } else {
          var vm = /^[^,}\s]+/.exec(src.slice(p));
          val = vm ? vm[0] : ''; p += val.length;
        }
        fields[name] = val.replace(/\s+/g, ' ').trim();
      }
      out.push({ type: type, key: head[2], f: fields, at: at });
      i = p;
    }
    return out;
  }

  var ACCENT = { "'": '\u0301', '`': '\u0300', '^': '\u0302', '"': '\u0308', '~': '\u0303',
                 '=': '\u0304', '.': '\u0307', c: '\u0327', v: '\u030C', u: '\u0306', H: '\u030B' };

  // LaTeX -> plain text
  function tex(s) {
    if (!s) return '';
    s = s.replace(/\\textquotedblleft\s*/g, '\u201C').replace(/\\textquotedblright\s*/g, '\u201D');
    s = s.replace(/\{?\\([`'^"~=.]|[cvuH](?=[\s{]))\s*\{?(\\i|[A-Za-z])\}?\}?/g, function (m, a, ch) {
      return (ch === '\\i' ? 'i' : ch) + ACCENT[a];
    });
    s = s.replace(/``/g, '\u201C').replace(/''/g, '\u201D')
         .replace(/---/g, '\u2014').replace(/--/g, '\u2013');
    s = s.replace(/\\(textbf|textit|emph|underline|textrm|mathrm)\s*\{/g, '{');
    s = s.replace(/\$\^\\(dagger|ddagger)\$/g, '');
    s = s.replace(/\\([&%$#_])/g, '$1');
    s = s.replace(/[{}]/g, '').replace(/~/g, '\u00A0');
    return s.normalize ? s.normalize('NFC') : s;
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                    .replace(/"/g, '&quot;');
  }

  // split on a separator that sits at brace depth 0
  function splitTop(s, re) {
    var parts = [], depth = 0, last = 0, m;
    for (var i = 0; i < s.length; i++) {
      if (s[i] === '{') depth++;
      else if (s[i] === '}') depth--;
      else if (depth === 0) {
        re.lastIndex = 0;
        m = re.exec(s.slice(i));
        if (m && m.index === 0) { parts.push(s.slice(last, i)); i += m[0].length - 1; last = i + 1; }
      }
    }
    parts.push(s.slice(last));
    return parts.map(function (x) { return x.trim(); }).filter(Boolean);
  }

  function parseName(raw) {
    var t = tex(raw).trim();
    if (/^others$/i.test(t)) return { others: true };
    var parts = splitTop(raw, /,/g);
    var last, first;
    if (parts.length >= 2) { last = tex(parts[0]); first = tex(parts.slice(1).join(' ')); }
    else {
      var words = t.split(/\s+/);
      last = words.pop(); first = words.join(' ');
      // keep particles with the last name (van der Zande, Del Dottore)
      while (words.length && /^(van|von|der|de|del|da|di|le|la)$/i.test(words[words.length - 1])) {
        last = words.pop() + ' ' + last; first = words.join(' ');
      }
    }
    return { first: first.trim(), last: last.trim() };
  }

  var MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  var MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function monthNum(m) {
    if (!m) return 0;
    var k = MONTHS.indexOf(m.toLowerCase().slice(0, 3));
    return k >= 0 ? k + 1 : (parseInt(m, 10) || 0);
  }

  // short venue labels for the badge; override any entry with abbr = {...}
  var JOURNAL_ABBR = {
    'ieee robotics and automation letters': 'RA-L',
    'ieee transactions on robotics': 'T-RO',
    'ieee transactions on neural systems and rehabilitation engineering': 'TNSRE',
    'ieee transactions on medical robotics and bionics': 'T-MRB',
    'ieee robotics & automation magazine': 'RAM',
    'ieee open journal of engineering in medicine and biology': 'OJEMB',
    'frontiers in robotics and ai': 'Frontiers',
    'the international journal of robotics research': 'IJRR',
    'soft robotics': 'Soft Robotics',
    'journal of experimental biology': 'JEB',
    'npj robotics': 'npj Robotics',
    'assistive technology': 'Assist. Tech.',
    'journal of terramechanics': 'J. Terramech.',
    'annals of clinical and translational neurology': 'ACTN',
    'asme journal of mechanisms and robotics': 'JMR',
    'géotechnique': 'Géotechnique'
  };
  function venueAbbr(e) {
    var f = e.f;
    if (f.abbr) return tex(f.abbr);
    var cat = f.category;
    if (cat === 'thesis') return 'PhD Thesis';
    if (cat === 'patent') return 'Patent';
    if (cat === 'exhibit') return 'Exhibit';
    if (cat === 'preprint') return /techrxiv/i.test(f.howpublished || f.doi || '') ? 'TechRxiv' :
                                   /medrxiv/i.test(f.howpublished || '') ? 'medRxiv' : 'arXiv';
    var j = tex(f.journal || '').toLowerCase();
    if (JOURNAL_ABBR[j]) return JOURNAL_ABBR[j];
    var b = tex(f.booktitle || '');
    var paren = b.match(/\(([^()]+)\)\s*$/);
    if (paren) return paren[1];
    if (/scitech/i.test(b)) return 'SciTech';
    if (/earth (&|and) space/i.test(b)) return 'Earth & Space';
    if (/oceans/i.test(b)) return 'OCEANS';
    if (/living machines/i.test(b)) return 'Living Machines';
    if (/asee/i.test(b)) return 'ASEE';
    if (/fuel cell/i.test(b)) return 'ASME FuelCell';
    return cat === 'journal' ? 'Journal' : cat === 'conference' ? 'Conference' : '';
  }

  var CATS = [
    { id: 'all', label: 'All' },
    { id: 'journal', label: 'Journal articles' },
    { id: 'conference', label: 'Conference papers' },
    { id: 'preprint', label: 'Preprints' },
    { id: 'other', label: 'Thesis, patents & more' }
  ];
  function catGroup(c) {
    return (c === 'journal' || c === 'conference' || c === 'preprint') ? c : 'other';
  }

  // clean BibTeX for the Bib panel: standard fields only
  var BIB_FIELDS = ['title', 'author', 'journal', 'booktitle', 'school', 'howpublished', 'volume',
                    'number', 'pages', 'year', 'month', 'publisher', 'isbn', 'doi', 'url', 'note'];
  function bibtexOf(e) {
    var lines = ['@' + e.type + '{' + e.key + ','];
    BIB_FIELDS.forEach(function (k) {
      var v = e.f[k];
      if (!v) return;
      var isMacro = k === 'month' && /^[a-z]{3}$/.test(v);
      lines.push('  ' + k + ' = ' + (isMacro ? v : '{' + v + '}') + ',');
    });
    lines[lines.length - 1] = lines[lines.length - 1].replace(/,$/, '');
    lines.push('}');
    return lines.join('\n');
  }

  // Only http(s) links are ever written into the page: javascript:, data: and other schemes are dropped.
  // Relative paths such as images/foo.png resolve against `base`, the folder that holds the .bib file.
  function safeUrl(u, base) {
    if (!u) return '';
    var abs;
    try { abs = base ? new URL(String(u).trim(), base) : new URL(String(u).trim()); } catch (e) { return ''; }
    return (abs.protocol === 'https:' || abs.protocol === 'http:') ? abs.href : '';
  }
  function doiUrl(d) {
    if (!d) return '';
    d = String(d).trim().replace(/^doi:\s*/i, '');
    if (/^[a-z][a-z0-9+.-]*:/i.test(d)) return safeUrl(d);          // a full https://doi.org/... link
    return 'https://doi.org/' + d.split('/').map(encodeURIComponent).join('/');
  }
  var ARXIV_ID = /^([a-z-]+(\.[a-z]{2})?\/)?\d{4}\.?\d{3,5}(v\d+)?$/i;
  function arxivUrl(id) {
    id = String(id || '').trim().replace(/^arxiv:\s*/i, '');
    return ARXIV_ID.test(id) ? 'https://arxiv.org/abs/' + id : '';
  }

  // ---------------------------------------------------------------- render
  function render(root, entries, opts) {
    var hl = (opts.highlight || 'Stuart, H').split(';').map(function (h) {
      var p = h.split(','); return { last: p[0].trim().toLowerCase(), first: (p[1] || '').trim().toLowerCase() };
    });
    function isHl(a) {
      return hl.some(function (h) {
        return a.last && a.last.toLowerCase() === h.last && a.first.toLowerCase().indexOf(h.first) === 0;
      });
    }
    function nameHtml(a) {
      if (a.others) return 'et al.';
      var t = esc((a.first ? a.first + ' ' : '') + a.last).replace(/ /g, '&nbsp;');
      return isHl(a) ? '<strong class="edg-me">' + t + '</strong>' : t;
    }
    function authorsHtml(list, id) {
      var MAX = 8, SHOW = 5;
      var names = list.map(nameHtml);
      if (list.length <= MAX) return joinNames(names);
      var shown = names.slice(0, SHOW), hidden = list.length - SHOW;
      var hlIdx = -1;
      for (var k = SHOW; k < list.length; k++) if (isHl(list[k])) { hlIdx = k; break; }
      if (hlIdx > 0) { shown.push('\u2026'); shown.push(names[hlIdx]); hidden -= 1; }
      return '<span class="edg-authors-short">' + shown.join(', ') +
        ', <button type="button" class="edg-more" data-more="' + id + '">and ' + hidden + ' more authors</button></span>' +
        '<span class="edg-authors-full" hidden>' + joinNames(names) + '</span>';
    }
    function joinNames(names) {
      if (names.length === 1) return names[0];
      return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
    }

    // prepare
    entries.forEach(function (e, idx) {
      var f = e.f;
      e.idx = idx;
      e.year = parseInt(f.year, 10) || 0;
      e.month = monthNum(f.month);
      e.group = catGroup(f.category || (e.type === 'article' ? 'journal' : 'conference'));
      e.authors = f.author ? splitTop(f.author, /\s+and\s+/g).map(parseName) : [];
    });
    entries.sort(function (a, b) { return (b.year - a.year) || (b.month - a.month) || (a.idx - b.idx); });

    var counts = { all: entries.length };
    entries.forEach(function (e) { counts[e.group] = (counts[e.group] || 0) + 1; });

    var html = [];
    html.push('<div class="edg-toolbar" role="search">');
    html.push('<div class="edg-filters" role="group" aria-label="Filter by type">');
    CATS.forEach(function (c) {
      if (!counts[c.id]) return;
      html.push('<button type="button" class="edg-chip' + (c.id === 'all' ? ' is-active' : '') +
        '" data-filter="' + c.id + '" aria-pressed="' + (c.id === 'all') + '">' + c.label +
        ' <span class="edg-chip-count">' + counts[c.id] + '</span></button>');
    });
    html.push('</div>');
    html.push('<label class="edg-search"><span class="edg-sr">Search publications</span>' +
      '<input type="search" placeholder="Search title, author, venue\u2026" autocomplete="off"></label>');
    html.push('</div>');
    html.push('<p class="edg-status" aria-live="polite"></p>');

    var curYear = null;
    entries.forEach(function (e, n) {
      var f = e.f;
      if (e.year !== curYear) {
        if (curYear !== null) html.push('</ol></section>');
        curYear = e.year;
        html.push('<section class="edg-year" data-year="' + e.year + '"><h2 class="edg-year-title" id="pubs-' +
          e.year + '">' + (e.year || 'Undated') + '</h2><ol class="edg-list">');
      }
      var id = 'edg-' + e.key.replace(/[^\w-]/g, '');
      var title = tex(f.title);
      var U = function (k) { return safeUrl(f[k], opts.base); };
      var arx = arxivUrl(f.arxiv);
      var mainUrl = doiUrl(f.doi) || U('url') || U('html') || arx || U('preprint') || '';
      // "2026 IEEE International Conference ..." -> drop the leading year; the date follows anyway
      var venue = tex(f.journal || f.booktitle || f.howpublished || '').replace(/^(19|20)\d\d\s+/, '');
      if (e.type === 'phdthesis') venue = 'PhD thesis, ' + tex(f.school);
      var when = (e.month ? MONTH_NAMES[e.month - 1] + ' ' : '') + (e.year || '');
      var abbr = venueAbbr(e);
      var search = [title, e.authors.map(function (a) { return (a.first || '') + ' ' + (a.last || ''); }).join(' '),
                    venue, abbr, e.year].join(' ').toLowerCase();

      html.push('<li class="edg-pub" id="' + id + '" data-cat="' + e.group + '" data-search="' + esc(search) + '">');
      // aside: badge + thumbnail
      html.push('<div class="edg-aside">');
      if (abbr) html.push('<span class="edg-badge edg-badge--' + e.group + '">' + esc(abbr) + '</span>');
      var thumb = U('preview');
      if (thumb) {
        var img = '<img class="edg-thumb" src="' + esc(thumb) + '" alt="" loading="lazy" decoding="async">';
        html.push(mainUrl ? '<a href="' + esc(mainUrl) + '" tabindex="-1" aria-hidden="true">' + img + '</a>' : img);
      }
      html.push('</div>');
      // body
      html.push('<div class="edg-body">');
      html.push('<h3 class="edg-title">' + (mainUrl ? '<a href="' + esc(mainUrl) + '">' + esc(title) + '</a>' : esc(title)) + '</h3>');
      if (e.authors.length) html.push('<div class="edg-authors">' + authorsHtml(e.authors, id) + '</div>');
      var vline = venue ? '<em>' + esc(venue) + '</em>' : '';
      if (when && (!venue || venue.indexOf(String(e.year)) < 0 || e.month)) vline += (vline ? ', ' : '') + esc(when);
      if (f.note) vline += ' <span class="edg-tag">' + esc(tex(f.note)) + '</span>';
      if (f.refereed === 'false') vline += ' <span class="edg-tag edg-tag--muted">Non-refereed</span>';
      html.push('<div class="edg-venue">' + vline + '</div>');
      if (f.annotation) html.push('<div class="edg-annotation">' + esc(tex(f.annotation)) + '</div>');
      if (f.award) html.push('<div class="edg-award"><span aria-hidden="true">\u2605</span> ' + esc(tex(f.award)) + '</div>');

      var btns = [];
      if (f.abstract) btns.push('<button type="button" class="edg-btn" data-toggle="abs" aria-expanded="false" aria-controls="' + id + '-abs">Abs</button>');
      btns.push('<button type="button" class="edg-btn" data-toggle="bib" aria-expanded="false" aria-controls="' + id + '-bib">Bib</button>');
      function a(label, url) { if (url) btns.push('<a class="edg-btn" href="' + esc(url) + '" target="_blank" rel="noopener">' + label + '</a>'); }
      var pre = U('preprint'), htm = U('html');
      a('PDF', U('pdf'));
      a('arXiv', arx);
      a('Preprint', pre !== mainUrl ? pre : '');
      a('Code', U('code'));
      a('Video', U('video'));
      a('Press', U('press'));
      a('HTML', htm !== mainUrl ? htm : '');
      html.push('<div class="edg-links">' + btns.join('') + '</div>');
      if (f.abstract) html.push('<div class="edg-panel edg-abs" id="' + id + '-abs" hidden><p>' + esc(tex(f.abstract)) + '</p></div>');
      html.push('<div class="edg-panel edg-bib" id="' + id + '-bib" hidden><pre>' + esc(bibtexOf(e)) +
        '</pre><button type="button" class="edg-btn edg-copy">Copy</button></div>');
      html.push('</div></li>');
      if (n === entries.length - 1) html.push('</ol></section>');
    });
    if (opts.updated) html.push('<p class="edg-updated">Last updated: ' + esc(opts.updated) + '</p>');

    root.innerHTML = html.join('');
    wire(root, entries);
  }

  // ---------------------------------------------------------------- behaviour
  function wire(root, entries) {
    var state = { cat: 'all', q: '' };
    var items = root.querySelectorAll('.edg-pub');
    var years = root.querySelectorAll('.edg-year');
    var status = root.querySelector('.edg-status');

    function apply() {
      var shown = 0, words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      Array.prototype.forEach.call(items, function (li) {
        var ok = (state.cat === 'all' || li.getAttribute('data-cat') === state.cat) &&
          words.every(function (w) { return li.getAttribute('data-search').indexOf(w) >= 0; });
        li.hidden = !ok; if (ok) shown++;
      });
      Array.prototype.forEach.call(years, function (sec) {
        sec.hidden = !sec.querySelector('.edg-pub:not([hidden])');
      });
      status.textContent = (state.cat === 'all' && !words.length) ? '' :
        shown ? 'Showing ' + shown + ' of ' + items.length + ' publications' : 'No publications match.';
    }

    root.addEventListener('click', function (ev) {
      var t = ev.target.closest('button');
      if (!t || !root.contains(t)) return;
      if (t.hasAttribute('data-filter')) {
        state.cat = t.getAttribute('data-filter');
        Array.prototype.forEach.call(root.querySelectorAll('.edg-chip'), function (c) {
          var on = c === t; c.classList.toggle('is-active', on); c.setAttribute('aria-pressed', on);
        });
        apply();
      } else if (t.hasAttribute('data-toggle')) {
        var pub = t.closest('.edg-pub'), which = t.getAttribute('data-toggle');
        var panel = pub.querySelector('.edg-' + which), open = panel.hidden;
        // one panel at a time per entry
        Array.prototype.forEach.call(pub.querySelectorAll('.edg-panel'), function (p) { p.hidden = true; });
        Array.prototype.forEach.call(pub.querySelectorAll('[data-toggle]'), function (b) {
          b.setAttribute('aria-expanded', 'false'); b.classList.remove('is-active');
        });
        panel.hidden = !open;
        t.setAttribute('aria-expanded', String(open)); t.classList.toggle('is-active', open);
      } else if (t.hasAttribute('data-more')) {
        var box = t.closest('.edg-authors');
        box.querySelector('.edg-authors-short').hidden = true;
        box.querySelector('.edg-authors-full').hidden = false;
      } else if (t.classList.contains('edg-copy')) {
        var text = t.parentNode.querySelector('pre').textContent;
        var done = function () { t.textContent = 'Copied'; setTimeout(function () { t.textContent = 'Copy'; }, 1500); };
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done);
        else {
          var r = document.createRange(); r.selectNodeContents(t.parentNode.querySelector('pre'));
          var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
          try { document.execCommand('copy'); done(); } catch (e) { /* selection left for manual copy */ }
        }
      }
    });
    var input = root.querySelector('.edg-search input'), timer;
    input.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { state.q = input.value.trim(); apply(); }, 120);
    });
  }

  // ---------------------------------------------------------------- boot
  function boot() {
    Array.prototype.forEach.call(document.querySelectorAll('.edg-pubs'), function (root) {
      var opts = { highlight: root.getAttribute('data-highlight'), updated: root.getAttribute('data-updated'),
                   base: root.getAttribute('data-base') || '' };
      var inline = document.getElementById(root.getAttribute('data-inline') || 'edg-pubs-data');
      if (inline) { render(root, parseBib(inline.textContent), opts); return; }
      var src = root.getAttribute('data-src');
      if (!src) return;
      if (!opts.base) opts.base = new URL(src, location.href).href;
      root.innerHTML = '<p class="edg-status">Loading publications\u2026</p>';
      fetch(src, { cache: 'no-cache' }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.text();
      }).then(function (t) { render(root, parseBib(t), opts); })
        .catch(function () { root.innerHTML = '<p class="edg-status">The publication list could not be loaded.</p>'; });
    });
  }
  var api = { parseBib: parseBib, tex: tex, splitTop: splitTop, safeUrl: safeUrl, doiUrl: doiUrl,
              arxivUrl: arxivUrl, ARXIV_ID: ARXIV_ID, monthNum: monthNum };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;   // used by tools/validate-bib.js
  if (typeof document === 'undefined') return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.EDGPubs = api;
})();
