/* pages/js/finance-econ-rulebook-shared.js — khung chung cho các hình kéo thử của pages/finance-econ-rulebook.html. Lời: trường texts của khối viz trong pages/data/finance-econ-rulebook.json.
   FER_LAB(Kit, id, {ranges, inputs, picks, reads, head, notes, legend, draw(k, w)})
     ranges: [[khoá, nhãn, min, max, step, mặc định, fmt]] · inputs (ô số): [[khoá, nhãn, mặc định, step]] · picks (nút chọn một): {key, value, list: [[giá trị, nhãn]]}
     reads: [[khoá, nhãn, chuỗi dài nhất]] · head: nút ở đầu hình · notes: các khoá texts mà k.say() dùng (để giữ chiều cao).
     k: {V, h, fig, box, v (giá trị), T(khoá texts), svg(w, h, chữ thêm cho nhãn), out(khoá, chữ), say(khoá), redraw()}. texts.label: nhãn đọc màn hình.
   FER_NUM(x, d): 1,234.5, dấu trừ thật. FER_PCT(x, d): có dấu + hoặc −, x tính theo phần trăm. */
window.FER_NUM = function (x, d) {
  'use strict';
  var s = Math.abs(x).toFixed(d || 0).split('.');
  return (x < 0 && Number(x.toFixed(d || 0)) !== 0 ? '−' : '') + s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (s[1] ? '.' + s[1] : '');
};
window.FER_PCT = function (x, d) {
  'use strict';
  return (Number(x.toFixed(d || 0)) > 0 ? '+' : '') + window.FER_NUM(x, d) + '%';
};
window.FER_LAB = function (Kit, id, o) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById(id);
  if (!fig) return null;
  var stage = fig.querySelector('[data-stage]'), box = stage.appendChild(h('div')), ready = false;
  var note = o.notes ? h('p', { class: 'k-viz__body k-mb-0', 'aria-live': 'polite' }) : null, reads = o.reads ? V.ui.readouts(o.reads) : null;
  var ranges = (o.ranges || []).map(function (r) { return V.ui.range({ label: r[1], min: r[2], max: r[3], step: r[4], value: r[5], attrs: { 'data-in': r[0] } }); });
  var inputs = (o.inputs || []).map(function (r) {
    return h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, r[1]), h('input', { class: 'k-input', type: 'number', inputmode: 'decimal', min: 0, step: r[3], value: r[2], 'data-num': r[0] })]);
  });
  var picks = o.picks ? V.ui.btns(o.picks.list.map(function (p) { return { label: p[1], pressed: p[0] === o.picks.value, attrs: { 'data-pick': p[0] } }; })) : null;
  V.ui(fig, { head: o.head ? [V.ui.btns(o.head)] : [],
    ui: [picks, ranges.length ? V.ui.controls(ranges) : null, inputs.length ? h('div', { class: 'k-controls', style: '--k-control-min: 150px' }, inputs) : null, reads, note].filter(Boolean) });
  var k = {
    V: V, h: h, fig: fig, box: box, v: {},
    T: function (key) { return V.ui.text(fig, key).textContent; },
    svg: function (w, hh, more) { return V.svg(box, { w: w, h: hh, minFont: true, label: k.T('label') + (more ? ' ' + more : '') }); },
    out: function (key, s) { var e = fig.querySelector('dd[data-k="' + key + '"]'); if (e) e.textContent = s; },
    say: function (key) { V.clear(note).appendChild(V.ui.text(fig, key)); },
    redraw: function () { if (ready) { V.clear(box); o.draw(k, V.innerW(box, 256, 900)); } }
  };
  (o.ranges || []).forEach(function (r) {
    V.bind(fig.querySelector('[data-in="' + r[0] + '"]'), function (x) { k.v[r[0]] = x; k.redraw(); }, { fmt: r[6] });
  });
  (o.inputs || []).forEach(function (r) {
    var el = fig.querySelector('[data-num="' + r[0] + '"]');
    k.v[r[0]] = r[2];
    el.addEventListener('input', function () {      // ô trống hoặc không dương: giữ số cũ, đánh dấu ô sai
      var x = parseFloat(el.value), ok = isFinite(x) && (x > 0 || (x === 0 && r[4]));
      if (ok) { el.removeAttribute('aria-invalid'); k.v[r[0]] = x; k.redraw(); } else el.setAttribute('aria-invalid', 'true');
    });
  });
  if (o.picks) {
    k.v[o.picks.key] = o.picks.value;
    Kit.$$('[data-pick]', fig).forEach(function (b, i, all) {
      b.addEventListener('click', function () {
        all.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        k.v[o.picks.key] = o.picks.list[i][0];
        k.redraw();
      });
    });
  }
  if (o.legend) V.legend(stage, o.legend);
  ready = true;
  V.onResize(box, k.redraw);
  k.redraw();
  if (reads) V.hold(reads, o.reads.reduce(function (m, r) { m[r[0]] = r[2] || '00%'; return m; }, {}));
  if (note) V.hold(note, function (snap) { o.notes.forEach(function (n) { k.say(n); snap(); }); k.redraw(); });
  return k;
};
/* Thanh ngang có nhãn phía trên: rows [{name, val (chữ), parts: [[độ dài, màu, 'hatch'?]…]}]; dùng chung một thang [0, max]. Trả svg. */
window.FER_ROWS = function (k, w, rows, max, o) {
  'use strict';
  var V = k.V, step = 48, s = k.svg(w, rows.length * step + (o && o.foot ? 22 : 4), rows.map(function (r) { return r.name + ' ' + r.val; }).join('; ') + '.');
  rows.forEach(function (r, i) {
    var y = i * step, x = 0;
    V.text(s, 0, y + 15, r.name, { class: r.hot ? 'k-t-strong' : 'k-t-muted' });
    V.text(s, w, y + 15, r.val, { class: 'k-t-strong', 'text-anchor': 'end', style: r.hot ? 'fill: ' + V.textColor('c2') : null });
    V.el('rect', { class: 'k-track', x: 0, y: y + 22, width: w, height: 16, rx: 4 }, s);
    r.parts.forEach(function (p) {
      var len = Math.max(0, p[0] / max * w);
      if (len > .5) V.el('rect', { x: x, y: y + 22, width: Math.min(len, w - x), height: 16, rx: Math.min(4, len / 2), fill: p[2] ? V.tint(p[1], 30) : V.tone(s, p[1], 'x'), stroke: p[2] ? V.css(p[1]) : null }, s);
      x += len;
    });
  });
  return s;
};
