/* Danh mục quy tắc (mục s3-quytac): đọc pages/data/finance-econ-rulebook-rules.json, mỗi nhóm một khối gập có bảng; ô tìm và nút T0–T3 lọc hàng, nhóm có hàng khớp thì mở ra.
   Link #R-A01: bỏ lọc, mở nhóm, đưa tới hàng ấy. Chữ của khung: khối #rule-catalog trong finance-econ-rulebook.json (data-*). */
(function () {
  'use strict';
  var DATA = new URL('../data/finance-econ-rulebook-rules.json', document.currentScript.src).href;
  (window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
    var h = Kit.h, box = document.getElementById('rule-catalog');
    if (!box) return;
    var T = box.dataset, tag = '', word = '';
    fetch(DATA).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(build)
      .catch(function (e) { box.textContent = T.error; box.classList.add('is-ready'); console.error(e); });
    function build(D) {
      var input = h('input', { class: 'k-input', type: 'search', placeholder: T.search, 'aria-label': T.search });
      var search = h('div', { class: 'k-search' }, input), count = h('p', { class: 'k-muted k-mb-0', 'aria-live': 'polite' });
      var tags = [''].concat(D.levels), btns = h('div', { class: 'k-btns', role: 'group', 'aria-label': T.levels }, tags.map(function (t) {
        return h('button', { class: 'k-btn k-btn--sm', type: 'button', 'aria-pressed': String(!t), 'data-tag': t }, t || T.all);
      }));
      var list = h('div'), empty = h('div', { class: 'k-empty', hidden: true }, h('p', { class: 'k-empty__title' }, T.empty));
      var blocks = D.groups.map(function (g) {
        return { type: 'details', id: 'rules-' + g.id, class: 'fer-rules', summary: g.id + ' · ' + g.title + ' (' + g.rules.length + ')', blocks: [
          { type: 'table', sheet: 'flow', variants: ['stack'], head: D.head, rows: g.rules.map(function (r) {
            var small = [r.note, r.lag ? T.lag + ' ' + r.lag + '.' : ''].filter(Boolean).join(' ');
            return [{ blocks: [{ type: 'el', tag: 'b', id: r.id, class: 'fer-rule', text: r.id }] }, '{.k-chip|' + r.level + '}', { blocks: small ? [r.text, '{small|' + small + '}'] : [r.text] }];
          }) }] };
      });
      list.appendChild(Kit.content.blocks(blocks));
      box.replaceChildren(h('div', { class: 'k-controls k-controls--bare' }, search), btns, count, list, empty);
      box.classList.add('is-ready');
      Promise.resolve(Kit.mount(box)).then(function () {
        var rows = [];
        D.groups.forEach(function (g) {
          var det = document.getElementById('rules-' + g.id), trs = Kit.$$('tbody tr', det);
          g.rules.forEach(function (r, i) { rows.push({ el: trs[i], det: det, level: r.level, text: Kit.search ? Kit.search.fold(trs[i].textContent) : trs[i].textContent.toLowerCase() }); });
        });
        function filter() {
          var q = Kit.search ? Kit.search.fold(word.trim()) : word.trim().toLowerCase(), n = 0, on = q || tag;
          rows.forEach(function (r) { var ok = (!tag || r.level === tag) && (!q || r.text.indexOf(q) >= 0); r.el.hidden = !ok; if (ok) n++; });
          D.groups.forEach(function (g) {
            var det = document.getElementById('rules-' + g.id), some = rows.some(function (r) { return r.det === det && !r.el.hidden; });
            det.hidden = !some; det.open = !!on && some;
          });
          count.textContent = T.count.replace('{n}', n).replace('{all}', rows.length);
          empty.hidden = n > 0;
        }
        function reset() {
          word = tag = ''; input.value = '';
          Kit.$$('[data-tag]', btns).forEach(function (b) { b.setAttribute('aria-pressed', String(!b.getAttribute('data-tag'))); });
          filter();
        }
        function go() {      // link tới một quy tắc
          var id = decodeURIComponent(location.hash.slice(1)), el = /^R-[A-I]\d\d$/.test(id) && document.getElementById(id);
          if (!el) return;
          if (word || tag) reset();
          el.closest('details').open = true;
          if (Kit.anchor) Kit.anchor.start(1500); else el.scrollIntoView();
        }
        input.addEventListener('input', function () { word = input.value; filter(); });
        btns.addEventListener('click', function (e) {
          var b = e.target.closest('[data-tag]');
          if (!b) return;
          tag = b.getAttribute('data-tag');
          Kit.$$('[data-tag]', btns).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
          filter();
        });
        addEventListener('hashchange', go);
        filter(); go();
      });
    }
  });
})();
