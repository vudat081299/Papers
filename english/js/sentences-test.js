/* english/js/sentences-test.js — chế độ Test của sentences.html: đọc câu Việt, gõ câu Anh, chấm % độ sát. Dùng: window.SB.test.
     mount(app, box); open({topic: chỉ số} | {grammar: id nhóm}, {focus}); setDeck(deck).
   localStorage, khuôn cũ của Translation Drill, người dùng đang có tiến độ, đừng đổi:
     'translation-drill' = {topic: {id bộ: chỉ số}, answers: {id bộ: {k: câu đã chấm}}, drafts: {id bộ: {k: câu đang gõ}}, order: {id bộ: {chỉ số: [thứ tự xáo trộn]}}}
     'translation-drill:deck' = {id, name, topics: [{title, pairs: [[vi, en]]}]}: bộ tự nạp. Bộ mặc định có id 'vi-en'.
   Phím trong ô gõ: Enter chấm rồi xuống câu sau; ↑ ở đầu ô, ↓ ở cuối ô đổi câu; Esc rời ô. Rời hàng cũng chấm. */
(function () {
  'use strict';
  var KEY = 'translation-drill', HI = 85, MID = 60;      // ≥ 85: rất sát; ≥ 60: gần đúng
  var S = window.TDScore, fine = matchMedia('(pointer: fine)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)');
  var app, box, list, deck, cur = 0, gram = '', order = null, results = {}, state = loadState(), saveTimer = 0;

  /* ---------- lưu ---------- */
  function loadState() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* bộ nhớ hỏng: bắt đầu lại */ }
    s = plain(s);
    ['topic', 'answers', 'drafts', 'order'].forEach(function (k) { s[k] = plain(s[k]); });
    return s;
  }
  function plain(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function write() {
    clearTimeout(saveTimer); saveTimer = 0;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { app.say(app.T.full); }
  }
  function save() { clearTimeout(saveTimer); saveTimer = setTimeout(write, 150); }
  function part(name) { return (state[name][deck.id] = plain(state[name][deck.id])); }

  /* ---------- bộ câu, chủ đề ---------- */
  function setDeck(d) {
    deck = d; gram = '';
    grade();
    var t = state.topic[deck.id];
    cur = typeof t === 'number' && deck.topics[t] ? t : 0;
  }
  function grade() {
    var a = part('answers');
    results = {};
    each(function (p) { if (a[p.k] && typeof a[p.k] === 'string') results[p.k] = S.grade(a[p.k], p.en); });
  }
  function each(fn) { deck.topics.forEach(function (t) { t.pairs.forEach(fn); }); }
  function topic() {
    if (!gram) return deck.topics[cur];
    var pairs = [];
    each(function (p) { if (p.g === gram) pairs.push(p); });
    return { num: '', level: '', name: app.groupName[gram], pairs: pairs };
  }
  function stats(t) {
    var s = { done: 0, total: t.pairs.length, hi: 0, avg: 0 };
    t.pairs.forEach(function (p) { var r = results[p.k]; if (r) { s.done++; s.avg += r.score; if (r.score >= HI) s.hi++; } });
    s.avg = s.done ? Math.round(s.avg / s.done) : 0;
    return s;
  }

  function open(where, opt) {
    where = where || {}; opt = opt || {};
    gram = where.grammar && deck.id === 'vi-en' && app.groupName[where.grammar] ? where.grammar : '';
    if (!gram && deck.topics[where.topic]) cur = where.topic;
    if (!gram) { state.topic[deck.id] = cur; save(); }
    var t = topic(), key = gram ? 'g:' + gram : cur, o = part('order')[key];
    order = Array.isArray(o) && o.length === t.pairs.length && o.slice().sort(function (x, y) { return x - y; }).every(function (v, k) { return v === k; }) ? o : null;
    box.querySelector('.sb-eyebrow').textContent = gram ? 'Grammar' : 'Topic ' + t.num + (t.level ? ' · ' + t.level : '');
    box.querySelector('h2').textContent = t.name;
    box.querySelector('[data-shuffle]').setAttribute('aria-pressed', String(!!order));
    var mine = deck.id !== 'vi-en', link = box.querySelector('[data-study]');
    box.querySelector('.sb-studied').hidden = link.hidden = mine;
    if (!mine) {
      box.querySelector('.sb-studied').textContent = app.fmt(app.T.studied, { a: t.pairs.filter(function (p) { return app.isLearned(p.k); }).length, b: t.pairs.length });
      link.href = app.url(gram ? { mode: 'study', grammar: gram } : { mode: 'study', topic: cur });
      link.textContent = gram ? 'Study this grammar' : 'Study this topic';
    }
    renderList();
    app.current(gram ? -1 : cur);
    if (opt.top !== false) scrollTo({ top: 0, behavior: 'instant' });
    if (fine && opt.focus !== false) focusFirstOpen();
  }

  /* ---------- một hàng ---------- */
  function rowHtml(p) {
    var e = app.esc;
    return '<li class="sb-row" data-k="' + p.k + '"><span class="sb-row__n">' + p.n + '</span><div class="sb-row__body"><p class="sb-row__vi" id="v-' + p.n + '">' + e(p.vi) + '</p>' +
      '<div class="sb-row__in"><textarea class="k-input" rows="1" lang="en" spellcheck="false" autocomplete="off" autocapitalize="sentences" autocorrect="off" enterkeyhint="next" placeholder="Type in English…" aria-label="Sentence ' + p.n + ' in English" aria-describedby="v-' + p.n + '"></textarea>' +
      (p.grammar ? '<button class="k-btn k-btn--ghost" type="button" data-hint aria-expanded="false" aria-label="Hint, sentence ' + p.n + '">Hint</button>' : '') + '</div>' +
      '<div class="sb-res" aria-live="polite" hidden></div>' +
      (p.grammar ? '<p class="sb-hint" hidden>' + app.words(p) + ' <span class="sb-hint__g">' + e(p.grammar) + '</span></p>' : '') +
      '</div><p class="sb-score" hidden><b></b><span></span></p></li>';
  }
  function rows() { return Array.from(list.children); }
  function input(li) { return li.querySelector('textarea'); }
  function renderList() {
    var t = topic(), a = part('answers'), dr = part('drafts');
    list.innerHTML = (order || t.pairs.map(function (_, k) { return k; })).map(function (k) { return rowHtml(t.pairs[k]); }).join('');
    var at = {};
    t.pairs.forEach(function (p) { at[p.k] = p; });
    rows().forEach(function (li) {
      var k = li.dataset.k, ta = input(li);
      li._p = at[k];
      ta.dataset.committed = results[k] ? a[k] : '';
      ta.value = typeof dr[k] === 'string' ? dr[k] : ta.dataset.committed;
      if (results[k]) { paint(li, results[k]); li.classList.toggle('is-stale', ta.value.trim() !== ta.dataset.committed); }
    });
    size();
    updateTopic();
  }
  function autosize(ta) { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + ta.offsetHeight - ta.clientHeight + 'px'; }
  function size() { if (!box.hidden) list.querySelectorAll('textarea').forEach(autosize); }

  function hint(li, on) {
    var h = li.querySelector('.sb-hint'), b = li.querySelector('[data-hint]');
    if (h) { h.hidden = !on; b.setAttribute('aria-expanded', String(on)); }
  }
  function paint(li, r) {
    var e = app.esc, res = li.querySelector('.sb-res'), sc = li.querySelector('.sb-score');
    var others = r.alts.filter(function (_, k) { return k !== r.best; });
    res.innerHTML = '<p lang="en"><span class="sb-k">Model</span>' + r.sampleWords.map(function (w) {
      var tip = w.status === 'near' ? ' title="You typed: ' + e(w.got.join(' ')) + '"' : w.status === 'miss' ? ' title="Missing"' : '';
      return '<span class="sb-' + w.status + '"' + tip + '>' + e(w.text) + '</span>';
    }).join(' ') + '</p>' +
      (r.extra.length ? '<p lang="en"><span class="sb-k">Extra</span>' + r.extra.map(function (w) { return '<s class="sb-extra">' + e(w) + '</s>'; }).join(' ') + '</p>' : '') +
      (others.length ? '<p lang="en"><span class="sb-k">Or</span>' + others.map(e).join(' · ') + '</p>' : '');
    res.hidden = sc.hidden = false;
    sc.firstChild.textContent = r.score + '%';
    sc.lastChild.textContent = app.T.verdicts[r.score >= 95 ? 4 : r.score >= HI ? 3 : r.score >= MID ? 2 : r.score >= 30 ? 1 : 0];
    li.dataset.lv = r.score >= HI ? 'hi' : r.score >= MID ? 'mid' : 'lo';
    li.classList.remove('is-stale');
    hint(li, true);
  }
  /** Chấm một hàng nếu chữ đã đổi kể từ lần chấm trước. */
  function commit(li) {
    var ta = input(li), text = ta.value.trim(), k = li.dataset.k, a = part('answers'), dr = part('drafts');
    if (text === ta.dataset.committed && (text === '' || results[k])) {
      li.classList.remove('is-stale');
      if (dr[k] != null) { delete dr[k]; save(); }
      return;
    }
    ta.dataset.committed = text;
    delete dr[k];
    if (text) { a[k] = text; results[k] = S.grade(text, li._p.en); paint(li, results[k]); }
    else {
      delete a[k]; delete results[k]; delete li.dataset.lv;
      li.classList.remove('is-stale');
      li.querySelector('.sb-res').hidden = li.querySelector('.sb-score').hidden = true;
      hint(li, false);
    }
    save(); updateTopic(); app.progress(li._p.n);
  }

  function updateTopic() {
    var s = stats(topic()), low = s.done - s.hi, $ = function (q) { return box.querySelector(q); };
    $('.sb-count').textContent = s.total + ' sentences' + (s.done ? ' · ' + s.done + ' done · average ' + s.avg + '%' : '');
    $('.sb-sum').hidden = !s.done;
    $('.sb-sum p').textContent = s.done + ' / ' + s.total + ' done · average ' + s.avg + '% · ' + s.hi + ' at ' + HI + '% or more';
    $('[data-retry]').hidden = !low;
    $('[data-retry]').textContent = 'Retry ' + low + ' below ' + HI + '%';
    $('[data-export]').hidden = !low && !wrong(true).length;
    $('[data-next]').hidden = !!gram || cur >= deck.topics.length - 1;
  }

  /* ---------- di chuyển ---------- */
  function focusRow(li) {
    var ta = input(li);
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(ta.value.length, ta.value.length);
    li.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
  }
  function focusFirstOpen() {
    var all = rows(), li = all.filter(function (r) { return !input(r).value.trim(); })[0] || all[0];
    if (!li) return;
    input(li).focus({ preventScroll: true });
    if (all.indexOf(li) > 0) li.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
  function keys(e) {
    var ta = e.target;
    if (ta.nodeName !== 'TEXTAREA' || e.isComposing || e.keyCode === 229) return;
    var li = ta.closest('.sb-row'), all = rows(), i = all.indexOf(li);
    if (e.key === 'Enter' && (e.shiftKey || e.altKey)) e.preventDefault();       // câu trả lời là một dòng
    else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      commit(li);
      if (all[i + 1]) return focusRow(all[i + 1]);
      ta.blur();
      var sum = box.querySelector('.sb-sum'), next = box.querySelector('[data-next]');
      sum.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
      (next.hidden ? sum : next).focus({ preventScroll: true });
    } else if (e.key === 'ArrowUp' && !ta.selectionStart && !ta.selectionEnd && i > 0) { e.preventDefault(); focusRow(all[i - 1]); }
    else if (e.key === 'ArrowDown' && ta.selectionStart === ta.value.length && all[i + 1]) { e.preventDefault(); focusRow(all[i + 1]); }
    else if (e.key === 'Escape') ta.blur();
  }
  function typed(e) {
    var ta = e.target, li = ta.closest('.sb-row'), dr = part('drafts');
    if (/[\r\n]/.test(ta.value)) {                                               // dán nhiều dòng: gộp thành một
      var at = ta.selectionStart;
      ta.value = ta.value.replace(/\s*[\r\n]+\s*/g, ' ');
      at = Math.min(at, ta.value.length); ta.setSelectionRange(at, at);
    }
    autosize(ta);
    var same = ta.value.trim() === ta.dataset.committed;
    if (li.dataset.lv) li.classList.toggle('is-stale', !same);
    if (same) delete dr[li.dataset.k]; else dr[li.dataset.k] = ta.value;         // nháp: tải lại trang vẫn còn
    save();
  }

  /* ---------- nút ---------- */
  function clearRows(want, ask) {
    var a = part('answers'), dr = part('drafts');
    var hit = topic().pairs.filter(function (p) { return results[p.k] && want(results[p.k]); });
    if (!hit.length || ask && !confirm(app.fmt(app.T.reset, { n: hit.length }))) return;
    hit.forEach(function (p) { delete a[p.k]; delete dr[p.k]; delete results[p.k]; });
    save(); renderList(); app.progress();
    var first = rows().filter(function (r) { return !input(r).value; })[0];
    if (first) focusRow(first);
  }
  function shuffle(b) {
    var key = gram ? 'g:' + gram : cur;
    order = order ? null : topic().pairs.map(function (_, k) { return k; });
    if (order) for (var k = order.length - 1; k > 0; k--) { var j = Math.floor(Math.random() * (k + 1)), x = order[k]; order[k] = order[j]; order[j] = x; }
    if (order) part('order')[key] = order; else delete part('order')[key];
    save();
    b.setAttribute('aria-pressed', String(!!order));
    renderList();
    if (fine) focusFirstOpen();
  }

  /* ---------- xuất câu sai: đã chấm và dưới HI, cùng ngưỡng với nút Retry ---------- */
  var exp = { all: false, dlg: null };
  function wrong(all) {
    var out = [];
    (all ? deck.topics : [topic()]).forEach(function (t) { t.pairs.forEach(function (p) { var r = results[p.k]; if (r && r.score < HI) out.push(p); }); });
    return out;
  }
  function table() {
    var sample = exp.dlg.querySelector('input').checked, a = part('answers'), head = app.T.exportHead.slice(0, sample ? 3 : 2), got = wrong(exp.all);
    if (!got.length) return '';
    return ['| ' + head.join(' | ') + ' |', '|' + head.map(function () { return '---'; }).join('|') + '|'].concat(got.map(function (p) {
      var c = [p.vi, a[p.k]], r = results[p.k];
      if (sample) c.push(r.alts[r.best] || p.en);
      return '| ' + c.map(function (s) { return String(s).replace(/\s*\n\s*/g, ' ').replace(/\|/g, '\\|').trim(); }).join(' | ') + ' |';
    })).join('\n');
  }
  function paintExport() {
    var b = exp.dlg.querySelectorAll('[data-scope]'), md = table();
    b[0].textContent = (gram ? 'This grammar · ' : 'This topic · ') + wrong(false).length;
    b[1].textContent = 'All topics · ' + wrong(true).length;
    b[0].setAttribute('aria-pressed', String(!exp.all)); b[1].setAttribute('aria-pressed', String(exp.all));
    exp.dlg.querySelector('textarea').value = md || app.T.exportNone;
    exp.dlg.querySelectorAll('[data-copy]').forEach(function (x) { x.disabled = !md; });
    exp.dlg.querySelector('[role=status]').textContent = '';
  }
  function copy(text) {
    var line = exp.dlg.querySelector('[role=status]'), n = wrong(exp.all).length;
    function done() { line.textContent = app.fmt(app.T.copied, { n: n }); }
    function old() {
      var ta = exp.dlg.querySelector('textarea'), keep = ta.value, ok = false;
      ta.value = text; ta.select();
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.value = keep;
      if (ok) done(); else line.textContent = app.T.copyBlocked;
    }
    if (navigator.clipboard && isSecureContext) navigator.clipboard.writeText(text).then(done, old); else old();
  }
  function openExport() {
    if (!exp.dlg) {
      exp.dlg = Kit.modal.create({
        title: 'Export mistakes', center: true,
        body: '<p>' + app.esc(app.T.exportLead) + '</p><div class="sb-opts"><div class="k-btn-group" role="group" aria-label="Scope"><button class="k-btn k-btn--sm" type="button" data-scope="0"></button><button class="k-btn k-btn--sm" type="button" data-scope="1"></button></div>' +
          '<label class="k-choice"><input type="checkbox"><span>Include model sentence</span></label></div><textarea class="k-input sb-out" rows="9" readonly spellcheck="false" aria-label="Mistakes as a Markdown table"></textarea><p class="k-control__hint" role="status"></p>',
        foot: Kit.h('div', { class: 'k-btns' }, [Kit.h('button', { class: 'k-btn k-btn--primary', type: 'button', 'data-copy': 'prompt' }, 'Copy with AI prompt'), Kit.h('button', { class: 'k-btn', type: 'button', 'data-copy': 'table' }, 'Copy table')])
      });
      exp.dlg.addEventListener('change', paintExport);
      exp.dlg.addEventListener('click', function (e) {
        var s = e.target.closest('[data-scope]'), c = e.target.closest('[data-copy]');
        if (s) { exp.all = s.dataset.scope === '1'; paintExport(); }
        if (c) copy(c.dataset.copy === 'table' ? table() : app.T.prompt + (exp.dlg.querySelector('input').checked ? app.T.promptSample : '') + '\n\n' + table());
      });
    }
    exp.all = !wrong(false).length;
    paintExport();
    Kit.modal.open(exp.dlg);
  }

  function mount(a, el) {
    app = a; box = el;
    box.innerHTML = '<header class="sb-topic__head"><p class="k-eyebrow sb-eyebrow"></p><h2></h2><p class="sb-meta"><span class="sb-count"></span></p>' +
      '<p class="sb-meta"><span class="sb-studied"></span> <a data-study href="#"></a></p>' +
      '<div class="k-btns"><button class="k-btn k-btn--sm" type="button" data-shuffle aria-pressed="false">Shuffle</button><button class="k-btn k-btn--sm" type="button" data-reset>Start over</button><button class="k-btn k-btn--sm" type="button" data-deck>Sentence set</button></div>' +
      '<p class="sb-keys">' + app.esc(app.T.keys) + '</p></header><ol class="sb-list"></ol>' +
      '<section class="sb-sum" tabindex="-1" aria-label="Result" hidden><p></p><div class="k-btns"><button class="k-btn k-btn--primary" type="button" data-next>Next topic</button><button class="k-btn" type="button" data-retry></button><button class="k-btn" type="button" data-export>Export mistakes</button></div></section>';
    list = box.querySelector('.sb-list');
    list.addEventListener('keydown', keys);
    list.addEventListener('input', typed);
    list.addEventListener('focusout', function (e) {
      var li = e.target.closest('.sb-row');
      if (li && !(e.relatedTarget && li.contains(e.relatedTarget))) commit(li);     // sang nút Hint của chính hàng thì chưa chấm
    });
    list.addEventListener('pointerdown', function (e) { if (e.target.closest('[data-hint]')) e.preventDefault(); });
    list.addEventListener('mousedown', function (e) { if (e.target.closest('[data-hint]')) e.preventDefault(); });
    box.addEventListener('click', function (e) {
      var t = e.target, b = t.closest('button, a');
      if (!b) return;
      if (b.hasAttribute('data-hint')) hint(b.closest('.sb-row'), b.getAttribute('aria-expanded') !== 'true');
      else if (b.hasAttribute('data-shuffle')) shuffle(b);
      else if (b.hasAttribute('data-reset')) clearRows(function () { return true; }, true);
      else if (b.hasAttribute('data-retry')) clearRows(function (r) { return r.score < HI; });
      else if (b.hasAttribute('data-export')) openExport();
      else if (b.hasAttribute('data-deck')) app.openDecks();
      else if (b.hasAttribute('data-next')) app.go({ mode: 'test', topic: cur + 1 });
      else if (b.hasAttribute('data-study') && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); app.go(gram ? { mode: 'study', grammar: gram } : { mode: 'study', topic: cur }); }
    });
    var w = innerWidth;
    addEventListener('resize', function () { if (innerWidth !== w) { w = innerWidth; size(); } });
    addEventListener('pagehide', function () { if (saveTimer) write(); });
    addEventListener('storage', function (e) {             // tab khác vừa lưu: đọc lại, để lần lưu sau không đè mất
      if (e.key !== KEY || saveTimer) return;
      state = loadState(); grade();
      if (!box.hidden) renderList();
      app.progress();
    });
  }

  window.SB.test = {
    mount: mount, setDeck: setDeck, open: open, deck: function () { return deck; }, topic: function () { return cur; }, grammar: function () { return gram; },
    stats: function (i) { return stats(deck.topics[i]); },
    total: function () { var k = Object.keys(results), sum = 0; k.forEach(function (x) { sum += results[x].score; }); return { done: k.length, avg: k.length ? Math.round(sum / k.length) : 0 }; }
  };
})();
