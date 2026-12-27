/* pages/js/psychology-shared.js — khung chung cho các hình kéo thanh trượt của pages/psychology.html. Lời: pages/data/psychology.json (trường texts của khối viz).
   PSY_LAB(Kit, id, {ranges, reads, head, controls, notes, legend, draw(k, w)})
     ranges: [[khoá, nhãn, min, max, step, mặc định, fmt]] · controls: ô điều khiển khác (Node) · reads: [[khoá, nhãn, chuỗi dài nhất]] · head: nút ở đầu hình.
     notes: các khoá texts mà k.say() dùng (để giữ chiều cao).
     k: {V, h, fig, v (giá trị), T(khoá texts), svg(w, h), out(khoá, chữ), say(khoá texts), redraw()}. texts.label: nhãn đọc màn hình của hình.
   PSY_CDF(z): phân phối tích luỹ chuẩn. PSY_NORMALS(n, rand): n số chuẩn. */
window.PSY_CDF = function (z) {
  'use strict';
  var t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2), x = Math.abs(z) / Math.SQRT2;
  var e = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return 0.5 * (1 + (z < 0 ? -e : e));
};
window.PSY_NORMALS = function (n, rand) {
  'use strict';
  var out = [];
  while (out.length < n) out.push(window.Kit.viz.randn(rand));
  return out;
};
window.PSY_LAB = function (Kit, id, o) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById(id);
  if (!fig) return null;
  var stage = fig.querySelector('[data-stage]'), box = stage.appendChild(h('div')), ready = false;
  var note = o.notes ? h('p', { class: 'k-viz__body k-mb-0', 'aria-live': 'polite' }) : null;
  var ctl = (o.ranges || []).map(function (r) {
    return V.ui.range({ label: r[1], min: r[2], max: r[3], step: r[4], value: r[5], attrs: { 'data-in': r[0] } });
  }).concat(o.controls || []);
  var reads = o.reads ? V.ui.readouts(o.reads) : null;
  V.ui(fig, { head: o.head ? [V.ui.btns(o.head)] : [], ui: [ctl.length ? V.ui.controls(ctl) : null, reads, note].filter(Boolean) });
  var k = {
    V: V, h: h, fig: fig, box: box, v: {},
    T: function (key) { return V.ui.text(fig, key).textContent; },
    svg: function (w, hh) { return V.svg(box, { w: w, h: hh, minFont: true, label: k.T('label') }); },
    out: function (key, s) { var e = fig.querySelector('dd[data-k="' + key + '"]'); if (e) e.textContent = s; },
    say: function (key) { V.clear(note).appendChild(V.ui.text(fig, key)); },
    redraw: function () { if (ready) { V.clear(box); o.draw(k, V.innerW(box, 256, 900)); } }
  };
  (o.ranges || []).forEach(function (r) {
    V.bind(fig.querySelector('[data-in="' + r[0] + '"]'), function (x) { k.v[r[0]] = x; k.redraw(); }, { fmt: r[6] });
  });
  if (o.legend) V.legend(stage, o.legend);
  ready = true;
  V.onResize(box, k.redraw);
  k.redraw();
  if (reads) V.hold(reads, o.reads.reduce(function (m, r) { m[r[0]] = r[2] || '00%'; return m; }, {}));
  if (note) V.hold(note, function (snap) { o.notes.forEach(function (n) { k.say(n); snap(); }); k.redraw(); });
  return k;
};
