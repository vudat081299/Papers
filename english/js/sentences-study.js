/* english/js/sentences-study.js — chế độ Study của sentences.html: bảng mọi câu, chia theo chủ đề. Dùng: window.SB.study.
     mount(app, box): dựng một lần. app do sentences-main.js đưa.
     show(id): cuộn tới #topic-18, #s-0485; bộ lọc đang giấu đích thì bỏ lọc. setGrammar(id nhóm | ''): lọc theo nhóm ngữ pháp.
   "Learned": localStorage['english-sentences-learned'] = mảng khoá k của câu (js/sentences-deck.js). */
(function () {
  'use strict';
  var KEY = 'english-sentences-learned', SPEAK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/></svg>';
  var app, box, learned = {}, rows = [], secs = [], cur = 0, back = null, shown = null, f = { q: '', level: '', grammar: '' };

  function load() {
    var a = []; learned = {};
    try { a = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { /* dữ liệu hỏng: bắt đầu lại */ }
    if (Array.isArray(a)) a.forEach(function (k) { if (typeof k === 'string') learned[k] = 1; });
  }
  function count(t) { return t.pairs.filter(function (p) { return learned[p.k]; }).length; }

  /* ---------- dựng ---------- */
  function rowHtml(p) {
    var e = app.esc, n = String(p.n).padStart(4, '0');
    return '<tr id="s-' + n + '"' + (learned[p.k] ? ' class="is-learned"' : '') + '><td class="num sb-n">' + p.n + '</td>' +
      '<td class="sb-tick"><label class="k-choice"><input type="checkbox" aria-label="Learned, sentence ' + p.n + '"' + (learned[p.k] ? ' checked' : '') + '><span class="sb-short" aria-hidden="true">Learned</span></label></td>' +
      '<td class="sb-vi"><span class="sb-t">' + e(p.vi) + '</span></td>' +
      '<td class="sb-en" lang="en"><span class="sb-t">' + e(p.alts[0]) + p.alts.slice(1).map(function (a) { return '<small>' + e(a) + '</small>'; }).join('') + '</span>' +
        '<button class="k-icbtn k-icbtn--sm k-icbtn--ghost sb-say" type="button" aria-label="Listen to sentence ' + p.n + '">' + SPEAK + '</button></td>' +
      '<td class="sb-w">' + app.words(p) + '</td>' +
      '<td class="sb-g">' + (p.g ? '<button class="k-btn k-btn--sm k-btn--ghost" type="button" title="Show all: ' + e(app.groupName[p.g]) + '"><span>' + e(p.grammar).replace(/V-ing/g, '<span class="sb-nb">V-ing</span>') + '</span></button>' : '') + '</td></tr>';
  }
  function topicHtml(t, i) {
    var e = app.esc, test = '<a class="k-btn k-btn--sm" href="' + app.url({ mode: 'test', topic: i }) + '" data-test="' + i + '">Test this topic</a>';
    return '<section class="k-section sb-topic" id="topic-' + t.num + '" style="--n:' + t.pairs.length + '" aria-labelledby="t-' + t.num + '">' +
      '<div class="sb-head"><h2 id="t-' + t.num + '"><span class="sb-num">' + t.num + '</span> ' + e(t.name) + '</h2>' +
      '<p class="sb-meta"><span class="k-chip">' + t.level + '</span> <span class="sb-count"></span></p>' +
      test + '</div>' +
      '<dl class="k-defs sb-gram">' + t.grammar.map(function (g) { return '<dt>' + e(g[0]) + '</dt><dd>' + e(g[1]) + ' <i lang="en">' + e(g[2]) + '</i></dd>'; }).join('') + '</dl>' +
      '<div class="k-sheet k-sheet--flow"><div class="k-sheet__scroll"><table class="k-table k-table--compact sb-table"><thead><tr>' +
      '<th class="num" scope="col"><abbr title="Number">#</abbr></th><th scope="col">Learned</th><th scope="col">Vietnamese</th><th scope="col">English</th><th scope="col">Words and phrases</th><th scope="col">Grammar</th>' +
      '</tr></thead><tbody>' + t.pairs.map(rowHtml).join('') + '</tbody></table></div></div><p class="sb-end">' + test + '</p></section>';
  }
  function paintCount(i) {
    var t = app.bank.topics[i], n = count(t), all = t.pairs.length, seen = shown ? shown[i] || 0 : all;
    secs[i].querySelector('.sb-count').textContent = (seen < all ? seen + ' of ' : '') + all + ' sentences' + (n ? ' · ' + n + ' learned' : '');
  }

  function mount(a, el) {
    app = a; box = el; load();
    var levels = ['A1', 'A2', 'B1', 'B2', 'C1'], size = {};
    app.bank.topics.forEach(function (t) { t.pairs.forEach(function (p) { size[p.g] = (size[p.g] || 0) + 1; }); });
    box.innerHTML = '<div class="sb-tools">' +
      '<select class="k-select" data-f="level" aria-label="Level"><option value="">All levels</option>' + levels.map(function (l) { return '<option>' + l + '</option>'; }).join('') + '</select>' +
      '<select class="k-select" data-f="grammar" aria-label="Grammar"><option value="">All grammar</option>' + app.groups.map(function (g) { return '<option value="' + g[0] + '">' + app.esc(g[1]) + ' (' + (size[g[0]] || 0) + ')</option>'; }).join('') + '</select>' +
      '<button class="k-btn" type="button" data-csv>Download CSV</button></div>' +
      '<div class="sb-bar"><div class="k-search" data-k-slash><input class="k-input" type="search" placeholder="Search sentences…" aria-label="Search sentences, words, grammar" autocomplete="off" spellcheck="false"></div>' +
      '<button class="k-btn" type="button" data-hide="en" aria-pressed="false" aria-label="Hide English">Hide <span class="sb-long">English</span><span class="sb-short">EN</span></button>' +
      '<button class="k-btn" type="button" data-hide="vi" aria-pressed="false" aria-label="Hide Vietnamese">Hide <span class="sb-long">Vietnamese</span><span class="sb-short">VI</span></button></div>' +
      '<div class="sb-found" role="status" hidden></div>' +
      '<div class="sb-topics">' + app.bank.topics.map(topicHtml).join('') + '</div>' +
      '<div class="k-empty" hidden><p class="k-empty__title">No sentences found</p><p>' + app.esc(app.T.empty) + '</p><button class="k-btn k-btn--sm" type="button" data-clear>Show all</button></div>';
    secs = Array.from(box.querySelectorAll('.sb-topic'));
    var trs = box.querySelectorAll('tbody tr'), i = 0;
    app.bank.topics.forEach(function (t, ti) {
      t.pairs.forEach(function (p) {
        var tr = trs[i++];
        tr._p = p;
        rows.push({ tr: tr, p: p, t: ti, hay: ' ' + Kit.search.fold([p.vi, p.alts.join(' '), p.words.map(function (w) { return w.join(' '); }).join(' '), p.grammar].join(' ')) });
      });
      paintCount(ti);
    });
    wire(); voice(); spy();
  }

  /* ---------- lọc ---------- */
  function run() {
    var q = Kit.search.fold(f.q), words = q.split(' ').filter(Boolean), hits = 0, any = [];
    var pass = rows.filter(function (r) { return (!f.grammar || r.p.g === f.grammar) && (!f.level || app.bank.topics[r.t].level.indexOf(f.level) >= 0); });
    // Cả cụm trước; không câu nào có cả cụm thì tìm câu có đủ các từ.
    var found = !q ? pass : pass.filter(function (r) { return r.hay.indexOf(' ' + q) >= 0; });
    if (!found.length && words.length > 1) found = pass.filter(function (r) { return words.every(function (w) { return r.hay.indexOf(' ' + w) >= 0; }); });
    var on = new Set(found);
    rows.forEach(function (r) { var y = on.has(r); r.tr.hidden = !y; if (y) { hits++; any[r.t] = (any[r.t] || 0) + 1; } });
    secs.forEach(function (s, i) { s.hidden = !any[i]; s.style.setProperty('--n', any[i] || 0); });
    shown = any;
    secs.forEach(function (_, i) { paintCount(i); });
    var active = !!(q || f.level || f.grammar), line = box.querySelector('.sb-found');
    box.classList.toggle('is-filtered', !!(q || f.grammar));
    box.querySelector('.k-empty').hidden = hits > 0;
    line.hidden = !active || !hits;
    line.innerHTML = '<span><b>' + hits.toLocaleString('en-US') + '</b> ' + (hits === 1 ? 'sentence' : 'sentences') + (f.grammar ? ' · ' + app.esc(app.groupName[f.grammar]) : '') + '</span>' +
      (f.grammar ? '<a class="k-btn k-btn--sm" data-test-g="' + f.grammar + '" href="' + app.url({ mode: 'test', grammar: f.grammar }) + '">Test this grammar</a>' : '') +
      '<button class="k-btn k-btn--sm k-btn--ghost" type="button" data-clear>Show all</button>';
  }
  function top() { var y = box.querySelector('.sb-bar').previousElementSibling.getBoundingClientRect().bottom + scrollY - 56; if (scrollY > y) scrollTo({ top: y, behavior: 'instant' }); }
  function clear() {
    var had = back; back = null;
    f = { q: '', level: '', grammar: '' };
    box.querySelector('.k-search input').value = '';
    Kit.search.clear(box.querySelector('.k-search'));
    box.querySelectorAll('select').forEach(function (s) { s.value = ''; });
    run(); app.address();
    if (had) to(had);
  }
  function setGrammar(g, from) {
    if (from) back = from;
    f.grammar = app.groupName[g] ? g : '';
    box.querySelector('[data-f=grammar]').value = f.grammar;
    run(); app.address(); top();
  }

  /* ---------- tới một chủ đề, một câu ---------- */
  function to(el) {
    box.querySelectorAll('tr.is-hl').forEach(function (r) { r.classList.remove('is-hl'); });
    if (el.nodeName === 'TR') el.classList.add('is-hl');
    el.scrollIntoView({ block: el.nodeName === 'TR' ? 'center' : 'start', behavior: 'instant' });
    // Chủ đề ngoài màn mới tính cỡ thật khi tới gần: canh lại sau khi vẽ.
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.scrollIntoView({ block: el.nodeName === 'TR' ? 'center' : 'start', behavior: 'instant' }); }); });
  }
  function show(id) {
    var el = /^(topic-|s-)\d+$/.test(id) && document.getElementById(id);
    if (!el) return false;
    if (el.hidden || el.closest('.sb-topic').hidden) { back = null; clear(); }
    to(el);
    cur = secs.indexOf(el.closest('.sb-topic'));
    app.current(cur);
    return true;
  }
  function spy() {
    var seen = new Set(), io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
      var first = secs.filter(function (s) { return seen.has(s); })[0];
      if (!first || box.hidden) return;
      cur = secs.indexOf(first);
      app.current(cur);
      app.address();
    }, { rootMargin: '-160px 0px -65% 0px' });
    secs.forEach(function (s) { io.observe(s); });
  }

  /* ---------- che cột, nghe, đánh dấu ---------- */
  function hide(col) {
    box.dataset.hide = col;
    box.querySelectorAll('[data-hide].k-btn').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.hide === col)); });
    box.querySelectorAll('.is-open').forEach(function (td) { td.classList.remove('is-open'); });
    rows.forEach(function (r) {
      ['vi', 'en'].forEach(function (c) {
        var t = r.tr.querySelector('.sb-' + c + ' > .sb-t');
        if (c === col) { t.setAttribute('role', 'button'); t.tabIndex = 0; t.setAttribute('aria-label', label(c, r.p)); }
        else if (t.hasAttribute('role')) ['role', 'tabindex', 'aria-label'].forEach(function (a) { t.removeAttribute(a); });
      });
    });
  }
  function label(c, p) { return 'Show ' + (c === 'en' ? 'English' : 'Vietnamese') + ', sentence ' + p.n; }
  function reveal(td) {
    var open = td.classList.toggle('is-open'), t = td.querySelector('.sb-t');
    if (open) t.removeAttribute('aria-label'); else t.setAttribute('aria-label', label(td.matches('.sb-en') ? 'en' : 'vi', td.parentNode._p));
  }
  function voice() {
    var S = window.speechSynthesis;
    if (!S || !S.getVoices) return;
    function look() { box.classList.toggle('has-voice', S.getVoices().some(function (v) { return /^en/i.test(v.lang); })); }
    look();
    if (S.addEventListener) S.addEventListener('voiceschanged', look);
  }
  function say(text) {
    var S = window.speechSynthesis, u = new SpeechSynthesisUtterance(text), vs = S.getVoices();
    u.voice = vs.filter(function (v) { return /^en[-_]US/i.test(v.lang); })[0] || vs.filter(function (v) { return /^en/i.test(v.lang); })[0] || null;
    u.lang = u.voice ? u.voice.lang : 'en-US'; u.rate = 0.9;
    S.cancel(); S.speak(u);
  }
  function mark(tr, on) {
    var k = tr._p.k, i = secs.indexOf(tr.closest('.sb-topic'));
    load();                                   // tab khác có thể vừa đánh dấu
    if (on) learned[k] = 1; else delete learned[k];
    try { localStorage.setItem(KEY, JSON.stringify(Object.keys(learned))); } catch (e) { app.say(app.T.full); }
    tr.classList.toggle('is-learned', on);
    paintCount(i); app.onLearned(i);
  }

  function csv() {
    function cell(s) { s = String(s); if (/^[=+\-@]/.test(s)) s = ' ' + s; return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
    var out = [['No.', 'Topic', 'Level', 'Vietnamese', 'English', 'Words and phrases', 'Grammar', 'Grammar group', 'Learned']];
    rows.forEach(function (r) {
      var t = app.bank.topics[r.t], p = r.p;
      out.push([p.n, t.num + '. ' + t.name, t.level, p.vi, p.en, p.words.map(function (w) { return w.join(' = '); }).join('; '), p.grammar, app.groupName[p.g] || '', learned[p.k] ? 'yes' : '']);
    });
    var url = URL.createObjectURL(new Blob(['\uFEFF' + out.map(function (r) { return r.map(cell).join(','); }).join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }));
    Kit.h('a', { href: url, download: 'sentence-bank.csv' }).click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function wire() {
    var timer = 0;
    Kit.on('search', function (d) {
      if (!box.contains(d.el)) return;
      clearTimeout(timer);
      timer = setTimeout(function () { if (f.q === d.input.value) return; f.q = d.input.value; run(); top(); }, d.enter ? 0 : 120);
    });
    box.addEventListener('change', function (e) {
      var key = e.target.dataset.f;
      if (key === 'grammar') { back = null; setGrammar(e.target.value); }
      else if (key) { f[key] = e.target.value; run(); }
      else if (e.target.type === 'checkbox') mark(e.target.closest('tr'), e.target.checked);
    });
    box.addEventListener('click', function (e) {
      var t = e.target, x, plain = !e.ctrlKey && !e.metaKey && !e.shiftKey;
      if ((x = t.closest('.k-btn[data-hide]'))) return hide(box.dataset.hide === x.dataset.hide ? '' : x.dataset.hide);
      if (t.closest('[data-csv]')) return csv();
      if (t.closest('[data-clear]')) return clear();
      if ((x = t.closest('[data-test]')) && plain) { e.preventDefault(); return app.go({ mode: 'test', topic: +x.dataset.test }); }
      if ((x = t.closest('[data-test-g]')) && plain) { e.preventDefault(); return app.go({ mode: 'test', grammar: x.dataset.testG }); }
      if ((x = t.closest('.sb-say'))) return say(x.closest('tr')._p.alts[0]);
      if ((x = t.closest('.sb-g button'))) return setGrammar(x.closest('tr')._p.g, x.closest('tr'));
      x = t.closest('.sb-' + (box.dataset.hide || 'none'));
      if (x && !(x.classList.contains('is-open') && String(getSelection()))) reveal(x);
    });
    box.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.sb-t[role]')) { e.preventDefault(); reveal(e.target.parentNode); }
    });
    addEventListener('storage', function (e) {
      if (e.key !== KEY) return;
      load();
      rows.forEach(function (r) { var on = !!learned[r.p.k]; r.tr.classList.toggle('is-learned', on); r.tr.querySelector('input').checked = on; });
      secs.forEach(function (_, i) { paintCount(i); app.onLearned(i); });
    });
  }

  window.SB.study = {
    mount: mount, show: show, setGrammar: setGrammar,
    has: function (k) { return !!learned[k]; },
    count: function (i) { return count(app.bank.topics[i]); },
    total: function () { return rows.filter(function (r) { return learned[r.p.k]; }).length; },
    grammar: function () { return f.grammar; }, topic: function () { return cur; }
  };
})();
