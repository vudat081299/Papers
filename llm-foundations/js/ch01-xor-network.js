/* ch01-xor-network.js — "XOR: một đường thẳng không đủ" (chương 01, mục #why-layers / #why-nonlinear).
   Mặt phẳng [−0.5, 1.5]², 4 điểm XOR. Mode A: 1 neuron, output = (w1·x1 + w2·x2 + b > 0); Mode B: y = ReLU(s) − 2·ReLU(s − 1), s = x1 + x2;
   Mode C: bỏ ReLU → y = −s + 2. Nền: lưới 100×100 tô theo output (cắt về [0, 1]), vẽ qua canvas ẩn rồi gắn vào SVG bằng <image>.
   Điểm đúng khi (output > 0.5) == (XOR == 1). Kiểm: A ≤ 3/4 (mặc định OR: 3/4), B 4/4, C 3/4 (sai ở (0,0), y = 2). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-xor-network');
  if (!fig) return;
  Kit.viz.ui(fig, { "head": [ ["div.k-btns", ["button.k-btn.k-btn--sm", { "type": "button", "data-mode": "A", "aria-pressed": "true" }, "A · 1 neuron"], ["button.k-btn.k-btn--sm", { "type": "button", "data-mode": "B", "aria-pressed": "false" }, "B · 2 hidden + ReLU"], ["button.k-btn.k-btn--sm", { "type": "button", "data-mode": "C", "aria-pressed": "false" }, "C · 2 hidden, no activation"], ["button.k-btn.k-btn--sm.k-btn--ghost", { "type": "button", "data-act": "reset" }, "Reset"] ] ], "ui": [ ["div.k-controls", { "data-mode-a": "", "style": "grid-template-columns: repeat(3, minmax(0, 1fr))" }, ["label.k-control", ["span.k-control__label", "w₁ ", ["output"] ], ["input.k-range", { "type": "range", "min": "-2", "max": "2", "step": "0.1", "value": "1", "data-xw": "0" } ] ], ["label.k-control", ["span.k-control__label", "w₂ ", ["output"] ], ["input.k-range", { "type": "range", "min": "-2", "max": "2", "step": "0.1", "value": "1", "data-xw": "1" } ] ], ["label.k-control", ["span.k-control__label", "Bias b ", ["output"] ], ["input.k-range", { "type": "range", "min": "-2", "max": "2", "step": "0.1", "value": "-0.5", "data-xb": "" } ] ] ], ["dl.k-readouts", ["div", ["dt", "Mode"], ["dd", { "data-k": "mode" }, "—"] ], ["div", ["dt", "Correct"], ["dd", { "data-k": "score" }, "—"] ], ["div", ["dt", "Output rule"], ["dd", { "data-k": "rule" }, "—"] ] ] ] });
  var V = Kit.viz;
  /* Chấm tròn. Không dùng V.dot: numeric.js (V.dot = tích vô hướng) nạp sau plot-line.js và ghi đè. */
  function pt(p, cx, cy, o) { return V.el('circle', { cx: cx, cy: cy, r: o.r || 5, fill: o.color, stroke: V.colors().surface, 'stroke-width': 2 }, p); }
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var PTS = [[0, 0, 0], [1, 0, 1], [0, 1, 1], [1, 1, 0]];
  var A0 = [1, 1, -0.5];
  var st = { mode: 'A', w1: A0[0], w2: A0[1], b: A0[2] };
  var relu = function (v) { return Math.max(0, v); };
  var NAME = { A: 'A · 1 neuron (one line)', B: 'B · 2 hidden + ReLU', C: 'C · 2 hidden, no activation' };

  function model(x1, x2) {
    var s = x1 + x2;
    if (st.mode === 'A') { var z = st.w1 * x1 + st.w2 * x2 + st.b; return { z: z, y: z > 0 ? 1 : 0 }; }
    if (st.mode === 'B') { var h1 = relu(s), h2 = relu(s - 1); return { h1: h1, h2: h2, y: h1 - 2 * h2 }; }
    return { h1: s, h2: s - 1, y: s - 2 * (s - 1) };
  }

  var panels = Kit.h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' });
  var pP = Kit.h('div', { class: 'k-viz__panel' }, Kit.h('p', { class: 'k-label' }, 'Input plane (x₁, x₂)'));
  var pT = Kit.h('div', { class: 'k-viz__panel' }, Kit.h('p', { class: 'k-label' }, 'The 4 points'));
  panels.appendChild(pP); panels.appendChild(pT);
  stage.appendChild(panels);
  var boxP = Kit.h('div', { style: 'max-width: 360px' }), boxT = Kit.h('div');
  pP.appendChild(boxP); pT.appendChild(boxT);
  var legend = Kit.h('ul', { class: 'k-legend', style: 'margin-top: var(--s2)' }, [
    Kit.h('li', null, [Kit.h('span', { class: 'k-swatch k-swatch--dot', style: '--c: var(--c2)' }), 'XOR = 1']),
    Kit.h('li', null, [Kit.h('span', { class: 'k-swatch k-swatch--dot', style: '--c: var(--ink-4)' }), 'XOR = 0']),
    Kit.h('li', null, [Kit.h('span', { class: 'k-swatch k-swatch--line', style: '--c: var(--ink-2)' }), 'output = 0.5'])
  ]);
  pP.appendChild(legend);
  var canvas = document.createElement('canvas');
  canvas.width = 100; canvas.height = 100;
  var ctx = canvas.getContext('2d');

  function background() {
    var c = V.colors(), hot = V.rgb(c.c2), base = V.rgb(c.surface);
    var img = ctx.createImageData(100, 100);
    for (var j = 0; j < 100; j++) {
      for (var i = 0; i < 100; i++) {
        var x1 = -0.5 + 2 * (i + 0.5) / 100, x2 = 1.5 - 2 * (j + 0.5) / 100;
        var t = Kit.clamp(model(x1, x2).y, 0, 1) * 0.55, k = (j * 100 + i) * 4;
        img.data[k] = base[0] + (hot[0] - base[0]) * t;
        img.data[k + 1] = base[1] + (hot[1] - base[1]) * t;
        img.data[k + 2] = base[2] + (hot[2] - base[2]) * t;
        img.data[k + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL();
  }

  /* Đoạn của đường a·x1 + b·x2 + c = 0 nằm trong hình vuông [lo, hi]². */
  function clipLine(a, b, cc, lo, hi) {
    var P = [];
    if (Math.abs(b) > 1e-9) [lo, hi].forEach(function (x1) { var x2 = -(a * x1 + cc) / b; if (x2 >= lo - 1e-9 && x2 <= hi + 1e-9) P.push([x1, x2]); });
    if (Math.abs(a) > 1e-9) [lo, hi].forEach(function (x2) { var x1 = -(b * x2 + cc) / a; if (x1 >= lo - 1e-9 && x1 <= hi + 1e-9) P.push([x1, x2]); });
    /* Đường đi qua góc cho điểm trùng nhau: lấy cặp xa nhau nhất. */
    var best = null, far = 1e-9;
    P.forEach(function (p, i) { P.slice(i + 1).forEach(function (r) { var d = Math.hypot(p[0] - r[0], p[1] - r[1]); if (d > far) { far = d; best = [p, r]; } }); });
    return best;
  }

  function f1(v) { return (v < 0 ? '−' : '') + Math.abs(v).toFixed(1); }
  function sgn(v, first) { var a = Math.abs(v).toFixed(1); return first ? (v < 0 ? '−' : '') + a : (v < 0 ? '− ' : '+ ') + a; }
  function n0(v) { return (v < 0 ? '−' : '') + Math.abs(+v.toFixed(2)); }

  function paint() {
    var c = V.colors();
    V.clear(boxP);
    var svg = V.svg(boxP, { w: 320, h: 320, minFont: true, label: 'Input plane with the four XOR points, shaded by the network output' });
    var fr = V.frame(svg, { m: { l: 46, b: 36, t: 10, r: 10 } });
    var x = V.linear([-0.5, 1.5], [fr.x0, fr.x1]), y = V.linear([-0.5, 1.5], [fr.y0, fr.y1]);
    V.el('image', { href: background(), x: fr.x0, y: fr.y1, width: fr.w, height: fr.h, preserveAspectRatio: 'none' }, svg);
    V.axes(svg, { x: x, y: y, frame: fr, xLabel: 'x₁', yLabel: 'x₂', xTicks: [-0.5, 0, 0.5, 1, 1.5], yTicks: [-0.5, 0, 0.5, 1, 1.5], grid: false });
    var lines = st.mode === 'A' ? [[st.w1, st.w2, st.b]] : st.mode === 'B' ? [[1, 1, -0.5], [1, 1, -1.5]] : [[1, 1, -1.5]];
    lines.forEach(function (L) {
      var seg = clipLine(L[0], L[1], L[2], -0.5, 1.5);
      if (seg) V.el('line', { x1: x(seg[0][0]), y1: y(seg[0][1]), x2: x(seg[1][0]), y2: y(seg[1][1]), stroke: c.ink2, 'stroke-width': 2, 'stroke-dasharray': '6 4' }, svg);
    });
    var correct = 0, rows = [];
    PTS.forEach(function (p) {
      var m = model(p[0], p[1]), ok = (m.y > 0.5) === (p[2] === 1);
      if (ok) correct++;
      if (!ok) V.el('circle', { cx: x(p[0]), cy: y(p[1]), r: 13, fill: 'none', stroke: c.danger, 'stroke-width': 2.5 }, svg);
      pt(svg, x(p[0]), y(p[1]), { r: 8, color: p[2] ? c.c2 : c.ink4 });
      rows.push({ p: p, m: m, ok: ok });
    });
    // bảng
    V.clear(boxT);
    var head = st.mode === 'A' ? ['x₁,x₂', 'XOR', 'z', 'output', ''] : ['x₁,x₂', 'XOR', st.mode === 'B' ? 'h₁' : 'h₁ (no ReLU)', st.mode === 'B' ? 'h₂' : 'h₂ (no ReLU)', 'y', ''];
    var thead = Kit.h('thead', null, Kit.h('tr', null, head.map(function (t, i) { return Kit.h('th', { class: i ? 'num' : null }, t); })));
    var tbody = Kit.h('tbody', null, rows.map(function (r) {
      var cells = [r.p[0] + ',' + r.p[1], String(r.p[2])];
      if (st.mode === 'A') cells.push(n0(r.m.z), String(r.m.y));
      else cells.push(n0(r.m.h1), n0(r.m.h2), n0(r.m.y));
      cells.push(r.ok ? '✓' : '✗');
      return Kit.h('tr', { class: r.ok ? null : 'is-hl' }, cells.map(function (t, i) { return Kit.h('td', { class: i ? 'num' : null }, t); }));
    }));
    boxT.appendChild(Kit.h('div', { class: 'k-sheet' }, Kit.h('div', { class: 'k-sheet__scroll' }, Kit.h('table', { class: 'k-table k-table--compact' }, [thead, tbody]))));
    var note = V.ui.text(fig, 'note-' + st.mode);   // chữ: data/01-neural-network.json, viz-xor-network.texts
    boxT.appendChild(Kit.h('p', { class: 'k-muted', style: 'margin: var(--s2) 0 0; font-size: 13px' }, note));

    out('mode').textContent = NAME[st.mode];
    out('score').textContent = correct + ' / 4' + (correct === 4 ? ' ✓' : '');
    out('rule').textContent = st.mode === 'A' ? sgn(st.w1, true) + '·x₁ ' + sgn(st.w2) + '·x₂ ' + sgn(st.b) + ' > 0'
      : st.mode === 'B' ? 'ReLU(x₁+x₂) − 2·ReLU(x₁+x₂−1) > 0.5' : '−(x₁+x₂) + 2 > 0.5';
  }

  var ctlA = q('[data-mode-a]');
  function setMode(m) {
    st.mode = m;
    Kit.$$('[data-mode]', fig).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === m)); });
    ctlA.hidden = m !== 'A';
    paint();
  }
  Kit.$$('[data-mode]', fig).forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); }); });
  var ready = false;
  function upd() { if (ready) paint(); }
  var s1 = V.bind(q('[data-xw="0"]'), function (v) { st.w1 = Math.round(v * 10) / 10; upd(); }, { fmt: f1 });
  var s2 = V.bind(q('[data-xw="1"]'), function (v) { st.w2 = Math.round(v * 10) / 10; upd(); }, { fmt: f1 });
  var sb = V.bind(q('[data-xb]'), function (v) { st.b = Math.round(v * 10) / 10; upd(); }, { fmt: f1 });
  q('[data-act=reset]').addEventListener('click', function () { s1.set(A0[0]); s2.set(A0[1]); sb.set(A0[2]); setMode('A'); });
  ready = true;
  V.onTheme(paint);
  setMode('A');
});
