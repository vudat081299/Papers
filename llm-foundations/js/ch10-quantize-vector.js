/* ch10-quantize-vector.js — "Lượng tử hoá một vector 8 số" (chương 10, mục #q-outlier). Nhãn x1…x8: vector có thể là weight hay
   activation; outlier (x4 = 8) mô phỏng chiều outlier trong activation như LLM.int8() mô tả.
   Absmax đối xứng: q_max = 2^(b−1) − 1; scale = max|w_nhóm| / q_max; q = clip(round(w/scale), ±q_max); ŵ = q·scale.
   round = làm tròn nửa về số chẵn (như NumPy). Nhóm: 1 × 8 hoặc 2 × 4 (mỗi nhóm một scale). Outlier: w[3] = 8.0.
   Kiểm (content): b=8 → scale 0.003937, max err 0.0019, MSE ≈ 1e−6; b=4 → 0.07143, 0.0271, 0.00035; b=2 → 0.5, 0.24, 0.0191;
   outlier b=4 → q = [0,0,0,7,0,0,0,0]; b=8 → q = [2,−8,5,127,−3,8,−1,4]. Mỗi nhóm một V.numberLine (−1…1,
   có outlier ±8.64) và một V.scatter kéo ngang (bước 0.01); chấm kề nhau tự lên làn xa hơn (beeswarm). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-quantize-vector');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h;
  var seg = function (label, key, opts, on) {
    return ['div.k-control', ['span.k-control__label', label], ['div.k-btn-group', { role: 'group', 'aria-label': label, 'data-in': key }].concat(opts.map(function (o) {
      return ['button.k-btn.k-btn--sm', { type: 'button', 'data-v': o[0], 'aria-pressed': String(o[0] === on) }, o[1]];
    }))];
  };
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Add outlier', act: 'outlier', pressed: false }, { label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.controls([
      seg('Bits per number', 'bits', [[8, '8 bit'], [4, '4 bit'], [3, '3 bit'], [2, '2 bit']], 8),
      seg('Scale groups', 'groups', [[1, '1 group of 8'], [2, '2 groups of 4']], 1)]),
    V.ui.readouts([['scale', 'Scale'], ['max', 'Max error'], ['mse', 'MSE'], ['zero', 'Rounded to 0'], ['mem', 'Memory']])]
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var W0 = [0.12, -0.5, 0.33, 0.05, -0.21, 0.48, -0.07, 0.26];
  var st = { w: W0.slice(), bits: 8, groups: 1, outlier: false };

  function rhe(x) {
    var f = Math.floor(x), d = x - f;
    if (Math.abs(d - 0.5) < 1e-9) return f % 2 === 0 ? f : f + 1;
    return Math.round(x);
  }
  function weights() { var w = st.w.slice(); if (st.outlier) w[3] = 8; return w; }
  function compute() {
    var w = weights(), b = st.bits, qm = Math.pow(2, b - 1) - 1, size = 8 / st.groups, groups = [];
    for (var g = 0; g < st.groups; g++) {
      var idx = V.range(size).map(function (i) { return g * size + i; });
      var m = Math.max.apply(null, idx.map(function (i) { return Math.abs(w[i]); })) || 1e-9;
      var s = m / qm;
      groups.push({ idx: idx, max: m, s: s, qm: qm });
    }
    var rows = w.map(function (wi, i) {
      var G = groups[Math.floor(i / size)];
      var qi = Math.max(-G.qm, Math.min(G.qm, rhe(wi / G.s)));
      if (qi === 0) qi = 0; /* bỏ −0 */
      var hat = qi * G.s;
      return { i: i, w: wi, q: qi, hat: hat, err: Math.abs(wi - hat), g: Math.floor(i / size) };
    });
    var maxErr = Math.max.apply(null, rows.map(function (r) { return r.err; }));
    var mse = rows.reduce(function (a, r) { return a + r.err * r.err; }, 0) / rows.length;
    var zero = rows.filter(function (r) { return r.q === 0 && r.w !== 0; }).length;
    return { groups: groups, rows: rows, maxErr: maxErr, mse: mse, zero: zero, bitsTotal: b * 8 + 16 * st.groups };
  }

  /* ---- SVG: một trục số mỗi nhóm; H cố định nên đổi 1 ↔ 2 nhóm không làm nút bên dưới chạy ---- */
  var svgBox = h('div'), tableBox = h('div', { class: 'k-sheet k-mb-0', style: 'margin-top: var(--s3)' });
  stage.appendChild(svgBox);
  V.legend(stage, [{ label: 'original x', kind: 'dot' }, { label: 'restored x̂', kind: 'square' }, { label: 'rounded to 0', kind: 'dot', color: 'c2' }, { label: 'quantization levels', kind: 'line', color: 'ink-4' }]);
  stage.appendChild(tableBox);
  var H = 220, M = 34, W = 0, svg = null, calc = null, groups = [], SUB = '₁₂₃₄₅₆₇₈';
  function name(i) { return 'x' + SUB[i]; }
  function f4(x) { return Math.abs(x) < 5e-5 ? '0' : V.fmt(x, 4); }

  /** Dựng khung cho st.groups trục; gọi khi đổi số nhóm hoặc bề rộng. */
  function build() {
    V.clear(svgBox);
    W = V.innerW(svgBox, 250, 720);
    svg = V.svg(svgBox, { w: W, h: H, minFont: true, label: 'Number line: original values as circles, restored values as squares' });
    var gh = H / st.groups;
    groups = V.range(st.groups).map(function (gi) { return { bg: V.el('g', null, svg), y0: gi * gh, ax: gi * gh + 16 + (gh - 16) / 2, h: gh, s: null, lane: {} }; });
    update();
  }
  /** Làn của từng chấm: lần lượt trên / dưới trục, ra xa dần, tới khi cách mọi chấm cùng làn ≥ 34 (chỗ cho chấm và nhãn). */
  function lanes(G, idx, x) {
    var step = st.groups === 1 ? 23 : 17, max = Math.floor((G.h - 16) / 2 / step - 0.3), used = {};
    var order = [1, -1].concat([].concat.apply([], V.range(Math.max(0, max - 1)).map(function (k) { return [k + 2, -k - 2]; })));
    idx.slice().sort(function (a, b) { return calc.rows[a].w - calc.rows[b].w; }).forEach(function (i, k) {
      var xx = x(calc.rows[i].w), pick = null, turn = k % 2 ? -1 : 1;
      [34, 15, 0].some(function (gap) {
        pick = order.filter(function (l) { return (used[l] || []).every(function (u) { return Math.abs(u - xx) >= gap; }); }).sort(function (a, b) { return Math.abs(a) - Math.abs(b) || (b - a) * turn; })[0];
        return pick != null;
      });
      (used[pick] = used[pick] || []).push(xx);
      G.lane[i] = pick * step;
    });
  }
  function points(G, C) {
    return C.idx.map(function (i) {
      var r = calc.rows[i];
      return { id: String(i), x: r.w, y: G.lane[i], label: name(i), drag: st.outlier && i === 3 ? false : 'x', r: 6.5, aria: 'Value ' + name(i), color: r.q === 0 && r.w !== 0 ? 'var(--c2)' : 'var(--c1)', prefer: ['e', 'w'] };
    });
  }
  function update() {
    calc = compute();
    calc.groups.forEach(function (C, gi) {
      var G = groups[gi], D = C.max > 1 ? C.max * 1.08 : 1, x = V.linear([-D, D], [M, W - M]), ax = G.ax, y = V.linear([-100, 100], [ax + 100, ax - 100]), g = V.clear(G.bg);
      var dragging = G.s && G.s.el.querySelector('.is-drag');
      if (!dragging) lanes(G, C.idx, x);      // đang kéo thì giữ làn, chấm không nhảy dọc
      var px = x(C.s) - x(0), every = [1, 2, 4, 8, 16, 32, 64].filter(function (k) { return px * k >= 4; })[0] || 64;
      V.text(g, 0, G.y0 + 12, (st.groups > 1 ? 'Group ' + (gi + 1) + ' · ' : '') + 's = ' + V.fmt(C.s, 6) + ' · ' + (2 * C.qm + 1) + ' levels' + (W < 320 ? '' : ' (−' + C.qm + '…' + C.qm + ')') + (every > 1 ? ', 1 in ' + every + ' drawn' : ''), { class: 'k-t-muted' });
      V.numberLine(g, { x: x, y: ax, ticks: false, minor: V.range(2 * C.qm + 1).map(function (k) { return k - C.qm; }).filter(function (k) { return k % every === 0 || Math.abs(k) === C.qm; }).map(function (k) { return k * C.s; }) });
      V.el('line', { x1: x(0), x2: x(0), y1: ax - 9, y2: ax + 9, stroke: 'var(--ink-3)', 'stroke-width': 1.5 }, g);
      V.text(g, M - 5, ax + 4, V.fmt(-D, D > 1 ? 1 : 0), { class: 'k-t-muted k-t-mono', 'text-anchor': 'end' });
      V.text(g, W - M + 5, ax + 4, V.fmt(D, D > 1 ? 1 : 0), { class: 'k-t-muted k-t-mono' });
      var pts = points(G, C), segs = [[M, ax, W - M, ax, 12]];
      pts.forEach(function (p) {
        var hx = x(calc.rows[+p.id].hat), s = [x(p.x), y(p.y), hx, ax, 1.5];
        segs.push(s);
        V.el('line', { x1: s[0], y1: s[1], x2: s[2], y2: s[3], stroke: p.color, 'stroke-width': 1.5, 'stroke-opacity': 0.7 }, g);
      });
      pts.forEach(function (p) { V.marker(g, 'square', x(calc.rows[+p.id].hat), ax, { r: 5, color: p.color }); });
      var a = { x: x, y: y, segs: segs, box: { x0: 0, x1: W, y0: G.y0 + 16, y1: G.y0 + G.h }, bounds: [[-1, 1], [-100, 100]] };
      if (G.s) G.s.update(pts, a);
      else G.s = V.scatter(svg, pts, Object.assign({ step: 0.01, onMove: function (id, v) { st.w[+id] = v; update(); }, onEnd: update }, a));
    });
    table();
    readouts();
  }
  function table() {
    V.clear(tableBox);
    var sc = h('div', { class: 'k-sheet__scroll' });
    var head = h('tr', null, [h('th', null, '')].concat(calc.rows.map(function (r) { return h('th', { class: 'num' }, name(r.i)); })));
    function row(name, f, cls) {
      return h('tr', { class: cls || null }, [h('td', null, name)].concat(calc.rows.map(function (r) {
        var z = r.q === 0 && r.w !== 0;
        return h('td', { class: 'num', style: z && name !== 'x' ? 'color: var(--c2)' : null }, f(r));
      })));
    }
    var t = h('table', { class: 'k-table k-table--compact k-table--nowrap' }, [
      h('thead', null, head),
      h('tbody', null, [
        row('x', function (r) { return V.fmt(r.w, 3); }),
        row('q', function (r) { return V.minus(r.q); }),
        row('x̂', function (r) { return f4(r.hat); }),
        row('|x − x̂|', function (r) { return f4(r.err); })
      ])
    ]);
    sc.appendChild(t); tableBox.appendChild(sc);
  }
  function readouts() {
    out('scale').textContent = calc.groups.map(function (G) { return V.fmt(G.s, 6); }).join(' | ');
    out('max').textContent = calc.maxErr.toFixed(4);
    out('mse').textContent = calc.mse > 0 && calc.mse < 1e-4 ? calc.mse.toExponential(1).replace(/e([+-]\d+)/, function (_, n) { return '·' + V.pow10(+n); }) : calc.mse.toFixed(5);
    out('zero').textContent = calc.zero + ' / 8';
    out('mem').textContent = calc.bitsTotal + ' bit (' + st.bits + '×8 + 16×' + st.groups + ' scale) vs 128 bit FP16';
  }

  var outBtn = q('[data-act=outlier]');
  function pick(key, v) { st[key] = v; Kit.$$('[data-in=' + key + '] > button', fig).forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-v') === v)); }); }
  Kit.$$('[data-in] > button', fig).forEach(function (b) {
    var key = b.parentNode.getAttribute('data-in');
    b.addEventListener('click', function () { pick(key, +b.getAttribute('data-v')); if (key === 'groups') build(); else update(); });
  });
  outBtn.addEventListener('click', function () { st.outlier = !st.outlier; outBtn.setAttribute('aria-pressed', String(st.outlier)); update(); });
  q('[data-act=reset]').addEventListener('click', function () {
    st.w = W0.slice(); st.outlier = false; outBtn.setAttribute('aria-pressed', 'false');
    pick('bits', 8); pick('groups', 1); build();
  });
  build();
  V.onResize(stage, build, { key: function () { return V.innerW(svgBox, 250, 720); } });
  V.hold(q('.k-readouts'), { scale: '0.071429 | 0.068571', mse: '1.0·10⁻⁶', mem: '80 bit (8×8 + 16×2 scale) vs 128 bit FP16' });      // chữ dài nhất, để đổi số nhóm thì phần dưới không nhảy
});
