/* pages/js/how-to-lie-with-statistics-shared.js — khung chung cho các hình của pages/how-to-lie-with-statistics.html.
   LIE_LAB(Kit, id, {ranges, reads, buttons, legend, notes, draw(k, w)}): dựng thanh trượt, bảng kết quả, vẽ lại theo bề rộng thật và mỗi lần kéo.
     ranges: [[khoá, nhãn, min, max, step, mặc định, fmt]] · reads: [[khoá, nhãn, chữ cố định | '', 1 khi là số đang nói tới]]; chú thích dưới mỗi số lấy ở texts của khối viz.
     k: {V, fig, box, v (giá trị thanh trượt), svg(w, h), out(khoá, chữ), sub(khoá, chữ), note(khoá trong texts)}; notes: các khoá mà note() dùng, để giữ chỗ. Lời: pages/data/how-to-lie-with-statistics.json.
   LIE_FMT(x, số chữ số thập phân): 1,234.5, dấu trừ thật. */
window.LIE_FMT = function (x, d) {
  'use strict';
  var s = Math.abs(x).toFixed(d || 0).split('.');
  return (x < 0 && Number(x.toFixed(d || 0)) !== 0 ? '−' : '') + s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (s[1] ? '.' + s[1] : '');
};
window.LIE_LAB = function (Kit, id, o) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById(id);
  if (!fig) return null;
  var stage = fig.querySelector('[data-stage]'), box = stage.appendChild(h('div')), ready = false;
  function panel(r) {
    var note = fig.querySelector('template[data-k-text="' + r[0] + '"]');
    return h('div', { class: 'k-viz__panel' }, [
      h('p', { class: 'k-label' }, r[1]),
      h('p', { class: 'k-lead k-mb-0' }, [h('b', { 'data-k': r[0], style: r[3] ? 'color: ' + V.textColor('c2') : null }, r[2] || '—')]),
      h('p', { class: 'k-control__hint k-mb-0', 'data-sub': r[0] }, note ? [V.ui.text(fig, r[0])] : '')
    ]);
  }
  var ui = {};
  if (o.reads) ui.read = [h('div', { class: 'k-viz__body' }, [h('div', { class: 'k-viz__panels', style: '--k-panel-min: 132px' }, o.reads.map(panel))])];
  if (o.ranges) {
    ui.ui = [V.ui.controls(o.ranges.map(function (r) {
      return V.ui.range({ label: r[1], min: r[2], max: r[3], step: r[4], value: r[5], attrs: { 'data-in': r[0] } });
    }))];
  }
  if (o.buttons) ui.head = [V.ui.btns(o.buttons)];
  V.ui(fig, ui);
  function put(sel, s) { var e = fig.querySelector(sel); if (e) e.textContent = s; }
  var k = {
    V: V, fig: fig, box: box, v: {},
    svg: function (w, hh) { return V.svg(box, { w: w, h: hh, minFont: true, label: V.ui.text(fig, 'label').textContent }); },
    out: function (key, s) { put('[data-k="' + key + '"]', s); },
    sub: function (key, s) { put('[data-sub="' + key + '"]', s); },
    note: function (key) { V.clear(note).appendChild(V.ui.text(fig, key)); },
    redraw: function () { if (ready) { V.clear(box); o.draw(k, V.innerW(box, 256, 900)); } }
  };
  (o.ranges || []).forEach(function (r) { V.bind(fig.querySelector('[data-in="' + r[0] + '"]'), function (x) { k.v[r[0]] = x; k.redraw(); }, { fmt: r[6] }); });
  if (o.legend) V.legend(stage, o.legend);
  var note = o.notes ? stage.appendChild(h('p', { class: 'k-control__hint k-mb-0' })) : null;
  ready = true;
  V.onResize(box, k.redraw);
  k.redraw();
  if (note) V.hold(note, function (snap) { o.notes.forEach(function (n) { k.note(n); snap(); }); k.redraw(); });
  return k;
};
