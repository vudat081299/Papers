/* demo/viz-gallery.js — mẫu sống của từng loại hình trong Kit.viz, cho kit.html.
   Mỗi mẫu là một hàm trong bảng D, chạy trên khung HTML figure.k-viz[data-viz-demo="tên"] có sẵn tiêu đề, điều khiển, readout, chú thích.
   Thêm mẫu: một hàm D['tên'] = function (d) {…} + một khung. d: {fig, stage, q(sel), out(key, text), bind(key, fn, fmt), act(key, fn), redraw(fn)}.
   Mọi số tính từ công thức ghi ngay tại chỗ; chỉ dữ liệu ví dụ (điểm, từ, điểm chấm) là chọn tay. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V, h = Kit.h, D = {};
  var SOFT = 'color-mix(in oklab, var(--viz-3) 35%, var(--viz-4))';   // ngọc nhạt mà nét vẫn ≥ 3:1 trên nền
  function relu(z) { return Math.max(0, z); }
  function sig(z) { return 1 / (1 + Math.exp(-z)); }
  function f2(v) { return V.fmt(v, 2); }
  function press(list, on) { list.forEach(function (b) { b.setAttribute('aria-pressed', String(b === on)); }); }

  /* 1. Mạng 4–6–6–3 nhận ảnh 2 × 2: hai lớp ẩn σ, đầu ra softmax. Weight học bằng gradient descent trên sáu ảnh có đúng hai ô sáng, làm tròn 1 chữ số;
     cột cuối mỗi hàng là bias. Một lớp tuyến tính không làm được: tổng điểm "row" trên hai ảnh hàng, hai ảnh cột, hai ảnh chéo luôn bằng nhau. */
  D['neural-net'] = function (d) {
    var NET = [
      [[-2.1, 2.1, 2.1, -2.1, -2.6], [1.7, -1.7, 1.7, -1.7, -2.2], [-1.7, 1.7, -1.7, 1.7, 2.2], [-1.7, 1.7, -1.7, 1.7, -2.2], [-2.1, 2.1, 2.1, -2.1, 2.6], [1.7, -1.7, 1.7, -1.7, 2.2]],
      [[0.2, -1.9, 1.9, -1.9, -0.2, 1.9, -1.8], [-2.4, 0.3, -0.2, 0.3, 2.4, -0.2, -0.9], [-0.1, 1.9, -2, 1.9, 0, -2, 2], [2.5, -0.1, 0.1, -0.1, -2.5, 0.1, 1.1], [2.5, -0.2, 0.2, -0.2, -2.5, 0.2, 1], [-2.3, -1.7, 1.7, -1.7, 2.3, 1.7, -3.8]],
      [[2.2, 1.8, -2.4, -2.1, -2, 4, -1.2], [-3.4, 1.2, 3.4, -1, -1.1, -2.3, 1.6], [1.2, -2.9, -1, 3.1, 3.1, -1.8, -0.7]]];
    var N = [4, 6, 6, 3], NAME = ['row', 'column', 'diagonal'], PAT = [['1100', '0011'], ['0101', '1010'], ['0110', '1001']], POS = ['top left', 'top right', 'bottom left', 'bottom right'];
    var x = [0, 1, 0, 1], g, gl, outT, btn = Kit.$$('[data-pat]', d.fig);
    function run() {
      var a = [x];
      NET.forEach(function (M, l) { var z = M.map(function (r) { return V.dot(r, a[l].concat(1)); }); a.push(l < 2 ? z.map(sig) : V.softmax(z)); });
      return a;
    }
    /** Đi ngược từ đáp án: ở mỗi lớp lấy neuron có weight × activation lớn nhất. */
    function path(a) { for (var p = [V.argmax(a[3])], l = 2; l >= 0; l--) p.unshift(V.argmax(NET[l][p[0]].slice(0, -1).map(function (w, j) { return w * a[l][j]; }))); return p; }
    function glyph(p, cx, cy, on) { [0, 1, 2, 3].forEach(function (i) { V.el('rect', { x: cx - 9 + i % 2 * 10, y: cy - 9 + (i >> 1) * 10, width: 8, height: 8, rx: 2, style: 'fill: ' + (on(i) ? 'var(--viz-4)' : 'var(--viz-grid)') }, p); }); }
    function sync() {
      var a = run(), hot = path(a), n = {}, E = [], top = V.argmax(a[3]);
      a.forEach(function (r, l) { r.forEach(function (v, i) {
        var o = n[l + '.' + i] = { text: l ? f2(v).replace(/^0(?=\.)/, l < 3 ? '' : '0') : String(v), level: v, on: hot[l] === i };
        if (l && l < 3) o.text = V.fmt(v, 1);
        if (!l) { o.pressed = !!v; o.aria = 'Pixel ' + POS[i] + ' = ' + v + ', press to flip'; }
      }); });
      NET.forEach(function (M, l) {
        var C = M.map(function (r) { return r.slice(0, -1).map(function (w, j) { return w * a[l][j]; }); }), hi = Math.max.apply(null, [].concat.apply([], C).map(Math.abs));
        C.forEach(function (r, i) { r.forEach(function (c, j) {
          var s = Math.abs(c) / hi, on = hot[l] === j && hot[l + 1] === i;
          E.push({ from: l + '.' + j, to: (l + 1) + '.' + i, color: on ? 'c2' : s > 0.45 ? 'viz-4' : 'viz-3', width: on ? 2.6 : 0.7 + 1.7 * s * s, opacity: on ? 1 : 0.24 + 0.5 * s, z: on ? 2 : s });
        }); });
      });
      E.sort(function (p, q) { return p.z - q.z; });
      g.update({ nodes: n }); g.setEdges(E);
      V.clear(gl); gl.at.forEach(function (p, i) { glyph(gl, p[0], p[1], function (k) { return i < 4 ? k === i : PAT[i - 4][0][k] === '1'; }); });
      outT.forEach(function (t, i) { t.setAttribute('class', 'k-t-halo' + (i === top ? ' k-t-strong' : '')); });
      var key = x.join(''), cls = PAT.findIndex(function (p) { return p.indexOf(key) >= 0; });
      btn.forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === cls)); });
      d.out('y', NAME[top] + ' (' + f2(a[3][top]) + ')'); d.out('p', POS[hot[0]] + ' → h' + (hot[1] + 1) + ' → g' + (hot[2] + 1) + ' → ' + NAME[top]); d.out('seen', cls < 0 ? 'no' : 'yes');
    }
    d.redraw(function (W) {
      var nar = W < 520, H = nar ? 340 : 352, svg = V.svg(d.stage, { w: W, h: H, minFont: true, label: 'Neural network with four pixels, two hidden layers of six neurons and three outputs' });
      var X = nar ? [48, W * 0.38, W * 0.65, W - 44] : [W * 0.115, W * 0.36, W * 0.61, W * 0.84], cy = H / 2 - 6, gap = nar ? 49 : 52, r = nar ? 17 : 18;
      var Y = function (l, i) { return cy + (i - (N[l] - 1) / 2) * (l === 3 && nar ? 70 : gap); }, nodes = [];
      N.forEach(function (k, l) { V.range(k).forEach(function (i) { nodes.push({ id: l + '.' + i, x: X[l], y: Y(l, i), r: l === 3 ? r + 2 : r, level: 0, onClick: l ? null : function () { x[i] = 1 - x[i]; sync(); } }); }); });
      g = V.graph(svg, nodes, [], { curve: true, arrow: false });
      gl = V.el('g', { 'pointer-events': 'none' }, svg);
      gl.at = V.range(4).map(function (i) { return [nar ? 14 : X[0] - 42, Y(0, i)]; }).concat(nar ? [] : V.range(3).map(function (i) { return [X[3] + 40, Y(3, i)]; }));
      outT = NAME.map(function (t, i) { return V.text(svg, nar ? X[3] : X[3] + 56, Y(3, i) + (nar ? 34 : 4), t, { 'text-anchor': nar ? 'middle' : 'start' }); });
      ['pixels', 'hidden 1', 'hidden 2', 'output'].forEach(function (t, l) { V.text(svg, X[l], H - 6, t, { 'text-anchor': 'middle', class: 'k-t-muted' }); });
      sync();
    });
    V.hold(d.q('.k-readouts'), { y: 'diagonal (0.98)', p: 'bottom right → h4 → g4 → diagonal', seen: 'yes' });
    V.onTheme(function () { if (g) sync(); });
    btn.forEach(function (b, i) { b.addEventListener('click', function () { var k = x.join('') === PAT[i][0] ? 1 : 0; x = PAT[i][k].split('').map(Number); sync(); }); });
  };

  /* 2. Computational graph: u = w·x, ŷ = u + b, L = (ŷ − t)²; backward theo chain rule. Mở đầu ở bước cuối: đủ giá trị và gradient */
  D['comp-graph'] = function (d) {
    var x = 2, b = 1, t = 4, w = 0.5, step = 6, g, over, at, P, next = d.q('[data-act=next]');
    function sync() {
      var u = w * x, y = u + b, L = (y - t) * (y - t), dy = 2 * (y - t), F = V.fmt, s = step;
      var f = function (a, c, k, txt) { return { from: a, to: c, text2: txt && s >= k ? txt : null, color2: 'c1', on: s === k, color: s === k ? 'c1' : 'viz-axis', width: 1.5 }; };
      var back = [['l', 'p', 'ŷ', dy, 4], ['p', 'm', 'u', dy, 5], ['p', 'b', 'b', dy, 5], ['m', 'x', 'x', dy * w, 6], ['m', 'w', 'w', dy * x, 6]].filter(function (e) { return s >= e[4]; });
      g.update({ nodes: { w: { text: F(w) }, m: { on: s === 1 || s === 6 }, p: { on: s === 2 || s === 5 }, l: { on: s === 3 || s === 4, color: s === 4 ? 'c2' : 'c1' } } });
      g.setEdges([f('x', 'm', 1), f('w', 'm', 1), f('m', 'p', 1, 'u = ' + F(u)), f('b', 'p', 2), f('p', 'l', 2, 'ŷ = ' + F(y)), f('t', 'l', 3)]
        .concat(back.map(function (e) { return { id: 'back-' + e[2], from: e[0], to: e[1], bend: P.bend[e[2]], dash: '4 3', color: 'c2', width: s === e[4] ? 2.6 : 1.5, opacity: s === e[4] ? null : .5 }; })));
      V.clear(over);
      back.forEach(function (e) {
        var p = P[e[0]], q = P[e[1]], k = P.bend[e[2]], D0 = Math.hypot(q[0] - p[0], q[1] - p[1]);
        V.chip(over, (p[0] + q[0]) / 2 + (q[1] - p[1]) / D0 * k, (p[1] + q[1]) / 2 - (q[0] - p[0]) / D0 * k, '∂L/∂' + e[2] + ' = ' + F(e[3]), { color: 'c2' });
      });
      // Trong thẻ L: parabol e² với e = ŷ − t, chấm là chỗ đang đứng
      var c = P.l, X = V.linear([-7, 7], [c[0] - 60, c[0] + 60]), Y = V.linear([0, 49], [c[1] + 32, c[1] - 12]);
      V.text(over, c[0] - 62, c[1] - 24, s >= 3 ? 'L = ' + F(L) : 'L', { class: 'k-t-strong' });
      V.text(over, c[0] + 62, c[1] - 24, '(ŷ − t)²', { 'text-anchor': 'end', class: 'k-t-muted' });
      V.line(over, V.fn(function (e) { return e * e; }, [-7, 7], 40), { x: X, y: Y, color: 'viz-3', width: 1.9, area: true, y0: 0 });
      if (s >= 3) V.marker(over, 'dot', X(y - t), Y(L), { r: 4.5, color: 'c2', halo: s === 3 || s === 6 });
      d.out('step', ['Start', 'Forward: multiply', 'Forward: add', 'Forward: loss', 'Backward: loss', 'Backward: add', 'Backward: multiply'][s]);
      d.out('loss', s >= 3 ? F(L) : '—'); d.out('grad', s >= 6 ? F(dy * x) : '—');
      next.textContent = s === 6 ? 'Step through' : 'Next step';
    }
    d.redraw(function (W) {
      var wide = W >= 600;
      P = wide ? { x: [W * 0.09, 74], w: [W * 0.09, 236], m: [W * 0.36, 155], b: [W * 0.40, 292], p: [W * 0.60, 155], l: [W - 86, 155], t: [W - 86, 292], bend: { 'ŷ': -66, u: -66, b: 32, x: -34, w: 34 } }
        : { x: [36, 34], w: [W - 72, 34], m: [W * 0.5, 168], b: [W - 34, 292], p: [W * 0.5, 292], l: [W * 0.5, 428], t: [W - 30, 428], bend: { 'ŷ': 60, u: 60, b: 34, x: 34, w: -34 } };
      var svg = V.svg(d.stage, { w: W, h: wide ? 326 : 482, minFont: true, label: 'Computational graph of the squared error, forward values and backward gradients' });
      var n = function (id, text, sub, o) { return Object.assign({ id: id, x: P[id][0], y: P[id][1], text: text, sub: sub, r: 25 }, o); }, io = { io: true };
      g = V.graph(svg, [n('x', x, 'x', io), n('w', '', 'w', io), n('m', '×', '', { r: 27 }), n('b', b, 'b', io), n('p', '+', '', { r: 27 }), n('l', '', '', { shape: 'box', w: 146, h: 92, color: 'c1' }), n('t', t, 't', io)], []);
      over = V.el('g', { 'pointer-events': 'none' }, svg);
      sync();
    });
    next.addEventListener('click', function () { step = step === 6 ? 0 : step + 1; sync(); });
    d.act('reset', function () { step = 6; sync(); });
    V.hold(d.q('.k-readouts'), { step: 'Backward: multiply', loss: '88.88', grad: '−88' });
    d.bind('w', function (v) { w = v; if (g) sync(); });
  };

  /* 3. Phép cộng vector trên embedding 2-D; ứng viên gần nhất đo bằng khoảng cách Euclid (bỏ ba từ của phép tính) */
  D.embedding = function (d) {
    var P = { man: [-2.4, -1.6], king: [-1.2, 1.8], woman: [1.4, -2], queen: [2.6, 1.5] };
    var MORE = { apple: [-4, 2.9], pear: [-3.3, 3.4], grape: [-4.3, 2.1], river: [4, -3.3], lake: [3.4, -2.5], sea: [4.5, -2], cloud: [0.6, 3.2], stone: [4.1, 3.1], lamp: [-3.9, -3] };
    Object.assign(P, MORE);
    d.redraw(function (W) {
      var svg = V.svg(d.stage, { w: W, h: Kit.clamp(W * 0.55, 290, 420), minFont: true, label: 'Word embeddings on a plane: the vector king minus man, placed at woman, ends next to queen' });
      var f = V.frame(svg, { m: { l: 34, r: 12, t: 12, b: 28 } }), x = V.linear([-5, 5], [f.x0, f.x1]), y = V.linear([-4, 4], [f.y0, f.y1]);
      V.axes(svg, { x: x, y: y, frame: f, xTicks: V.range(11).map(function (i) { return i - 5; }), yTicks: V.range(9).map(function (i) { return i - 4; }), grid: 'both', fmtX: even, fmtY: even });
      function even(v) { return v % 2 ? '' : V.fmt(v); }
      var under = V.clip(svg, f), s;
      function side(a, b) { V.el('line', { class: 'k-dash-flow', x1: x(a[0]), y1: y(a[1]), x2: x(b[0]), y2: y(b[1]), 'stroke-width': 1.6, 'stroke-dasharray': '4 4', style: { stroke: 'var(--viz-3)' } }, under); }
      function vec(a, b, c, to, dash) { V.vector(under, x(a[0]), y(a[1]), x(b[0]), y(b[1]), { color: c, width: 2.75, head: 12, dash: dash, from: 8, to: to }); }
      function sync() {
        var r = [P.woman[0] + P.king[0] - P.man[0], P.woman[1] + P.king[1] - P.man[1]], best = null, bd = 1e9;
        Object.keys(P).forEach(function (k) { if (/^(man|king|woman)$/.test(k)) return; var q = Math.hypot(P[k][0] - r[0], P[k][1] - r[1]); if (q < bd) { bd = q; best = k; } });
        var gap = Math.hypot(x(P[best][0]) - x(r[0]), y(P[best][1]) - y(r[1])), hit = gap < 12;   // mũi tên chạm đúng chấm: không vẽ thêm mốc kết quả
        V.clear(under);
        V.el('path', { d: V.path([P.man, P.king, r, P.woman], x, y) + 'Z', style: { fill: 'var(--viz-3)' }, 'fill-opacity': .13 }, under);
        side(P.man, P.woman); side(P.king, r);
        if (!hit) V.el('line', { x1: x(r[0]), y1: y(r[1]), x2: x(P[best][0]), y2: y(P[best][1]), class: 'k-leader', style: { stroke: 'var(--c3)' } }, under);
        vec(P.man, P.king, 'c1', 8); vec(P.woman, r, 'c3', hit ? 9 : 7, '7 4');
        var seg = function (a, b) { return [x(a[0]), y(a[1]), x(b[0]), y(b[1]), 3]; }, pts = Object.keys(P).map(function (k) {
          var more = k in MORE, on = k === best;
          return { id: k, x: P[k][0], y: P[k][1], label: k, drag: true, on: on, r: on ? 7.5 : more ? 5 : 7, color: on ? 'c3' : !more ? 'c1' : /cloud|stone|lamp/.test(k) ? 'viz-axis' : 'viz-3', labelClass: more && !on ? 'k-t-muted' : null, labelColor: on ? 'c3' : null };
        });
        if (!hit && Math.abs(r[0]) <= 5 && Math.abs(r[1]) <= 4) pts.push({ id: 'r', x: r[0], y: r[1], label: 'result', mark: 'ring', r: 5, color: 'c3', prefer: ['n', 'e'] });
        var a = { segs: [seg(P.man, P.king), seg(P.woman, r), seg(P.king, r), seg(P.man, P.woman)] };
        if (s) s.update(pts, a); else s = V.scatter(svg, pts, Object.assign({ x: x, y: y, step: 0.1, onMove: function (id, a, b) { P[id] = [a, b]; sync(); } }, a));
        d.out('r', '(' + V.fmt(r[0], 1) + ', ' + V.fmt(r[1], 1) + ')'); d.out('near', best); d.out('dist', f2(bd));
      }
      sync();
    });
    V.legend(d.stage, [{ label: 'king − man', kind: 'line' }, { label: 'same vector, placed at woman', kind: 'dash', color: 'c3' }, { label: 'nearest word', kind: 'dot', color: 'c3' }]);
  };

  /* 4. Đường thẳng khớp dữ liệu: gradient descent trên x đã chuẩn hoá, so với nghiệm OLS. Dải quanh đường: ± √MSE của chính step ấy */
  D['line-fit'] = function (d) {
    var P = [1, 2.6, 1.9, 3.6, 2.4, 4.7, 5, 3.8, 5.9, 4.6, 6.7, 5.8, 7.5, 6.9, 8.6].map(function (v, i) { return [0.5 + i / 2, v]; }), K = 40, k = 12, gd;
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
    V.legend(d.stage, [{ label: 'data', kind: 'dot' }, { label: 'model at this step', kind: 'line', color: 'c2' }, { label: '± √MSE', kind: 'band', color: 'c2' }, { label: 'residual', kind: 'line', color: 'viz-axis' }, { label: 'least-squares fit', kind: 'dash', color: 'viz-ink' }]);
    d.redraw(function () {
      V.clear(A); V.clear(B);
      var W = V.innerW(A, 240), s1 = V.svg(A, { w: W, h: 270, minFont: true, label: 'Data points, current line and least-squares line' }), s2 = V.svg(B, { w: W, h: 270, minFont: true, label: 'Loss above the minimum per step, log scale' });
      var f = V.frame(s1, { m: { l: 40, r: 10, t: 12, b: 40 } }), x = V.linear([0, 8], [f.x0, f.x1]), y = V.linear([0, 10], [f.y0, f.y1]);
      V.axes(s1, { x: x, y: y, frame: f, xLabel: 'x', yLabel: 'y', xTicks: 4, yTicks: 5 });
      var lines = V.clip(s1, f), sc;
      var f2b = V.frame(s2, { m: { l: 58, r: 12, t: 12, b: 40 } }), xs = V.linear([0, K], [f2b.x0, f2b.x1]), ys = V.log([1e-5, 100], [f2b.y0, f2b.y1]);
      V.axes(s2, { x: xs, y: ys, frame: f2b, xLabel: 'step', yLabel: 'L − L min', xTicks: 4, fmtY: function (v) { return V.pow10(Math.round(Math.log10(v))); } });
      var curve = V.el('g', null, s2);
      function sync() {
        var r = fit(), q = r.hist[k], m = r.line(q), o = r.line(r.ols), e = Math.sqrt(q.L), left = Math.max(1e-5, q.L - r.min);
        V.clear(lines); V.clear(curve);
        V.el('path', { d: V.path([[0, m(0) + e], [8, m(8) + e], [8, m(8) - e], [0, m(0) - e]], x, y) + 'Z', style: { fill: 'var(--c2)' }, 'fill-opacity': .16 }, lines);
        P.forEach(function (p) { V.el('line', { x1: x(p[0]), y1: y(p[1]), x2: x(p[0]), y2: y(m(p[0])), 'stroke-width': 1.25, style: { stroke: 'var(--viz-axis)' } }, lines); });
        V.line(lines, [[0, o(0)], [8, o(8)]], { x: x, y: y, color: 'viz-ink', width: 1.5, dash: '5 4', flow: true });
        V.line(lines, [[0, m(0)], [8, m(8)]], { x: x, y: y, color: 'c2', width: 3 });
        var pts = P.map(function (p, i) { return { id: String(i), x: p[0], y: p[1], drag: 'y', aria: 'Point at x = ' + p[0] }; });
        if (sc) sc.update(pts); else sc = V.scatter(s1, pts, { x: x, y: y, step: [1, 0.1], onMove: function (id, a, b) { P[+id][1] = b; sync(); } });
        V.line(curve, r.hist.map(function (e, i) { return [i, Math.max(1e-5, e.L - r.min)]; }), { x: xs, y: ys, color: 'c1', width: 2.5, area: true });
        V.el('path', { class: 'k-leader k-dash-flow', fill: 'none', d: 'M' + xs(k) + ',' + ys(left) + 'V' + f2b.y0, style: { stroke: 'var(--c2)' } }, curve);
        V.marker(curve, 'dot', xs(k), ys(left), { color: 'c2', r: 6.5, halo: true });
        d.out('loss', V.fmt(q.L, 3)); d.out('min', V.fmt(r.min, 3));
      }
      gd = sync; sync();
    });
    d.bind('k', function (v) { k = v; if (gd) gd(); });
  };

  /* 5. Hai loss của generator theo D(G(z)): −log D và log(1 − D), kèm tiếp tuyến */
  D.tangent = function (d) {
    var at = 0.1, run, A = function (t) { return Math.log(1 - t); }, B = function (t) { return -Math.log(t); };
    d.redraw(function (W) {
      var svg = V.svg(d.stage, { w: W, h: 340, minFont: true, label: 'Two generator losses against D of G of z, with tangents' }), f = V.frame(svg, { m: { l: 44, r: 14, t: 12, b: 42 } });
      var x = V.linear([0, 1], [f.x0, f.x1]), y = V.linear([-3, 4], [f.y0, f.y1]);
      V.axes(svg, { x: x, y: y, frame: f, xLabel: 'D(G(z))', yLabel: 'loss', xTicks: 5, yTicks: [-3, -2, -1, 0, 1, 2, 3, 4] });
      var c = V.clip(svg, f), dyn = V.el('g', null, svg), pa = V.fn(A, [0.001, 0.999], 300), pb = V.fn(B, [0.001, 0.999], 300);
      V.line(c, [[0, 0], [1, 0]], { x: x, y: y, color: 'viz-axis', width: 1 });
      V.line(c, pa, { x: x, y: y, color: SOFT, width: 2 });
      V.line(c, pb, { x: x, y: y, color: 'c1', width: 2.5, area: true, y0: 0 });
      V.labels(svg, [{ key: 'b', x: x(0.62), y: y(B(0.62)), r: 4, text: '−log D', color: 'c1', prefer: ['ne', 'n'] }, { key: 'a', x: x(0.62), y: y(A(0.62)), r: 4, text: 'log(1 − D)', color: 'c1', prefer: ['sw', 's'] }],
        { box: f, segs: V.segs(pa, x, y, 3).concat(V.segs(pb, x, y, 3)) });
      run = function () {
        V.clear(dyn);
        var o = { x: x, y: y, frame: f, color: 'c2', len: Math.min(230, W * 0.4) };
        V.el('line', { x1: x(at), x2: x(at), y1: y(B(at)), y2: y(A(at)), class: 'k-leader' }, dyn);
        V.tangent(dyn, A, at, Object.assign({}, o, { slope: -1 / (1 - at), width: 1.6, point: false, len: o.len * 0.6 }));
        V.marker(dyn, 'ring', x(at), y(A(at)), { r: 4.5, color: 'c2' });
        V.tangent(dyn, B, at, Object.assign({ slope: -1 / at, rise: true }, o));
        d.out('a', f2(-1 / (1 - at))); d.out('b', f2(-1 / at));
      };
      run();
    });
    V.legend(d.stage, [{ label: 'non-saturating: −log D', kind: 'area' }, { label: 'saturating: log(1 − D)', kind: 'line', color: SOFT }, { label: 'tangent at this D', kind: 'line', color: 'c2' }]);
    d.bind('at', function (v) { at = v; if (run) run(); }, f2);
  };

  /* 6. XOR: một neuron σ(8(x₁cosθ + x₂sinθ − b)) so với mạng 2–2–1 (ngưỡng 0.5). Mẫu nhỏ quanh mỗi góc: góc ấy cộng nhiễu cố định */
  D.decision = function (d) {
    var deg = 45, off = 0.5, hidden = false, run, btn = Kit.$$('[data-net]', d.fig), X = [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 0]], M = Math.log(9) / 8;   // M: khoảng cách từ ranh giới tới chỗ output bằng 0.1 / 0.9
    function net(a, b) { return relu(a + b) - 2 * relu(a + b - 1); }
    function f(a, b) { var t = deg * Math.PI / 180; return hidden ? sig(8 * (net(a, b) - 0.5)) : sig(8 * (a * Math.cos(t) + b * Math.sin(t) - off)); }
    function nz(i) { var s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }
    var cloud = [].concat.apply([], X.map(function (p, q) { return V.range(7).map(function (i) { var a = (i + nz(q * 9 + i) * .7) / 7 * 2 * Math.PI, r = .13 + .13 * nz(q * 31 + i + 5); return [p[0] + r * Math.cos(a), p[1] + r * Math.sin(a), p[2]]; }); }));
    d.redraw(function (W) {
      W = Math.min(W, 640);
      var svg = V.svg(d.stage, { w: W, h: Kit.clamp(W * .62, 300, 380), minFont: true, label: 'Decision regions over the two inputs with the four XOR points and noisy samples around them' }), F = V.frame(svg, { m: { l: 40, r: 8, t: 8, b: 38 } });
      svg.style.maxWidth = '640px'; d.stage.style.cssText = 'display: grid; justify-items: center';
      var x = V.linear([-0.42, 1.42], [F.x0, F.x1]), y = V.linear([-0.42, 1.42], [F.y0, F.y1]), box = V.clip(svg, F, null, 12);
      var bg = V.field(box, f, { x: x, y: y, frame: F, color: 'c3', max: .34 }), dyn = V.el('g', null, box), pts = V.el('g', null, svg);
      V.el('rect', { x: F.x0, y: F.y1, width: F.w, height: F.h, rx: 12, fill: 'none', style: { stroke: 'var(--viz-edge)' } }, svg);
      [0, 1].forEach(function (v) { V.text(svg, x(v), F.y0 + 16, String(v), { 'text-anchor': 'middle', class: 'k-t-mono' }); V.text(svg, F.x0 - 8, y(v) + 4, String(v), { 'text-anchor': 'end', class: 'k-t-mono' }); });
      V.text(svg, (F.x0 + F.x1) / 2, svg.H - 4, 'x₁', { 'text-anchor': 'middle', class: 'k-t-muted' }); V.text(svg, 4, (F.y0 + F.y1) / 2 + 4, 'x₂', { class: 'k-t-muted' });
      function mark(g, p, r, o) { return V.marker(g, p[2] ? 'dot' : 'square', x(p[0]), y(p[1]), Object.assign({ r: r, color: p[2] ? 'c3' : 'c1' }, o)); }
      run = function () {
        bg.update(f); V.clear(dyn); V.clear(pts);
        var t = deg * Math.PI / 180, n = hidden ? [1, 1] : [Math.cos(t), Math.sin(t)], C = hidden ? [0.5, 1.5] : [off], segs = [], scale = { x: x, y: y, frame: F };
        C.forEach(function (c) {
          [-M, M].forEach(function (e) { var l = V.boundary(dyn, n.concat(-c - e), Object.assign({ color: 'viz-axis', width: 1.25, dash: '4 4' }, scale)); if (l) l.classList.add('k-dash-flow'); });
          var b = V.boundary(dyn, n.concat(-c), Object.assign({ width: 2.75 }, scale)); if (b) segs.push(['x1', 'y1', 'x2', 'y2'].map(function (k) { return +b.getAttribute(k); }).concat(4));
        });
        cloud.forEach(function (p) { mark(pts, p, 4.5, { class: 'k-mark--mini' }); });
        var ok = 0, labs = X.map(function (p) {
          var o = f(p[0], p[1]), good = (o > 0.5) === !!p[2]; ok += good;
          mark(pts, p, 8.5, { halo: !good });
          if (!good) V.el('circle', { class: 'k-dash-flow', cx: x(p[0]), cy: y(p[1]), r: 15, fill: 'none', 'stroke-width': 1.75, 'stroke-dasharray': '4 3', style: { stroke: p[2] ? 'var(--c3)' : 'var(--c1)' } }, pts);
          return { key: p.join(''), x: x(p[0]), y: y(p[1]), r: good ? 9 : 16, text: f2(o) + (good ? ' ✓' : ' ✗'), prefer: ['e', 'w', 'n'] };
        });
        V.labels(pts, labs, { box: F, segs: segs, boxes: labs.map(function (l) { return { x: l.x, y: l.y, r: l.r }; }).concat(cloud.map(function (p) { return { x: x(p[0]), y: y(p[1]), r: 3 }; })) });
        d.out('ok', ok + ' / 4');
      };
      run();
    });
    V.legend(d.stage, [{ label: 'class 0', kind: 'square' }, { label: 'class 1', kind: 'dot', color: 'c3' }, { label: 'boundary (output 0.5)', kind: 'line', color: 'viz-ink' }, { label: 'output 0.1 and 0.9', kind: 'dash', color: 'viz-axis' }]);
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
    var name = 'vertical', at = [1, 4], btn = Kit.$$('[data-kernel]', d.fig), play = d.q('[data-act=play]');
    function conv(K) { return V.range(5).map(function (r) { return V.range(5).map(function (c) { var s = 0; K.forEach(function (row, i) { row.forEach(function (k, j) { s += k * img[r + i][c + j]; }); }); return +s.toFixed(4); }); }); }
    function panel(area, t, cls) { var b = h('div', { class: 'k-viz__panel' + (cls || ''), style: 'grid-area: ' + area }, h('p', { class: 'k-label' }, t)); row.appendChild(b); return b; }
    /* Thang màu của kernel và feature map chừa 30% ở hai đầu: ô đậm nhất vẫn đúng tông ngọc / san hô. */
    function soft(o, M) { o.max = 1.3 * Math.max.apply(null, [].concat.apply([], M).map(Math.abs)); o.min = -o.max; return M; }
    var row = h('div', { class: 'k-viz__link' }); d.stage.appendChild(row);
    var ki = function (v) { return name === 'blur' ? '1/9' : V.fmt(v); }, one = function (v) { return v ? V.fmt(v, 1) : '0'; };
    var go = function (r, c) { move(r, c); setPlay(false); };
    var oB = { diverging: true, fmt: ki, label: 'Kernel' }, oC = { diverging: true, fmt: one, label: 'Feature map', onMove: go };
    var A = V.windowGrid(panel('a', 'Image 7 × 7'), img, { win: 3, gray: 'ink', min: 0, max: 1, fmt: one, label: 'Image, 3 by 3 window', onMove: go });
    var B = V.windowGrid(panel('k', 'Kernel', ' k-viz__card'), soft(oB, KS[name]), oB), C = V.windowGrid(panel('b', 'Feature map 5 × 5'), soft(oC, conv(KS[name])), oC);
    var over = V.el('svg', { class: 'k-svg k-viz__over', 'aria-hidden': 'true' }, row), cone, ray;
    /* Tia từ khung 3 × 3 tới ô ra: sang ngang, hoặc đi xuống khi màn hẹp xếp dọc. */
    function rays() {
      var o = row.getBoundingClientRect(), a = A.rect(at[0], at[1], 3, 3), b = C.rect(at[0], at[1]), v = b.y0 > a.y1;
      if (!o.width) return;
      var p = v ? [a.y1 - o.top, a.x0 - o.left, a.x1 - o.left] : [a.x1 - o.left, a.y0 - o.top, a.y1 - o.top], q = v ? [b.y0 - o.top, b.x0 - o.left, b.x1 - o.left] : [b.x0 - o.left, b.y0 - o.top, b.y1 - o.top];
      var s = function (i) { return 'M' + (v ? [p[i], p[0]] : [p[0], p[i]]).map(Math.round) + 'L' + (v ? [q[i], q[0]] : [q[0], q[i]]).map(Math.round); };
      if (!cone) { cone = V.ribbon(over, p, q, { straight: true, vertical: v }); cone.setAttribute('fill', 'var(--c3)'); cone.setAttribute('fill-opacity', .15); ray = V.el('path', { class: 'k-ribbon k-ribbon--edge' }, over); }
      cone.setAttribute('d', V.ribbon.d(p, q, { straight: true, vertical: v })); ray.setAttribute('d', s(1) + s(2));
    }
    function move(r, c) {
      at = [r, c]; A.move(r, c); C.move(r, c); rays();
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
    btn.forEach(function (b) { b.addEventListener('click', function () { name = b.getAttribute('data-kernel'); press(btn, b); B.update(soft(oB, KS[name])); C.update(soft(oC, conv(KS[name]))); move(at[0], at[1]); }); });
    move(at[0], at[1]);
    V.onResize(row, rays, { key: function () { return Math.round(row.clientWidth); } });
  };

  /* 8. Stride và padding */
  D.stride = function (d) {
    var p = { n: 7, k: 3, p: 1, s: 2 }, s = V.stride(d.stage, p);
    Object.keys(p).forEach(function (key) { d.bind(key, function (v) {
      p[key] = v; s.update(p);
      var r = s.out();
      d.out('out', String(r.out)); d.out('f', r.out ? '⌊(' + p.n + ' − ' + p.k + ' + 2·' + p.p + ') / ' + p.s + '⌋ + 1' : 'no position'); d.out('left', String(r.left));
    }); });
    V.hold(d.q('.k-readouts'), { out: '88', f: '⌊(32 − 7 + 2·3) / 4⌋ + 1', left: '8' });
  };

  /* 9. Gradient qua L layer: mỗi layer thường nhân g; block x + F(x) với F′ = 0.1·g nhân (1 + 0.1·g) */
  D['log-bars'] = function (d) {
    var L = 20, g = 0.5, run;
    d.redraw(function (W) {
      var box = h('div'); d.stage.appendChild(box);
      run = function () {
        V.clear(box);
        var svg = V.svg(box, { w: W, h: 356, minFont: true, label: 'Gradient size per layer without and with skip connections, log scale' }), o = { x0: 44, x1: W - 4, layers: true };
        var plain = V.range(L).map(function (i) { return Math.pow(g, L - 1 - i); }), res = V.range(L).map(function (i) { return Math.pow(1 + 0.1 * g, L - 1 - i); });
        var e = function (v) { return v < 0.01 || v >= 1e4 ? V.fmt(+(v / Math.pow(10, Math.floor(Math.log10(v)))).toFixed(1)) + ' × ' + V.pow10(Math.floor(Math.log10(v))) : f2(v); };
        function head(y, name, v, c) { V.text(svg, 44, y, name, { class: 'k-t-strong' }); V.text(svg, W - 4, y, 'layer 1: ' + e(v), { class: 'k-t-c', 'text-anchor': 'end', style: '--c: var(--' + c + ')' }); }
        head(14, 'Plain network', plain[0], 'c2');
        V.logBars(svg, plain, Object.assign({ dir: g > 1 ? 'up' : 'down', y: g > 1 ? 130 : 30, half: 100, decades: 6, ticks: [2, 4], color: 'c2' }, o));
        head(188, 'With skip connections', res[0], 'c1');
        var top = [2, 3, 5, 10, 20, 30, 50, 100, 200, 300, 500, 1000, 2000, 3000].filter(function (v) { return v >= res[0]; })[0], D10 = Math.log10(top), b = V.logBars(svg, res, Object.assign({ dir: 'up', y: 296, half: 90, decades: D10, ticks: [1, 2, 3].filter(function (t) { return t < D10 - .1; }), color: 'c1', skip: true }, o));
        V.text(svg, b.center(0) - b.bw / 2, b.bottom + 14, 'layer 1', { class: 'k-t-muted' }); V.text(svg, W - 4, b.bottom + 14, 'layer ' + L, { class: 'k-t-muted', 'text-anchor': 'end' });
        d.out('a', e(plain[0])); d.out('b', e(res[0]));
      };
      run();
    });
    d.bind('L', function (v) { L = v; if (run) run(); });
    d.bind('g', function (v) { g = v; if (run) run(); }, f2);
    V.hold(d.q('.k-readouts'), { a: '−8.8 × 10⁻¹⁵', b: '8888.88' });
  };

  /* 10. GAN 1-D: z ~ N(0, 1), G(z) = a·z + b nên p_G = N(b, a²); dữ liệu N(3, 0.8²), cột: 600 điểm lấy mẫu từ chính phân phối ấy; JSD tính bằng tổng Riemann */
  D.mapping = function (d) {
    var a = 1.4, b = 0.5, M = 3, S = 0.8, run, R = V.rng(7), BW = 0.2, hist = {};
    V.range(600).forEach(function () { var k = Math.floor((M + S * V.randn(R)) / BW); hist[k] = (hist[k] || 0) + 1 / 600 / BW; });
    d.redraw(function (W) {
      var H = 392, svg = V.svg(d.stage, { w: W, h: H, minFont: true, label: 'Optimal discriminator above the data and generator densities; arrows map z to G of z' }), f = V.frame(svg, { m: { l: 46, r: 14, t: 88, b: 112 } });
      var top = { x0: f.x0, x1: f.x1, y0: 58, y1: 12, w: f.w, h: 46 }, x = V.linear([-4, 7], [f.x0, f.x1]), yD = V.linear([0, 1], [58, 12]), zy = H - 24;
      V.axes(svg, { x: x, y: yD, frame: top, xTicks: [], yTicks: [0, 0.5, 1] });
      V.text(svg, f.x0 + 6, 24, 'D(x)', { class: 'k-t-strong k-t-halo' });
      V.numberLine(svg, { x: x, y: zy, ticks: [-2, -1, 0, 1, 2], name: 'z' });
      var ax = V.el('g', null, svg), dyn = V.clip(svg, { x: f.x0, y: 6, width: f.w, height: zy });
      V.text(svg, f.x0 - 24, f.y0 + 16, 'x', { 'text-anchor': 'end', class: 'k-t-strong' });
      run = function () {
        V.clear(dyn); V.clear(ax);
        var pd = function (t) { return V.normal(t, M, S); }, pg = function (t) { return V.normal(t, b, a); }, y = V.linear([0, Math.max(0.6, 1.1 * pg(b))], [f.y0, f.y1]);
        V.axes(ax, { x: x, y: y, frame: f, xTicks: 6, yTicks: 3 });
        V.text(ax, f.x0 + 6, f.y1 + 6, 'density', { class: 'k-t-muted k-t-halo' });
        var bw = x(BW) - x(0) - 1.5;
        Object.keys(hist).forEach(function (k) { V.el('rect', { x: x(k * BW) + 0.75, y: y(hist[k]), width: bw, height: f.y0 - y(hist[k]), rx: 1.5, style: 'fill: var(--viz-3); fill-opacity: .24' }, dyn); });
        V.line(dyn, V.fn(pg, [-4, 7], 260), { x: x, y: y, color: 'c2', width: 2, area: 0.34, y0: 0 });
        V.line(dyn, V.fn(pd, [-4, 7], 260), { x: x, y: y, color: 'c1', width: 2.5, area: 0.34, y0: 0 });
        [[b, pg(b), 'c2'], [M, pd(M), 'c1']].forEach(function (m) {
          V.el('line', { x1: x(m[0]), x2: x(m[0]), y1: y(m[1]), y2: f.y0, 'stroke-width': 1.25, 'stroke-dasharray': '3 3', style: 'stroke: ' + V.css(m[2]) }, dyn);
          V.marker(dyn, 'ring', x(m[0]), y(m[1]), { r: 4.5, color: m[2] });
        });
        V.line(dyn, V.fn(function (t) { return pd(t) / (pd(t) + pg(t)); }, [-4, 7], 260), { x: x, y: yD, color: 'viz-ink', width: 1.75, dash: '5 3', flow: true });
        V.mapArrows(dyn, V.range(21).map(function (i) { return -2 + i / 5; }), function (v) { return a * v + b; }, { x: x, x2: x, y0: zy, y1: f.y0 + 26, color: 'viz-4', dot: 'c2' });
        var js = 0, dx = 0.02, t, p, q, m;
        for (t = -12; t < 14; t += dx) { p = pd(t); q = pg(t); m = (p + q) / 2; js += dx * ((p > 1e-300 ? p * Math.log(p / m) : 0) + (q > 1e-300 ? q * Math.log(q / m) : 0)) / 2; }
        d.out('mean', V.fmt(b, 1)); d.out('sd', V.fmt(a, 1)); d.out('js', V.fmt(Math.max(0, js), 3));
      };
      run();
    });
    V.legend(d.stage, [{ label: 'real data, 600 samples', kind: 'area' }, { label: 'generator', kind: 'area', color: 'c2' }, { label: 'optimal D(x)', kind: 'dash', color: 'viz-ink' }]);
    d.bind('a', function (v) { a = v; if (run) run(); }, function (v) { return V.fmt(v, 1); });
    d.bind('b', function (v) { b = v; if (run) run(); }, function (v) { return V.fmt(v, 1); });
  };

  /* 11. Mọi mẫu nét của chú giải, xếp như một bảng chú giải */
  D.legend = function (d) {
    V.legend(d.stage, [['fill', 'c1', 'cột, ô đặc'], ['line', 'c1', 'đường chính'], ['dash', 'c2', 'dự đoán, so sánh'], ['dotted', 'viz-ink', 'mốc tham chiếu'], ['area', 'c1', 'đường có vùng tô'], ['band', 'c2', 'khoảng, vùng gần tốt nhất'],
      ['hatch', 'viz-axis', 'ngoài vùng đã đo'], ['masked', 'viz-axis', 'ô bị che'], ['dot', 'viz-3', 'điểm dữ liệu'], ['ring', 'c2', 'điểm mốc, đáy, đỉnh'], ['square', 'viz-5', 'mức, giá trị làm tròn'], ['box', 'c1', 'lớp thứ hai, rỗng ruột'],
      ['diamond', 'viz-5', 'kết quả tính ra'], ['star', 'c2', 'điểm tốt nhất']].map(function (k) { return { label: k[0], kind: k[0], color: k[1], note: k[2] }; }), { grid: true });
  };

  /* Đổi màu: bảng dựng sẵn cho cả hình (V.palette), và một thanh đổi màu riêng (opts.colors) */
  D.palettes = function (d) {
    var btns = Kit.$$('[data-pal]', d.fig), one = d.q('[data-act=one]'), own = false, names = ['cat', 'dog', 'fox', 'owl'], P = [[0.5, 0.25, 0.15, 0.1], [0.1, 0.6, 0.2, 0.1], [0.05, 0.15, 0.7, 0.1]];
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
    function bars() { V.clear(top); V.bars(top, P[0], { labels: names, labelW: 52, max: 0.7, fmt: f2, w: 316, colors: own ? [null, 'c3'] : [] }); V.minFont(Kit.$('svg', top)); }
    curve(); bars();
    V.heatmap(map, P, { rows: ['#1', '#2', '#3'], cols: names, labelW: 52, min: 0, max: 0.7, values: true, cell: 65, cellH: 32, minFont: true, label: 'Class probabilities of three images' });
    btns.forEach(function (e) {
      e.addEventListener('click', function () {
        var name = e.getAttribute('data-pal');
        press(btns, e); V.palette(d.fig, name === 'jade' ? null : name);
        d.out('attr', name === 'jade' ? 'none' : 'data-k-palette="' + name + '"');
      });
    });
    one.addEventListener('click', function () { own = !own; one.setAttribute('aria-pressed', String(own)); bars(); });
  };

  /* 12. Encoder – decoder đi theo stepper; xác suất = softmax của điểm chọn tay (4, 2, 1, 0.5). Màu điểm chỉ dành cho cầu nối encoder → decoder */
  D.arch = function (d) {
    var A = V.arch, body = h('div'), src = A.box('Encoder output', { note: 'Key, Value', shape: '(m, d)', step: '1 3', color: 'viz-5' }), cross = A.box('Cross-Attention', { note: 'Query', shape: '(n, d)', step: 3, hot: true });
    var enc = A.col('Encoder', [A.box('Source tokens', { shape: '(m,)', step: 1, io: true }), A.arrow(),
      A.group([A.res([A.box('Self-Attention', { shape: '(m, d)', step: 1, color: 'c1' }), A.arrow(), A.add(1)], { step: 1, label: '' }), A.arrow(), A.res([A.box('FFN', { shape: '(m, d)', step: 1, color: 'viz-3' }), A.arrow(), A.add(1)], { step: 1, label: '' })], { repeat: '× N' }), A.arrow(), src]);
    var dec = A.col('Decoder', [A.box('Target tokens so far', { shape: '(n,)', step: 2, io: true }), A.arrow(),
      A.group([A.res([A.box('Masked Self-Attention', { shape: '(n, d)', step: 2, color: 'c1' }), A.arrow(), A.add(2)], { step: 2, label: '' }), A.arrow(), A.res([cross, A.arrow(), A.add(3)], { step: 3, label: '' }), A.arrow(), A.res([A.box('FFN', { shape: '(n, d)', step: 4, color: 'viz-3' }), A.arrow(), A.add(4)], { step: 4, label: '' })], { repeat: '× N' }), A.arrow(),
      A.box('Linear + softmax', { shape: '(V,)', step: 5, color: 'viz-5', body: body })]);
    var root = A.build([enc, dec], { min: 260 });
    d.stage.appendChild(root);
    V.onResize(body, function () { V.clear(body); V.bars(body, V.softmax([4, 2, 1, 0.5]), { labels: ['mat', 'rug', 'sofa', 'roof'], max: 1, w: V.innerW(body, 180), rowH: 24, labelW: 48, color: 'viz-3', highlight: 0, accent: 'c1', label: 'Next-token probabilities' }); }, { min: 8 });
    A.link(root, src, cross, { color: 'c2' });
    var st = d.q('.k-stepper');
    function mark(k) { root.style.setProperty('--k-on', k === 3 ? 'var(--c2)' : 'var(--c1)'); A.mark(root, k, { dim: false }); }
    Kit.on('step', function (e) { if (e.el === st) mark(e.index + 1); });
    mark(1);
  };

  /* 13. Mixture of Experts: gate = softmax(logit), top-k expert, mỗi expert nhận tối đa ⌈k·T/E·hệ số⌉ token theo thứ tự */
  D.routing = function (d) {
    var T = ['The', 'cat', 'sat', 'on', 'the', 'mat'], E = 4, k = 2, cf = 1, sel = null, R = V.rng(11), g, btn = Kit.$$('[data-topk]', d.fig);
    var gate = T.map(function (_, i) { return V.softmax(V.range(E).map(function (e) { return 1.1 * V.randn(R) + (e === 0 ? 0.9 : 0); })); });
    function route() {
      var cap = Math.ceil(k * T.length / E * cf), load = V.range(E).map(function () { return 0; }), want = load.slice(), out = [];
      T.forEach(function (_, i) {
        gate[i].map(function (p, e) { return [p, e]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, k).forEach(function (q, rank) {
          want[q[1]]++;
          var drop = load[q[1]] >= cap; if (!drop) load[q[1]]++;
          out.push({ t: i, e: q[1], p: q[0], drop: drop, rank: rank });
        });
      });
      return { cap: cap, load: load, want: want, out: out };
    }
    function sync() {
      var r = route(), n = {}, dropped = r.out.filter(function (o) { return o.drop; }), max = Math.max(r.cap, T.length);
      T.forEach(function (t, i) {
        var lost = dropped.some(function (o) { return o.t === i; });
        n['t' + i] = { color: lost ? 'c2' : 'c1', on: lost || sel === i, dim: sel != null && sel !== i, pressed: sel === i, aria: 'Token ' + t + (lost ? ', loses a route' : '') + ', show its experts' };
      });
      r.want.forEach(function (w, e) { n['e' + e] = { sub: Math.min(w, r.cap) + ' / ' + r.cap, bar: { v: w, max: max, cap: r.cap, color: w > r.cap ? 'c2' : 'viz-3', over: w > r.cap ? 'c2' : 'viz-ink' }, note: sel == null ? (w > r.cap ? w - r.cap + ' dropped' : 'all kept') : 'gate ' + V.fmt(gate[sel][e], 3) }; });
      var L = r.out.map(function (o) { return { id: o.t + '-' + o.e, from: 't' + o.t, to: 'e' + o.e, curve: true, color: o.drop ? 'c2' : o.rank ? SOFT : 'viz-5', arrow: o.drop ? true : 'dot', dash: o.drop ? '7 7' : null, width: 1.25 + 4 * o.p, dim: sel != null && sel !== o.t }; });
      g.update({ nodes: n }); g.setEdges(L);
      d.out('cap', String(r.cap)); d.out('drop', dropped.length + ' / ' + r.out.length); d.out('max', String(Math.max.apply(null, r.want)));
    }
    d.redraw(function (W) {
      var svg = V.svg(d.stage, { w: W, h: 368, minFont: true, label: 'Tokens routed to experts; line width is the gate value' }), nar = W < 460;
      g = V.graph(svg, T.map(function (t, i) { return { id: 't' + i, x: nar ? 36 : 60, y: 30 + i * 61.6, text: t, shape: 'pill', w: nar ? 60 : 92, h: 36, color: 'c1', onClick: function () { sel = sel === i ? null : i; sync(); } }; })
        .concat(V.range(E).map(function (e) { return { id: 'e' + e, x: W - (nar ? 68 : 100), y: 46 + e * 92, text: nar ? 'E' + (e + 1) : 'Expert ' + (e + 1), shape: 'box', w: nar ? 126 : 184, h: 76, bar: { v: 0, max: 1 }, note: '–' }; })), []);
      sync();
    });
    V.legend(d.stage, [{ label: 'first choice', kind: 'line', color: 'viz-5' }, { label: 'second choice', kind: 'line', color: SOFT }, { label: 'dropped: expert is full', kind: 'dash', color: 'c2' }]);
    btn.forEach(function (b) { b.addEventListener('click', function () { k = +b.getAttribute('data-topk'); press(btn, b); sync(); }); });
    d.bind('cf', function (v) { cf = v; if (g) sync(); }, f2);
  };

  /* 14. Isoflop của Chinchilla: L(N, D) = 1.69 + 406.4·N^−0.34 + 410.7·D^−0.28, D = C / 6N (Hoffmann et al. 2022, phụ lục D.3) */
  D.curves = function (d) {
    var lg = 9, run, CS = [21, 22, 23], cols = [SOFT, 'viz-4', 'viz-5'], slider;
    function L(n, c) { return 1.69 + 406.4 * Math.pow(n, -0.34) + 410.7 * Math.pow(Math.pow(10, c) / (6 * n), -0.28); }
    var best = CS.map(function (c) { var b = [0, 1e9]; for (var q = 7.5; q <= 11.5; q += 0.005) { var n = Math.pow(10, q), v = L(n, c); if (v < b[1]) b = [n, v]; } return b; });
    var near = (function () { var a = null, b; for (var q = 7.5; q <= 11.5; q += 0.005) if (L(Math.pow(10, q), 22) <= best[1][1] * 1.005) { a = a || Math.pow(10, q); b = Math.pow(10, q); } return [a, b]; })();
    d.redraw(function (W) {
      var svg = V.svg(d.stage, { w: W, h: 350, minFont: true, label: 'Predicted loss against parameters at three compute budgets' }), f = V.frame(svg, { m: { l: 46, r: 14, t: 12, b: 42 } });
      var x = V.log([1e8, 1e11], [f.x0, f.x1]), y = V.linear([1.6, 3], [f.y0, f.y1]);
      V.region(svg, near, { x: x, frame: f, color: 'c2', opacity: 0.12 }); V.region(svg, [1.6e10, 1e11], { x: x, frame: f, hatch: true, opacity: 0.28 });
      V.axes(svg, { x: x, y: y, frame: f, xLabel: 'parameters N (log scale)', yLabel: 'loss', fmtX: V.compact, yTicks: 5, fmtY: function (v) { return V.fmt(v, 1); } });
      var g = V.clip(svg, f), segs = [], ref = V.refLine(svg, 1.69, { y: y, frame: f, color: 'viz-axis' });
      var pts = CS.map(function (c) { return V.range(121).map(function (i) { var n = Math.pow(10, 8 + i / 40); return [n, L(n, c)]; }); });
      V.line(g, pts[2], { x: x, y: y, color: 'viz-4', area: 0.26 });
      pts.forEach(function (p, i) { V.line(g, p, { x: x, y: y, color: cols[i], width: 2.5 }); segs = segs.concat(V.segs(p, x, y, 3)); });
      V.line(svg, best, { x: x, y: y, color: 'c2', width: 1.4, dash: '3 3', flow: true });
      best.forEach(function (b, i) { V.marker(svg, i === 1 ? 'dot' : 'ring', x(b[0]), y(b[1]), { r: i === 1 ? 6 : 4.5, color: 'c2', halo: i === 1 }); });
      var cur = V.cursor(svg, { x: x, frame: f, onMove: function (n) { slider.set(Math.round(Math.log10(n) * 50) / 50); } });
      var labs = CS.map(function (c, i) { var p = pts[i][108]; return { key: c, x: x(p[0]), y: y(p[1]), r: 3, text: 'C = ' + V.pow10(c), color: cols[i], prefer: ['nw', 'n', 'se', 's'] }; }).concat({ key: 'e', x: f.x0 + 90, y: y(1.69), r: 2, text: 'floor 1.69', class: 'k-t-muted', prefer: ['n'] });
      V.labels(svg, labs, { box: f, segs: segs.concat([ref.seg]), boxes: best.map(function (b) { return { x: x(b[0]), y: y(b[1]), r: 9 }; }) });
      run = function () {
        var n = Math.pow(10, lg);
        cur.set(n, CS.map(function (c, i) { return { y: y(L(n, c)), color: cols[i], r: 4 }; }));
        d.out('n', V.compact(n)); d.out('dt', V.compact(1e22 / (6 * n))); d.out('l', V.fmt(L(n, 22), 3));
      };
      run();
    });
    V.legend(d.stage, [{ label: 'lowest loss for that compute', kind: 'ring', color: 'c2' }, { label: 'within 0.5% of the lowest, C = 10²²', kind: 'band', color: 'c2' }, { label: 'beyond the trained models', kind: 'hatch', color: 'viz-axis' }, { label: 'irreducible loss', kind: 'dash', color: 'viz-axis' }]);
    V.hold(d.q('.k-readouts'), { n: '88.8B', dt: '88.88T', l: '8.888' });
    slider = d.bind('n', function (v) { lg = v; if (run) run(); }, function (v) { return V.compact(Math.pow(10, v)); });
  };

  /* 15. Sinh chữ với KV cache: mỗi hàng một bước; ô (bước, token) là Key, Value của token ấy: vừa tính, đọc từ cache, hay chưa có */
  D['token-states'] = function (d) {
    var P = 3, T = ['The', '␣cat', '␣sat', '␣on', '␣the', '␣old', '␣mat', '.'], S = T.length - P, cur = 1, run;
    d.redraw(function (W) {
      var wide = W >= 480, lw = wide ? 54 : 16, q = Kit.px((W - lw) / T.length), g = wide ? 6 : 3, svg = V.svg(d.stage, { w: W, h: 226, minFont: { max: 1.1 }, label: 'Generation steps by tokens: which Key and Value are computed and which are read from the cache' }), dyn = V.el('g', null, svg);
      Kit.snap(svg, q);
      run = function () {
        V.clear(dyn);
        var n = P + cur - 1;   // số token đã xử lý sau bước này; token thứ n là token vừa sinh
        if (wide) V.text(dyn, 0, 23, 'token', { class: 'k-t-muted' });
        T.forEach(function (w, i) {
          var x = lw + i * q, bw = q - g, now = i < n && (cur === 1 || i === n - 1), fresh = i === n, c = now ? 'c2' : 'viz-3';
          if (i > n) { V.el('rect', { class: 'k-track', x: x, y: 4, width: bw, height: 30, rx: 7, opacity: .6 }, dyn); return; }
          var r = V.card(dyn, x, 4, bw, 30, { fill: fresh ? null : now ? V.tint('c2', 13) : 'viz-1', stroke: c, width: now ? 1.75 : 1.25, dash: fresh ? '4 3' : null });
          if (fresh) r.classList.add('k-dash-flow');
          V.text(dyn, x + bw / 2, 23, w, { 'text-anchor': 'middle', class: 'k-t-mono' + (now ? ' k-t-strong' : ''), style: { fill: 'var(--ink)' } });
          V.el('rect', { x: x + 3, y: 40, width: bw - 6, height: 3, rx: 1.5, style: { fill: fresh ? 'var(--viz-grid)' : V.css(c) } }, dyn);
        });
        V.range(S).forEach(function (r) {
          var y = 56 + r * 34, on = r + 1 === cur, past = r < cur, m = P + r;
          V.text(dyn, 0, y + 18, wide ? 'step ' + (r + 1) : String(r + 1), { class: on ? 'k-t-strong' : 'k-t-muted' });
          T.forEach(function (_, i) {
            var x = lw + i * q, bw = q - g, fill = null;
            if (past && i < m) fill = r === 0 || i === m - 1 ? V.mix(V.colors(svg).card, V.colors(svg).hot, on ? 1 : .42 + .1 * r) : V.seq(.16 + .1 * (r - Math.max(0, i - P + 1)), svg);
            V.el('rect', { x: x, y: y, width: bw, height: 27, rx: 6, class: fill ? null : 'k-track', fill: fill, opacity: fill || past ? null : .6 }, dyn);
            if (fill) V.text(dyn, x + bw / 2, y + 18, 'K V', { 'text-anchor': 'middle', class: 'k-t-mono', style: { fill: V.inkOn(fill), fontWeight: on ? 650 : 500 } });
          });
        });
      };
      run();
    });
    V.legend(d.stage, [{ label: 'computed in that step', color: 'viz-hot' }, { label: 'read from cache', color: 'viz-3' }, { label: 'new token, not processed yet', kind: 'masked', color: 'viz-3' }]);
    d.bind('t', function (t) {
      cur = t; if (run) run();
      var c = t === 1 ? P : 1, n = P + t;
      d.out('now', String(c)); d.out('hit', String(n - 1 - c)); d.out('no', String(n - 1));
    });
    V.onTheme(function () { if (run) run(); });
  };

  /* 15b. Hàng token theo thời gian (V.tokenRow, V.tokenSteps). Số token phải tính tới bước t: có cache P + t − 1, không cache tP + t(t − 1)/2 */
  D['token-steps'] = function (d) {
    var WORDS = ['The', '␣cat', '␣sat', '␣on', '␣the', '␣old', '␣mat', '␣and', '␣watched', '␣the', '␣rain', '␣fall', '␣all', '␣day', '␣long', '.'];
    var P = 4, T = 12, t = 8, cache = true, btn = Kit.$$('[data-cache]', d.fig), run;
    function first(r, len) { return cache && r > 1 ? len - 1 : 0; }
    d.redraw(function (W) {
      run = function () {
        V.clear(d.stage);
        var len = P + t - 1, svg = V.svg(d.stage, { w: W, h: 224, minFont: true, label: 'Token row at step ' + t + ' of ' + T + '. ' + (cache ? 'After step 1 only one token is computed per step' : 'Every step computes all its tokens again') });
        V.tokenRow(svg, len + 1, function (i) { return [WORDS[i], i === len ? 'new' : i >= first(t, len) ? 'now' : 'cached']; });
        V.tokenSteps(svg, { prompt: P, steps: T, at: t, y: 58, height: 130, maxCell: 60, from: first });
        V.legend(d.stage, [{ label: 'computed in that step', color: 'c2' }, { label: 'read from cache', color: 'viz-3' }, { label: 'just generated', kind: 'masked', color: 'viz-3' }]);
      };
      run();
    });
    function paint() {
      var len = P + t - 1;
      if (run) run();
      d.out('len', String(len)); d.out('now', String(len - first(t, len))); d.out('sum', String(cache ? len : t * P + t * (t - 1) / 2));
    }
    d.bind('t', function (v) { t = v; paint(); });
    btn.forEach(function (b) { b.addEventListener('click', function () { cache = b.getAttribute('data-cache') === '1'; press(btn, b); paint(); }); });
  };

  /* 16. Lượng tử hoá đối xứng: s = 1 / (2^(b−1) − 1), q = round(w / s). Đường cong: mật độ ước lượng của chính 12 weight (kernel Gauss, độ rộng 0.16) */
  D.quantize = function (d) {
    var W_ = [-0.82, -0.46, -0.31, -0.22, -0.12, -0.03, 0.06, 0.14, 0.27, 0.44, 0.58, 0.93], bits = 3, hot = 9, btn = Kit.$$('[data-bits]', d.fig), run;
    function dens(v) { return V.sum(W_.map(function (w) { return Math.exp(-(v - w) * (v - w) / 0.05); })); }
    d.redraw(function (W) {
      var svg = V.svg(d.stage, { w: W, h: 274, minFont: true, label: 'Twelve weights on a number line, their density, and the quantization level each one is rounded to' }), x = V.linear([-1, 1], [W < 480 ? 34 : 60, W - 26]), T = 108, B = 222, y = V.linear([0, 1], [B, T]);
      var cv = V.el('g', null, svg), ax = V.el('g', null, svg), lk = V.el('g', null, svg), sc;
      V.text(svg, 4, T + 4, 'w', { class: 'k-t-strong' }); V.text(svg, 4, B + 4, 'ŵ', { class: 'k-t-strong' });
      run = function () {
        var q = Math.pow(2, bits - 1) - 1, s = 1 / q, lv = V.range(2 * q + 1).map(function (i) { return (i - q) * s; }), r = W_.map(function (w) { return Math.round(w / s) * s; });
        [cv, ax, lk].forEach(V.clear);
        var D_ = V.fn(dens, [-1.06, 1.06], 140), top = Math.max.apply(null, D_.map(function (p) { return p[1]; })), yd = V.linear([0, top], [T, 14]);
        V.line(cv, D_, { x: x, y: yd, color: 'viz-3', width: 1.75, area: .42 });
        V.numberLine(ax, { x: x, y: T, ticks: false, minor: V.range(41).map(function (i) { return -1 + i / 20; }) });
        V.numberLine(ax, { x: x, y: B, minor: lv.length < 40 ? lv : null, ticks: false });
        (bits === 2 ? [-1, 0, 1] : bits === 3 ? lv : [-1, -0.5, 0, 0.5, 1]).forEach(function (v) { V.text(ax, x(v), B + 34, V.fmt(v, bits === 3 && v % 1 ? 2 : v % 1 ? 1 : 0), { 'text-anchor': 'middle' }); });
        W_.map(function (_, i) { return i; }).sort(function (a, b) { return (a === hot) - (b === hot); }).forEach(function (i) {
          var on = i === hot;
          V.bez(lk, x(W_[i]), T + 6, x(r[i]), B - 8, { vertical: true, color: on ? 'c3' : 'viz-3', width: on ? 2.75 : 1.75, flow: !on });
        });
        /* Ô ở mức có weight rơi vào: càng nhiều weight càng lớn, số bên trong là số weight. Mức trống: vòng nhỏ. */
        lv.forEach(function (v, j) {
          var n = r.filter(function (u) { return Math.abs(u - v) < s / 2; }).length, on = Math.abs(r[hot] - v) < s / 2;
          if (!n) { if (lv.length < 40) V.marker(lk, 'ring', x(v), B, { r: 3.5, color: 'viz-axis' }).style.strokeWidth = 1.5; return; }
          var k = Math.min(7.5 + n * 1.7, lv.length < 10 ? 15 : (x(s) - x(0)) * .5, 15);
          k = Math.max(k, 6.5);
          V.marker(lk, 'square', x(v), B, { color: on ? 'c3' : 'c1', r: k });
          if (k > 8.5) V.text(lk, x(v), B + 4, String(n), { 'text-anchor': 'middle', class: 'k-t-mono', style: { fill: V.inkOn(V.resolve(on ? 'c3' : 'c1', svg)), fontWeight: 700 }, 'pointer-events': 'none' });
        });
        var pts = W_.map(function (w, i) { return { id: 'w' + (i + 1), x: w, y: 1, r: i === hot ? 8 : 6, on: i === hot, color: i === hot ? 'c3' : 'viz-3', label: i === hot ? f2(w) : '', labelColor: 'c3', drag: 'x', aria: 'Weight ' + (i + 1), prefer: ['n', 'ne', 'nw'] }; });
        var o = { x: x, y: y, step: 0.01, box: { x0: 2, x1: W - 2, y0: 2, y1: T - 10 }, onMove: function (id, v) { hot = +id.slice(1) - 1; W_[hot] = v; run(); } };
        if (sc) sc.update(pts); else {
          sc = V.scatter(svg, pts, o);
          sc.el.addEventListener('focusin', function (e) { var i = Array.prototype.indexOf.call(sc.el.children, e.target.closest('.k-pt')); if (i >= 0 && i !== hot) { hot = i; run(); } });   // chạm hoặc Tab tới một weight: nó thành weight đang nói tới
        }
        var e = W_.map(function (w, i) { return Math.abs(w - r[i]); });
        d.out('s', V.fmt(s, 4)); d.out('lv', String(lv.length)); d.out('e', V.fmt(Math.max.apply(null, e), 4));
      };
      run();
    });
    V.legend(d.stage, [{ label: 'weight (drag it)', kind: 'dot', color: 'viz-3' }, { label: 'level, with its number of weights', kind: 'square' }, { label: 'selected weight', kind: 'dot', color: 'c3' }]);
    btn.forEach(function (b) { b.addEventListener('click', function () { bits = +b.getAttribute('data-bits'); press(btn, b); run(); }); });
    V.onTheme(function () { if (run) run(); });
  };

  /* 17. KL-regularized policy: π*(y) ∝ π_ref(y)·exp(r(y)/β); đường cong là (KL, E[r]) khi β chạy */
  D.tradeoff = function (d) {
    var p0 = [0.5, 0.3, 0.15, 0.05], r = [0.2, 0.5, 1, 2], run, lb = -0.3;
    function pol(b) { var q = p0.map(function (p, i) { return p * Math.exp((r[i] - 2) / b); }), s = V.sum(q), pi = q.map(function (v) { return v / s; });
      return { p: pi, kl: V.sum(pi.map(function (v, i) { return v > 0 ? v * Math.log(v / p0[i]) : 0; })), er: V.dot(pi, r) }; }
    var A = h('div', { class: 'k-viz__panel' }), B = h('div', { class: 'k-viz__panel' }), bars;
    d.stage.appendChild(h('div', { class: 'k-viz__panels', style: '--k-panel-min: 280px' }, [A, B]));
    d.redraw(function () {
      V.clear(A); V.clear(B);
      var W = V.innerW(A, 240), svg = V.svg(A, { w: W, h: 268, minFont: true, label: 'Expected reward against KL divergence as beta changes' }), f = V.frame(svg, { m: { l: 40, r: 12, t: 12, b: 42 } });
      var x = V.linear([0, 3], [f.x0, f.x1]), y = V.linear([0, 2.4], [f.y0, f.y1]), pts = V.range(161).map(function (i) { var q = pol(Math.pow(10, 2 - i / 40)); return [q.kl, q.er]; });
      V.axes(svg, { x: x, y: y, frame: f, xLabel: 'KL from the reference policy', yLabel: 'E[r]', xTicks: 3, yTicks: 4 });
      V.line(svg, pts, { x: x, y: y, width: 2.5, area: true, y0: 0 });
      [10, 2, 1, 0.7, 0.35, 0.25].forEach(function (b) { var q = pol(b); V.marker(svg, 'dot', x(q.kl), y(q.er), { r: 3.6, color: SOFT }); });
      var ref = V.refLine(svg, 2, { y: y, frame: f, label: 'best possible reward', end: 'left', color: 'viz-5' }), dyn = V.el('g', null, svg), segs = V.segs(pts, x, y, 3).concat([ref.seg]);
      bars = V.bars(B, p0, { card: 'Policy after tuning', labels: ['A · reward 0.2', 'B · reward 0.5', 'C · reward 1', 'D · reward 2'], max: 1, w: W, rowH: 53, barH: 12, color: 'viz-3', highlight: 3, accent: 'viz-hot', label: 'Probability of each answer' });
      run = function () {
        var q = pol(Math.pow(10, lb)), px = x(q.kl), py = y(q.er); V.clear(dyn);
        V.el('path', { class: 'k-hop k-dash-flow', d: 'M' + px + ',' + py + 'V' + f.y0 + 'M' + px + ',' + py + 'H' + f.x0, style: '--c: var(--c2); stroke-width: 1.25' }, dyn);
        V.marker(dyn, 'dot', px, py, { r: 7, color: 'c2', halo: true });
        V.label(dyn, px, py, 'β = ' + V.fmt(Math.pow(10, lb), 2), { r: 10, prefer: ['se', 's', 'nw'], class: 'k-t-strong', box: f, segs: segs.concat([[px, py, px, f.y0, 1], [px, py, f.x0, py, 1]]) });
        bars.update(q.p, { marks: p0 }); d.out('kl', V.fmt(q.kl, 3)); d.out('er', V.fmt(q.er, 3));
      };
      run();
    });
    V.legend(d.stage, [{ label: 'best answer', color: 'viz-hot' }, { label: 'reference policy', kind: 'ring', color: 'viz-ink' }]);
    d.bind('b', function (v) { lb = v; if (run) run(); }, function (v) { return f2(Math.pow(10, v)); });
  };

  /* 18. Prompt 0 / 1 / nhiều ví dụ */
  D.prompt = function (d) {
    var EX = [['sea otter', 'loutre de mer'], ['peppermint', 'menthe poivrée'], ['plush giraffe', 'girafe en peluche'], ['cheese', 'fromage'], ['bread', 'pain']], box = h('div', { class: 'k-prompt k-prompt--sheet', lang: 'en' });
    d.stage.appendChild(box);
    function line(t, tag, test) {
      var c = h('span', null, t[1] == null ? t[0] : [t[0] + ' ', h('span', { class: 'k-prompt-line__arrow' }, '→'), test ? '' : ' ' + t[1]]);
      return h('p', { class: 'k-prompt-line' + (test ? ' k-prompt-line--test' : '') }, [test ? h('span', null, [c, ' ', h('span', { class: 'k-prompt__out' }, t[1]), h('span', { class: 'k-prompt__caret' })]) : c, h('span', { class: 'k-prompt-line__tag' }, tag)]);
    }
    function words(l) { return (l.firstChild.querySelector('span:not([class])') || l.firstChild).textContent.split(/\s+/).filter(function (w) { return /[a-z]/i.test(w); }).length; }   // chỉ đếm prompt, không đếm chữ model viết
    var cur = 0;
    function draw(k) {
      var name = k === 0 ? 'zero-shot' : k === 1 ? 'one-shot' : 'few-shot';
      var L = [line(['Translate English to French.'], 'instruction')].concat(EX.slice(0, k).map(function (e, i) { return line(e, 'example ' + (i + 1)); }), line(['milk', 'lait'], 'model writes the rest', true));
      V.clear(box); box.appendChild(h('p', { class: 'k-prompt__head' }, [h('b', null, 'Prompt'), h('span', null, 'English → French'), h('span', null, name)])); L.forEach(function (l) { box.appendChild(l); });
      return { L: L, name: name };
    }
    d.bind('k', function (k) {
      var r = draw(cur = k);
      d.out('kind', r.name);
      d.out('words', String(V.sum(r.L.map(words))));
    });
    V.hold(d.stage, function (snap) { draw(EX.length); snap(); draw(cur); });   // giữ chỗ cho prompt dài nhất: kéo thì số đọc không nhảy
  };

  /* 19. Xếp hạng → các cặp thắng / thua → loss của reward model: trung bình −log σ(r_thắng − r_thua). Hàng san hô: đứng trên một câu có r cao hơn */
  D.rank = function (d) {
    var R = { A: 1.2, B: 0.4, C: -0.3, D: -1.1 }, note = { A: 'Đúng, ngắn gọn', B: 'Đúng nhưng dài dòng', C: 'Thiếu một ý', D: 'Sai' }, pairs = h('div', { class: 'k-tokens' });
    function sync(ids) {
      var P = []; ids.forEach(function (a, i) { ids.slice(i + 1).forEach(function (b) { P.push([a, b]); }); });
      V.clear(pairs); P.forEach(function (p) { var ok = R[p[0]] > R[p[1]]; pairs.appendChild(h('span', { class: 'k-token', style: ok ? null : '--c: var(--c2); border-style: dashed' }, p[0] + ' ≻ ' + p[1] + (ok ? '' : ' ✗'))); });
      d.out('n', String(P.length)); d.out('bad', String(P.filter(function (p) { return R[p[0]] < R[p[1]]; }).length));
      d.out('loss', V.fmt(-V.sum(P.map(function (p) { return Math.log(sig(R[p[0]] - R[p[1]])); })) / P.length, 3));
    }
    var r = V.rank(d.stage, ['B', 'A', 'C', 'D'].map(function (k) { return { id: k, label: 'Answer ' + k, note: note[k] + ' · r\u00a0=\u00a0' + V.fmt(R[k], 1), score: R[k] / 1.2 }; }), {
      label: 'Answers, best first', onChange: sync, hot: function (id, ids) { return ids.slice(ids.indexOf(id) + 1).some(function (b) { return R[b] > R[id]; }); } });
    d.stage.appendChild(pairs);
    V.legend(d.stage, [{ label: 'reward model agrees' }, { label: 'reward model disagrees', kind: 'masked', color: 'c2' }]);
    sync(r.get());
  };

  /* 20. Bộ nhớ weight = số parameter × số byte; 1 GB = 10⁹ byte */
  D.calculator = function (d) {
    var F = [['FP32', 4], ['FP16', 2], ['INT8', 1], ['INT4', 0.5]], P = d.q('[data-in=params]'), M = d.q('[data-in=mem]'), T = d.q('tbody'), box = d.q('[data-bars]'), bars;
    function gb(v) { return V.fmt(v, v < 10 ? 1 : 0) + ' GB'; }
    function sync() {
      var p = Math.max(0, parseFloat(P.value) || 0), m = +M.value, v = F.map(function (f) { return p * f[1]; });
      V.clear(T); F.forEach(function (f, i) { T.appendChild(h('tr', { class: v[i] <= m ? 'is-hl' : null }, [h('td', null, f[0]), h('td', { class: 'num' }, String(f[1])), h('td', { class: 'num' }, gb(v[i])), h('td', null, v[i] <= m ? 'Yes' : 'No')])); });
      if (bars) bars.update(v, { limit: m }); else bars = V.bars(box, v, { labels: F.map(function (f) { return f[0]; }), w: V.innerW(box, 240), labelW: 48, rowH: 40, barH: 22, limit: m, accent: 'viz-hot', fmt: gb, label: 'Weight memory per format against the GPU memory' });
      var ok = F.filter(function (f, i) { return v[i] <= m; })[0];
      d.out('fit', ok ? ok[0] : 'none'); d.out('mem', ok ? gb(p * ok[1]) : '—');
    }
    P.addEventListener('input', sync); M.addEventListener('change', sync);
    sync();
    box.after(V.legend(null, [{ label: 'fits' }, { label: 'over the limit', color: 'viz-hot' }, { label: 'GPU memory', kind: 'dash', color: 'c2' }]).el);
    V.onResize(box, function () { V.clear(box); bars = null; sync(); }, { min: 8 });
  };

  /* 21. BPE trên corpus của Sennrich 2016: mỗi lượt gộp cặp liền nhau gặp nhiều nhất (đếm theo tần suất từ; hoà thì cặp gặp trước).
     Mỗi từ ba tầng: chữ cái → token trước lượt gộp cuối → token sau lượt ấy; dải nối cho thấy token nào sinh ra từ đâu. */
  D.bpe = function (d) {
    var F = [['low', 5], ['lower', 2], ['newest', 6], ['widest', 3]], hist, draw, next = d.q('[data-act=next]'), pairs = d.q('[data-pairs]');
    function count(words) {
      var seen = {}, L = [];
      words.forEach(function (w, i) {
        w.slice(1).forEach(function (b, j) { var k = w[j] + ' ' + b; if (!seen[k]) L.push(seen[k] = { a: w[j], b: b, n: 0 }); seen[k].n += F[i][1]; });
      });
      return L.sort(function (p, q) { return q.n - p.n; });   // sort giữ thứ tự gặp khi hoà
    }
    function merge() {
      var s = hist[hist.length - 1], p = count(s.words)[0], ab = p.a + p.b;
      hist.push({ last: ab, rule: p.a + ' + ' + p.b + ' → ' + ab, vocab: s.vocab + 1, words: s.words.map(function (w) {
        var o = [];
        for (var i = 0; i < w.length; i++) { if (w[i] === p.a && w[i + 1] === p.b) { o.push(ab); i++; } else o.push(w[i]); }
        return o;
      }) });
    }
    function start(n) {
      var words = F.map(function (f) { return f[0].split('').concat('_'); });
      hist = [{ last: null, rule: '—', vocab: new Set([].concat.apply([], words)).size, words: words }];
      while (n--) merge();
    }
    d.redraw(function (W) {
      var one = W >= 730, cw = W >= 410 ? 23 : W < 300 ? 16 : 17, g = W >= 410 ? 4 : W < 300 ? 2 : 3, CH = 28, RB = one ? 42 : 34, LV = [4, 4 + CH + RB, 4 + 2 * (CH + RB)], BH = LV[2] + CH + 26;
      var svg = V.svg(d.stage, { w: W, h: one ? BH : 2 * BH + 14, minFont: { max: 1.1 }, label: 'Four words: letters, tokens before the last merge, tokens after it' }), dyn = V.el('g', null, svg);
      Kit.snap(svg, cw + g);
      function width(t) { return t.length === 1 ? cw : 14 + (cw > 20 ? 8 : 7) * t.length; }
      draw = function () {
        V.clear(dyn);
        var s = hist[hist.length - 1], prev = hist[hist.length - 2], rows = one ? [[0, 1, 2, 3]] : [[0, 1], [2, 3]];
        rows.forEach(function (ws, ri) {
          var size = ws.map(function (i) { var n = F[i][0].length + 1; return n * cw + (n - 1) * g; }), gap = one ? 26 : 20, lab = one ? 56 : 0, x0 = lab + (W - lab - V.sum(size) - gap * (ws.length - 1)) / 2, y0 = ri * (BH + 14);
          if (one) ['letters', 'before', 'after'].forEach(function (t, l) { if (prev || !l) V.text(dyn, 0, y0 + LV[l] + 18, t, { class: 'k-t-muted' }); });
          ws.forEach(function (i, wi) {
            var x = x0 + V.sum(size.slice(0, wi)) + gap * wi, w = size[wi], levels = [F[i][0].split('').concat('_')].concat(prev ? [prev.words[i], s.words[i]] : []);
            var pos = levels.map(function (L) { var a = x + (w - V.sum(L.map(width)) - g * (L.length - 1)) / 2, c = 0; return L.map(function (t) { var p = { t: t, x: a, w: width(t), a: c, b: c += t.length }; a += p.w + g; return p; }); });
            function state(l, k) { var p = pos[l][k], to = pos[2] && pos[2].filter(function (q) { return q.a <= p.a && q.b >= p.b; })[0]; return l === 0 || p.t.length === 1 && !(l === 1 && to.t === s.last) ? 'one' : l === 2 && p.t === s.last ? 'new' : l === 1 && to.t === s.last && to.t !== p.t ? 'pair' : 'old'; }
            pos.forEach(function (L, l) { if (l) L.forEach(function (p, k) {   // dải: chia đáy cho từng phần sinh ra nó
              var from = pos[l - 1].filter(function (q) { return q.a >= p.a && q.b <= p.b; }), st = state(l, k), c = from.length === 1 && p.t.length === 1 ? 'viz-axis' : st === 'new' ? 'c2' : 'viz-3', sum = V.sum(from.map(function (q) { return q.w; })), u = p.x;
              from.forEach(function (q) { var du = p.w * q.w / sum; V.ribbon(dyn, [y0 + LV[l - 1] + CH, q.x + 1, q.x + q.w - 1], [y0 + LV[l], u + 1, u + du - 1], { vertical: true, color: c, from: .14, to: c === 'viz-axis' ? .3 : .5 }); u += du; });
            }); });
            pos.forEach(function (L, l) { L.forEach(function (p, k) {
              var st = state(l, k), c = st === 'new' || st === 'pair' ? 'c2' : 'viz-4';
              V.card(dyn, p.x, y0 + LV[l], p.w, CH, { r: 6, fill: st === 'new' ? V.tint('c2', 14) : st === 'old' ? 'viz-1' : null, stroke: st === 'one' ? null : c, width: st === 'new' ? 1.75 : 1.25, dash: st === 'pair' ? '4 3' : null }).classList.toggle('k-dash-flow', st === 'pair');
              V.text(dyn, p.x + p.w / 2, y0 + LV[l] + CH / 2 + 4, p.t, { 'text-anchor': 'middle', class: 'k-t-mono' + (st === 'one' ? '' : ' k-t-strong'), style: { fill: st === 'one' ? 'var(--ink)' : V.textColor(c) } });
            }); });
            if (!prev) V.text(dyn, x + w / 2, y0 + LV[1] + CH / 2 + 4, 'no merge yet', { 'text-anchor': 'middle', class: 'k-t-muted' });
            V.text(dyn, x + w / 2, y0 + LV[2] + CH + 18, '× ' + F[i][1], { 'text-anchor': 'middle', class: 'k-t-muted' });
          });
        });
        var L = count(s.words), top = V.range(4).map(function (i) { return L[i]; });
        V.clear(pairs);
        V.bars(pairs, top.map(function (p) { return p ? p.n : 0; }), { labels: top.map(function (p) { return p ? p.a + ' + ' + p.b : ''; }), max: 9, highlight: L.length ? 0 : null, accent: 'viz-5', color: 'viz-3', w: V.innerW(pairs, 260), rowH: 26, barH: 13, labelW: 104, fmt: function (v) { return v ? '× ' + v : ''; }, label: 'Most frequent pairs' });
        next.disabled = !L.length;
        d.out('rule', s.rule); d.out('vocab', String(s.vocab));
        d.out('tokens', String(V.sum(s.words.map(function (w, i) { return w.length * F[i][1]; }))));
      };
      if (!hist) start(5);   // mở ở lượt gộp thứ năm: đã có token cũ (est_), token mới (low), chữ chưa gộp
      draw();
    });
    V.hold(d.q('.k-readouts'), { rule: 'new + est_ → newest_', vocab: '88', tokens: '88' });
    d.act('next', function () { merge(); draw(); });
    d.act('reset', function () { start(0); draw(); });
  };

  /* 22. Tra embedding: one-hot × E lấy đúng một hàng của E (E chọn tay). Tích tính bằng V.matmul, không chép hàng */
  D.lookup = function (d) {
    var T = ['the', 'cat', 'sat', 'on', 'a', 'mat'], E = [[.2, .1, .4, .3, .6], [.9, .3, .5, .1, .7], [.3, .8, .1, .6, .2], [.1, .4, .2, .9, .3], [.2, .2, .5, .3, .7], [.7, .4, .9, .2, .8]], btn = Kit.$$('[data-token]', d.fig), at = 1, run;
    function pick(i) { at = i; press(btn, btn[i]); d.out('id', String(i)); if (run) run(); }
    d.redraw(function (W) {
      var n = T.length, m = E[0].length, big = W >= 520, q = W >= 700 ? 45 : big ? 40 : W < 310 ? 25 : 28, lw = big ? 52 : W < 310 ? 28 : 34, link = big ? 34 : W < 310 ? 10 : 14, rb = big ? 120 : W < 310 ? 30 : 38, bw = m * q + 14, all = lw + q + link + bw + rb + q + 14, x0 = Math.max(0, (W - all) / 2);
      var X = x0 + lw, B = X + q + link, M = B + 7, O = B + bw + rb + 7, top = 30, H = top + n * q + 10, oy = top + (n - m) * q / 2, svg = V.svg(d.stage, { w: W, h: H, minFont: { max: 1.1 }, label: 'A one-hot vector selects one row of the embedding table; that row is the output vector' });
      function title(x, t) { V.text(svg, x, 14, t, { 'text-anchor': 'middle', class: 'k-t-muted' }); }
      Kit.snap(svg, q);
      title(X + q / 2, 'one-hot x'); title(B + bw / 2, big ? 'embedding table E' : 'table E'); title(O + q / 2, 'xE');
      V.bracket(svg, B, top - 4, bw, n * q + 8);
      var cells = V.el('g', null, svg), band = V.ribbon(svg, [B + bw, top, top + q], [O - 7, oy - 5, oy + m * q + 5], { from: .34, to: .1 });
      V.card(svg, O - 7, oy - 5, q + 14, m * q + 10, { r: 8, stroke: 'c3', width: 1.5 });
      var out = V.el('g', null, svg), wire = V.el('path', { class: 'k-dash-flow', fill: 'none', 'stroke-width': 1.75, 'stroke-dasharray': '3 3', style: { stroke: 'var(--c3)' }, d: 'M' + (X + q) + ',' + (top + q / 2) + 'H' + (B + 1) }, svg), frame = V.el('rect', { class: 'k-cell-sel', x: M - 3, y: top - 2, width: m * q + 6, height: q + 4, rx: 8 }, svg);
      [frame, wire].forEach(function (e) { e.classList.add('k-slide'); });
      function cell(g, x, y, fill, text, i) {
        var r = V.el('rect', { x: x + 1.5, y: y + 1.5, width: q - 3, height: q - 3, rx: q * .15, fill: fill, class: i == null ? null : 'k-hot' }, g);
        V.text(g, x + q / 2, y + q / 2 + 4, text, { 'text-anchor': 'middle', class: 'k-t-mono', 'pointer-events': 'none', style: { fill: V.inkOn(fill), fontWeight: i === at || i == null ? 650 : 500, opacity: i == null || i === at ? 1 : .9 } });
        if (i != null) r.addEventListener('click', function () { pick(i); });
      }
      run = function () {
        var x = T.map(function (_, j) { return j === at ? 1 : 0; }), y = V.matmul([x], E)[0], c = V.colors(svg);
        V.clear(cells); V.clear(out);
        T.forEach(function (t, i) {
          V.text(cells, X - 8, top + i * q + q / 2 + 4, t, { 'text-anchor': 'end', class: 'k-t-mono' + (i === at ? ' k-t-on' : '') });
          cell(cells, X, top + i * q, x[i] ? c.c3 : c.grid, String(x[i]), i);
          E[i].forEach(function (v, j) { cell(cells, M + j * q, top + i * q, V.seq(i === at ? v : v * .36, svg), V.fmt(v), i); });
        });
        y.forEach(function (v, j) { cell(out, O, oy + j * q, V.seq(v, svg), V.fmt(v)); });
        band.setAttribute('d', V.ribbon.d([B + bw, top + at * q, top + (at + 1) * q], [O - 7, oy - 5, oy + m * q + 5]));
        [frame, wire].forEach(function (e) { e.style.transform = 'translateY(' + at * q + 'px)'; });
      };
      run();
    });
    btn.forEach(function (b, i) { b.addEventListener('click', function () { pick(i); }); });
    V.onTheme(function () { if (run) run(); });
    pick(1);
  };

  /* 23. Gradient descent trên L(w) = w²; mở đầu đã đi ba bước, đổi learning rate thì đi lại ba bước ấy */
  D.gd = function (d) {
    var W0 = -2.6, lr = 0.2, w, n, trail, run, play = d.q('[data-act=play]');
    d.redraw(function (W) {
      var svg = V.svg(d.stage, { w: W, h: W < 420 ? 250 : 320, minFont: true, label: 'Parabola L(w) = w squared with gradient descent steps' }), f = V.frame(svg, { m: { l: 40, r: 14, t: 12, b: 38 } });
      var x = V.linear([-3, 3], [f.x0, f.x1]), y = V.linear([0, 9], [f.y0, f.y1]);
      V.axes(svg, { x: x, y: y, frame: f, xLabel: 'w', yLabel: 'loss' });
      V.line(svg, V.fn(function (t) { return t * t; }, [-3, 3]), { x: x, y: y, width: 2.5, area: true, y0: 0 });
      V.refLine(svg, 0, { x: x, frame: f, color: 'viz-3', dash: '3 3' });
      var hops = V.clip(svg, { x: f.x0, y: 0, width: f.w, height: f.y0 }), dots = V.el('g', null, svg);
      run = function () {
        V.clear(hops); V.clear(dots);
        trail.forEach(function (t, i) {
          var u = trail[i + 1], last = i === trail.length - 1;
          if (u != null && Math.abs(t) < 6 && Math.abs(x(u) - x(t)) > 1.5) V.hop(hops, x(t), y(t * t), x(u), y(u * u), { lift: Math.min(26, Math.abs(x(u) - x(t)) * 0.24) });
          if (Math.abs(t) > 3) return;
          if (last) V.marker(dots, 'dot', x(t), y(t * t), { r: 7, color: 'c2', halo: true });
          else V.marker(dots, 'dot', x(t), y(t * t), { r: 5, color: V.tint('c2', 38 + 34 * i / trail.length) }).style.stroke = 'var(--c2)';
        });
        d.out('n', String(n)); d.out('w', V.fmt(w, 3)); d.out('loss', Math.abs(w) > 1e6 ? '∞' : V.fmt(w * w, 4));
      };
      if (trail) run();
    });
    function step() { w -= lr * 2 * w; n++; trail.push(w); if (trail.length > 40) trail.shift(); return Math.abs(w) > 1e-3 && Math.abs(w) < 50 && n < 200; }
    function start(k) { loop.stop(); play.textContent = 'Play'; w = W0; n = 0; trail = [w]; while (k--) step(); run(); }
    var acc = 0, loop = V.loop(function (dt) { acc += dt; if (acc < 0.35) return; acc = 0; var go = step(); run(); if (!go) { play.textContent = 'Play'; return false; } }, d.stage);
    V.bind(d.q('[data-lr]'), function (v) { lr = v; start(3); }, { fmt: f2 });
    d.act('step', function () { step(); run(); });
    d.act('reset', function () { start(0); });
    play.addEventListener('click', function () { loop.toggle(); play.textContent = loop.running ? 'Pause' : 'Play'; });
  };

  /* 24. Attention causal của 8 token: heatmap, và các thanh của hàng đang chọn. Điểm chấm chọn tay; softmax tính thật, ô bị che (−∞) để trống */
  D.attn = function (d) {
    var toks = ['The', 'cat', 'sat', 'on', 'the', 'warm', 'mat', '.'], S = [[1], [.6, 1.4], [.3, 2.2, 1], [.2, .7, 1.9, .8], [1.2, .5, .3, 1.6, .9], [.2, 2.3, .8, .4, 1.3, 1.5], [.3, 1, 1.4, 1.7, .6, 2.1, 1.2], [.2, 1.1, 1.5, .3, .2, .8, 1.9, 1]], temp = 1, row = 5, hm, bars, title;
    function weights() { return S.map(function (r) { return V.softmax(r, temp).concat(V.range(8 - r.length).map(function () { return null; })); }); }
    var box = h('div'), low = h('div'); d.stage.appendChild(box); d.stage.appendChild(low);
    function sync(fresh) {
      var W = weights();
      if (!fresh) hm.update(W);
      hm.focus(row);
      if (bars) { var v = W[row].map(function (x) { return x || 0; }); title.textContent = 'Row “' + toks[row] + '”'; bars.update(v, { highlight: V.argmax(v) }); }
    }
    /* Rộng: thanh nằm bên phải, mở ra từ hàng đang chọn. Hẹp: thanh nằm dưới heatmap. */
    function build() {
      var Wd = V.innerW(box, 280, 820), wide = Wd >= 560, cell = Math.min(40, Math.floor((Wd - 48) / (wide ? 13 : 8)));
      V.clear(box); V.clear(low);
      hm = V.heatmap(box, weights(), { rows: toks, cols: toks, min: 0, max: 1, values: true, masked: 'plain', cell: cell, labelW: 46, minFont: { max: 1.15 }, label: 'Causal attention weights, one row per token', onClick: function (r) { row = r; sync(); },
        bars: wide ? { w: Math.min(330, Wd - 48 - 8 * cell - 50), gap: 48, fmt: f2 } : null });
      hm.el.style.maxWidth = hm.layout.w + 'px'; box.style.cssText = 'display: grid; justify-items: center';
      bars = null;
      if (!wide) {
        title = h('p', { class: 'k-label', style: 'margin: var(--s4) 0 var(--s2)' }); low.appendChild(title);
        bars = V.bars(low, V.range(8).map(function () { return 0; }), { labels: toks, max: 1, color: 'viz-3', accent: 'c3', w: V.innerW(low, 200, 560), labelW: 52, fmt: function (v) { return v ? f2(v) : ''; }, label: 'Attention weights of the selected row' });
      }
      sync(true);
    }
    build();
    V.bind(d.q('[data-temp]'), function (t) { temp = t; sync(); }, { fmt: function (v) { return v.toFixed(1); } });
    V.onResize(box, build, { key: function () { return Math.round(V.innerW(d.stage, 280, 820) / 12); } });
  };

  /* 25. Q × Kᵀ → softmax → weight (causal), và cung của token đang hỏi */
  D.matrix = function (d) {
    var tk = ['The', 'cat', 'sat', 'down'], Q = [[1, 0, 0], [0, 1, 0.5], [1, 2, 0], [0.5, 1, 1.5]], K = [[1, 0, 0.5], [0, 2, 0.5], [1, 0.5, 2], [0.5, 1, 1]], sel = 3;
    var eq = h('div', { class: 'k-viz__eq' }), low = h('div'); d.stage.appendChild(eq); d.stage.appendChild(low);
    function part() { var b = h('div', { class: 'k-viz__panel' }); eq.appendChild(b); return b; }
    function op(sym, note) { eq.appendChild(h('div', { class: 'k-viz__op' }, [note ? h('small', null, note) : null, sym])); }
    function wts() { return Q.map(function (q, i) { var w = V.softmax(K.map(function (k, j) { return j <= i ? V.dot(q, k) / Math.sqrt(3) : -Infinity; })); return w.map(function (x, j) { return j <= i ? x : null; }); }); }
    var mq = V.matrix(part(), Q, { name: 'Q', rows: tk, cols: ['d1', 'd2', 'd3'], editable: true, step: 0.5, digits: 1, onChange: function (m) { Q = m; upd(); } });
    op('×');
    V.matrix(part(), K[0].map(function (_, j) { return K.map(function (k) { return k[j]; }); }), { name: 'Kᵀ', cols: tk, digits: 1, label: 'K transposed' });
    op('→', 'softmax');
    var hm = V.heatmap(part(), wts(), { rows: tk, cols: tk, min: 0, max: 1, values: true, masked: 'plain', cell: 42, labelW: 46, maxW: 216, label: 'Masked weights', keys: false, onClick: function (r) { sel = r; upd(); } });   // phím: hàng token của cung ngay dưới
    var ar = V.arcs(low, tk, { gap: 100, h: 140, maxW: 440, label: 'Arcs from the asking token to the tokens it reads' });
    function upd() { var W = wts(); hm.update(W); hm.focus(sel); mq.mark(null); mq.mark(sel); ar.update(sel, W[sel], { values: true }); }
    ar.onPick(function (i) { sel = i; upd(); });
    upd();
  };

  /* 26. Trục log có vạch phụ, V.clip, cột theo nhóm. L(N) = (8.8·10¹³ / N)^α; sáu chấm: số đo minh hoạ, lệch trong ±4%; dải: ±5% */
  D['log-log'] = function (d) {
    var alpha = 0.076, logN = 9, run, btn = Kit.$$('[data-a]', d.fig), RUNS = [[6.4, 1.035], [7.2, 0.97], [8.1, 1.03], [9.7, 0.965], [10.6, 1.04], [11.5, 0.975]], G = V.range(7).map(function (i) { return i + 6; });
    function L(q) { return Math.pow(8.8e13 / Math.pow(10, q), alpha); }
    var pA = h('div', { class: 'k-viz__panel' }), pB = h('div', { class: 'k-viz__panel' });
    d.stage.appendChild(h('div', { class: 'k-viz__panels', style: '--k-panel-min: 280px' }, [pA, pB]));
    run = function () {
      V.clear(pA); V.clear(pB);
      var W = V.innerW(pA, 240), n = Math.pow(10, logN), H = 270;
      var svg = V.svg(pA, { w: W, h: H, minFont: true, label: 'Power law L(N) on log-log axes' }), f = V.frame(svg, { m: { l: 40, b: 42, t: 12, r: 10 } });
      var x = V.log([1e6, 1e12], [f.x0, f.x1]), y = V.log([1, 6], [f.y0, f.y1]), grid = V.el('g', { class: 'k-grid', 'stroke-opacity': 0.75 }, svg);
      x.minor().forEach(function (v) { V.el('line', { x1: x(v), x2: x(v), y1: f.y0, y2: f.y1, style: 'stroke-width: .5' }, grid); });
      [1.2, 1.4, 1.6, 1.8, 2.5, 3.5, 4.5, 5.5].forEach(function (v) { V.el('line', { x1: f.x0, x2: f.x1, y1: y(v), y2: y(v), style: 'stroke-width: .5' }, grid); });
      V.axes(svg, { x: x, y: y, frame: f, xTicks: x.ticks().filter(function (v, i) { return i % 2 === 0; }), yTicks: [1, 2, 3, 4, 5, 6], fmtX: V.compact, grid: 'both', yLine: true, xLabel: 'N (log scale)', yLabel: 'L (log)' });
      var c = V.clip(svg, f), at = function (k) { return [5.5, 12.5].map(function (q) { return [Math.pow(10, q), L(q) * k]; }); };
      V.el('path', { d: V.path(at(1.05).concat(at(0.95).reverse()), x, y) + 'Z', style: 'fill: var(--viz-3); fill-opacity: .2' }, c);
      V.line(c, at(1), { x: x, y: y, width: 2.5 });
      RUNS.forEach(function (p) { V.marker(c, 'dot', x(Math.pow(10, p[0])), y(L(p[0]) * p[1]), { r: 4, color: SOFT }); });
      var px = x(n), py = y(L(logN));
      V.marker(svg, 'dot', px, py, { r: 7, color: 'c2', halo: true });
      V.label(svg, px, py, 'N = ' + V.compact(n), { r: 13, prefer: ['ne', 'nw'], class: 'k-t-strong', box: f, segs: V.segs(at(1), x, y, 14) });
      var s2 = V.svg(pB, { w: W, h: H, minFont: true, label: 'Loss at N and at ten times N, for seven sizes' }), fb = V.frame(s2, { m: { l: 30, b: 42, t: 12, r: 6 } }), yb = V.linear([0, L(6) * 1.04], [fb.y0, fb.y1]), band = V.band(7, [fb.x0, fb.x1], 0.24);
      V.axes(s2, { x: V.linear([0, 1], [fb.x0, fb.x1]), y: yb, frame: fb, xTicks: [], yTicks: 4, xLabel: 'model size N' });
      var hot = Math.round(logN - 6);
      V.groupedBars(s2, G.map(function (q) { return [L(q), L(q + 1)]; }), { band: band, y: yb, gap: 2, highlight: hot, accent: 'viz-hot' });
      G.forEach(function (q, i) { if (W > 300 || i % 2 === hot % 2) V.text(s2, band.center(i), fb.y0 + 16, V.compact(Math.pow(10, q)), { 'text-anchor': 'middle', class: i === hot ? 'k-t-strong' : 'k-t-muted' }); });
      d.out('n', V.compact(n)); d.out('l', V.fmt(L(logN), 3));
    };
    V.legend(d.stage, [{ label: 'measured runs (illustrative)', kind: 'dot', color: SOFT }, { label: 'loss at N' }, { label: 'loss at 10 × N', kind: 'box' }, { label: 'nearest to the chosen N', color: 'viz-hot' }]);
    V.bind(d.q('[data-logn]'), function (v) { logN = v; run(); }, { fmt: function (v) { return V.compact(Math.pow(10, v)); } });
    btn.forEach(function (b) { b.addEventListener('click', function () { alpha = +b.getAttribute('data-a'); press(btn, b); run(); }); });
    V.onResize(pA, run);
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
