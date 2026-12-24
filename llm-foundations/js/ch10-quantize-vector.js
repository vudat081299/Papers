/* ch10-quantize-vector.js — "Lượng tử hoá một vector 8 số" (chương 10, mục #q-outlier). Nhãn x1…x8: vector có thể là weight hay
   activation; outlier (x4 = 8) mô phỏng chiều outlier trong activation như LLM.int8() mô tả.
   Absmax đối xứng: q_max = 2^(b−1) − 1; scale = max|w_nhóm| / q_max; q = clip(round(w/scale), ±q_max); ŵ = q·scale.
   round = làm tròn nửa về số chẵn (như NumPy). Nhóm: 1 × 8 hoặc 2 × 4 (mỗi nhóm một scale). Outlier: w[3] = 8.0.
   Kiểm (content): b=8 → scale 0.003937, max err 0.0019, MSE ≈ 1e−6; b=4 → 0.07143, 0.0271, 0.00035; b=2 → 0.5, 0.24, 0.0191;
   outlier b=4 → q = [0,0,0,7,0,0,0,0]; b=8 → q = [2,−8,5,127,−3,8,−1,4]. Mở đầu ở 3 bit (7 mức) để thấy rõ các số dồn về mức. Mẫu nhìn: hình
   thu nhỏ number-line — mỗi nhóm: đường mật độ của chính các số trong nhóm, trục trên có chấm x kéo ngang (V.scatter, bước 0.01; chấm trùng chỗ thì xếp chồng
   lên), dây cong xuống trục mức, ô vuông x̂ to theo số giá trị rơi vào mức ấy. Trục −0.65…0.65, thả chấm sát mép thì nới ra −1…1, ±8.64 khi có outlier. */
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
      seg('Bits per number', 'bits', [[8, '8 bit'], [4, '4 bit'], [3, '3 bit'], [2, '2 bit']], 3),
      seg('Scale groups', 'groups', [[1, '1 group of 8'], [2, '2 groups of 4']], 1)]),
    V.ui.readouts([['scale', 'Scale'], ['max', 'Max error'], ['mse', 'MSE'], ['zero', 'Rounded to 0'], ['mem', 'Memory']])]
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var W0 = [0.12, -0.5, 0.33, 0.05, -0.21, 0.48, -0.07, 0.26];
  var st = { w: W0.slice(), bits: 3, groups: 1, outlier: false };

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
  V.legend(stage, [{ label: 'original x', kind: 'dot', color: 'viz-3' }, { label: 'restored x̂ (bigger = more values)', kind: 'square' }, { label: 'rounded to 0', kind: 'dot', color: 'c3' }, { label: 'density of x', kind: 'area', color: 'viz-3' }]);
  stage.appendChild(tableBox);
  var H = 292, M = 44, W = 0, svg = null, calc = null, groups = [], SUB = '₁₂₃₄₅₆₇₈';
  function name(i) { return 'x' + SUB[i]; }
  function f4(x) { return Math.abs(x) < 5e-5 ? '0' : V.fmt(x, 4); }

  /** Dựng khung cho st.groups nhóm; gọi khi đổi số nhóm hoặc bề rộng. ax: trục số gốc, bx: trục mức. */
  function build() {
    V.clear(svgBox);
    W = V.innerW(svgBox, 250, 720);
    svg = V.svg(svgBox, { w: W, h: H, minFont: true, label: 'Number line: original values as circles, wires down to their restored values as squares on the quantization levels' });
    var gh = H / st.groups;
    groups = V.range(st.groups).map(function (gi) {
      var y0 = gi * gh;
      return { bg: V.el('g', null, svg), y0: y0, ax: y0 + gh * (st.groups === 1 ? 0.5 : 0.47), bx: y0 + gh - 30, s: null, lane: {}, D: 0 };
    });
    update();
  }
  /** Làn của từng chấm: 0 = trên trục; chấm trùng chỗ thì xếp chồng lên. Có outlier thì mọi số nhỏ dồn vào một cột, chừa thêm chỗ cho nhãn bên cạnh. */
  function lanes(G, idx, x, step) {
    var gap = G.D > 1 ? 34 : 12, used = [], max = Math.floor((G.ax - G.y0 - 24) / step);
    idx.slice().sort(function (a, b) { return calc.rows[a].w - calc.rows[b].w; }).forEach(function (i) {
      var xx = x(calc.rows[i].w), l = 0;
      while (l < max && (used[l] || []).some(function (u) { return Math.abs(u - xx) < gap; })) l++;
      (used[l] = used[l] || []).push(xx);
      G.lane[i] = l;
    });
  }
  function lost(r) { return r.q === 0 && r.w !== 0; }
  function update() {
    calc = compute();
    calc.groups.forEach(function (C, gi) { drawGroup(C, groups[gi], gi); });
    table();
    readouts();
  }
  function drawGroup(C, G, gi) {
    var dragging = G.s && G.s.el.querySelector('.is-drag'), step = 13;
    if (!dragging) G.D = C.max > 1 ? C.max * 1.08 : C.max > 0.62 ? 1 : 0.65;      // đang kéo thì trục đứng yên; thả tay mới nới
    var D = G.D, x = V.linear([-D, D], [M, W - M]), ax = G.ax, bx = G.bx, g = V.clear(G.bg), k = V.fontK(svg);
    if (!dragging) lanes(G, C.idx, x, step);
    var y = V.linear([0, 10], [ax, ax - 10 * step]), px = x(C.s) - x(0), n = 2 * C.qm + 1;
    var every = [1, 2, 4, 8, 16, 32, 64].filter(function (m) { return px * m >= 4; })[0] || 64, levels = V.range(n).map(function (i) { return i - C.qm; });
    V.text(g, 0, G.y0 + 12, (st.groups > 1 ? 'Group ' + (gi + 1) + ' · ' : '') + 's = ' + V.fmt(C.s, 6) + ' · ' + n + ' levels' + (W < 320 ? '' : ' (−' + C.qm + '…' + C.qm + ')') + (every > 1 ? ', 1 in ' + every + ' drawn' : ''), { class: 'k-t-muted' });

    /* Mật độ (kernel Gauss) của các số trong nhóm */
    var bw = D * 0.17, den = V.fn(function (v) { return V.sum(C.idx.map(function (i) { var z = (v - calc.rows[i].w) / bw; return Math.exp(-z * z / 2); })); }, [-D, D], 96);
    var top = Math.max.apply(null, den.map(function (p) { return p[1]; }));
    V.line(g, den, { x: x, y: V.linear([0, top], [ax, G.y0 + (st.groups === 1 ? 40 : 28)]), color: 'viz-3', width: 1.6, area: 0.3 });

    /* Trục trên: các số gốc, vạch đều. Trục dưới: các mức lượng tử. */
    V.numberLine(g, { x: x, y: ax, ticks: false });
    V.numberLine(g, { x: x, y: bx, ticks: false });
    V.range(17).forEach(function (i) { var v = (i - 8) / 8 * D; V.el('line', { x1: x(v), x2: x(v), y1: ax, y2: ax + (i % 4 ? 3 : 6), stroke: 'var(--viz-axis)' }, g); });
    [[-D, M - 5, 'end'], [D, W - M + 5, 'start']].forEach(function (e) { V.text(g, e[1], ax + 4, V.fmt(e[0], D > 1 ? 1 : 2), { class: 'k-t-muted k-t-mono', 'text-anchor': e[2] }); });
    V.text(g, M - 9, bx + 4, 'q', { class: 'k-t-strong', 'text-anchor': 'end' });
    var count = {}, zero = false, near = px >= 11;
    C.idx.forEach(function (i) { var r = calc.rows[i]; count[r.q] = (count[r.q] || 0) + 1; zero = zero || lost(r); });
    var qs = Object.keys(count).map(Number).sort(function (a, b) { return a - b; });
    levels.forEach(function (l) {
      if (count[l]) return;
      if (near) V.marker(g, 'ring', x(l * C.s), bx, { r: Math.min(4, px / 4), color: 'viz-axis' });
      else if (l % every === 0 || Math.abs(l) === C.qm) V.el('line', { x1: x(l * C.s), x2: x(l * C.s), y1: bx - 4, y2: bx + 4, stroke: 'var(--viz-axis)', 'stroke-opacity': 0.8 }, g);
    });

    /* Dây x → x̂ */
    C.idx.forEach(function (i) {
      var r = calc.rows[i], x0 = x(r.w), c = lost(r) ? 'c3' : 'viz-4';
      if (G.lane[i]) V.el('line', { x1: x0, x2: x0, y1: y(G.lane[i]), y2: ax, stroke: V.css(c), 'stroke-width': 1.25, 'stroke-opacity': 0.6 }, g);
      V.bez(g, x0, ax, x(r.hat), bx - 6, { vertical: true, color: c, width: lost(r) ? 2.8 : 2, flow: true });
    });

    /* Ô vuông x̂: to theo số giá trị rơi vào, không chạm ô bên cạnh. Số q: chỗ chật thì bỏ bớt, bảng dưới có đủ. */
    qs.forEach(function (l, j) {
      var free = Math.min(j ? l - qs[j - 1] : 1e9, j < qs.length - 1 ? qs[j + 1] - l : 1e9) * px;
      V.marker(g, 'square', x(l * C.s), bx, { r: Math.min(4.5 + 2.6 * count[l], 17, Math.max(4, free * 0.42)), color: l === 0 && zero ? 'c3' : 'c1' });
    });
    var taken = [];
    (near && px > 20 * k ? levels : zero ? [0].concat(qs.filter(Boolean)) : qs).forEach(function (l) {
      var t = V.text(g, x(l * C.s), bx + 17 + 9 * k, V.minus(l), { 'text-anchor': 'middle', class: 'k-t-mono' + (l === 0 && zero ? ' k-t-c' : count[l] ? '' : ' k-t-muted'), style: l === 0 && zero ? '--c: var(--c3); font-weight: 650' : null });
      var w = V.textBox(t).w / 2 + 3, c = x(l * C.s);
      if (taken.some(function (o) { return o[0] < c + w && c - w < o[1]; })) t.setAttribute('visibility', 'hidden'); else taken.push([c - w, c + w]);
    });

    var wide = D > 1, pts = C.idx.map(function (i) {
      var r = calc.rows[i], z = lost(r);
      return { id: String(i), x: r.w, y: G.lane[i], drag: st.outlier && i === 3 ? false : 'x', r: z ? 6 : 5.5, on: z && !wide, aria: 'Value ' + name(i), color: z ? 'c3' : 'viz-3' };
    });
    var a = { x: x, y: y, bounds: [[-D, D], [0, 10]] };
    if (G.s) G.s.update(pts, a);
    else G.s = V.scatter(svg, pts, Object.assign({ step: 0.01, onMove: function (id, v) { st.w[+id] = v; update(); }, onEnd: update }, a));

    /* Tên chấm: ngay trên chấm; sát nhau thì nhích lên một bậc, có vạch dẫn. Có outlier: chấm xếp cột nên tên nằm hai bên. */
    var tier = [], gl = G.lab = G.lab || V.el('g', { 'pointer-events': 'none' }, svg);
    V.clear(gl);
    C.idx.slice().sort(function (p, q) { return calc.rows[p].w - calc.rows[q].w; }).forEach(function (i) {
      var v = calc.rows[i], cx = x(v.w), cy = y(G.lane[i]), z = lost(v), side = wide && v.w < 1, l = 0, hw = 9 * k;
      while (!side && l < 3 && tier[l] > cx - hw) l++;
      if (!side) tier[l] = cx + hw;
      var up = 11 + l * 14 * k, ty = side ? cy + 4 * k : cy - up;
      var up1 = C.idx.filter(function (j) { return G.lane[j] > G.lane[i] && Math.abs(x(calc.rows[j].w) - cx) < 16 * k; })[0];      // chấm xếp ngay trên: né sang bên kia
      if (l) V.el('line', { x1: cx, x2: cx, y1: cy - 7, y2: ty + 3, class: 'k-leader' }, gl);
      var left = side ? v.w < 0 : up1 != null && calc.rows[up1].w >= v.w;
      V.text(gl, side ? cx + (left ? -10 : 10) : up1 != null ? cx + (left ? 2 : -2) : cx, ty, name(i), { 'text-anchor': !side && up1 == null ? 'middle' : left ? 'end' : 'start', class: 'k-t-strong k-t-halo' + (z ? ' k-t-c' : ''), style: z ? '--c: var(--c3)' : null });
    });
  }
  function table() {
    V.clear(tableBox);
    var sc = h('div', { class: 'k-sheet__scroll' });
    var head = h('tr', null, [h('th', null, '')].concat(calc.rows.map(function (r) { return h('th', { class: 'num' }, name(r.i)); })));
    function row(name, f, cls) {
      return h('tr', { class: cls || null }, [h('td', null, name)].concat(calc.rows.map(function (r) {
        var z = r.q === 0 && r.w !== 0;
        return h('td', { class: 'num', style: z && name !== 'x' ? 'color: ' + V.textColor('c3') + '; font-weight: 650' : null }, f(r));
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
    V.put(out('mse'), calc.mse > 0 && calc.mse < 1e-4 ? calc.mse.toExponential(1).replace(/e([+-]\d+)/, function (_, n) { return '·' + V.pow10(+n); }) : calc.mse.toFixed(5));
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
    pick('bits', 3); pick('groups', 1); build();
  });
  build();
  V.onResize(stage, build, { key: function () { return V.innerW(svgBox, 250, 720); } });
  V.hold(q('.k-readouts'), { scale: '0.071429 | 0.068571', mse: '1.0·10⁻⁶', mem: '80 bit (8×8 + 16×2 scale) vs 128 bit FP16' });      // chữ dài nhất, để đổi số nhóm thì phần dưới không nhảy
});
