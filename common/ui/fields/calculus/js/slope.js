/* fields/calculus/js/slope.js — Slope field: trường hướng của y′ = f(x, y), nghiệm qua điểm đầu kéo được, Euler và Runge–Kutta 4. figure.k-viz.k-calc-slope.
   JSON: { "f": "x - y", "x"?: [từ, đến], "y"?: [từ, đến], "start"?: [[0, 1], [0, -1]], "h"?: 0.5, "method"?: "euler" | "rk4" | "none", "solution"?: "x - 1 + 2e^(-x)", "editable"?: false }
   Nghiệm chuẩn: Dormand–Prince 5(4) bước tự chỉnh (js/analysis.js: ode), dừng khi ra khỏi khung. "solution": nghiệm đúng qua điểm đầu thứ nhất; hình tự kiểm nó có khớp không. */
Kit.define('calc-slope', function (Kit) {
  'use strict';
  var V = Kit.viz, C = Kit.calc, M = Kit.calcMath, X = Kit.calcExpr, NAME = { euler: 'Euler', rk4: 'Runge–Kutta 4' }, COL = ['c2', 'c3', 'c5', 'c6'];

  return Kit.dataFigure.module('k-calc-slope', function (f) {
    var d = f.data, fn = C.fn(f, d.f, 'f', ['x', 'y']), x = C.pair(f, d.x, 'x', [-3, 3]), y = C.pair(f, d.y, 'y', [-3, 3]), how = d.method || 'euler', h = d.h == null ? .5 : +d.h, pts = [].concat(d.start || [[x[0] + (x[1] - x[0]) * .15, (y[0] + y[1]) / 2]]).map(function (p) { return Array.isArray(p) ? [+p[0], +p[1]] : [NaN, NaN]; }), sel = 0, sol = d.solution ? C.fn(f, d.solution, 'solution') : null, G;
    f.need(pts.length > 0 && pts.length < 5 && pts.every(function (p) { return p[0] >= x[0] && p[0] <= x[1] && p[1] >= y[0] && p[1] <= y[1]; }), '"start" là 1–4 điểm [x, y] nằm trong khung.');
    f.need(how === 'none' || NAME[how], '"method" nhận: euler, rk4, none.');
    f.need(h > 0, '"h" phải lớn hơn 0.');
    C.bar(f, [C.formula({ label: "y′ =", name: 'Right-hand side of the equation', value: d.f, hint: 'x - y, y(1 - y), -x/y, sin(x) y', vars: ['x', 'y'], set: function (c) { fn = c; sol = null; load(); } })]);
    var eq = C.eqs(1, 'k-calc-eqs--1'), pic = Kit.h('div'); f.stage.append(eq, pic);
    var legend = V.legend(f.stage, []);
    var H = x[1] - x[0], sh = C.slider({ label: 'Step h', min: H / 200, max: Math.max(h, H / 4), log: true, value: h, fmt: function (v) { return C.num(v, 2); }, on: function (v) { h = +v.toPrecision(2); live(); } });
    var pickHow = f.choice({ label: 'Numerical method', options: [['euler', 'Euler'], ['rk4', 'RK4'], ['none', 'Exact only']], value: how, onChange: function (v) { how = v; sh.input.disabled = v === 'none'; leg(); live(); } });
    sh.input.disabled = how === 'none';
    var read = V.ui.readouts([['p', 'Start'], ['m', 'Slope there'], ['e', 'x at the end'], ['r', 'y'], ['n', 'y by steps'], ['d', 'Error']]);
    V.ui(f.fig, { head: [pickHow], ui: [V.ui.controls([sh.el]), read] });
    function leg() { legend.update([{ label: 'slope field', kind: 'line', color: 'viz-3' }, { label: 'solution', kind: 'line', color: 'c2' }, { label: 'numerical steps', kind: 'dash', color: 'c2' }]); }
    function load() {
      var g = C.fTex(fn), note = '';
      if (sol) { var p = pts[0], bad = !(Math.abs(sol.f(p[0]) - p[1]) < 1e-6 * Math.max(1, Math.abs(p[1]))), D = X.fn(M.derivative(sol.n)); for (var i = 0; i < 12 && !bad; i++) { var t = x[0] + H * (i + .37) / 12, s = sol.f(t); if (isFinite(s) && isFinite(fn.f(t, s)) && Math.abs(D(t) - fn.f(t, s)) > 1e-6 * Math.max(1, Math.abs(D(t)))) bad = true; } f.need(!bad, '"solution" không thoả phương trình, hoặc không đi qua điểm đầu [' + p.join(', ') + '].'); note = '\\qquad y=' + C.fTex(sol); }
      eq.set(["y'=" + g + note]); leg(); paint();
    }
    function paint() {
      var w = V.innerW(f.stage, 240, 860), ht = w < 520 ? 320 : 400, F = C.frame(w, ht); V.clear(pic);
      var svg = V.svg(pic, { w: w, h: ht, label: 'Slope field with solution curves', minFont: true }), P = C.plane(svg, { x: x, y: y, frame: F, pi: x.pi, xTicks: w < 520 ? 5 : 8, yTicks: 6 });
      /* Bước lưới: số nguyên điểm ảnh, phần dư chia hai lề */
      var step = Math.max(18, Math.floor(F.w / Math.round(F.w / (w < 520 ? 23 : 30)))), nx = Math.floor(F.w / step), ny = Math.floor(F.h / step), ox = F.x0 + Math.round((F.w - (nx - 1) * step) / 2), oy = F.y1 + Math.round((F.h - (ny - 1) * step) / 2), dd = '', ss = step * .34, kx = F.w / (x[1] - x[0]), ky = F.h / (y[1] - y[0]);
      for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) { var px = ox + i * step, py = oy + j * step, m = fn.f(P.x.invert(px), P.y.invert(py)); if (isNaN(m)) continue; var a = isFinite(m) ? Math.atan2(m * ky, kx) : Math.PI / 2, u = ss * Math.cos(a), v = ss * Math.sin(a); dd += 'M' + (px - u).toFixed(1) + ',' + (py + v).toFixed(1) + 'L' + (px + u).toFixed(1) + ',' + (py - v).toFixed(1); }
      V.el('path', { class: 'k-calc-slope__field', d: dd }, P.clip);
      G = { P: P, box: V.el('g', null, P.clip), svg: svg };
      G.sc = V.scatter(svg, points(), { x: P.x, y: P.y, step: [C.step(x[0], x[1]) * 5, C.step(y[0], y[1]) * 5], bounds: [x, y], onMove: function (id, a, b) { sel = +id; pts[sel] = [a, b]; live(); } });
      live();
    }
    function points() { return pts.map(function (p, i) { return { id: String(i), x: p[0], y: p[1], drag: true, color: COL[i], on: i === sel, aria: 'Start point ' + (i + 1) }; }); }
    function live() {
      if (!G) return;
      V.clear(G.box);
      var P = G.P, lim = Math.max(Math.abs(y[0]), Math.abs(y[1])) + (y[1] - y[0]) * 2, out = {};
      pts.forEach(function (p, i) {
        var ref = M.ode(fn.f, p[0], p[1], x[1], { method: 'ref', bound: lim }), back = M.ode(fn.f, p[0], p[1], x[0], { method: 'ref', bound: lim }), num = how === 'none' ? null : M.ode(fn.f, p[0], p[1], x[1], { method: how, h: h, bound: lim });
        V.el('path', { class: 'k-calc-slope__sol' + (i === sel ? ' is-on' : ''), style: '--c: ' + V.css(COL[i]), d: C.d([back.slice(1).reverse().concat(ref)], P) }, G.box);
        if (num) { V.el('path', { class: 'k-calc-slope__num k-dash-flow', style: '--c: ' + V.css(COL[i]), d: C.d([num], P) }, G.box); if (num.length < 70) num.slice(1).forEach(function (q) { if (Math.abs(q[1]) < lim) V.el('circle', { class: 'k-calc-slope__st', style: '--c: ' + V.css(COL[i]), cx: P.x(q[0]), cy: P.y(q[1]), r: 2.8 }, G.box); }); }
        if (i !== sel) return;
        var L = ref[ref.length - 1], full = Math.abs(L[0] - x[1]) < 1e-9, N = num && num[num.length - 1], same = N && full && Math.abs(N[0] - x[1]) < 1e-9;
        var m = fn.f(p[0], p[1]);
        out = { p: '(' + C.num(p[0], 4) + ', ' + C.num(p[1], 4) + ')', m: C.num(m, 4), e: full ? C.num(x[1], 4) : 'stops at ' + C.num(L[0], 4), r: full ? C.num(L[1], 6) : Math.abs(L[1]) >= lim ? (L[1] > 0 ? 'runs up' : 'runs down') : 'ends', n: how === 'none' ? '—' : same ? C.num(N[1], 6) : 'leaves the frame', d: same ? C.num(N[1] - L[1], 3) : '—' };
      });
      G.sc.update(points()); C.put(read, out);
    }
    load();
    V.onResize(f.stage, paint);
    V.hold(read, { p: '(−1.234, −1.234)', m: '−1.234', e: 'stops at −1.234', r: '−1.23456', n: 'leaves the frame', d: '−1.23 × 10⁻¹⁰' });
  });
});
