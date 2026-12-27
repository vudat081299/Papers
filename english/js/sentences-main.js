/* english/js/sentences-main.js — khung của sentences.html: nạp dữ liệu, hai chế độ, địa chỉ, cột chủ đề, hộp Sentence set.
   Địa chỉ: sentences.html#topic-18, #s-0485, ?grammar=passive (Study); ?mode=test&topic=18, &grammar=passive, &deck=mine&topic=2 (Test).
   Chủ đề trên địa chỉ là số thứ tự, đếm từ 1. Không ghi topic: mở chủ đề làm lần trước, trong bộ dùng lần trước. */
(function () {
  'use strict';
  var DECK_KEY = 'translation-drill:deck', SB = window.SB, main = document.getElementById('main'), start = new URLSearchParams(location.search);
  var mode = start.get('mode') === 'test' ? 'test' : 'study', bank, mine = null, T, el = {}, navMade = '', known = {};
  main.dataset.mode = mode;
  function json(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }
  var data = Promise.all([json('data/sentences-page.json'), json('data/sentences.json')]);
  data.catch(function () { /* báo ở dưới, khi kit đã sẵn sàng */ });

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(s, o) { return s.replace(/\{(\w+)\}/g, function (_, k) { return typeof o[k] === 'number' ? o[k].toLocaleString('en-US') : o[k]; }); }

  /* ---------- địa chỉ ---------- */
  function url(o) {
    var p = new URLSearchParams();
    if (o.mode === 'test') p.set('mode', 'test');
    if (o.deck) p.set('deck', 'mine');
    if (o.grammar) p.set('grammar', o.grammar);
    else if (o.mode === 'test' && o.topic != null) p.set('topic', o.topic + 1);
    var q = p.toString();
    return location.pathname + (q ? '?' + q : '') + (o.mode === 'study' && !o.grammar && o.topic != null ? '#topic-' + bank.topics[o.topic].num : '');
  }
  function here() {
    if (mode === 'test') return url({ mode: mode, deck: SB.test.deck() !== bank, topic: SB.test.topic(), grammar: SB.test.grammar() });
    return url({ mode: mode, topic: scrollY > 200 ? SB.study.topic() : null, grammar: SB.study.grammar() });
  }
  var addrTimer = 0;
  function address() {
    clearTimeout(addrTimer);
    addrTimer = setTimeout(function () {
      if (mode !== 'study') return;
      var s = /^#s-\d+$/.test(location.hash) && document.getElementById(location.hash.slice(1)), u = here();
      if (s && !SB.study.grammar() && s.closest('.sb-topic').id === 'topic-' + bank.topics[SB.study.topic()].num) return;   // đang ở đúng câu của địa chỉ
      if (u !== location.pathname + location.search + location.hash) history.replaceState(null, '', u);
    }, 250);
  }

  /* ---------- chế độ ---------- */
  function apply(o) {
    mode = o.mode;
    main.dataset.mode = mode;
    el.study.hidden = mode !== 'study'; el.test.hidden = mode !== 'test';
    el.tabs.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.mode === mode)); });
    say('');
    if (mode === 'test') {
      var want = o.deck && mine ? mine : bank;
      if (SB.test.deck() !== want) SB.test.setDeck(want);
      nav();
      SB.test.open(o, { focus: o.focus });
    } else {
      nav();
      if (o.grammar || SB.study.grammar()) SB.study.setGrammar(o.grammar || '');
      if (!(o.at && SB.study.show(o.at)) && !(o.topic != null && bank.topics[o.topic] && SB.study.show('topic-' + bank.topics[o.topic].num))) current(SB.study.topic());
    }
    total();
  }
  function go(o) {
    if (o.mode === 'test' && o.deck == null && SB.test.deck() === mine && mine && mode === 'test') o.deck = true;       // Next topic, cột chủ đề: ở lại bộ đang dùng
    clearTimeout(addrTimer);
    var from = mode;
    if (from === 'study') history.replaceState(null, '', here());
    history.pushState(null, '', url(o));          // trước khi cuộn: trình duyệt nhớ đúng chỗ đang đứng cho nút Back
    apply(o);
    history.replaceState(null, '', mode === 'test' ? here() : url(o));
  }
  /** Đọc địa chỉ → {mode, topic, grammar, deck, at}. */
  function route() {
    var p = new URLSearchParams(location.search), t = parseInt(p.get('topic'), 10), m = p.get('mode') === 'test' ? 'test' : 'study';
    return { mode: m, topic: t > 0 ? t - 1 : null, grammar: p.get('grammar'), at: location.hash.slice(1), deck: p.get('deck') === 'mine' || (m === 'test' && !p.has('topic') && !p.has('grammar') && !!mine) };
  }

  /* ---------- cột chủ đề ---------- */
  function nav() {
    var deck = mode === 'test' ? SB.test.deck() : bank, key = mode + deck.id, body = Kit.$('#k-side .k-sidebar__body');
    if (!body || key === navMade) return;
    navMade = key;
    var groups = [], by = {};
    deck.topics.forEach(function (t, i) {
      var g = t.level.slice(0, 2);
      if (!by[g]) groups.push(by[g] = { title: g ? 'Level ' + g : 'Topics', children: [] });
      by[g].children.push({ title: t.name, n: t.num, href: '#topic-' + (i + 1) });
    });
    Kit.sidenav.fill(body, groups.length > 1 ? groups : groups[0].children);
    el.links = [];
    Kit.$$('a[href^="#topic-"]', body).forEach(function (a) {
      var i = +a.hash.slice(7) - 1;
      a.dataset.i = i;
      a.href = url({ mode: mode, topic: i, deck: deck !== bank });
      a.appendChild(Kit.h('span', { class: 'sb-left' }));
      el.links[i] = a;
    });
    deck.topics.forEach(function (_, i) { navCount(i); });
  }
  function navCount(i) {
    if (!el.links || !el.links[i]) return;
    var s = mode === 'test' ? SB.test.stats(i) : { done: SB.study.count(i), total: bank.topics[i].pairs.length };
    el.links[i].lastChild.textContent = !s.done ? s.total : s.done < s.total ? s.done + '/' + s.total : mode === 'test' ? s.avg + '%' : '✓';
  }
  function current(i) { var b = Kit.$('#k-side .k-sidebar__body'); if (b && el.links) Kit.sidenav.current(b, el.links[i] || null); }

  function total() {
    var all = (mode === 'test' ? SB.test.deck() : bank).total.toLocaleString('en-US'), s = mode === 'test' && SB.test.total();
    el.total.textContent = s ? s.done.toLocaleString('en-US') + ' / ' + all + ' done' + (s.done ? ' · average ' + s.avg + '%' : '') : SB.study.total().toLocaleString('en-US') + ' / ' + all + ' learned';
  }
  function say(t) { el.note.textContent = t; el.note.hidden = !t; }

  /* ---------- bộ câu riêng ---------- */
  function stored() {
    try {
      var d = JSON.parse(localStorage.getItem(DECK_KEY));
      if (d && d.id && Array.isArray(d.topics) && d.topics.length) return notes(SB.deck.build(d.id, d.name, d.topics.map(function (t) { return { title: t.title, pairs: t.pairs.map(function (x) { return { vi: x[0], en: x[1] }; }) }; })));
    } catch (e) { /* bộ hỏng: bỏ qua */ }
    return null;
  }
  /** Câu của bộ riêng trùng câu trong Sentence bank thì dùng lại ghi chú. */
  function notes(d) {
    d.topics.forEach(function (t) { t.pairs.forEach(function (p) { var b = known[p.k] || {}; p.words = b.words || []; p.grammar = b.grammar || ''; p.g = b.g || ''; }); });
    return d;
  }
  function take(p, label) {
    if (!p.topics.length) { tell(T.noPairs); return; }
    var raw = p.topics.map(function (t) { return { title: t.title, pairs: t.pairs.map(function (x) { return [x.vi, x.en]; }) }; });
    var id = 'u-' + SB.deck.hash(JSON.stringify(raw)), name = p.name || label, msg = '';
    try { localStorage.setItem(DECK_KEY, JSON.stringify({ id: id, name: name, topics: raw })); } catch (e) { msg = ' ' + T.tooBig; }
    mine = notes(SB.deck.build(id, name, p.topics));
    if (el.dlg) Kit.modal.close(el.dlg);
    go({ mode: 'test', deck: true, focus: false });
    say(fmt(T.imported, { n: mine.total, t: mine.topics.length }) + (p.skipped ? ' ' + fmt(T.skipped, { n: p.skipped }) : '') + msg);
  }
  function tell(t) { if (el.dlg && el.dlg.open) el.dlg.querySelector('[role=status]').textContent = t; else say(t); }
  function read(file) {
    if (!file) return;
    SB.deck.readFile(file).then(function (p) { take(p, file.name.replace(/\.[^.]+$/, '')); }).catch(function (e) { tell(e.message === 'xls' ? T.xls : T.badFile); });
  }
  function openDecks() {
    if (!el.dlg) {
      el.dlg = Kit.modal.create({
        title: 'Sentence set', center: true,
        body: '<p class="sb-now"></p><p>' + esc(T.deckLead) + '</p><input type="file" accept=".md,.markdown,.txt,.csv,.tsv,.xlsx" aria-label="Sentence file" hidden>' +
          '<button class="k-btn" type="button" data-file>Choose file</button><label class="k-control sb-paste"><span class="k-control__label">' + esc(T.deckPaste) + '</span><textarea class="k-input" rows="4" spellcheck="false" placeholder="' + esc(T.deckSample) + '"></textarea></label><p class="k-control__hint" role="status"></p>',
        foot: Kit.h('div', { class: 'k-btns' }, [Kit.h('button', { class: 'k-btn k-btn--primary', type: 'button', 'data-paste': true }, 'Use pasted text'), Kit.h('button', { class: 'k-btn', type: 'button', 'data-bank': true }, 'Use sentence bank'), Kit.h('button', { class: 'k-btn', type: 'button', 'data-mine': true }, 'Use my set')])
      });
      var file = el.dlg.querySelector('[type=file]'), ta = el.dlg.querySelector('textarea');
      file.addEventListener('change', function () { read(file.files[0]); file.value = ''; });
      el.dlg.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        if (b.hasAttribute('data-file')) file.click();
        if (b.hasAttribute('data-paste')) { if (ta.value.trim()) take(SB.deck.parseText(ta.value, 'Pasted sentences'), 'Pasted sentences'); else ta.focus(); }
        if (b.hasAttribute('data-bank')) {
          Kit.store.remove(DECK_KEY);
          mine = null; Kit.modal.close(el.dlg); go({ mode: 'test', deck: false });
        }
        if (b.hasAttribute('data-mine')) { Kit.modal.close(el.dlg); go({ mode: 'test', deck: true }); }
      });
    }
    var own = SB.test.deck() !== bank;
    el.dlg.querySelector('.sb-now').innerHTML = 'Now using: <b>' + esc(own ? SB.test.deck().name : 'Sentence bank') + '</b>';
    el.dlg.querySelector('[data-bank]').hidden = !own;
    el.dlg.querySelector('[data-mine]').hidden = own || !mine;
    el.dlg.querySelector('[role=status]').textContent = '';
    Kit.modal.open(el.dlg);
  }
  function files(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0; }

  /* ---------- khởi động ---------- */
  function build(raw) {
    var n = 0;
    bank = { id: 'vi-en', name: 'Sentence bank', total: 0, topics: raw.topics.map(function (t) {
      return { num: t.num, level: t.level, name: t.name, grammar: t.grammar, pairs: t.rows.map(function (r) {
        var en = r[2].join(' | '), p = { n: r[0], vi: r[1], en: en, alts: r[2], words: r[3], grammar: r[4], g: r[5], k: SB.deck.hash(r[1] + '\u0001' + en) };
        n++;
        return (known[p.k] = p);
      }) };
    }) };
    bank.total = n;
  }
  function boot(d) {
    var root = document.getElementById('sb'), names = {};
    T = d[0].texts;
    build(d[1]);
    d[1].groups.forEach(function (g) { names[g[0]] = g[1]; });
    root.innerHTML = '<div class="sb-top"><div class="k-btn-group" role="group" aria-label="Mode"><button class="k-btn" type="button" data-mode="study">Study</button><button class="k-btn" type="button" data-mode="test">Test</button></div><p class="sb-total" role="status"></p></div>' +
      '<p class="k-notice" role="status" hidden></p><div id="sb-study"></div><div id="sb-test" hidden></div>';
    el.study = Kit.$('#sb-study'); el.test = Kit.$('#sb-test'); el.total = Kit.$('.sb-total', root); el.note = Kit.$('.k-notice', root); el.tabs = Kit.$$('[data-mode]', root);
    var app = {
      T: T, bank: bank, groups: d[1].groups, groupName: names, esc: esc, fmt: fmt, url: url, go: go, address: address, current: current, say: say, openDecks: openDecks,
      words: function (p) { return p.words.map(function (w) { return '<span class="sb-pair"><b lang="en">' + esc(w[0]) + '</b> = ' + esc(w[1]) + '</span>'; }).join(' '); },
      onLearned: function (i) { if (mode === 'study') { navCount(i); total(); } },
      isLearned: function (k) { return SB.study.has(k); },
      progress: function (n) { if (n && !SB.test.grammar()) navCount(SB.test.topic()); else SB.test.deck().topics.forEach(function (_, i) { navCount(i); }); total(); }
    };
    mine = stored();
    SB.study.mount(app, el.study);
    SB.test.mount(app, el.test);
    SB.test.setDeck(bank);
    apply(route());
    if (mode === 'test') history.replaceState(null, '', here());
    if (location.hash && mode === 'study') Kit.anchor.start(3000);
    root.classList.add('is-ready');
    Kit.mount(root);
    el.tabs.forEach(function (b) { b.addEventListener('click', function () {
      if (b.dataset.mode === mode) return;
      // Giữ chủ đề hoặc nhóm ngữ pháp đang xem. Bộ riêng không có ở Study.
      if (b.dataset.mode === 'test') {
        var own = !!mine && SB.test.deck() === mine;
        go({ mode: 'test', deck: own, grammar: own ? '' : SB.study.grammar(), topic: own || scrollY <= 200 ? null : SB.study.topic() });
      } else if (SB.test.deck() === bank) go({ mode: 'study', grammar: SB.test.grammar(), topic: SB.test.topic() });
      else { go({ mode: 'study' }); scrollTo({ top: 0, behavior: 'instant' }); }
    }); });
    addEventListener('popstate', function () { apply(route()); });
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-i]');
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      if (Kit.sidebar.state && Kit.$('dialog.k-modal--side[open]')) Kit.sidebar.close('k-side');
      go({ mode: mode, topic: +a.dataset.i });
    });
    addEventListener('dragover', function (e) { if (files(e)) e.preventDefault(); });
    addEventListener('drop', function (e) { if (files(e)) { e.preventDefault(); read(e.dataTransfer.files[0]); } });
  }

  window.KIT_NEEDS = (window.KIT_NEEDS || []).concat(['search', 'dropdown', 'modal']);
  (window.KIT_READY = window.KIT_READY || []).push(function () {
    data.then(boot, function () {
      document.getElementById('sb').appendChild(Kit.h('div', { class: 'k-empty' }, [Kit.h('p', { class: 'k-empty__title' }, 'Sentences not loaded'), Kit.h('p', null, T ? T.loadFail : '')]));
    });
  });
})();
