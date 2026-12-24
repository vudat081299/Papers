/* demo/viz-gallery.js — mẫu sống của từng loại hình trong Kit.viz, cho kit.html.
   Mỗi mẫu là một hàm trong bảng D, chạy trên khung HTML figure.k-viz[data-viz-demo="tên"] có sẵn tiêu đề, điều khiển, readout, chú thích.
   Thêm mẫu: một hàm D['tên'] = function (d) {…} + một khung. d: {fig, stage, q(sel), out(key, text), bind(key, fn, fmt), act(key, fn), redraw(fn)}.
   Mọi số tính từ công thức ghi ngay tại chỗ; chỉ dữ liệu ví dụ (điểm, từ, điểm chấm) là chọn tay. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V, h = Kit.h, D = {};
  function relu(z) { return Math.max(0, z); }
  function sig(z) { return 1 / (1 + Math.exp(-z)); }
  function f2(v) { return V.fmt(v, 2); }
  function press(list, on) { list.forEach(function (b) { b.setAttribute('aria-pressed', String(b === on)); }); }

  /* 1. Mạng neuron 2–2–1 giải XOR: h₁ = ReLU(x₁ + x₂), h₂ = ReLU(x₁ + x₂ − 1), ŷ = h₁ + v·h₂ */
  D['neural-net'] = function (d) {
    var x = [1, 0], v = -2, g;
    function calc() { var s = x[0] + x[1], a = [relu(s), relu(s - 1)]; return { h: a, y: a[0] + v * a[1] }; }
    function sync() {
      var r = calc(), n = {}, e = {};
      [0, 1].forEach(function (i) {
        n['x' + i] = { text: String(x[i]), on: !!x[i], pressed: !!x[i], aria: 'Input x' + (i + 1) + ' = ' + x[i] + ', press to flip' };
        n['h' + i] = { text: V.fmt(r.h[i]), dim: !r.h[i] };
        e['x' + i + '-h0'] = e['x' + i + '-h1'] = { dim: !x[i] };
        e['h' + i + '-y'] = { dim: !r.h[i], weight: i ? v : 1 };
      });
      n.y = { text: f2(r.y) };
      g.update({ nodes: n, edges: e });
      d.out('y', f2(r.y)); d.out('t', String(x[0] ^ x[1])); d.out('h', V.fmt(r.h[0]) + ', ' + V.fmt(r.h[1]));
    }
    d.redraw(function (W) {
      var svg = V.svg(d.stage, { w: W, h: 250, minFont: true, label: 'Neural network with two inputs, two hidden neurons and one output' });
      var X = [38, W / 2, W - 42], flip = function (id) { x[+id[1]] = 1 - x[+id[1]]; sync(); };
      g = V.graph(svg, [{ id: 'x0', x: X[0], y: 65, sub: 'x₁', r: 26, io: true, color: 'var(--c3)', onClick: flip }, { id: 'x1', x: X[0], y: 185, sub: 'x₂', r: 26, io: true, color: 'var(--c3)', onClick: flip },
        { id: 'h0', x: X[1], y: 65, sub: 'h₁', r: 28 }, { id: 'h1', x: X[1], y: 185, sub: 'h₂', r: 28 }, { id: 'y', x: X[2], y: 125, sub: 'ŷ', r: 32, on: true, color: 'var(--c4)' }],
      [{ from: 'x0', to: 'h0', weight: 1 }, { from: 'x0', to: 'h1', weight: 1 }, { from: 'x1', to: 'h0', weight: 1 }, { from: 'x1', to: 'h1', weight: 1 }, { from: 'h0', to: 'y', weight: 1 }, { from: 'h1', to: 'y', weight: v }]);
      sync();
    });
    d.bind('v', function (k) { v = k; if (g) sync(); }, f2);
  };

  /* 2. Computational graph: u = w·x, ŷ = u + b, L = (ŷ − t)²; backward theo chain rule */
  D['comp-graph'] = function (d) {
    var x = 2, b = 1, t = 4, w = 1, step = 0, g;
    function sync() {
      var u = w * x, y = u + b, L = (y - t) * (y - t), dy = 2 * (y - t), F = V.fmt, s = step;
      var bw = function (k, v) { return s >= k ? '∂L/∂' + v[0] + ' = ' + F(v[1]) : null; };
      g.update({
        nodes: { w: { text: F(w), on: s === 6 }, m: { on: s === 1 || s === 6 }, p: { on: s === 2 || s === 5 }, l: { on: s === 3 || s === 4, sub: s >= 3 ? 'L = ' + F(L) : 'L' } },
        edges: { 'x-m': { text2: bw(6, ['x', dy * w]), on: s === 6 }, 'w-m': { text2: bw(6, ['w', dy * x]), on: s === 6 }, 'm-p': { text: s >= 1 ? 'u = ' + F(u) : null, text2: bw(5, ['u', dy]), on: s === 1 || s === 5 },
          'b-p': { text2: bw(5, ['b', dy]), on: s === 5 }, 'p-l': { text: s >= 2 ? 'ŷ = ' + F(y) : null, text2: bw(4, ['ŷ', dy]), on: s === 2 || s === 4 } }
      });
      d.out('step', ['Start', 'Forward: multiply', 'Forward: add', 'Forward: loss', 'Backward: loss', 'Backward: add', 'Backward: multiply'][s]);
      d.out('loss', s >= 3 ? F(L) : '—'); d.out('grad', s >= 6 ? F(dy * x) : '—');
      d.q('[data-act=next]').disabled = s >= 6;
    }
    d.redraw(function (W) {
      var wide = W >= 560, P = wide ? { x: [40, 45], w: [40, 145], m: [W * 0.27, 95], b: [W * 0.27, 225], p: [W * 0.56, 95], l: [W - 62, 95], t: [W - 62, 225] }
        : { x: [W * 0.2, 28], w: [W * 0.7, 28], m: [W * 0.45, 140], b: [W - 34, 240], p: [W * 0.45, 240], l: [W * 0.45, 345], t: [W - 34, 345] };
      var svg = V.svg(d.stage, { w: W, h: wide ? 260 : 380, minFont: true, label: 'Computational graph of the squared error, forward values and backward gradients' });
      var n = function (id, text, sub, o) { return Object.assign({ id: id, x: P[id][0], y: P[id][1], text: text, sub: sub, r: 24 }, o); }, io = { io: true };
      g = V.graph(svg, [n('x', x, 'x', io), n('w', '', 'w', io), n('m', '×'), n('b', b, 'b', io), n('p', '+'), n('l', '(ŷ − t)²', 'L', { shape: 'box', w: 92, h: 46 }), n('t', t, 't', io)],
        [['x', 'm'], ['w', 'm'], ['m', 'p'], ['b', 'p'], ['p', 'l'], ['t', 'l']].map(function (e) { return { from: e[0], to: e[1] }; }));
      sync();
    });
    d.act('next', function () { step = Math.min(6, step + 1); sync(); });
    d.act('reset', function () { step = 0; sync(); });
    d.bind('w', function (v) { w = v; if (g) sync(); });
  };

  /* 3. Phép cộng vector trên embedding 2-D; ứng viên gần nhất đo bằng khoảng cách Euclid */
  D.embedding = function (d) {
    var P = { man: [-2.4, -1.6], king: [-1.2, 1.8], woman: [1.4, -2], queen: [2.6, 1.5], apple: [-3.8, 3], river: [4, -3.4] };
    d.redraw(function (W) {
      var svg = V.svg(d.stage, { w: W, h: Kit.clamp(W * 0.62, 290, 400), minFont: true, label: 'Word embeddings on a plane with the vector king minus man added to woman' });
      var f = V.frame(svg, { m: { l: 34, r: 12, t: 12, b: 28 } }), x = V.linear([-5, 5], [f.x0, f.x1]), y = V.linear([-4, 4], [f.y0, f.y1]);
      V.axes(svg, { x: x, y: y, frame: f, xTicks: 5, yTicks: 5 });
      var under = V.el('g', null, svg), s;
      function vec(a, b, c, dash) { return V.vector(under, x(a[0]), y(a[1]), x(b[0]), y(b[1]), { color: c, width: 2.25, dash: dash, from: 9, to: 9 }); }
      function sync() {
        var r = [P.woman[0] + P.king[0] - P.man[0], P.woman[1] + P.king[1] - P.man[1]], best = null, bd = 1e9;
        ['queen', 'apple', 'river'].forEach(function (k) { var q = Math.hypot(P[k][0] - r[0], P[k][1] - r[1]); if (q < bd) { bd = q; best = k; } });
        V.clear(under);
        vec(P.man, P.king, 'var(--c2)'); vec(P.woman, r, 'var(--c2)', '6 4');
        var seg = function (a, b) { return [x(a[0]), y(a[1]), x(b[0]), y(b[1]), 2.5]; }, pts = Object.keys(P).map(function (k) {
          return { id: k, x: P[k][0], y: P[k][1], label: k, drag: true, color: k === best ? 'var(--c3)' : 'var(--c1)' };
        });
        var inside = Math.abs(r[0]) <= 5 && Math.abs(r[1]) <= 4;
        if (inside) pts.push({ id: 'r', x: r[0], y: r[1], label: 'result', mark: 'diamond', color: 'var(--c4)', prefer: ['n', 'e'] });
        var a = { segs: [seg(P.man, P.king), seg(P.woman, r)] };
        if (s) s.update(pts, a); else s = V.scatter(svg, pts, Object.assign({ x: x, y: y, step: 0.1, onMove: function (id, a, b) { P[id] = [a, b]; sync(); } }, a));
        d.out('r', '(' + V.fmt(r[0], 1) + ', ' + V.fmt(r[1], 1) + ')'); d.out('near', best); d.out('dist', f2(bd));
      }
      sync();
    });
  };

  /* 4. Đường thẳng khớp dữ liệu: gradient descent trên x đã chuẩn hoá, so với nghiệm OLS */
  D['line-fit'] = function (d) {
    var P = [[1, 2.1], [2, 2.6], [3, 4.4], [4, 4.1], [5, 5.9], [6, 6.2], [7, 8.1]], K = 40, k = 6, gd;
    function fit() {
      var n = P.length, mx = V.sum(P.map(function (p) { return p[0]; })) / n, my = V.sum(P.map(function (p) { return p[1]; })) / n;
      var sx = Math.sqrt(V.sum(P.map(function (p) { return (p[0] - mx) * (p[0] - mx); })) / n), c = V.sum(P.map(function (p) { return (p[0] - mx) / sx * (p[1] - my); })) / n;
      var mse = function (a, b) { return V.sum(P.map(function (p) { var e = a * (p[0] - mx) / sx + b - p[1]; return e * e; })) / n; };
      var a = 0, b = 0, hist = [];   // MSE = (a − c)² + (b − ȳ)² + MSE_min; η = 0.08
      for (var i = 0; i <= K; i++) { hist.push({ a: a, b: b, L: mse(a, b) }); a -= 0.08 * 2 * (a - c); b -= 0.08 * 2 * (b - my); }
      return { hist: hist, min: mse(c, my), line: function (q) { return function (v) { return q.a * (v - mx) / sx + q.b; }; }, ols: { a: c, b: my } };
    }
    var A = h('div', { class: 'k-viz__panel' }), B = h('div', { class: 'k-viz__panel' });
    d.stage.appendChild(h('div', { class: 'k-viz__panels', style: '--k-panel-min: 280px' }, [A, B]));
    V.legend(d.stage, [{ label: 'data', kind: 'dot' }, { label: 'model at this step', kind: 'line', color: 'c2' }, { label: 'least-squares fit', kind: 'dash', color: 'c3' }, { label: 'residual', kind: 'line', color: 'ink-4' }]);
    d.redraw(function () {
      V.clear(A); V.clear(B);
      var W = V.innerW(A, 240), s1 = V.svg(A, { w: W, h: 250, minFont: true, label: 'Data points, current line and least-squares line' }), s2 = V.svg(B, { w: W, h: 250, minFont: true, label: 'Loss above the minimum per step, log scale' });
      var f = V.frame(s1, { m: { l: 40, r: 10, t: 12, b: 40 } }), x = V.linear([0, 8], [f.x0, f.x1]), y = V.linear([0, 10], [f.y0, f.y1]);
      V.axes(s1, { x: x, y: y, frame: f, xLabel: 'x', yLabel: 'y', xTicks: 4, yTicks: 5 });
      var lines = V.clip(s1, f), sc;
      var f2b = V.frame(s2, { m: { l: 58, r: 10, t: 12, b: 40 } }), xs = V.linear([0, K], [f2b.x0, f2b.x1]), ys = V.log([1e-5, 100], [f2b.y0, f2b.y1]);
      V.axes(s2, { x: xs, y: ys, frame: f2b, xLabel: 'step', yLabel: 'L − L min', xTicks: 4, fmtY: function (v) { return V.pow10(Math.round(Math.log10(v))); } });
      var curve = V.el('g', null, s2);
      function sync() {
        var r = fit(), q = r.hist[k], m = r.line(q), o = r.line(r.ols);
        V.clear(lines); V.clear(curve);
        var segs = P.map(function (p) { var t = [x(p[0]), y(p[1]), x(p[0]), y(m(p[0])), 1.5]; V.el('line', { x1: t[0], y1: t[1], x2: t[2], y2: t[3], stroke: 'var(--ink-4)', 'stroke-width': 1.5 }, lines); return t; });
        V.line(lines, [[0, o(0)], [8, o(8)]], { x: x, y: y, color: 'var(--c3)', width: 2, dash: '6 4' });
        V.line(lines, [[0, m(0)], [8, m(8)]], { x: x, y: y, color: 'var(--c2)', width: 2.5 });
        var pts = P.map(function (p, i) { return { id: String(i), x: p[0], y: p[1], drag: 'y', aria: 'Point at x = ' + p[0] }; });
        if (sc) sc.update(pts); else sc = V.scatter(s1, pts, { x: x, y: y, step: [1, 0.1], onMove: function (id, a, b) { P[+id][1] = b; sync(); } });
        V.line(curve, r.hist.map(function (e, i) { return [i, Math.max(1e-5, e.L - r.min)]; }), { x: xs, y: ys, color: 'var(--c2)', width: 2.5 });
        V.marker(curve, 'dot', xs(k), ys(Math.max(1e-5, q.L - r.min)), { color: 'var(--c2)' });
        d.out('loss', V.fmt(q.L, 3)); d.out('min', V.fmt(r.min, 3));
      }
      gd = sync; sync();
    });
    d.bind('k', function (v) { k = v; if (gd) gd(); });
  };

  /* 5. Hai loss của generator theo D(G(z)): log(1 − D) và −log D, kèm tiếp tuyến */
  D.tangent = function (d) {
    var at = 0.1, run, A = function (t) { return Math.log(1 - t); }, B = function (t) { return -Math.log(t); };
    d.redraw(function (W) {
      var svg = V.svg(d.stage, { w: W, h: 290, minFont: true, label: 'Two generator losses against D of G of z, with tangents' }), f = V.frame(svg, { m: { l: 44, r: 14, t: 12, b: 42 } });
      var x = V.linear([0, 1], [f.x0, f.x1]), y = V.linear([-4, 4], [f.y0, f.y1]);
      V.axes(svg, { x: x, y: y, frame: f, xLabel: 'D(G(z))', yLabel: 'loss', xTicks: 5, yTicks: 4 });
      var c = V.clip(svg, f), dyn = V.el('g', null, svg);
      V.line(c, V.fn(A, [0.001, 0.999], 300), { x: x, y: y, color: 'var(--c1)', width: 2.5 });
      V.line(c, V.fn(B, [0.001, 0.999], 300), { x: x, y: y, color: 'var(--c4)', width: 2.5 });
      run = function () {
        V.clear(dyn);
        var o = { x: x, y: y, frame: f, color: 'var(--c2)', len: 150 };
        V.tangent(dyn, A, at, Object.assign({ slope: -1 / (1 - at), point: 'var(--c1)' }, o)); V.tangent(dyn, B, at, Object.assign({ slope: -1 / at, point: 'var(--c4)' }, o));
        d.out('a', f2(-1 / (1 - at))); d.out('b', f2(-1 / at));
      };
      run();
    });
    V.legend(d.stage, [{ label: 'saturating: log(1 − D)', kind: 'line' }, { label: 'non-saturating: −log D', kind: 'line', color: 'c4' }, { label: 'tangent at this D', kind: 'line', color: 'c2' }]);
    d.bind('at', function (v) { at = v; if (run) run(); }, f2);
  };

  /* 6. XOR: một neuron σ(8(x₁cosθ + x₂sinθ − b)) so với mạng 2–2–1 ở mẫu 1 (ngưỡng 0.5) */
  D.decision = function (d) {
    var deg = 45, off = 0.5, hidden = false, run, btn = Kit.$$('[data-net]', d.fig), X = [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 0]];
    function net(a, b) { return relu(a + b) - 2 * relu(a + b - 1); }
    function f(a, b) { var t = deg * Math.PI / 180; return hidden ? sig(8 * (net(a, b) - 0.5)) : sig(8 * (a * Math.cos(t) + b * Math.sin(t) - off)); }
    d.redraw(function (W) {
      W = Math.min(W, 420);
      var svg = V.svg(d.stage, { w: W, h: W * 0.86, minFont: true, label: 'Decision regions over the two inputs with the four XOR points' }), F = V.frame(svg, { m: { l: 44, r: 10, t: 10, b: 40 } });
      svg.style.maxWidth = '460px'; d.stage.style.cssText = 'display: grid; justify-items: center';
      var x = V.linear([-0.35, 1.35], [F.x0, F.x1]), y = V.linear([-0.35, 1.35], [F.y0, F.y1]), bg = V.field(svg, f, { x: x, y: y, frame: F });
      V.axes(svg, { x: x, y: y, frame: F, xLabel: 'x₁', yLabel: 'x₂', xTicks: [0, 1], yTicks: [0, 1], grid: false });
      var dyn = V.el('g', null, svg);
      run = function () {
        bg.update(f); V.clear(dyn);
        var t = deg * Math.PI / 180, W_ = hidden ? [[1, 1, -0.5], [1, 1, -1.5]] : [[Math.cos(t), Math.sin(t), -off]], segs = [];
        W_.forEach(function (w) { var l = V.boundary(dyn, w, { x: x, y: y, frame: F }); if (l) segs.push(['x1', 'y1', 'x2', 'y2'].map(function (k) { return +l.getAttribute(k); }).concat(2)); });
        var ok = 0, labs = X.map(function (p) {
          var o = f(p[0], p[1]), good = (o > 0.5) === !!p[2]; ok += good;
          V.marker(dyn, p[2] ? 'dot' : 'box', x(p[0]), y(p[1]), { r: 8, color: p[2] ? 'var(--c2)' : 'var(--ink)' });
          return { key: p.join(''), x: x(p[0]), y: y(p[1]), r: 9, text: f2(o) + (good ? ' ✓' : ' ✗'), prefer: ['e', 'w', 'n'] };
        });
        V.labels(dyn, labs, { box: F, segs: segs, boxes: labs.map(function (l) { return { x: l.x, y: l.y, r: 9 }; }) });
        d.out('ok', ok + ' / 4');
      };
      run();
    });
    V.legend(d.stage, [{ label: 'class 1', kind: 'dot', color: 'c2' }, { label: 'class 0', kind: 'box', color: 'ink' }, { label: 'output near 1', kind: 'band', color: 'c2' }, { label: 'boundary (output 0.5)', kind: 'line', color: 'ink-2' }]);
    btn.forEach(function (b) { b.addEventListener('click', function () {
      hidden = b.getAttribute('data-net') === 'hidden'; press(btn, b);
      Kit.$$('.k-range', d.fig).forEach(function (r) { r.disabled = hidden; }); run();
    }); });
    d.bind('deg', function (v) { deg = v; if (run) run(); }, function (v) { return v + '°'; });
    d.bind('off', function (v) { off = v; if (run) run(); }, f2);
  };

  /* 7. Convolution (cross-correlation) 3 × 3 trên ảnh 7 × 7, không padding, stride 1 */
  D.convolution = function (d) {
    var img = ['0000000', '0599990', '0000090', '0000950', '0009500', '0009000', '0000000'].map(function (r) { return r.split('').map(function (c) { return +c / 9; }); });
    img = img.map(function (r) { return r.map(function (v) { return +v.toFixed(1); }); });
    var KS = { vertical: [[1, 0, -1], [2, 0, -2], [1, 0, -1]], horizontal: [[1, 2, 1], [0, 0, 0], [-1, -2, -1]], blur: [[1, 1, 1], [1, 1, 1], [1, 1, 1]].map(function (r) { return r.map(function () { return 1 / 9; }); }) };
    var name = 'vertical', at = [0, 0], btn = Kit.$$('[data-kernel]', d.fig), play = d.q('[data-act=play]');
    function conv(K) { return V.range(5).map(function (r) { return V.range(5).map(function (c) { var s = 0; K.forEach(function (row, i) { row.forEach(function (k, j) { s += k * img[r + i][c + j]; }); }); return +s.toFixed(4); }); }); }
    function panel(t) { var b = h('div', { class: 'k-viz__panel' }, h('p', { class: 'k-label' }, t)); row.appendChild(b); return b; }
    var row = h('div', { class: 'k-viz__panels', style: '--k-panel-min: 200px' }); d.stage.appendChild(row);
    var ki = function (v) { return name === 'blur' ? '1/9' : V.fmt(v); };
    var go = function (r, c) { move(r, c); setPlay(false); };
    var A = V.windowGrid(panel('Image 7 × 7'), img, { win: 3, gray: 'ink', min: 0, max: 1, fmt: function (v) { return V.fmt(v, 1); }, label: 'Image, 3 by 3 window', onMove: go });
    var B = V.windowGrid(panel('Kernel 3 × 3'), KS[name], { diverging: true, fmt: ki, label: 'Kernel', maxW: 160 });
    var C = V.windowGrid(panel('Feature map 5 × 5'), conv(KS[name]), { diverging: true, fmt: function (v) { return V.fmt(v, 1); }, cell: 46, label: 'Feature map', onMove: go });
    function move(r, c) {
      at = [r, c]; A.move(r, c); C.move(r, c);
      d.out('at', 'row ' + (r + 1) + ', column ' + (c + 1)); d.out('sum', f2(conv(KS[name])[r][c]));
    }
    var acc = 0, loop = V.loop(function (dt) {
      acc += dt; if (acc < 0.4) return; acc = 0;
      var i = at[0] * 5 + at[1] + 1;
      if (i > 24) { setPlay(false); return false; }
      move(Math.floor(i / 5), i % 5);
    }, d.stage);
    function setPlay(on) { play.textContent = on ? 'Pause' : 'Play'; if (on) loop.start(); else loop.stop(); }
    play.addEventListener('click', function () { var on = !loop.running; if (on && at[0] === 4 && at[1] === 4) move(0, 0); setPlay(on); });
    btn.forEach(function (b) { b.addEventListener('click', function () { name = b.getAttribute('data-kernel'); press(btn, b); B.update(KS[name]); C.update(conv(KS[name])); move(at[0], at[1]); }); });
    move(0, 0);
  };

  /* 8. Stride và padding */
  D.stride = function (d) {
    var p = { n: 7, k: 3, p: 0, s: 2 }, s = V.stride(d.stage, p);
    Object.keys(p).forEach(function (key) { d.bind(key, function (v) {
      p[key] = v; s.update(p);
      var r = s.out();
      d.out('out', String(r.out)); d.out('f', r.out ? '⌊(' + p.n + ' − ' + p.k + ' + 2·' + p.p + ') / ' + p.s + '⌋ + 1' : 'no position'); d.out('left', String(r.left));
    }); });
  };

  /* 9. Gradient qua L layer: mỗi layer thường nhân g; block x + F(x) với F′ = 0.1·g nhân (1 + 0.1·g) */
  D['log-bars'] = function (d) {
    var L = 20, g = 0.5, run;
    d.redraw(function (W) {
      var box = h('div'); d.stage.appendChild(box);
      run = function () {
        V.clear(box);
        var svg = V.svg(box, { w: W, h: 336, minFont: true, label: 'Gradient size per layer without and with skip connections, log scale' }), o = { x0: 46, x1: W - 6, decades: 6, half: 44, layers: true };
        var plain = V.range(L).map(function (i) { return Math.pow(g, L - 1 - i); }), res = V.range(L).map(function (i) { return Math.pow(1 + 0.1 * g, L - 1 - i); });
        V.text(svg, 46, 14, 'Plain network', { class: 'k-t-strong' });
        var a = V.logBars(svg, plain, Object.assign({ y: 72, color: 'var(--c2)' }, o));
        V.text(svg, 46, 180, 'With skip connections', { class: 'k-t-strong' });
        var b = V.logBars(svg, res, Object.assign({ y: 236, skip: true }, o));
        V.text(svg, b.center(0) - b.bw / 2, b.bottom + 14, 'layer 1', { class: 'k-t-muted' }); V.text(svg, W - 6, b.bottom + 14, 'layer ' + L, { class: 'k-t-muted', 'text-anchor': 'end' });
        var e = function (v) { return v < 0.01 || v >= 1e4 ? V.fmt(+(v / Math.pow(10, Math.floor(Math.log10(v)))).toFixed(1)) + ' × ' + V.pow10(Math.floor(Math.log10(v))) : f2(v); };
        d.out('a', e(plain[0])); d.out('b', e(res[0]));
      };
      run();
    });
    d.bind('L', function (v) { L = v; if (run) run(); });
    d.bind('g', function (v) { g = v; if (run) run(); }, f2);
    V.hold(d.q('.k-readouts'), { a: '−8.8 × 10⁻¹⁵', b: '8888.88' });
  };

  /* 10. GAN 1-D: z ~ N(0, 1), G(z) = a·z + b nên p_G = N(b, a²); dữ liệu N(3, 0.8²); JSD tính bằng tổng Riemann */
  D.mapping = function (d) {
    var a = 1.4, b = 0.5, M = 3, S = 0.8, run;
    d.redraw(function (W) {
      var svg = V.svg(d.stage, { w: W, h: 330, minFont: true, label: 'Data and generator densities; arrows map z to G of z' }), f = V.frame(svg, { m: { l: 52, r: 14, t: 12, b: 122 } });
      var x = V.linear([-4, 7], [f.x0, f.x1]), y = V.linear([0, 1], [f.y0, f.y1]), z = V.linear([-4, 7], [f.x0, f.x1]);
      V.axes(svg, { x: x, y: y, frame: f, xTicks: 6, yTicks: 4, yLabel: 'density' });
      V.numberLine(svg, { x: z, y: 298, ticks: [-2, -1, 0, 1, 2], name: 'z' }); V.text(svg, f.x0 - 26, f.y0 + 16, 'x', { 'text-anchor': 'end' });
      var dyn = V.clip(svg, { x: f.x0, y: f.y1, width: f.w, height: 302 - f.y1 });
      run = function () {
        V.clear(dyn);
        var pd = function (t) { return V.normal(t, M, S); }, pg = function (t) { return V.normal(t, b, a); };
        V.line(dyn, V.fn(pd, [-4, 7], 260), { x: x, y: y, color: 'var(--c3)', width: 2.5, area: true, y0: 0 });
        V.line(dyn, V.fn(pg, [-4, 7], 260), { x: x, y: y, color: 'var(--c1)', width: 2.5 });
        V.line(dyn, V.fn(function (t) { return pd(t) / (pd(t) + pg(t)); }, [-4, 7], 260), { x: x, y: y, color: 'var(--c4)', width: 2, dash: '6 4' });
        V.mapArrows(dyn, V.range(17).map(function (i) { return -2 + i / 4; }), function (v) { return a * v + b; }, { x: z, x2: x, y0: 298, y1: f.y0 + 28, color: 'var(--c1)' });
        var js = 0, dx = 0.02, t, p, q, m;
        for (t = -12; t < 14; t += dx) { p = pd(t); q = pg(t); m = (p + q) / 2; js += dx * ((p > 1e-300 ? p * Math.log(p / m) : 0) + (q > 1e-300 ? q * Math.log(q / m) : 0)) / 2; }
        d.out('mean', V.fmt(b, 1)); d.out('sd', V.fmt(a, 1)); d.out('js', V.fmt(Math.max(0, js), 3));
      };
      run();
    });
    V.legend(d.stage, [{ label: 'real data', kind: 'area', color: 'c3' }, { label: 'generator', kind: 'line' }, { label: 'optimal D(x)', kind: 'dash', color: 'c4' }]);
    d.bind('a', function (v) { a = v; if (run) run(); }, function (v) { return V.fmt(v, 1); });
    d.bind('b', function (v) { b = v; if (run) run(); }, function (v) { return V.fmt(v, 1); });
  };

  /* 11. Mọi mẫu nét của chú giải */
  D.legend = function (d) {
    V.legend(d.stage, ['fill', 'line', 'dash', 'dotted', 'area', 'band', 'hatch', 'masked', 'dot', 'ring', 'square', 'box', 'diamond', 'star'].map(function (k, i) {
      return { label: k, kind: k, color: k === 'hatch' || k === 'masked' ? 'ink-3' : 'c' + (i % 5 + 1) };
    }));
  };

  /* Đổi màu: bảng dựng sẵn cho cả hình (V.palette), và một thanh đổi màu riêng (opts.colors) */
  D.palettes = function (d) {
    var btns = Kit.$$('[data-pal]', d.fig), one = d.q('[data-act=one]'), own = false, P = [[0.5, 0.25, 0.15, 0.1], [0.1, 0.6, 0.2, 0.1], [0.05, 0.15, 0.7, 0.1]];
    var a = h('div', { class: 'k-viz__panel' }), b = h('div', { class: 'k-viz__panel' }), top = h('div'), map = h('div', { style: 'margin-top: var(--s3)' });
    b.append(top, map); d.stage.append(h('div', { class: 'k-viz__panels', style: '--k-panel-min: 240px' }, [a, b]));
    function curve() {
      var svg = V.svg(a, { w: 360, h: 240, minFont: true, label: 'Loss w squared with four gradient descent steps' }), F = V.frame(svg, { m: { l: 34, r: 12, t: 12, b: 26 } });
      var x = V.linear([-3, 3], [F.x0, F.x1]), y = V.linear([0, 9], [F.y0, F.y1]), w = -2.8, i, n;
      V.axes(svg, { x: x, y: y, frame: F, xTicks: [-3, 0, 3], yTicks: [0, 3, 6, 9] });
      V.line(svg, V.fn(function (v) { return v * v; }, [-3, 3], 80), { x: x, y: y, area: true });
      for (i = 0; i < 4; i++) {   // w ← w − 0.19 · 2w
        n = w * 0.62;
        V.hop(svg, x(w), y(w * w), x(n), y(n * n)); V.marker(svg, 'dot', x(w), y(w * w), { r: 4, color: 'c2' });
        w = n;
      }
      V.marker(svg, 'dot', x(w), y(w * w), { r: 6, color: 'c2', halo: true });
    }
    function bars() { V.clear(top); V.bars(top, P[0], { labels: ['cat', 'dog', 'fox', 'owl'], max: 0.5, fmt: f2, w: 340, colors: own ? [null, 'c3'] : [] }); }
    curve(); bars();
    V.heatmap(map, P, { min: 0, max: 0.7, values: true, cell: 44, maxW: 230, label: 'Three rows of probabilities' });
    btns.forEach(function (e) {
      e.addEventListener('click', function () {
        var name = e.getAttribute('data-pal');
        press(btns, e); V.palette(d.fig, name === 'jade' ? null : name);
        d.out('attr', name === 'jade' ? 'none' : 'data-k-palette="' + name + '"');
      });
    });
    one.addEventListener('click', function () { own = !own; one.setAttribute('aria-pressed', String(own)); bars(); });
  };

  /* 12. Encoder – decoder đi theo stepper; xác suất = softmax của điểm chọn tay (4, 2, 1, 0.5) */
  D.arch = function (d) {
    var A = V.arch, body = h('div'), src = A.box('Encoder output', { note: 'Key, Value', shape: '(m, d)', step: '1 3', color: 'c2' }), cross = A.box('Cross-Attention', { note: 'Query từ decoder', shape: '(n, d)', step: 3, color: 'c2' });
    var enc = A.col('Encoder', [A.box('Source tokens', { shape: '(m,)', step: 1, io: true }), A.arrow(),
      A.group([A.res([A.box('Self-Attention', { shape: '(m, d)', step: 1, color: 'c1' }), A.arrow(), A.add(1)], { step: 1, label: '' }), A.arrow(), A.res([A.box('FFN', { shape: '(m, d)', step: 1, color: 'c4' }), A.arrow(), A.add(1)], { step: 1, label: '' })], { repeat: '× N' }), A.arrow(), src]);
    var dec = A.col('Decoder', [A.box('Target tokens so far', { shape: '(n,)', step: 2, io: true }), A.arrow(),
      A.group([A.res([A.box('Masked Self-Attention', { shape: '(n, d)', step: 2, color: 'c1' }), A.arrow(), A.add(2)], { step: 2, label: '' }), A.arrow(), A.res([cross, A.arrow(), A.add(3)], { step: 3, label: '' }), A.arrow(), A.res([A.box('FFN', { shape: '(n, d)', step: 4, color: 'c4' }), A.arrow(), A.add(4)], { step: 4, label: '' })], { repeat: '× N' }), A.arrow(),
      A.box('Linear + softmax', { shape: '(V,)', step: 5, color: 'c3', body: body })]);
    var root = A.build([enc, dec], { min: 260 });
    d.stage.appendChild(root);
    V.onResize(body, function () { V.clear(body); V.bars(body, V.softmax([4, 2, 1, 0.5]), { labels: ['mat', 'rug', 'sofa', 'roof'], max: 1, w: V.innerW(body, 180), rowH: 24, labelW: 48, highlight: 0, label: 'Next-token probabilities' }); }, { min: 8 });
    A.link(root, src, cross, { color: 'var(--c2)' });
    var st = d.q('.k-stepper');
    Kit.on('step', function (e) { if (e.el === st) A.mark(root, e.index + 1); });
    A.mark(root, 1);
  };

  /* 13. Mixture of Experts: gate = softmax(logit), top-k expert, mỗi expert nhận tối đa ⌈k·T/E·hệ số⌉ token theo thứ tự */
  D.routing = function (d) {
    var T = ['The', 'cat', 'sat', 'on', 'the', 'mat'], E = 4, k = 2, cf = 1, sel = null, R = V.rng(11), g, btn = Kit.$$('[data-topk]', d.fig);
    var gate = T.map(function (_, i) { return V.softmax(V.range(E).map(function (e) { return 1.1 * V.randn(R) + (e === 0 ? 0.9 : 0); })); });
    var col = function (i) { return 'var(--c' + (i % 5 + 1) + ')'; };
    function route() {
      var cap = Math.ceil(k * T.length / E * cf), load = V.range(E).map(function () { return 0; }), want = load.slice(), out = [];
      T.forEach(function (_, i) {
        gate[i].map(function (p, e) { return [p, e]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, k).forEach(function (q) {
          want[q[1]]++;
          var drop = load[q[1]] >= cap; if (!drop) load[q[1]]++;
          out.push({ t: i, e: q[1], p: q[0], drop: drop });
        });
      });
      return { cap: cap, load: load, want: want, out: out };
    }
    function sync(fresh) {
      var r = route(), n = {}, dropped = r.out.filter(function (o) { return o.drop; }).length, max = Math.max(r.cap, T.length);
      T.forEach(function (t, i) { n['t' + i] = { on: sel === i, dim: sel != null && sel !== i, pressed: sel === i, aria: 'Token ' + t + ', show its experts' }; });
      r.want.forEach(function (w, e) { n['e' + e] = { sub: Math.min(w, r.cap) + ' / ' + r.cap, bar: { v: w, max: max, cap: r.cap, color: 'var(--ink-3)' }, note: sel == null ? (w > r.cap ? w - r.cap + ' dropped' : 'all kept') : 'gate ' + V.fmt(gate[sel][e], 3) }; });
      var E_ = r.out.map(function (o) { return { id: o.t + '-' + o.e, from: 't' + o.t, to: 'e' + o.e, curve: true, color: o.drop ? 'var(--danger)' : col(o.t), dash: o.drop ? '5 4' : null, width: 1.25 + 4 * o.p, dim: sel != null && sel !== o.t }; });
      g.update({ nodes: n }); g.setEdges(E_);
      d.out('cap', String(r.cap)); d.out('drop', dropped + ' / ' + r.out.length); d.out('max', String(Math.max.apply(null, r.want)));
    }
    d.redraw(function (W) {
      var svg = V.svg(d.stage, { w: W, h: 356, minFont: true, label: 'Tokens routed to experts; line width is the gate value' }), nar = W < 460;
      g = V.graph(svg, T.map(function (t, i) { return { id: 't' + i, x: nar ? 32 : 60, y: 28 + i * 60, text: t, shape: 'pill', w: nar ? 54 : 84, h: 34, color: col(i), onClick: function () { sel = sel === i ? null : i; sync(); } }; })
        .concat(V.range(E).map(function (e) { return { id: 'e' + e, x: W - (nar ? 70 : 100), y: 45 + e * 89, text: nar ? 'E' + (e + 1) : 'Expert ' + (e + 1), shape: 'box', w: nar ? 130 : 180, h: 74, bar: { v: 0, max: 1 }, note: '–' }; })), []);
      sync();
    });
    V.legend(d.stage, [{ label: 'routed (width = gate)', kind: 'line', color: 'ink-2' }, { label: 'dropped: expert is full', kind: 'dash', color: 'danger' }]);
    btn.forEach(function (b) { b.addEventListener('click', function () { k = +b.getAttribute('data-topk'); press(btn, b); sync(); }); });
    d.bind('cf', function (v) { cf = v; if (g) sync(); }, f2);
  };

  /* 14. Isoflop của Chinchilla: L(N, D) = 1.69 + 406.4·N^−0.34 + 410.7·D^−0.28, D = C / 6N (Hoffmann et al. 2022, phụ lục D.3) */
  D.curves = function (d) {
    var lg = 9.5, run, CS = [21, 22, 23], cols = ['var(--c5)', 'var(--c1)', 'var(--c3)'], slider;
    function L(n, c) { return 1.69 + 406.4 * Math.pow(n, -0.34) + 410.7 * Math.pow(Math.pow(10, c) / (6 * n), -0.28); }
    var best = CS.map(function (c) { var b = [0, 1e9]; for (var q = 7.5; q <= 11.5; q += 0.005) { var n = Math.pow(10, q), v = L(n, c); if (v < b[1]) b = [n, v]; } return b; });
    var near = (function () { var a = null, b; for (var q = 7.5; q <= 11.5; q += 0.005) if (L(Math.pow(10, q), 22) <= best[1][1] * 1.005) { a = a || Math.pow(10, q); b = Math.pow(10, q); } return [a, b]; })();
    d.redraw(function (W) {
      var svg = V.svg(d.stage, { w: W, h: 330, minFont: true, label: 'Predicted loss against parameters at three compute budgets' }), f = V.frame(svg, { m: { l: 46, r: 20, t: 12, b: 42 } });
      var x = V.log([1e8, 1e11], [f.x0, f.x1]), y = V.linear([1.6, 3.2], [f.y0, f.y1]);
      V.region(svg, near, { x: x, frame: f, color: 'var(--c1)' }); V.region(svg, [1.6e10, 1e11], { x: x, frame: f, hatch: true });
      V.axes(svg, { x: x, y: y, frame: f, xLabel: 'parameters N (log scale)', yLabel: 'loss', fmtX: V.compact, yTicks: 4, fmtY: function (v) { return V.fmt(v, 1); } });
      var g = V.clip(svg, f), segs = [], ref = V.refLine(svg, 1.69, { y: y, frame: f });
      var pts = CS.map(function (c) { return V.range(121).map(function (i) { var n = Math.pow(10, 8 + i / 40); return [n, L(n, c)]; }); });
      pts.forEach(function (p, i) { V.line(g, p, { x: x, y: y, color: cols[i], width: 2.5 }); segs = segs.concat(V.segs(p, x, y, 3)); });
      best.forEach(function (b, i) { V.marker(svg, 'diamond', x(b[0]), y(b[1]), { color: cols[i] }); });
      var cur = V.cursor(svg, { x: x, frame: f, onMove: function (n) { slider.set(Math.round(Math.log10(n) * 50) / 50); } });
      var labs = CS.map(function (c, i) { var p = pts[i][108]; return { key: c, x: x(p[0]), y: y(p[1]), r: 3, text: 'C = ' + V.pow10(c), color: cols[i], prefer: ['nw', 'n', 'se', 's'] }; }).concat({ key: 'e', x: f.x0 + 90, y: y(1.69), r: 2, text: 'floor 1.69', class: 'k-t-muted', prefer: ['n'] });
      V.labels(svg, labs, { box: f, segs: segs.concat([ref.seg]), boxes: best.map(function (b) { return { x: x(b[0]), y: y(b[1]), r: 9 }; }) });
      run = function () {
        var n = Math.pow(10, lg);
        cur.set(n, CS.map(function (c, i) { return { y: y(L(n, c)), color: cols[i] }; }));
        d.out('n', V.compact(n)); d.out('dt', V.compact(1e22 / (6 * n))); d.out('l', V.fmt(L(n, 22), 3));
      };
      run();
    });
    V.legend(d.stage, [{ label: 'lowest loss for that compute', kind: 'diamond', color: 'ink-2' }, { label: 'within 0.5% of the lowest, C = 10²²', kind: 'band' }, { label: 'beyond the trained models', kind: 'hatch', color: 'ink-3' }, { label: 'irreducible loss', kind: 'dash', color: 'ink-3' }]);
    slider = d.bind('n', function (v) { lg = v; if (run) run(); }, function (v) { return V.compact(Math.pow(10, v)); });
  };

  /* 15. Trạng thái của token khi sinh chữ với KV cache */
  D['token-states'] = function (d) {
    var P = ['The', '␣cat', '␣sat'], G = ['␣on', '␣the', '␣warm', '␣mat', '.'], row = h('div', { class: 'k-tokens', 'aria-live': 'off' });
    d.stage.appendChild(row);
    V.legend(d.stage, [{ label: 'prompt', color: 'ink-4' }, { label: 'generated' }, { label: 'computing Key, Value now', color: 'c2' }, { label: 'read from cache', kind: 'line', color: 'c3' }]);
    var cur = 1;
    function draw(t) {
      V.clear(row);
      var n = P.length + t, all = P.concat(G);
      all.slice(0, n).forEach(function (w, i) {
        var fresh = i === n - 1, now = t === 1 ? i < n - 1 : i === n - 2;   // bước 1 xử lý cả prompt; các bước sau chỉ token vừa sinh
        row.appendChild(h('span', { class: 'k-token ' + (fresh ? 'is-new' : now ? 'is-active' : 'is-cached'), style: '--c: var(--' + (now ? 'c2' : i < P.length ? 'ink-4' : 'c1') + ')' }, [w, h('small', null, fresh ? 'new' : now ? 'k,v' : 'cached')]));
      });
      return n;
    }
    d.bind('t', function (t) {
      var n = draw(cur = t);
      var c = t === 1 ? P.length : 1;
      d.out('now', String(c)); d.out('hit', String(n - 1 - c)); d.out('no', String(n - 1));
    });
    V.hold(d.stage, function (snap) { draw(G.length); snap(); draw(cur); });
  };

  /* 16. Lượng tử hoá đối xứng: s = 1 / (2^(b−1) − 1), q = round(w / s) */
  D.quantize = function (d) {
    var W_ = [-0.82, -0.31, 0.06, 0.44, 0.93], bits = 3, btn = Kit.$$('[data-bits]', d.fig), run;
    d.redraw(function (W) {
      var svg = V.svg(d.stage, { w: W, h: 184, minFont: true, label: 'Weights on a number line and the nearest quantization level' }), x = V.linear([-1, 1], [40, W - 24]), y = V.linear([0, 1], [150, 62]);
      var ax = V.el('g', null, svg), lk = V.el('g', null, svg), sc;
      V.text(svg, 6, 66, 'w', { class: 'k-t-strong' }); V.text(svg, 6, 154, 'ŵ', { class: 'k-t-strong' });
      run = function () {
        var q = Math.pow(2, bits - 1) - 1, s = 1 / q, lv = V.range(2 * q + 1).map(function (i) { return (i - q) * s; }), r = W_.map(function (w) { return Math.round(w / s) * s; });
        V.clear(ax); V.clear(lk);
        V.numberLine(ax, { x: x, y: 62, ticks: false }); V.numberLine(ax, { x: x, y: 150, minor: lv.length < 40 ? lv : null, ticks: [-1, -0.5, 0, 0.5, 1] });
        W_.forEach(function (w, i) { V.vector(lk, x(w), 62, x(r[i]), 150, { color: 'var(--c2)', width: 1.5, from: 9, to: 9 }); });
        r.forEach(function (v, i) { V.marker(lk, 'square', x(v), 150, { color: 'var(--c2)', r: 6 }); });
        var pts = W_.map(function (w, i) { return { id: 'w' + (i + 1), x: w, y: 1, label: f2(w), drag: 'x', aria: 'Weight ' + (i + 1), prefer: ['n', 'ne', 'nw'] }; });
        var o = { x: x, y: y, step: 0.01, box: { x0: 2, x1: W - 2, y0: 12, y1: 60 }, onMove: function (id, v) { W_[+id[1] - 1] = v; run(); } };
        if (sc) sc.update(pts); else sc = V.scatter(svg, pts, o);
        var e = W_.map(function (w, i) { return Math.abs(w - r[i]); });
        d.out('s', V.fmt(s, 4)); d.out('lv', String(lv.length)); d.out('e', V.fmt(Math.max.apply(null, e), 4));
      };
      run();
    });
    V.legend(d.stage, [{ label: 'weight (drag it)', kind: 'dot' }, { label: 'nearest level', kind: 'square', color: 'c2' }]);
    btn.forEach(function (b) { b.addEventListener('click', function () { bits = +b.getAttribute('data-bits'); press(btn, b); run(); }); });
  };

  /* 17. KL-regularized policy: π*(y) ∝ π_ref(y)·exp(r(y)/β); đường cong là (KL, E[r]) khi β chạy */
  D.tradeoff = function (d) {
    var p0 = [0.5, 0.3, 0.15, 0.05], r = [0.2, 0.5, 1, 2], run, lb = 0;
    function pol(b) { var q = p0.map(function (p, i) { return p * Math.exp((r[i] - 2) / b); }), s = V.sum(q), pi = q.map(function (v) { return v / s; });
      return { p: pi, kl: V.sum(pi.map(function (v, i) { return v > 0 ? v * Math.log(v / p0[i]) : 0; })), er: V.dot(pi, r) }; }
    var A = h('div', { class: 'k-viz__panel' }), B = h('div', { class: 'k-viz__panel' });
    d.stage.appendChild(h('div', { class: 'k-viz__panels', style: '--k-panel-min: 280px' }, [A, B]));
    B.appendChild(h('p', { class: 'k-label' }, 'Policy after tuning'));
    var barBox = h('div'), bars; B.appendChild(barBox);
    d.redraw(function () {
      V.clear(A); V.clear(barBox);
      var W = V.innerW(A, 240), svg = V.svg(A, { w: W, h: 250, minFont: true, label: 'Expected reward against KL divergence as beta changes' }), f = V.frame(svg, { m: { l: 44, r: 12, t: 12, b: 42 } });
      var x = V.linear([0, 3.2], [f.x0, f.x1]), y = V.linear([0, 2.5], [f.y0, f.y1]), pts = V.range(161).map(function (i) { var q = pol(Math.pow(10, 2 - i / 40)); return [q.kl, q.er]; });
      V.axes(svg, { x: x, y: y, frame: f, xLabel: 'KL from the reference policy', yLabel: 'E[r]', xTicks: 3, yTicks: 4 });
      V.line(svg, pts, { x: x, y: y, width: 2.5, color: 'var(--c1)' });
      var ref = V.refLine(svg, 2, { y: y, frame: f, label: 'best possible reward', end: 'left' }), dyn = V.el('g', null, svg), segs = V.segs(pts, x, y, 3).concat([ref.seg]);
      bars = V.bars(barBox, p0, { labels: ['A · r 0.2', 'B · r 0.5', 'C · r 1', 'D · r 2'], max: 1, w: W, labelW: 78, label: 'Probability of each answer' });
      run = function () {
        var q = pol(Math.pow(10, lb)); V.clear(dyn);
        V.marker(dyn, 'dot', x(q.kl), y(q.er), { r: 7, color: 'var(--c2)' });
        V.label(dyn, x(q.kl), y(q.er), 'β = ' + V.fmt(Math.pow(10, lb), 2), { r: 8, prefer: ['se', 's', 'nw'], box: f, segs: segs });
        bars.update(q.p); d.out('kl', V.fmt(q.kl, 3)); d.out('er', V.fmt(q.er, 3));
      };
      run();
    });
    d.bind('b', function (v) { lb = v; if (run) run(); }, function (v) { return f2(Math.pow(10, v)); });
  };

  /* 18. Prompt 0 / 1 / nhiều ví dụ */
  D.prompt = function (d) {
    var EX = [['sea otter', 'loutre de mer'], ['peppermint', 'menthe poivrée'], ['plush giraffe', 'girafe en peluche'], ['cheese', 'fromage'], ['bread', 'pain']], box = h('div', { class: 'k-prompt', lang: 'en' });
    d.stage.appendChild(box);
    function line(t, tag, test) { return h('p', { class: 'k-prompt-line' + (test ? ' k-prompt-line--test' : '') }, [h('span', null, t), h('span', { class: 'k-prompt-line__tag' }, tag)]); }
    var cur = 0;
    function draw(k) {
      var L = [line('Translate English to French.', 'instruction')].concat(EX.slice(0, k).map(function (e, i) { return line(e[0] + ' → ' + e[1], 'example ' + (i + 1)); }), line('milk →', 'model writes the rest', true));
      V.clear(box); L.forEach(function (l) { box.appendChild(l); });
      return L;
    }
    d.bind('k', function (k) {
      var L = draw(cur = k);
      d.out('kind', k === 0 ? 'zero-shot' : k === 1 ? 'one-shot' : 'few-shot');
      d.out('words', String(V.sum(L.map(function (l) { return l.firstChild.textContent.split(/\s+/).filter(function (w) { return /[a-z]/i.test(w); }).length; }))));
    });
    V.hold(d.stage, function (snap) { draw(EX.length); snap(); draw(cur); });   // giữ chỗ cho prompt dài nhất: kéo thì số đọc không nhảy
  };

  /* 19. Xếp hạng → các cặp thắng / thua → loss của reward model: trung bình −log σ(r_thắng − r_thua) */
  D.rank = function (d) {
    var R = { A: 1.2, B: 0.4, C: -0.3, D: -1.1 }, note = { A: 'Đúng, ngắn gọn', B: 'Đúng nhưng dài dòng', C: 'Thiếu một ý', D: 'Sai' }, pairs = h('div', { class: 'k-tokens' });
    function sync(ids) {
      var P = []; ids.forEach(function (a, i) { ids.slice(i + 1).forEach(function (b) { P.push([a, b]); }); });
      V.clear(pairs); P.forEach(function (p) { var ok = R[p[0]] > R[p[1]]; pairs.appendChild(h('span', { class: 'k-token' + (ok ? '' : ' k-token--unknown'), style: ok ? '--c: var(--c3)' : null }, p[0] + ' ≻ ' + p[1])); });
      d.out('n', String(P.length)); d.out('bad', String(P.filter(function (p) { return R[p[0]] < R[p[1]]; }).length));
      d.out('loss', V.fmt(-V.sum(P.map(function (p) { return Math.log(sig(R[p[0]] - R[p[1]])); })) / P.length, 3));
    }
    var r = V.rank(d.stage, ['B', 'A', 'C', 'D'].map(function (k, i) { return { id: k, label: 'Answer ' + k, note: note[k] + ' · r\u00a0=\u00a0' + V.fmt(R[k], 1), color: 'var(--c' + ('ABCD'.indexOf(k) + 1) + ')' }; }), { label: 'Answers, best first', onChange: sync });
    d.stage.appendChild(pairs);
    V.legend(d.stage, [{ label: 'reward model agrees', color: 'c3' }, { label: 'reward model disagrees', kind: 'masked', color: 'danger' }]);
    sync(r.get());
  };

  /* 20. Bộ nhớ weight = số parameter × số byte; 1 GB = 10⁹ byte */
  D.calculator = function (d) {
    var F = [['FP32', 4], ['FP16', 2], ['INT8', 1], ['INT4', 0.5]], P = d.q('[data-in=params]'), M = d.q('[data-in=mem]'), T = d.q('tbody'), box = d.q('[data-bars]'), bars;
    function gb(v) { return V.fmt(v, v < 10 ? 1 : 0) + ' GB'; }
    function sync() {
      var p = Math.max(0, parseFloat(P.value) || 0), m = +M.value, v = F.map(function (f) { return p * f[1]; });
      V.clear(T); F.forEach(function (f, i) { T.appendChild(h('tr', { class: v[i] <= m ? 'is-hl' : null }, [h('td', null, f[0]), h('td', { class: 'num' }, String(f[1])), h('td', { class: 'num' }, gb(v[i])), h('td', null, v[i] <= m ? 'Yes' : 'No')])); });
      if (bars) bars.update(v); else bars = V.bars(box, v, { labels: F.map(function (f) { return f[0]; }), w: V.innerW(box, 240), labelW: 48, fmt: gb, label: 'Weight memory per format' });
      var ok = F.filter(function (f, i) { return v[i] <= m; })[0];
      d.out('fit', ok ? ok[0] : 'none'); d.out('mem', ok ? gb(p * ok[1]) : '—');
    }
    P.addEventListener('input', sync); M.addEventListener('change', sync);
    sync();
    V.onResize(box, function () { V.clear(box); bars = null; sync(); }, { min: 8 });
  };

  /* 21. BPE trên corpus của Sennrich 2016: mỗi lượt gộp cặp liền nhau gặp nhiều nhất (đếm theo tần suất từ; hoà thì cặp gặp trước) */
  D.bpe = function (d) {
    var F = [['low', 5], ['lower', 2], ['newest', 6], ['widest', 3]], words, last, rule, vocab;
    var list = d.q('[data-words]'), body = d.q('tbody'), next = d.q('[data-act=next]');
    function count() {
      var seen = {}, L = [];
      words.forEach(function (w, i) {
        w.slice(1).forEach(function (b, j) { var k = w[j] + ' ' + b; if (!seen[k]) L.push(seen[k] = { a: w[j], b: b, n: 0 }); seen[k].n += F[i][1]; });
      });
      return L.sort(function (p, q) { return q.n - p.n; });   // sort giữ thứ tự gặp khi hoà
    }
    function chip(t) { return h('span', { class: 'k-token' + (t === last ? ' is-new' : ''), style: '--c: var(--' + (t === last ? 'c2' : 'ink-4') + ')' }, t); }
    function sync() {
      var L = count();
      V.clear(list); V.clear(body);
      words.forEach(function (w, i) { list.appendChild(h('div', { class: 'k-tokens' }, w.map(chip).concat(h('small', { class: 'k-muted' }, '× ' + F[i][1])))); });
      L.slice(0, 4).forEach(function (p, i) { body.appendChild(h('tr', { class: i ? null : 'is-hl' }, [h('td', null, p.a + ' + ' + p.b), h('td', { class: 'num' }, String(p.n))])); });
      next.disabled = !L.length;
      d.out('rule', rule); d.out('vocab', String(vocab));
      d.out('tokens', String(V.sum(words.map(function (w, i) { return w.length * F[i][1]; }))));
    }
    function reset() {
      words = F.map(function (f) { return f[0].split('').concat('_'); });
      last = null; rule = '—';
      vocab = new Set([].concat.apply([], words)).size;
      sync();
    }
    d.act('next', function () {
      var p = count()[0];
      last = p.a + p.b; rule = p.a + ' + ' + p.b + ' → ' + last; vocab++;
      words = words.map(function (w) {
        var o = [];
        for (var i = 0; i < w.length; i++) { if (w[i] === p.a && w[i + 1] === p.b) { o.push(last); i++; } else o.push(w[i]); }
        return o;
      });
      sync();
    });
    d.act('reset', reset);
    reset();
  };

  /* 22. Tra embedding: one-hot × E lấy đúng một hàng của E (E chọn tay) */
  D.lookup = function (d) {
    var T = ['the', 'cat', 'sat', 'mat'], E = [[0.2, -0.1, 0.4], [0.9, 0.3, -0.5], [-0.3, 0.8, 0.1], [0.7, 0.2, -0.4]], btn = Kit.$$('[data-token]', d.fig);
    var X = V.matrix(d.q('[data-x]'), [[0, 0, 0, 0]], { label: 'One-hot x', cols: T, digits: 1 }), M = V.matrix(d.q('[data-e]'), E, { label: 'Embedding table E', rows: T, digits: 1 }), Y = V.matrix(d.q('[data-y]'), [[0, 0, 0]], { label: 'Product xE', digits: 1 });
    function pick(i) {
      var x = T.map(function (t, j) { return j === i ? 1 : 0; });
      press(btn, btn[i]); X.set([x]); X.mark(0, i); M.mark(i); Y.set(V.matmul([x], E)); Y.mark(0);
      d.out('id', String(i));
    }
    btn.forEach(function (b, i) { b.addEventListener('click', function () { pick(i); }); });
    pick(1);
  };

  /* 23. Gradient descent trên L(w) = w² */
  D.gd = function (d) {
    var fig = d.fig, stage = fig.querySelector('[data-stage]');
    var lr = 0.1, w = 2.6, n = 0, trail = [w];
    var out = function (k) { return fig.querySelector('[data-k="' + k + '"]'); };
    function draw() {
      V.clear(stage);
      /* Vẽ theo bề rộng thật của sân khấu (trừ lề 2 × 12px): viewBox = px màn hình nên chữ 11px vẫn là 11px trên điện thoại. */
      var W = Math.round(Math.max(200, Math.min(820, stage.clientWidth - 24 || 600)));
      var svg = V.svg(stage, { w: W, h: W < 420 ? 220 : 260, label: 'Parabola L(w) = w squared with gradient descent steps' });
      var f = V.frame(svg, { m: { l: 40, b: 34 } });
      var x = V.linear([-3, 3], [f.x0, f.x1]), y = V.linear([0, 9], [f.y0, f.y1]);
      V.axes(svg, { x: x, y: y, frame: f, xLabel: 'w', yLabel: 'Loss' });
      V.line(svg, V.fn(function (t) { return t * t; }, [-3, 3]), { x: x, y: y, area: true, y0: 0 });
      var pts = trail.filter(function (t) { return Math.abs(t) <= 3; }).map(function (t) { return [t, t * t]; });
      if (pts.length > 1) V.line(svg, pts, { x: x, y: y, color: V.colors().c2, width: 1.5, dash: '4 4' });
      pts.forEach(function (p, i) { V.circle(svg, x(p[0]), y(p[1]), { r: i === pts.length - 1 ? 6 : 3.5, color: V.colors().c2 }); });
      out('n').textContent = n; out('w').textContent = V.fmt(w, 3); out('loss').textContent = Math.abs(w) > 1e6 ? '∞' : V.fmt(w * w, 4);
    }
    function step() { w = w - lr * 2 * w; n++; trail.push(w); if (trail.length > 40) trail.shift(); draw(); return Math.abs(w) > 1e-3 && Math.abs(w) < 50 && n < 200; }
    function reset() { w = 2.6; n = 0; trail = [w]; loop.stop(); play.textContent = 'Play'; draw(); }
    var acc = 0, play = fig.querySelector('[data-act=play]');
    var loop = V.loop(function (dt) { acc += dt; if (acc < 0.35) return; acc = 0; if (!step()) { play.textContent = 'Play'; return false; } }, stage);
    V.bind(fig.querySelector('[data-lr]'), function (v) { lr = v; reset(); }, { fmt: function (v) { return v.toFixed(2); } });
    fig.querySelector('[data-act=step]').addEventListener('click', step);
    fig.querySelector('[data-act=reset]').addEventListener('click', reset);
    play.addEventListener('click', function () { loop.toggle(); play.textContent = loop.running ? 'Pause' : 'Play'; });
    V.onTheme(draw);
    V.onResize(stage, draw);
  };

  /* 24. Attention heatmap + bars */
  D.attn = function (d) {
    var fa = d.fig, st = fa.querySelector('[data-stage]');
    var toks = ['The', 'cat', 'sat', 'down'];
    var S = [[2.0, 0.2, 0.1, 0.0], [0.6, 2.2, 0.4, 0.1], [0.3, 1.8, 1.2, 0.2], [0.1, 0.9, 1.6, 1.0]];
    var masked = function (row, i) { return row.map(function (s, j) { return j <= i ? s : -Infinity; }); };
    function weights(t) { return S.map(function (row, i) { return V.softmax(masked(row, i), t); }); }
    var hmBox = Kit.h('div'), barBox = Kit.h('div'), temp = 1, hm, bars;
    st.appendChild(Kit.h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' }, [hmBox, barBox]));
    /* Dựng lại theo bề rộng thật (ô heatmap ≤ 52, thanh ≤ 560 đơn vị) để chữ không bị thu nhỏ dưới 11px trên điện thoại. */
    function buildAttn() {
      var Wd = Math.max(200, hmBox.clientWidth || 560), W = weights(temp);
      V.clear(hmBox); V.clear(barBox);
      hm = V.heatmap(hmBox, W, { rows: toks, cols: toks, min: 0, max: 1, values: true, cell: Math.min(52, Math.floor((Wd - 74) / 4)), maxW: 300, label: 'Causal attention weights' });
      bars = V.bars(barBox, W[3], { labels: toks, max: 1, w: V.innerW(barBox, 200, 560), labelW: 64, label: 'Attention of the last token' });
    }
    buildAttn();
    V.bind(fa.querySelector('[data-temp]'), function (t) { temp = t; var W = weights(t); hm.update(W); bars.update(W[3]); }, { fmt: function (v) { return v.toFixed(1); } });
    V.onResize(hmBox, buildAttn, { key: function (w) { return Math.round(Math.min(560, w) / 16); } });
  };

  /* 25. Matrix + arcs + masked heatmap */
  D.matrix = function (d) {
    var fm = d.fig, sm = fm.querySelector('[data-stage]');
    var tk = ['A', 'B', 'C'], Qm = [[1, 0], [0, 1], [1, 1]], Km = [[1, 0], [0, 2], [1, 1]], sel = 2;
    var pan = Kit.h('div', { class: 'k-viz__panels' }); sm.appendChild(pan);
    var p1 = Kit.h('div', { class: 'k-viz__panel' }), p2 = Kit.h('div', { class: 'k-viz__panel' }), p3 = Kit.h('div', { class: 'k-viz__panel' });
    pan.appendChild(p1); pan.appendChild(p2); sm.appendChild(p3);
    function wts() { return Qm.map(function (q, i) { var w = V.softmax(Km.map(function (k, j) { return j <= i ? V.dot(q, k) / Math.SQRT2 : -Infinity; })); return w.map(function (x, j) { return j <= i ? x : null; }); }); }
    var hmm = V.heatmap(p2, wts(), { rows: tk, cols: tk, min: 0, max: 1, values: true, cell: 44, maxW: 220, label: 'Masked weights' });
    var ar = V.arcs(p3, tk, { gap: 90, h: 130, maxW: 360, label: 'Arcs' });
    function upd() { var W = wts(); hmm.update(W); hmm.focus(sel); ar.update(sel, W[sel], { values: true }); }
    V.matrix(p1, Qm, { name: 'Q', rows: tk, cols: ['d1', 'd2'], editable: true, step: 0.5, onChange: function (m) { Qm = m; upd(); } });
    ar.onPick(function (i) { sel = i; upd(); });
    upd();
  };

  /* 26. Log scale + minor ticks, compact numbers, clip, arrow, halo, grouped bars, onResize */
  D['log-log'] = function (d) {
    var fl = d.fig, sl = fl.querySelector('[data-stage]');
    var pl = Kit.h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' }); sl.appendChild(pl);
    var pA = Kit.h('div', { class: 'k-viz__panel' }), pB = Kit.h('div', { class: 'k-viz__panel' }); pl.appendChild(pA); pl.appendChild(pB);
    var alpha = 0.076, logN = 9, Lp = function (n) { return Math.pow(8.8e13 / n, alpha); };
    function drawHelpers() {
      V.clear(pA); V.clear(pB);
      var c = V.colors(), n = Math.pow(10, logN);
      var svg = V.svg(pA, { w: 360, h: 240, label: 'Power law L(N) on log-log axes' });
      var f = V.frame(svg, { m: { l: 40, b: 36, t: 12, r: 12 } });
      var x = V.log([1e6, 1e12], [f.x0, f.x1]), y = V.log([1, 6], [f.y0, f.y1]);
      V.axes(svg, { x: x, y: y, frame: f, xTicks: x.ticks().filter(function (v, i) { return i % 2 === 0; }), yTicks: [1, 2, 3, 4, 6], fmtX: V.compact, xMinor: true, grid: 'both', xLabel: 'N (log scale)', yLabel: 'L (log)' });
      V.line(V.clip(svg, f), V.fn(function (t) { return Lp(Math.pow(10, t)); }, [5, 13]).map(function (p) { return [Math.pow(10, p[0]), p[1]]; }), { x: x, y: y, color: c.c1, width: 2.5 });
      var px = x(n), py = y(Lp(n));
      V.circle(svg, px, py, { r: 5, color: c.c2 });
      var s = px > f.x1 - 100 ? -1 : 1;   // gần mép phải: nhãn sang trái, không tràn khung
      V.el('line', { x1: px + s * 40, y1: py - 34, x2: px + s * 7, y2: py - 6, stroke: c.c2, 'stroke-width': 1.5, 'marker-end': V.arrow(svg, { color: c.c2 }) }, svg);
      V.text(svg, px + s * 42, py - 38, 'N = ' + V.compact(n), { class: 'k-t-strong k-t-halo', 'text-anchor': s < 0 ? 'end' : 'start' });
      var svgB = V.svg(pB, { w: 360, h: 240, label: 'Grouped bars: two series for four groups' });
      var fb = V.frame(svgB, { m: { l: 36, b: 28, t: 12, r: 8 } }), yb = V.linear([0, 0.6], [fb.y0, fb.y1]), band = V.band(4, [fb.x0, fb.x1], 0.25);
      V.axes(svgB, { x: V.linear([0, 1], [fb.x0, fb.x1]), y: yb, frame: fb, xTicks: [], yTicks: [0, 0.2, 0.4, 0.6] });
      V.groupedBars(svgB, [[0.4, 0.15], [0.3, 0.25], [0.2, 0.55], [0.1, 0.05]], { band: band, y: yb });
      ['A', 'B', 'C', 'D'].forEach(function (t, i) { V.text(svgB, band.center(i), fb.y0 + 16, t, { 'text-anchor': 'middle', class: 'k-t-strong' }); });
      fl.querySelector('[data-k=n]').textContent = V.compact(n);
      fl.querySelector('[data-k=l]').textContent = V.fmt(Lp(n), 3);
    }
    V.bind(fl.querySelector('[data-logn]'), function (v) { logN = v; drawHelpers(); }, { fmt: function (v) { return V.compact(Math.pow(10, v)); } });
    Kit.$$('[data-a]', fl).forEach(function (b) {
      b.addEventListener('click', function () {
        alpha = +b.getAttribute('data-a');
        Kit.$$('[data-a]', fl).forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        drawHelpers();
      });
    });
    drawHelpers();
    V.onTheme(drawHelpers);
    V.onResize(pA, drawHelpers);
  };

  function build(root) { V = Kit.viz; Kit.$$('[data-viz-demo]', root).forEach(function (fig) {
    if (fig.__demo) return;
    fig.__demo = true;
    var name = fig.getAttribute('data-viz-demo'), stage = fig.querySelector('[data-stage]');
    if (!D[name]) { console.warn('viz-gallery: no demo named', name); return; }
    var d = {
      fig: fig, stage: stage, q: function (s) { return fig.querySelector(s); },
      out: function (k, t) { var e = fig.querySelector('[data-k="' + k + '"]'); if (e) V.put(e, t); },
      bind: function (k, fn, fmt) { return V.bind(fig.querySelector('[data-in="' + k + '"]'), fn, { fmt: fmt }); },
      act: function (k, fn) { fig.querySelector('[data-act="' + k + '"]').addEventListener('click', fn); },
      /** Vẽ theo bề rộng thật, vẽ lại khi khung đổi cỡ; phần vẽ nằm trong một hộp riêng ở đầu stage. */
      redraw: function (fn) {
        var host = h('div'), real = d.stage, draw = function () { V.clear(host); d.stage = host; try { fn(V.innerW(host, 280, 820)); } finally { d.stage = real; } };
        real.appendChild(host); draw();
        V.onResize(host, draw, { key: function () { return Math.round(V.innerW(real) / 8); } });
      }
    };
    D[name](d);
  }); }
  // Hình nằm trong <template> của lưới gallery: chỉ vẽ khi tấm chi tiết mở lần đầu (Kit.viz cũng chỉ nạp khi ấy).
  Kit.on('mount', function (m) { build(m.root); });
  if (Kit.viz) build(document);
});
