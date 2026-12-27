/* pages/js/excel-to-table-main.js — khung của Excel to Table: chọn, thả file, chọn sheet, công cụ của bảng, chép và tải.
   Lời báo: texts trong pages/data/excel-to-table.json. Bài mẫu: pages/data/excel-to-table-sample.json. Không lưu gì, không gửi file đi đâu. */
(function () {
  'use strict';
  var ET = window.ET, HERE = document.currentScript.src, PREVIEW = 60000;
  function json(u) { return fetch(new URL(u, HERE).href).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }
  var data = json('../data/excel-to-table.json');
  data.catch(function () { /* báo ở dưới, khi kit đã sẵn sàng */ });

  (window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
    var host = document.getElementById('et');
    Promise.all([data, Kit.use('tooltip'), Kit.use('dropdown'), Kit.use('search')]).then(function (a) { start(Kit, host, a[0].texts); }, function (e) { host.textContent = 'Data not loaded: ' + e.message; console.error(e); });
  });

  function start(Kit, host, T) {
    var h = Kit.h, book = null, looks = true, view = 'table', timer = 0, turn = 0;
    function say(s, o) { return s.replace(/\{(\w+)\}/g, function (m, k) { return typeof o[k] === 'number' ? o[k].toLocaleString('en-US') : o[k]; }); }
    function btn(label, fn, cls) { return h('button', { class: 'k-btn k-btn--sm' + (cls ? ' k-btn--' + cls : ''), type: 'button', onclick: fn }, label); }
    function size(n) { return n < 1048576 ? Math.max(1, Math.round(n / 1024)).toLocaleString('en-US') + ' KB' : (n / 1048576).toFixed(1) + ' MB'; }

    var file = h('input', { type: 'file', accept: '.xlsx,.xls,.xlsm,.xlsb,.ods,.csv,.tsv,.txt', hidden: true, onchange: function () { var f = file.files[0]; file.value = ''; if (f) open(f); } });
    function choose() { file.click(); }

    /* ---------- chưa có file ---------- */
    var note = h('p', { class: 'et-msg', role: 'alert' });
    var pick = h('button', { class: 'k-btn k-btn--primary', type: 'button', onclick: choose }, 'Choose a file'), demo = h('button', { class: 'k-btn', type: 'button', onclick: sample }, 'Try a sample');
    var zone = h('div', { class: 'k-empty et-zone' }, [h('p', { class: 'k-empty__title', lang: 'en' }, 'Drop a spreadsheet here'), h('p', null, T.drop), h('div', { class: 'k-btns' }, [pick, demo]), note]);

    /* ---------- có file ---------- */
    var name = h('h2', { class: 'et-name' }), meta = h('span', { class: 'et-count' }), says = h('p', { class: 'et-say', role: 'status' });
    var sheet = h('select', { class: 'k-select', 'aria-label': 'Sheet', 'data-k-size': 'sm', onchange: function () { showSheet(+sheet.value); } });
    var head = h('input', { type: 'checkbox', role: 'switch', checked: true, onchange: function () { grid.header(head.checked); refresh(); } });
    var fmt = h('input', { type: 'checkbox', role: 'switch', checked: true, onchange: function () { looks = fmt.checked; grid.looks(looks); refresh(); } });
    var term = h('input', { class: 'k-input', type: 'search', placeholder: 'Search this sheet…', 'aria-label': 'Search this sheet' });
    var hits = h('span', { class: 'et-count', role: 'status' });
    var views = h('div', { class: 'k-btn-group', role: 'group', 'aria-label': 'View' }, [['table', 'Table'], ['html', 'HTML code']].map(function (v) { return h('button', { class: 'k-btn k-btn--sm', type: 'button', 'aria-pressed': String(v[0] === 'table'), 'data-v': v[0], onclick: function () { setView(v[0]); } }, v[1]); }));
    var tools = h('div', { class: 'et-bar et-tools' }, [sheet, h('div', { class: 'k-search', 'data-k-slash': '' }, term), hits, h('label', { class: 'k-choice' }, [head, h('span', null, 'First row is header')]), h('label', { class: 'k-choice', title: T.formatTip }, [fmt, h('span', null, 'Excel formatting')])]);
    var box = h('div', { class: 'et-fill', tabindex: '0', role: 'region', 'aria-label': 'Sheet data' }), none = h('p', { class: 'et-msg' }), pager = h('div', { class: 'et-pager' });
    var code = h('pre', { class: 'et-fill et-code', tabindex: '0', 'aria-label': 'HTML code', hidden: true });
    var outs = h('div', { class: 'et-acts' }, [
      btn('Copy table', function () { copy(ET.tsv(grid.view(), looks), T.copied); }), btn('Copy HTML', function () { copy(ET.html(grid.view(), looks), T.copiedHtml); }),
      btn('Download CSV', function () { save('\ufeff' + ET.csv(grid.view(), looks), 'csv', 'text/csv'); }, 'primary'), btn('Download HTML', function () { save('<!doctype html>\n<html>\n<head><meta charset="utf-8"><title></title></head>\n<body>\n' + ET.html(grid.view(), looks) + '</body>\n</html>\n', 'html', 'text/html'); })]);
    var app = h('div', { class: 'et-app', hidden: true }, [
      h('div', { class: 'et-bar et-top' }, [h('div', { class: 'et-id' }, [name, meta]), says, h('div', { class: 'et-acts' }, [btn('Open another', choose), btn('Close', close, 'ghost')])]),
      tools, none, box, code, h('div', { class: 'et-bar et-foot' }, [views, pager, outs])]);
    host.replaceChildren(file, zone, app);
    var grid = ET.grid(box, pager, T);

    function tell(text) { clearTimeout(timer); says.textContent = text || ''; if (text) timer = setTimeout(function () { says.textContent = ''; }, 6000); }
    function busy(on) { [pick, demo].forEach(function (b) { b.disabled = on; }); pick.setAttribute('aria-busy', String(on)); host.setAttribute('aria-busy', String(on)); }
    function warn(text) { if (book) tell(text); else note.textContent = text; }

    function open(f) {
      var mine = ++turn;
      note.textContent = ''; busy(true); if (book) tell(say(T.reading, { name: f.name }));
      ET.open(f).then(function (b) { if (mine === turn) use(b); }, function (e) {
        if (mine !== turn) return;
        if (e.cause) console.info('Excel to Table:', e.cause.message || e.cause);
        warn(say(T.errors[e.code] || T.errors.broken, { name: f.name, size: size(f.size) }));
      }).then(function () { if (mine === turn) busy(false); });
    }
    function sample() {
      var mine = ++turn;
      note.textContent = ''; busy(true);
      Promise.all([json('../data/excel-to-table-sample.json'), Kit.lib('xlsx', { timeout: 30000 })]).then(function (a) {
        if (mine !== turn) return;
        var X = window.XLSX, wb = X.utils.book_new();
        a[0].sheets.forEach(function (s) { X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(s.rows), s.name); });
        var bytes = X.write(wb, { type: 'array', bookType: 'xlsx' });
        return ET.open(new File([bytes], a[0].name)).then(use);
      }).catch(function (e) { console.info('Excel to Table:', e.message); note.textContent = T.errors.lib; }).then(function () { if (mine === turn) busy(false); });
    }
    function use(b) {
      var at = -1;
      book = b; name.textContent = b.name;
      zone.hidden = true; app.hidden = false;
      sheet.replaceChildren.apply(sheet, b.sheets.map(function (s, i) { return h('option', { value: i }, s.name + (s.hidden ? ' (hidden)' : '')); }));
      b.sheets.some(function (s, i) { s.data = s.table(); if (!s.hidden && s.data.rows.length) at = i; return at >= 0; });       // mở sheet đầu tiên có dữ liệu
      if (at < 0) at = 0;
      sheet.value = String(at); showSheet(at);
      tell(b.sheets.length > 1 ? say(T.sheets, { n: b.sheets.length }) : '');
    }
    function showSheet(i) {
      var s = book.sheets[i], d = s.data || (s.data = s.table()), parts;
      term.value = ''; hits.textContent = '';
      grid.set(d); setView('table');
      none.hidden = d.rows.length > 0; none.textContent = T.emptySheet; box.hidden = !d.rows.length;
      Kit.$$('button', outs).forEach(function (b) { b.disabled = !d.rows.length; });
      parts = [size(book.size), d.cols.toLocaleString('en-US') + (d.cols === 1 ? ' column' : ' columns')];
      if (d.merges) parts.push(d.merges.toLocaleString('en-US') + (d.merges === 1 ? ' merged range' : ' merged ranges'));
      meta.textContent = parts.join(' · ');
    }
    function close() { turn++; book = null; grid.set(null); app.hidden = true; zone.hidden = false; note.textContent = ''; tell(''); pick.focus(); }

    function setView(v) {
      view = v;
      Kit.$$('button', views).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === v)); });
      code.hidden = v !== 'html'; box.hidden = v === 'html' || !none.hidden;
      refresh();
    }
    function refresh() {                                                // mã HTML chỉ dựng khi đang xem; bảng dài thì hiện phần đầu
      if (term.value.trim()) { var c = grid.count(); hits.textContent = c.shown.toLocaleString('en-US') + (c.shown === 1 ? ' match' : ' matches'); } else hits.textContent = '';
      if (view !== 'html') return;
      var v = grid.view(), n = v.rows.length, s = ET.html({ head: v.head, rows: v.rows.slice(0, 1000) }, looks);
      code.textContent = n > 1000 || s.length > PREVIEW ? s.slice(0, PREVIEW) + '\n…\n' + say(T.cut, { n: n }) : s;
    }
    Kit.on('search', function (e) { if (e.input === term && book) { grid.find(term.value); refresh(); } });

    function copy(text, done) {
      function old() { var t = h('textarea', { class: 'k-sr', tabindex: '-1' }), at = document.activeElement; t.value = text; document.body.append(t); t.select(); var ok = document.execCommand('copy'); t.remove(); if (at) at.focus(); return ok ? Promise.resolve() : Promise.reject(); }
      (navigator.clipboard && isSecureContext ? navigator.clipboard.writeText(text).catch(old) : old()).then(function () { tell(say(done, { n: grid.count().shown })); }, function () { tell(T.copyFail); });
    }
    function save(text, ext, type) {
      var base = book.name.replace(/\.[^.]+$/, '') + (book.sheets.length > 1 ? '-' + book.sheets[+sheet.value].name : ''), full = base.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_') + '.' + ext;
      var url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' })), a = h('a', { href: url, download: full });
      document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      tell(say(T.saved, { name: full, n: grid.count().shown }));
    }

    /* ---------- thả file ở bất kỳ đâu trên trang ---------- */
    var deep = 0;
    function files(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') >= 0; }
    addEventListener('dragenter', function (e) { if (files(e)) { deep++; host.classList.add('is-drop'); } });
    addEventListener('dragleave', function (e) { if (files(e) && --deep <= 0) { deep = 0; host.classList.remove('is-drop'); } });
    addEventListener('dragover', function (e) { if (files(e)) e.preventDefault(); });
    addEventListener('drop', function (e) { if (!files(e)) return; e.preventDefault(); deep = 0; host.classList.remove('is-drop'); if (e.dataTransfer.files[0]) open(e.dataTransfer.files[0]); });
    Kit.mount(host);
  }
})();
