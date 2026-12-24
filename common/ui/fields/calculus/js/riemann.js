/* fields/calculus/js/riemann.js — Riemann sums: năm cách xấp xỉ tích phân xác định. figure.k-viz.k-calc-riemann.
   JSON: { "f": "x^2 + 1", "from": 0, "to": 2, "n"?: 6, "max"?: 60, "method"?: "left" | "right" | "mid" | "trap" | "simpson", "errors"?: true, "x"?: […], "y"?: […], "editable"?: false }
   "errors": thêm đồ thị |sai số| theo n (hai trục log) của cả năm cách. Tổng, tích phân: js/analysis.js (riemann, integral). */
Kit.define('calc-riemann', function (Kit) {
  'use strict';
  var V = Kit.viz, C = Kit.calc, M = Kit.calcMath;
  var HOW = [['left', 'Left'], ['right', 'Right'], ['mid', 'Midpoint'], ['trap', 'Trapezoid'], ['simpson', 'Simpson']], COL = { left: 'c1', right: 'c5', mid: 'c4', trap: 'c3', simpson: 'c6' };

  return Kit.dataFigure.module('k-calc-riemann', function (f) {
    var d = f.data, fn = C.fn(f, d.f, 'f'), a = C.bound(f, d.from, 'from', true), b = C.bound(f, d.to, 'to', true), how = d.method || 'left', max = d.max || 60, n = d.n || 6, S;
    f.need(a.v < b.v, '"from" phải nhỏ hơn "to".');
    f.need(HOW.some(function (h) { return h[0] === how; }), '"method" nhận: left, right, mid, trap, simpson.');
    f.need(n === Math.round(n) && n > 0 && max >= n && max <= 200, '"n" là số nguyên dương, không quá "max" (tối đa 200).');
    var win = C.pair(f, d.x, 'x'), yw = C.pair(f, d.y, 'y');
    C.bar(f, [C.formula({ value: d.f, set: function (c) { swap(function () { fn = c; }); } }), { key: 'a', label: 'From', value: String(d.from), hint: '0, -pi/2', read: C.read, set: function (r) { swap(function () { a = r; }); } }, { key: 'b', label: 'To', value: String(d.to), hint: '2, pi, sqrt(3)', read: C.read, set: function (r) { swap(function () { b = r; }); } }]);
    var eq = C.eqs(1, 'k-calc-eqs--1'), pic = Kit.h('div'), err = d.errors ? Kit.h('div') : null; f.stage.append(eq, pic); if (err) f.stage.append(err);
    V.legend(f.stage, [{ label: 'f(x)', kind: 'line' }, { label: 'counts as +', kind: 'fill', color: 'color-mix(in oklab, var(--c1) 34%, var(--viz-card))' }, { label: 'counts as −', kind: 'fill', color: 'color-mix(in oklab, var(--c2) 34%, var(--viz-card))' }, { label: 'sample point', kind: 'dot', color: 'c2' }]);
    var pickHow = f.choice({ label: 'Method', options: HOW, value: how, onChange: function (v) { how = v; if (sn.get() !== even(n)) sn.set(even(n)); bars(); errors(); } });
    var sn = C.slider({ label: 'n', name: 'Number of subintervals', min: 1, max: max, step: 1, value: n, fmt: function (v) { return String(even(v)); }, on: function (v) { n = v; bars(); errors(); } });
    var read = V.ui.readouts([['s', 'Sum'], ['i', 'Integral'], ['e', 'Error'], ['h', 'Δx']]);
    V.ui(f.fig, { head: [pickHow], ui: [V.ui.controls([sn.el]), read] });
    function even(v) { return how === 'simpson' ? v + v % 2 : v; }
    function swap(change) { var o = [fn, a, b]; change(); win = yw = null; try { if (!(a.v < b.v) || !isFinite(b.v - a.v)) throw { bad: '"From" phải nhỏ hơn "To", cả hai hữu hạn' }; load(); } catch (e) { fn = o[0]; a = o[1]; b = o[2]; load(); throw e; } }
    function load() {
      var I = M.integral(fn.ast, a.v, b.v); if (I.bad === 'none') throw { bad: 'f không xác định ở một phần của khoảng [' + C.num(a.v, 4) + ', ' + C.num(b.v, 4) + ']' };
      var p = (b.v - a.v) * .12, x = win || [a.v - p, b.v + p]; x.pi = a.pi || b.pi;
      S = { I: I.bad ? NaN : I.v, no: I.bad === 'unknown' ? 'not found' : 'diverges', x: x, y: yw || C.fitY([function (t) { return t < a.v || t > b.v ? NaN : fn.f(t); }], x, [0, fn.f(a.v), fn.f(b.v)]), cuts: C.breaks(fn.ast, x) };
      eq.set(['\\int_{' + C.teX(a.v, a.node) + '}^{' + C.teX(b.v, b.node) + '} ' + (fn.ast.t === '+' ? '\\left(' + C.fTex(fn) + '\\right)' : C.fTex(fn)) + '\\,dx' + (I.bad ? '\\;\\text{' + (I.bad === 'unknown' ? ': not determined' : 'diverges') + '}' : (function (k) { return (k ? '=' : '') + C.teX(I.v, k); })(M.named(I.v)))]);
      paint(); errors();
    }
    var G;
    function paint() {
      if (!S) return;
      var w = V.innerW(f.stage, 240, 860), h = w < 520 ? 270 : 320, F = C.frame(w, h);
      V.clear(pic);
      var svg = V.svg(pic, { w: w, h: h, label: 'Graph of f with the shapes whose areas are added', minFont: true }), P = C.plane(svg, { x: S.x, y: S.y, frame: F, pi: S.x.pi, xTicks: w < 520 ? 5 : 8 });
      G = { P: P, box: V.el('g', null, P.clip), els: [], w: w };
      C.curve(P.clip, P, fn.f, S.cuts); C.holes(P.clip, P, fn.ast, S.cuts);
      G.dots = V.el('g', null, P.clip);
      [a.v, b.v].forEach(function (x) { C.ref(P.clip, P, 'x', x); });
      bars();
    }
    /** Hình của khoảng i: cùng một dạng nét (thẳng, cong bậc hai, thẳng) cho mọi cách, nên đổi cách thì cạnh trên trượt tới chỗ mới. */
    function bars() {
      if (!G) return;
      var N = even(n), h = (b.v - a.v) / N, P = G.P, y = function (v) { var q = fn.f(v); return isFinite(q) ? q : 0; }, X = function (i) { return i === N ? b.v : a.v + i * h; }, z = P.y(0), out = [], k;
      function n1(v) { return v.toFixed(2); }
      function shape(x0, x1, ya, ym, yb) {      // ym: giá trị giữa; điểm điều khiển của cung bậc hai = 2·ym − (ya + yb)/2
        var c = 2 * ym - (ya + yb) / 2, L = function (v) { return n1(Kit.clamp(P.y(v), P.f.y1 - 4 * P.f.h, P.f.y0 + 4 * P.f.h)); };
        return 'M' + n1(P.x(x0)) + ',' + n1(z) + 'L' + n1(P.x(x0)) + ',' + L(ya) + 'Q' + n1(P.x((x0 + x1) / 2)) + ',' + L(c) + ' ' + n1(P.x(x1)) + ',' + L(yb) + 'L' + n1(P.x(x1)) + ',' + n1(z) + 'Z';
      }
      var dots = [];
      for (var i = 0; i < N; i++) {
        var p = X(i), q = X(i + 1), v;
        if (how === 'simpson') { if (i % 2) continue; q = X(i + 2); var m = X(i + 1); out.push([shape(p, q, y(p), y(m), y(q)), y(p) + 4 * y(m) + y(q)]); dots.push(p, m, q); }
        else if (how === 'trap') { v = (y(p) + y(q)) / 2; out.push([shape(p, q, y(p), v, y(q)), v]); dots.push(p, q); }
        else { k = how === 'left' ? p : how === 'right' ? q : (p + q) / 2; v = y(k); out.push([shape(p, q, v, v, v), v]); dots.push(k); }
      }
      out.forEach(function (o, j) { var e = G.els[j]; if (!e) e = G.els[j] = V.el('path', { class: 'k-calc-riemann__bar k-calc-move' }, G.box); C.path(e, o[0]); e.classList.toggle('is-neg', o[1] < 0); });
      G.els.splice(out.length).forEach(function (e) { e.remove(); });
      V.clear(G.dots);
      if (N <= 40) dots.filter(function (x, j) { return dots.indexOf(x) === j; }).forEach(function (x) { var t = fn.f(x); if (isFinite(t)) V.marker(G.dots, 'dot', P.x(x), P.y(t), { r: N > 20 ? 2.6 : 3.8, color: 'c2' }); });
      var r = M.riemann(fn.f, a.v, b.v, n, how), e = r.sum - S.I;
      C.put(read, { s: r.bad != null ? 'f(' + C.num(r.bad, 3) + ') undefined' : C.num(r.sum, 7), i: isNaN(S.I) ? S.no : C.num(S.I, 7), e: r.bad != null || isNaN(S.I) ? '—' : Math.abs(e) < 1e-12 * Math.max(1, Math.abs(S.I)) ? '0' : (e > 0 ? '+' : '') + C.num(e, 3), h: C.num(r.h, 4) });
    }
    function errors() {
      if (!err || !S) return;
      V.clear(err);
      var w = G.w, h = w < 520 ? 230 : 240, F = C.frame(w, h, { t: 26, r: w < 520 ? 76 : 92, l: w < 520 ? 44 : 56 }), floor = 1e-13 * Math.max(1, Math.abs(S.I)), all = {}, lo = Infinity, hi = 0;
      var N = []; for (var i = 1; i <= max; i = Math.max(i + 1, Math.round(i * 1.12))) N.push(i); if (N[N.length - 1] !== max) N.push(max);
      if (!isNaN(S.I)) HOW.forEach(function (H) {
        all[H[0]] = N.filter(function (k) { return H[0] !== 'simpson' || k % 2 === 0; }).map(function (k) { var r = M.riemann(fn.f, a.v, b.v, k, H[0]), e = Math.abs(r.sum - S.I); if (r.bad != null || e < floor) return [k, NaN]; lo = Math.min(lo, e); hi = Math.max(hi, e); return [k, e]; });
      });
      var svg = V.svg(err, { w: w, h: h, label: 'Size of the error against n for each method, both axes logarithmic', minFont: true });
      V.text(svg, F.x0, 14, 'Size of the error against n', { class: 'k-calc-riemann__t' });
      if (!hi) { V.text(svg, w / 2, h / 2, isNaN(S.I) ? S.no === 'diverges' ? 'The integral diverges' : 'The integral was not found' : 'Every method is exact here', { 'text-anchor': 'middle' }); return; }
      lo = Math.max(lo, hi * 1e-9);
      var x = V.log([1, max], [F.x0, F.x1]), y = V.log([lo / 1.6, hi * 1.6], [F.y0, F.y1]); V.axes(svg, { x: x, y: y, frame: F, grid: 'both', yLine: true });
      var cl = V.clip(svg, F), lab = [];
      HOW.forEach(function (H) {
        var p = all[H[0]].filter(function (q) { return isFinite(q[1]); }); if (!p.length) return;
        V.line(cl, p, { x: x, y: y, color: COL[H[0]], width: H[0] === how ? 3.2 : 1.6 }).setAttribute('stroke-opacity', H[0] === how ? 1 : .6);
        lab.push({ y: Kit.clamp(y(p[p.length - 1][1]), F.y1, F.y0), H: H });
      });
      lab.sort(function (p, q) { return p.y - q.y; });
      for (var t = 0; t < 40; t++) lab.forEach(function (l, j) { if (!j) return; var g = 15 - (l.y - lab[j - 1].y); if (g > 0) { l.y += g / 2; lab[j - 1].y -= g / 2; } });
      lab.forEach(function (l) { V.text(svg, F.x1 + 7, l.y + 4, l.H[1], { class: 'k-t-c' + (l.H[0] === how ? ' k-calc-riemann__on' : ''), style: '--c: ' + V.css(COL[l.H[0]]) }); });
      var r = M.riemann(fn.f, a.v, b.v, n, how), e = Math.abs(r.sum - S.I); if (r.bad == null && e >= floor) V.marker(svg, 'dot', x(r.n), y(Math.max(e, lo)), { r: 5, color: 'c2', halo: true });
    }
    try { load(); } catch (e) { f.need(e.bad == null, e.bad); throw e; }
    V.onResize(f.stage, function () { paint(); errors(); });
    V.hold(read, { s: '−1,234.5678', i: '−1,234.5678', e: '−1.23 × 10⁻¹⁰', h: '0.1234' });
  });
});
