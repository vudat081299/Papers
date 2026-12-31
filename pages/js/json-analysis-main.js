/* pages/js/json-analysis-main.js — khung của JSON Analysis: màn Analyze (ô sửa, Inspect, cây, JSON), nút, phím, lưu.
   Phím: Ctrl / ⌘ + S lưu; / tới ô tìm; Esc thoát chế độ phóng to. Phím của cây: json-analysis-tree.js.
   localStorage: 'ja-mode' (analyze | compare), 'jt-hist-hidden' ('1' khi cột History ẩn), 'jt-history-v1' (json-analysis-history.js). */
(function () {
  'use strict';
  var JA = window.JA, HERE = document.currentScript.src, MAX_FILE = 8 * 1024 * 1024;
  function json(u) { return fetch(new URL(u, HERE).href).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }
  var data = Promise.all([json('../data/json-analysis.json'), json('../data/json-analysis-samples.json')]);
  data.catch(function () { /* báo ở dưới, khi kit đã sẵn sàng */ });

  (window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
    var host = document.getElementById('ja');
    Promise.all([data, Kit.use('tooltip'), Kit.use('dropdown'), Kit.use('search'), Kit.use('sidebar')]).then(function (a) { var d = a[0]; start(Kit, host, d[0].texts, d[1]); }, function (e) { host.textContent = 'Data not loaded: ' + e.message; console.error(e); });
  });

  function start(Kit, host, T, S) {
    var h = Kit.h, res = JA.parse(''), mode = 'analyze', left = 'edit', right = 'tree', stale = true, runT = 0, saveT = 0, sayT = 0, lastSample = -1;
    function btn(label, fn, cls, more) { return h('button', Object.assign({ class: 'k-btn k-btn--sm' + (cls ? ' k-btn--' + cls : ''), type: 'button', onclick: fn }, more), label); }
    function group(label, items, pick) {
      var g = h('div', { class: 'k-btn-group', role: 'group', 'aria-label': label }, items.map(function (x) { return h('button', { class: 'k-btn k-btn--sm', type: 'button', 'data-v': x[0], 'aria-pressed': 'false', onclick: function () { pick(x[0]); } }, [x[1]].concat(x[2] || [])); }));
      g.set = function (v) { Kit.$$('button', g).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === v)); }); };
      return g;
    }

    /* ---------- khung ---------- */
    var says = h('p', { class: 'ja-say', role: 'status' });
    var modes = group('Mode', [['analyze', 'Analyze'], ['compare', 'Compare']], setMode);
    var histBtn = h('button', { class: 'k-icbtn k-icbtn--sm k-icbtn--ghost', type: 'button', 'data-k-sidebar-toggle': 'ja-history', 'aria-label': 'History', title: 'Show or hide history', html: Kit.icon('sidebar') });
    var list = h('ul', { class: 'ja-hist' });
    var aside = h('aside', { class: 'k-sidebar', id: 'ja-history', 'aria-label': 'History', 'data-k-sidebar': 'hide', 'data-k-resize': 'off' }, [
      h('div', { class: 'k-sidebar__head' }, [h('p', { class: 'k-sidebar__title' }, 'History'), btn('New', fresh, 'ghost', { title: 'Clear the editor and start a new entry' })]),
      h('div', { class: 'k-sidebar__body' }, list), h('div', { class: 'k-sidebar__foot' }, T.private)]);
    if (Kit.store.get('jt-hist-hidden') === '1') aside.setAttribute('data-k-off', '');

    var count = h('span', { class: 'k-chip k-chip--sm k-chip--warn', hidden: true });
    var lefts = group('Input view', [['edit', 'Edit'], ['inspect', 'Inspect', count]], setLeft);
    var input = h('textarea', { class: 'k-input ja-edit', id: 'ja-input', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': 'JSON input', placeholder: T.placeholder });
    var inspect = h('div', { class: 'ja-fill', hidden: true }), chars = h('span', { class: 'ja-count' }), saved = h('span', { class: 'ja-count' });
    var file = h('input', { type: 'file', accept: '.json,.jsonl,.ndjson,.geojson,.txt,.log,application/json,text/plain', hidden: true, onchange: function () { var f = file.files[0]; file.value = ''; if (f) open(f); } });
    var leftBox = h('section', { class: 'ja-side', 'aria-label': 'Input' }, [
      h('div', { class: 'ja-bar' }, [lefts, h('div', { class: 'ja-acts' }, [btn('Open file', function () { file.click(); }, 'ghost'), btn('Paste', function () { paste(function (t) { put(t); toEdit(); say(T.pasted); }); }, 'ghost'), btn('Clear', fresh, 'ghost')]), file]),
      input, inspect,
      h('div', { class: 'ja-bar ja-bar--foot' }, [btn('Save', save, '', { title: 'Save to history (Ctrl / ⌘ + S)', 'aria-keyshortcuts': 'Control+S Meta+S' }), btn('Beautify', function () { reformat(true); }), btn('Minify', function () { reformat(false); }), h('div', { class: 'ja-acts' }, [saved, chars])])]);

    var rights = group('Output view', [['tree', 'Tree'], ['json', 'JSON']], setRight);
    var max = h('button', { class: 'k-icbtn k-icbtn--sm k-icbtn--ghost', type: 'button', 'aria-label': 'Expand', title: 'Expand (Esc to exit)', html: Kit.icon('open'), onclick: function () { if (big.open) big.close(); else expand(); } });
    var stat = h('div', { class: 'ja-chips' });
    var how = h('select', { class: 'k-select', 'aria-label': 'Search mode', 'data-k-size': 'sm', onchange: function () { hint(); find(); } }, [['text', 'Contains'], ['regex', 'Regex'], ['path', 'Path']].map(function (o) { return h('option', { value: o[0] }, o[1]); }));
    var term = h('input', { class: 'k-input', type: 'search', 'aria-label': 'Search keys and values', spellcheck: 'false', autocapitalize: 'off' });
    var hits = h('span', { class: 'ja-count', role: 'status' });
    var tools = h('div', { class: 'ja-bar ja-find' }, [how, h('div', { class: 'k-search', 'data-k-slash': '' }, term), h('div', { class: 'ja-acts' }, [hits,
      h('button', { class: 'k-icbtn k-icbtn--sm k-icbtn--ghost', type: 'button', 'aria-label': 'Expand all', title: 'Expand all', html: Kit.icon('unfold'), onclick: function () { tree.all(true); } }),
      h('button', { class: 'k-icbtn k-icbtn--sm k-icbtn--ghost', type: 'button', 'aria-label': 'Collapse all', title: 'Collapse all', html: Kit.icon('fold'), onclick: function () { tree.all(false); } })])]);
    var none = h('p', { class: 'ja-note' }), treeBox = h('div', { class: 'ja-fill' }), pre = h('pre', { class: 'ja-fill ja-out', tabindex: '0', 'aria-label': 'Formatted JSON', hidden: true });
    var where = h('div', { class: 'ja-at' });
    var rightBox = h('section', { class: 'ja-side', 'aria-label': 'Output' }, [
      h('div', { class: 'ja-bar' }, [rights, h('div', { class: 'ja-acts' }, [btn('Copy', function () { if (need()) copy(JA.stringify(res.node, true), T.copiedAll); }, 'ghost', { title: 'Copy formatted JSON' }), btn('Download', download, 'ghost', { title: 'Download as .json' }), max])]),
      stat, tools, none, treeBox, pre, where]);
    var spot = h('div', { hidden: true }), big = h('dialog', { class: 'ja-big', 'aria-label': 'Output, expanded' });
    big.addEventListener('close', function () { spot.replaceWith(rightBox); top.append(says); max.innerHTML = Kit.icon('open'); max.setAttribute('aria-label', 'Expand'); document.documentElement.classList.remove('k-lock'); max.focus(); });
    big.addEventListener('click', function (e) { if (e.target === big) big.close(); });

    var top = h('div', { class: 'ja-bar ja-top' }, [histBtn, modes, says]), one = h('div', { class: 'ja-pair ja-pair--main' }, [leftBox, rightBox]), two = h('div', { class: 'ja-compare', hidden: true });
    host.replaceChildren(h('div', { class: 'k-sidebar-layout k-sidebar-layout--framed ja-app' }, [aside, h('div', { class: 'k-sidebar-layout__main' }, h('div', { class: 'ja-main' }, [top, one, two]))]), big);
    Kit.on('sidebar', function (e) { if (e.el === aside && !e.narrow) Kit.store.set('jt-hist-hidden', e.open ? '0' : '1'); });

    /* ---------- việc chung ---------- */
    function say(text, act) {
      clearTimeout(sayT);
      says.replaceChildren(text || '');
      if (act) says.append(' ', act);
      if (text) sayT = setTimeout(function () { says.replaceChildren(); }, act ? 9000 : 5000);
    }
    function copy(text, done) {
      function old() { var t = h('textarea', { class: 'k-sr', tabindex: '-1' }), at = document.activeElement; t.value = text; (big.open ? big : document.body).append(t); t.select(); var ok = document.execCommand('copy'); t.remove(); if (at) at.focus(); return ok ? Promise.resolve() : Promise.reject(); }
      (navigator.clipboard && isSecureContext ? navigator.clipboard.writeText(text).catch(old) : old()).then(function () { say(done); }, function () { say(T.copyFail); });
    }
    function paste(use) {
      if (!navigator.clipboard || !navigator.clipboard.readText) return say(T.pasteBlocked);
      navigator.clipboard.readText().then(function (t) { if (t.trim()) use(t); else say(T.pasteEmpty); }, function () { say(T.pasteBlocked); });
    }
    function need() { if (res.node) return true; say(T.nothing); return false; }

    /* ---------- lưu ---------- */
    var past = JA.history(list, T, {
      full: function () { say(T.storageFull); },
      open: function (b) { flush(); setMode('analyze'); past.open(b); term.value = ''; input.value = b.text; toEdit(); run(); if (Kit.sidebar.state(aside).narrow) Kit.sidebar.close(aside); },
      removed: function (b, was, undo) {
        if (was) { clearTimeout(saveT); input.value = ''; run(); }
        say(JA.say(T.deleted, { name: b.name || 'Untitled' }), btn('Undo', function () { undo(); say(T.restored); }, '', { class: 'k-btn k-btn--sm' }));
      }
    });
    function flush() { clearTimeout(saveT); if (!input.value.trim()) { past.detach(); return null; } return past.save(input.value); }
    function mark(b) { saved.textContent = b ? 'Saved' : ''; }
    function save() { if (!input.value.trim()) return say(T.saveEmpty); var b = flush(); mark(b); if (b) say(T.saved); }
    function put(text) { input.value = text; run(); mark(flush()); }
    function fresh() { flush(); past.detach(); setMode('analyze'); input.value = ''; term.value = ''; toEdit(); run(); input.focus(); }
    function load(text, name) { flush(); term.value = ''; input.value = text; mark(past.save(text, name)); toEdit(); run(); }
    function open(f) {
      if (f.size > MAX_FILE) return say(JA.say(T.tooBig, { size: (f.size / 1048576).toFixed(1) }));
      f.arrayBuffer().then(function (buf) {
        var b = new Uint8Array(buf), text = new TextDecoder(b[0] === 255 && b[1] === 254 ? 'utf-16le' : b[0] === 254 && b[1] === 255 ? 'utf-16be' : 'utf-8').decode(buf);
        if (!text.trim()) return say(T.fileEmpty);
        setMode('analyze'); load(text, f.name.replace(/\.(json|jsonl|ndjson|geojson|txt|log)$/i, '')); say(JA.say(T.opened, { name: f.name }));
      }).catch(function () { say(T.fileFail); });
    }
    input.addEventListener('input', function () {
      clearTimeout(runT); clearTimeout(saveT); mark(null);
      runT = setTimeout(run, Math.min(900, 200 + input.value.length / 5000));
      if (input.value.trim()) saveT = setTimeout(function () { mark(flush()); }, 800); else past.detach();
    });
    addEventListener('pagehide', function () { if (input.value.trim()) flush(); });

    /* ---------- đọc và vẽ ---------- */
    var tree = JA.tree(treeBox, {
      copy: function (t, kind) { copy(t, kind === 'branch' ? T.copiedBranch : T.copiedValue); },
      at: function (a) { where.replaceChildren(a ? h('code', { class: 'ja-at__path' }, a.path || '(root)') : '', a ? h('span', { class: 'ja-at__value' }, a.value.length > 4000 ? a.value.slice(0, 4000) + '…' : a.value) : ''); },
      empty: function (why) { none.hidden = !why || right !== 'tree'; treeBox.hidden = !!why || right !== 'tree'; none.textContent = why === 'nomatch' ? T.noMatch : !input.value.trim() ? T.empty : T[res.tooDeep ? 'tooDeep' : 'unreadable']; }
    });
    function run() {
      clearTimeout(runT);
      res = JA.parse(input.value); stale = true;
      chars.textContent = input.value.length.toLocaleString('en-US') + ' chars';
      var fixes = res.notes.filter(function (a) { return a.start != null; }).length, more = res.notes.length - fixes, s;
      count.hidden = !fixes; count.textContent = fixes + (res.capped ? '+' : '');
      stat.replaceChildren();
      if (res.node) {
        s = JA.stats(res.node);
        stat.append(h('span', { class: 'k-chip k-chip--' + (res.strict ? 'ok' : 'warn') }, res.strict ? 'Valid JSON' : 'Repaired'));
        if (res.notes.length) stat.append(btn((res.strict ? more + (more === 1 ? ' note' : ' notes') : fixes ? fixes + (res.capped ? '+' : '') + (fixes === 1 ? ' fix' : ' fixes') : 'Why?'), function () { if (big.open) big.close(); setLeft('inspect'); }, 'ghost', { title: 'Show each spot in the source' }));
        [[s.nodes, 'node', 'nodes'], [s.obj, 'object', 'objects'], [s.arr, 'array', 'arrays'], [s.depth, 'level', 'levels']].forEach(function (x) { if (x[0]) stat.append(h('span', { class: 'k-chip' }, x[0].toLocaleString('en-US') + ' ' + (x[0] === 1 ? x[1] : x[2]))); });
      } else if (input.value.trim()) stat.append(h('span', { class: 'k-chip k-chip--danger' }, 'Unreadable'));
      if (left === 'inspect') inspect.replaceChildren(JA.inspect(input.value, res, T));
      find(); output();
    }
    function find() {
      var q = JA.query(term.value, how.value), n = tree.show(res.node, q);
      term.setAttribute('aria-invalid', String(!!q.error));
      hits.textContent = !res.node || !q.active ? '' : q.error ? 'Bad regex' : n.toLocaleString('en-US') + (n === 1 ? ' match' : ' matches');
    }
    function output() { if (right !== 'json' || !stale) return; stale = false; pour(res.node ? JA.stringify(res.node, true) : ''); none.hidden = !!res.node; pre.hidden = !res.node; }
    /* Bài dài chia khối PART dòng, trình duyệt chỉ dàn khối đang thấy (content-visibility): bài 4 MB không làm trang đứng. */
    function pour(text) {
      var PART = 500, L, i, kids = [];
      if (text.length < 200000) { pre.textContent = text; return; }
      for (L = text.split('\n'), i = 0; i < L.length; i += PART) kids.push(h('div', { class: 'ja-part', style: '--n:' + Math.min(PART, L.length - i) }, L.slice(i, i + PART).join('\n')));
      pre.replaceChildren.apply(pre, kids);
    }
    function hint() { term.placeholder = { text: 'Search keys or values…', regex: '^user|price$', path: 'items.*.sku' }[how.value]; }
    Kit.on('search', function (e) { if (e.input === term) find(); });

    /* ---------- đổi màn ---------- */
    function setMode(m) {
      if (m !== mode) flush();
      mode = m; modes.set(m); one.hidden = m !== 'analyze'; two.hidden = m !== 'compare';
      Kit.store.set('ja-mode', m);
    }
    function setLeft(v) { left = v; lefts.set(v); input.hidden = v !== 'edit'; inspect.hidden = v !== 'inspect'; if (v === 'inspect') { clearTimeout(runT); run(); } }
    function toEdit() { if (left !== 'edit') setLeft('edit'); }
    function setRight(v) {
      right = v; rights.set(v);
      tools.hidden = where.hidden = v !== 'tree'; pre.hidden = v !== 'json' || !res.node; treeBox.hidden = v !== 'tree';
      stale = true;
      if (v === 'tree') find(); else output();
    }
    function expand() { rightBox.replaceWith(spot); big.append(rightBox, says); max.innerHTML = Kit.icon('close'); max.setAttribute('aria-label', 'Exit expanded view'); document.documentElement.classList.add('k-lock'); big.showModal(); max.focus({ preventScroll: true }); }

    /* ---------- viết lại, tải về ---------- */
    function reformat(pretty) {
      clearTimeout(runT); run();
      if (!need()) return;
      var n = res.notes.filter(function (a) { return a.start != null; }).length;
      if (n && left !== 'inspect') { setLeft('inspect'); return say(JA.say(T.reviewFirst, { n: n }), btn('Fix all', function () { rewrite(pretty); })); }     // đừng âm thầm viết đè khi người dùng chưa thấy chỗ sai
      rewrite(pretty);
    }
    function rewrite(pretty) { input.value = JA.stringify(res.node, pretty); toEdit(); run(); mark(flush()); say(pretty ? T.beautified : T.minified); }
    function download() {
      if (!need()) return;
      var b = past.active(), name = ((b && b.name) || 'data').replace(/\.json$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').trim().slice(0, 80) || 'data';
      var url = URL.createObjectURL(new Blob([JA.stringify(res.node, true)], { type: 'application/json' })), a = h('a', { href: url, download: name + '.json' });
      document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      say(JA.say(T.downloaded, { name: name + '.json' }));
    }
    document.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 's' && mode === 'analyze') { e.preventDefault(); save(); } });
    host.addEventListener('dragover', function (e) { if (Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') >= 0) e.preventDefault(); });
    host.addEventListener('drop', function (e) { var f = e.dataTransfer.files[0]; if (f) { e.preventDefault(); open(f); } });

    /* ---------- bài mẫu: các nút nằm ở phần dưới trang ---------- */
    function sample(i) { lastSample = i; setMode('analyze'); load(S.samples[i].text, S.samples[i].name); host.scrollIntoView({ block: 'start' }); }
    var shelf = document.getElementById('ja-samples');
    shelf.replaceChildren(h('div', { class: 'k-btns' }, S.samples.map(function (s, i) { return h('button', { class: 'k-btn k-btn--sm k-btn--pill', type: 'button', 'data-tip': s.about, onclick: function () { sample(i); } }, s.name); }).concat(
      btn('Random', function () { var i; do i = Math.floor(Math.random() * S.samples.length); while (i === lastSample); sample(i); }, 'primary'))));

    JA.compare(two, T, { paste: paste, example: S.compare });
    hint(); lefts.set('edit'); setRight('tree'); setMode(Kit.store.get('ja-mode') === 'compare' ? 'compare' : 'analyze'); run();
    Kit.mount(host);
  }
})();
