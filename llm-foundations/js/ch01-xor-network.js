/* ch01-xor-network.js — "XOR: một đường thẳng không đủ" (chương 01, mục #why-layers / #why-nonlinear).
   Mặt phẳng [−0.5, 1.5]², 4 điểm XOR. Mode A: 1 neuron, output = (w1·x1 + w2·x2 + b > 0); Mode B: y = ReLU(s) − 2·ReLU(s − 1), s = x1 + x2;
   Mode C: bỏ ReLU → y = −s + 2. Theo hình mini regions: nền hai phía ngọc / chàm (V.field, càng xa ranh giới càng đậm), ranh giới nét đậm, XOR = 0 vuông ngọc, XOR = 1
   tròn chàm, hai đoạn đứt nối hai điểm cùng loại (cắt nhau: không đường thẳng nào tách được), điểm sai có vòng đứt và chữ "✗ wrong".
   Thanh trượt chỉ có tác dụng ở mode A: mode khác thì tắt và mờ chứ không ẩn, để hình không đổi chiều cao.
   Điểm đúng khi (output > 0.5) == (XOR == 1). Kiểm: A ≤ 3/4 (mặc định OR: 3/4), B 4/4, C 3/4 (sai ở (0,0), y = 2). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-xor-network');
  if (!fig) return;
  var V = Kit.viz, MODES = ['A', 'B', 'C'];
  var SHORT = { A: 'A · 1 neuron', B: 'B · With ReLU', C: 'C · No ReLU' };
  var NAME = { A: 'A · 1 neuron (one line)', B: 'B · 2 hidden + ReLU', C: 'C · 2 hidden, no activation' };
  function slider(label, v, attrs) { return V.ui.range({ label: label, min: -2, max: 2, step: 0.1, value: v, attrs: attrs }); }
  V.ui(fig, {
    head: [['div.k-btns',
      ['div.k-btn-group', { role: 'group', 'aria-label': 'Network' }].concat(MODES.map(function (m) {
        return ['button.k-btn.k-btn--sm', { type: 'button', 'data-mode': m, 'aria-pressed': String(m === 'A') }, SHORT[m]];
      })),
      ['button.k-btn.k-btn--sm.k-btn--ghost', { type: 'button', 'data-act': 'reset' }, 'Reset']]],
    ui: [
      ['div.k-viz__dock', ['div.k-controls.k-controls--3',
        slider('w₁', 1, { 'data-xw': 0 }), slider('w₂', 1, { 'data-xw': 1 }), slider('b', -0.5, { 'data-xb': '' })]],
      V.ui.readouts([['mode', 'Mode'], ['score', 'Correct'], ['rule', 'Rule']])
    ]
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var PTS = [[0, 0, 0], [1, 0, 1], [0, 1, 1], [1, 1, 0]];
  var A0 = [1, 1, -0.5];
  var st = { mode: 'A', w1: A0[0], w2: A0[1], b: A0[2] };
  var relu = function (v) { return Math.max(0, v); };

  function model(x1, x2) {
    var s = x1 + x2;
    if (st.mode === 'A') { var z = st.w1 * x1 + st.w2 * x2 + st.b; return { z: z, y: z > 0 ? 1 : 0 }; }
    if (st.mode === 'B') { var h1 = relu(s), h2 = relu(s - 1); return { h1: h1, h2: h2, y: h1 - 2 * h2 }; }
    return { h1: s, h2: s - 1, y: s - 2 * (s - 1) };
  }

  var boxP = Kit.h('div'), boxT = Kit.h('div'), notes = Kit.h('div', { style: 'display: grid; margin-top: var(--s2); color: var(--ink-3); font-size: var(--fs-sm)' });
  var pP = Kit.h('div', { class: 'k-viz__panel' }, [Kit.h('p', { class: 'k-label' }, 'Input plane'), boxP]);
  var pT = Kit.h('div', { class: 'k-viz__panel' }, [Kit.h('p', { class: 'k-label' }, 'The 4 points'), boxT, notes]);
  stage.appendChild(Kit.h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' }, [pP, pT]));
  V.legend(pP, [{ label: 'XOR 0', kind: 'square', color: 'c1' }, { label: 'XOR 1', kind: 'dot', color: 'c3' }, { label: 'boundary', kind: 'line', color: 'viz-ink' }, { label: 'same class', kind: 'dash', color: 'viz-axis' }]);
  /* Các lời ghi / dòng luật nằm chồng một ô lưới, chỉ hiện lời của mode đang xem: chiều cao luôn là của lời dài nhất. */
  function show(node, on) { node.style.visibility = on ? '' : 'hidden'; if (on) node.removeAttribute('aria-hidden'); else node.setAttribute('aria-hidden', 'true'); }
  var NOTE = {}, NM = {}, RULE = {};
  ['mode', 'rule'].forEach(function (k) { V.clear(out(k)).style.display = 'grid'; });
  MODES.forEach(function (m) {
    var cell = { style: 'grid-area: 1 / 1' };
    notes.appendChild(NOTE[m] = Kit.h('div', cell, V.ui.text(fig, 'note-' + m)));   // chữ: data/01-neural-network.json, viz-xor-network.texts
    out('mode').appendChild(NM[m] = Kit.h('span', cell, NAME[m]));
    out('rule').appendChild(RULE[m] = Kit.h('span', cell, { A: '', B: 'ReLU(x₁+x₂) − 2·ReLU(x₁+x₂−1) > 0.5', C: '−(x₁+x₂) + 2 > 0.5' }[m]));
  });

  function f1(v) { return V.minus(v.toFixed(1)); }
  function sgn(v) { return (v < 0 ? '− ' : '+ ') + Math.abs(v).toFixed(1); }
  function n0(v) { return V.minus(+v.toFixed(2)); }

  function drawPlane(rows) {
    V.clear(boxP);
    /* Vùng vẽ luôn vuông: cao = rộng − 10 (lề trái + phải = 56, trên + dưới = 46). */
    var W = V.innerW(boxP, 260, 360), svg = V.svg(boxP, { w: W, h: W - 10, minFont: true, label: 'Input plane with the four XOR points, shaded by the network output' });
    svg.style.maxWidth = W + 'px';
    var fr = V.frame(svg, { m: { l: 46, b: 36, t: 10, r: 10 } });
    var x = V.linear([-0.5, 1.5], [fr.x0, fr.x1]), y = V.linear([-0.5, 1.5], [fr.y0, fr.y1]), at = { x: x, y: y, frame: fr }, ticks = [-0.5, 0, 0.5, 1, 1.5];
    V.axes(svg, { x: x, y: y, frame: fr, xLabel: 'x₁', yLabel: 'x₂', xTicks: ticks, yTicks: ticks, grid: false, yLine: false }).querySelectorAll('.k-axis line').forEach(function (l) { l.remove(); });
    V.card(svg, fr.x0, fr.y1, fr.w, fr.h, { r: 8 });
    /* Mode A: output chỉ là 0 / 1 nên độ đậm lấy theo z, để nền vẫn nói được "cách ranh giới bao xa". */
    V.field(svg, function (x1, x2) { var m = model(x1, x2); return st.mode === 'A' ? 1 / (1 + Math.exp(-2.6 * m.z)) : m.y; }, Object.assign({ color: 'viz-alt', color0: 'viz-3', max: 0.46 }, at)).el.style.clipPath = 'inset(0 round 8px)';
    var segs = [];
    [[1, 'c3'], [0, 'c1']].forEach(function (c) {
      var p = PTS.filter(function (q) { return q[2] === c[0]; }), s = [x(p[0][0]), y(p[0][1]), x(p[1][0]), y(p[1][1])];
      V.el('path', { class: 'k-hop k-dash-flow', d: 'M' + s[0] + ',' + s[1] + 'L' + s[2] + ',' + s[3], style: '--c: var(--' + c[1] + ')' }, svg);
      segs.push(s.concat(1.5));
    });
    var lines = st.mode === 'A' ? [[st.w1, st.w2, st.b]] : st.mode === 'B' ? [[1, 1, -0.5], [1, 1, -1.5]] : [[1, 1, -1.5]];
    lines.forEach(function (L) {
      var l = V.boundary(svg, L, Object.assign({ width: 2.25 }, at));
      if (l) segs.push(['x1', 'y1', 'x2', 'y2'].map(function (a) { return +l.getAttribute(a); }).concat(2.25));
    });
    rows.forEach(function (r) {
      if (!r.ok) V.el('circle', { class: 'k-dash-flow', cx: x(r.p[0]), cy: y(r.p[1]), r: 14, fill: 'none', stroke: 'var(--' + (r.p[2] ? 'c3' : 'c1') + ')', 'stroke-width': 1.75, 'stroke-dasharray': '4 3' }, svg);
    });
    V.scatter(svg, rows.map(function (r, i) {
      return { id: i, x: r.p[0], y: r.p[1], r: 8, mark: r.p[2] ? 'dot' : 'square', color: r.p[2] ? 'c3' : 'c1', label: r.ok ? '' : '✗ wrong', prefer: ['n', 's', 'e', 'w'] };
    }), Object.assign({ segs: segs, boxes: rows.filter(function (r) { return !r.ok; }).map(function (r) { return { x: x(r.p[0]), y: y(r.p[1]), r: 15 }; }) }, at));
  }

  function paint() {
    var rows = PTS.map(function (p) { var m = model(p[0], p[1]); return { p: p, m: m, ok: (m.y > 0.5) === (p[2] === 1) }; });
    var correct = rows.filter(function (r) { return r.ok; }).length;
    drawPlane(rows);
    var num = function (tag) { return function (t, i) { return Kit.h(tag, { class: i ? 'num' : null }, t); }; };
    var head = ['x₁,x₂', 'XOR'].concat(st.mode === 'A' ? ['z', 'output'] : ['h₁', 'h₂', 'y'], 'OK');
    V.clear(boxT).appendChild(Kit.h('div', { class: 'k-sheet k-mt-0' }, Kit.h('div', { class: 'k-sheet__scroll' }, Kit.h('table', { class: 'k-table k-table--compact' }, [
      Kit.h('thead', null, Kit.h('tr', null, head.map(num('th')))),
      Kit.h('tbody', null, rows.map(function (r) {
        var cells = [r.p[0] + ',' + r.p[1], String(r.p[2])].concat(st.mode === 'A' ? [n0(r.m.z), String(r.m.y)] : [n0(r.m.h1), n0(r.m.h2), n0(r.m.y)], r.ok ? '✓' : '✗');
        return Kit.h('tr', { class: r.ok ? null : 'is-bad' }, cells.map(num('td')));
      }))
    ]))));
    RULE.A.textContent = f1(st.w1) + '·x₁ ' + sgn(st.w2) + '·x₂ ' + sgn(st.b) + ' > 0';
    MODES.forEach(function (m) { [NOTE, NM, RULE].forEach(function (o) { show(o[m], m === st.mode); }); });
    out('score').textContent = correct + ' / 4 ' + (correct === 4 ? '✓' : '✗');
  }

  var ctl = q('.k-viz__dock'), ready = false;
  function setMode(m) {
    st.mode = m;
    Kit.$$('[data-mode]', fig).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === m)); });
    Kit.$$('input', ctl).forEach(function (i) { i.disabled = m !== 'A'; });
    ctl.firstChild.classList.toggle('is-dim', m !== 'A');
    paint();
  }
  Kit.$$('[data-mode]', fig).forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); }); });
  function upd() { if (ready) paint(); }
  var s1 = V.bind(q('[data-xw="0"]'), function (v) { st.w1 = Math.round(v * 10) / 10; upd(); }, { fmt: f1 });
  var s2 = V.bind(q('[data-xw="1"]'), function (v) { st.w2 = Math.round(v * 10) / 10; upd(); }, { fmt: f1 });
  var sb = V.bind(q('[data-xb]'), function (v) { st.b = Math.round(v * 10) / 10; upd(); }, { fmt: f1 });
  q('[data-act=reset]').addEventListener('click', function () { s1.set(A0[0]); s2.set(A0[1]); sb.set(A0[2]); setMode('A'); });
  ready = true;
  setMode('A');
  V.onResize(boxP, paint, { measure: function () { return V.innerW(boxP, 260, 360); } });
});
