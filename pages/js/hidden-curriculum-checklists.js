/* Hai danh sách tick (tự soát, lộ trình). Chữ là các ul trong khối viz; JS thêm ô tick và nút Skip.
   Lưu ở localStorage, giữ khoá cũ: hc-audit-v1, hc-plan-v1 = {id: true | false | 'na'}. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  function load(key) { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { return {}; } }
  function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* trình duyệt chặn lưu: vẫn tick được */ } }
  function build(H, key, change) {
    var saved = load(key), items = [];
    H.fig.querySelectorAll('.k-viz__body ul').forEach(function (ul) {
      ul.style.cssText = 'list-style: none; padding: 0; display: grid; gap: var(--s2)';
      ul.querySelectorAll('li').forEach(function (li) {
        var it = { id: li.id, g: ul.id.split('-').pop(), na: saved[li.id] === 'na' }, span = Kit.h('span');
        while (li.firstChild) span.appendChild(li.firstChild);
        it.box = Kit.h('input', { type: 'checkbox' }); it.box.checked = saved[li.id] === true;
        it.btn = Kit.h('button', { type: 'button', class: 'k-btn k-btn--sm k-btn--ghost' }, 'Skip');
        var label = Kit.h('label', { class: 'k-choice', style: 'flex: 1; min-width: 0' }, [it.box, span]);
        li.style.cssText = 'display: flex; align-items: flex-start; gap: var(--s2); margin: 0';
        li.append(label, it.btn);
        it.show = function () { it.box.disabled = it.na; span.style.opacity = it.na ? '.55' : ''; it.btn.setAttribute('aria-pressed', String(it.na)); };
        it.show();
        it.box.addEventListener('change', run);
        it.btn.addEventListener('click', function () { it.na = !it.na; it.show(); run(); });
        items.push(it);
      });
    });
    function run() {
      var v = {};
      items.forEach(function (it) { v[it.id] = it.na ? 'na' : it.box.checked; });
      save(key, v); change(items);
    }
    change(items);
  }
  var A = window.HC(Kit, 'lab-au');
  if (A) {
    var V = A.V, LINK = { kt: '#tien', cn: '#s-vonnguoi', xh: '#nguoi', vh: '#vanhoa', kd: '#s-khanhiem', ql: '#quyen', gd: '#giadinh' }, K = Object.keys(LINK), R = null;
    var link = Kit.h('a', { href: '#tien' }, A.say('read'));
    V.ui(A.fig, { ui: [A.note(), Kit.h('p', { class: 'k-viz__body', style: 'margin: 0; font-size: var(--fs-sm)' }, link)] });
    var name = {};
    K.forEach(function (k) { name[k] = A.fig.querySelector('#au-g-' + k).previousElementSibling.textContent; });
    var draw = A.chart(function (W, box) {
      if (!R) return;
      var rh = 26, svg = A.svg(box, W, rh * K.length + 4), L = 132;
      K.forEach(function (k, i) {
        var y = i * rh + 4, w = W - 44 - L;
        V.text(svg, L - 8, y + 13, name[k], { 'text-anchor': 'end' });
        V.el('rect', { x: L, y: y, width: w, height: 16, rx: 4, class: 'k-track' }, svg);
        if (R[k].n && R[k].a) V.el('rect', { x: L, y: y, width: w * R[k].a / R[k].n, height: 16, rx: 4, fill: 'var(--c1)' }, svg);
        V.text(svg, W - 36, y + 13, R[k].n ? R[k].a + '/' + R[k].n : '—', { class: 'k-t-mono' });
      });
    });
    build(A, 'hc-audit-v1', function (items) {
      R = {}; K.forEach(function (k) { R[k] = { a: 0, n: 0 }; });
      items.forEach(function (it) { if (it.na) return; R[it.g].n++; if (it.box.checked) R[it.g].a++; });
      var weak = null, tot = 0, n = 0;
      K.forEach(function (k) { tot += R[k].a; n += R[k].n; if (R[k].n && (!weak || R[k].a / R[k].n < R[weak].a / R[weak].n)) weak = k; });
      A.put('note', !n ? A.say('none') : tot === n ? A.say('full') : A.say('next', { g: name[weak], a: R[weak].a, b: R[weak].n }));
      link.setAttribute('href', !n ? '#hc-start' : tot === n ? '#baihoc' : LINK[weak]);
      draw();
    });
  }
  var P = window.HC(Kit, 'lab-plan');
  if (P) {
    var bar = P.stage.appendChild(Kit.h('p', { 'aria-live': 'polite', style: 'margin: 0; font-weight: 600' }));
    build(P, 'hc-plan-v1', function (items) {
      var on = items.filter(function (it) { return !it.na; });
      bar.textContent = P.say('n', { a: on.filter(function (it) { return it.box.checked; }).length, b: on.length });
    });
  }
});
