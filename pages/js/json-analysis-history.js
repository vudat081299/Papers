/* pages/js/json-analysis-history.js — các bản JSON đã lưu trong trình duyệt.
   Khoá localStorage 'jt-history-v1' = {seq, blocks: [{id, name, text, savedAt}]}: giữ nguyên từ trang cũ, người dùng đang có dữ liệu.
   Gõ vào ô trống thì thành bản mới; sửa tiếp thì ghi đè lên bản đang mở. Mở một bản không làm nó nhảy lên đầu.
   Xuất: JA.history(list, {open(bản), removed(bản, hoàn tác), full()}) → {active(), save(text, name) → bản, detach(), draw()}. */
(function (root) {
  'use strict';
  var JA = root.JA = root.JA || {}, KEY = 'jt-history-v1';

  JA.history = function (list, T, on) {
    var Kit = root.Kit, h = Kit.h, store = { seq: 1, blocks: [] }, active = null, last = 0;
    function read() {
      var s = null;
      try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* hỏng hoặc bị chặn: coi như chưa có gì */ }
      store = s && Array.isArray(s.blocks) ? s : { seq: 1, blocks: [] };
      store.blocks = store.blocks.filter(function (b) { return b && typeof b.text === 'string'; });
      store.seq = store.blocks.reduce(function (m, b) { return Math.max(m, b.id + 1); }, +store.seq || 1);
      last = store.blocks.reduce(function (m, b) { return Math.max(m, b.savedAt || 0); }, last);
      sort();
    }
    function write() { try { localStorage.setItem(KEY, JSON.stringify(store)); return true; } catch (e) { on.full(); return false; } }
    function sort() { store.blocks.sort(function (a, b) { return b.savedAt - a.savedAt; }); }
    function stamp() { return (last = Math.max(Date.now(), last + 1)); }        // hai lần lưu trong cùng một mili giây vẫn có thứ tự
    function get(id) { return store.blocks.filter(function (b) { return b.id === id; })[0]; }
    function ago(ts) {
      var m = Math.round((Date.now() - ts) / 60000), d;
      if (m < 1) return 'just now';
      if (m < 60) return m + ' min ago';
      if (m < 1440) return Math.round(m / 60) + ' h ago';
      d = Math.round(m / 1440);
      return d < 7 ? d + (d === 1 ? ' day ago' : ' days ago') : new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    function hint(b) { return b.name || b.text.trim().slice(0, 60).replace(/\s+/g, ' '); }
    function item(b) {
      var name = h('span', { class: 'ja-hist__name' + (b.name ? '' : ' is-auto') }, hint(b));
      var li = h('li', { class: 'ja-hist__item' + (b.id === active ? ' is-on' : '') }, [
        h('button', { class: 'ja-hist__open', type: 'button', 'aria-current': b.id === active ? 'true' : null, onclick: function () { on.open(b); } }, [name, h('small', { title: new Date(b.savedAt).toLocaleString('en-GB') }, ago(b.savedAt) + ' · ' + b.text.length.toLocaleString('en-US') + ' chars')]),
        h('div', { class: 'k-menu' }, [
          h('button', { class: 'k-icbtn k-icbtn--sm k-icbtn--ghost', type: 'button', 'data-k-menu': '', 'aria-label': 'Actions for ' + hint(b) }, '⋯'),
          h('div', { class: 'k-menu__list' }, [h('button', { class: 'k-menu__item', type: 'button', 'data-value': 'rename' }, 'Rename'), h('button', { class: 'k-menu__item k-menu__item--danger', type: 'button', 'data-value': 'delete' }, 'Delete')])
        ])
      ]);
      li.addEventListener('k-menu', function (e) { if (e.detail.value === 'rename') rename(li, b); else remove(b); });
      return li;
    }
    function draw() {
      list.replaceChildren.apply(list, store.blocks.length ? store.blocks.map(item) : [h('li', { class: 'ja-note' }, T.historyEmpty)]);
      Kit.use('dropdown').then(function (D) { if (D && D.init) D.init(list); });
    }
    function rename(li, b) {
      var done = false, input = h('input', { class: 'k-input k-input--sm', 'aria-label': 'Entry name', placeholder: 'Name this entry', value: b.name || '' });
      function end(keep) { if (done) return; done = true; if (keep) { b.name = input.value.trim(); write(); } draw(); }
      input.addEventListener('keydown', function (e) { if (e.key === 'Enter') end(true); if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(false); } });
      input.addEventListener('blur', function () { end(true); });
      li.replaceChildren(input);
      setTimeout(function () { input.focus(); input.select(); });            // sau khi menu trả focus về nút của nó
    }
    function remove(b) {
      store.blocks.splice(store.blocks.indexOf(b), 1);
      var was = b.id === active;
      if (was) active = null;
      write(); draw();
      on.removed(b, was, function () { if (!get(b.id)) store.blocks.push(b); sort(); write(); draw(); });
    }

    read(); draw();
    addEventListener('storage', function (e) { if (e.key === KEY) { read(); if (active != null && !get(active)) active = null; draw(); } });   // tab khác vừa lưu
    return {
      active: function () { return active == null ? null : get(active); },
      open: function (b) { active = b.id; draw(); },
      detach: function () { if (active != null) { active = null; draw(); } },
      /** Lưu vào bản đang mở; chưa mở bản nào, hoặc có tên, thì tạo bản mới. → bản, hoặc null khi trình duyệt không lưu được. */
      save: function (text, name) {
        var b = name == null && active != null ? get(active) : null, was;
        if (b && b.text === text) return b;
        if (b) { was = b.text; b.text = text; b.savedAt = stamp(); } else { b = { id: store.seq++, name: name || '', text: text, savedAt: stamp() }; store.blocks.push(b); active = b.id; }
        sort();
        var ok = write();
        if (!ok) { if (was == null) { store.blocks.splice(store.blocks.indexOf(b), 1); active = null; } else b.text = was; }
        draw();
        return ok ? b : null;
      }
    };
  };
})(window);
