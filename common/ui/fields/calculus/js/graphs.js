/* fields/calculus/js/graphs.js — Linked graphs: f, f′, f″ (hoặc hàm tích luỹ F và f) xếp chồng, chung trục x. figure.k-viz.k-calc-graphs.
   JSON: { "f": "x^3 - 3x", "rows"?: ["f", "f'", "f''"] | ["F", "f"], "x"?: [từ, đến], "at"?: số, "from"?: cận dưới của F, "h"?: số (cát tuyến), "editable"?: false }
   Mỗi hàng là đạo hàm của hàng trên: độ dốc tiếp tuyến ở hàng trên = độ cao của điểm ở hàng dưới. F(x) = ∫ từ "from" tới x của f, tính bằng số.
   "h": thêm cát tuyến qua x và x + h, cùng đồ thị của tỉ số (f(x + h) − f(x)) / h ở hàng f′. Nền hàng dưới tô theo dấu. */
Kit.define('calc-graphs', function (Kit) {
  'use strict';
  var V = Kit.viz, C = Kit.calc, M = Kit.calcMath;
  var ROW = { F: -1, f: 0, "f'": 1, "f''": 2, "f'''": 3 }, NAME = { '-1': 'F', 0: 'f', 1: 'f′', 2: 'f″', 3: 'f‴' }, TEX = { '-1': 'F(x)', 0: 'f(x)', 1: "f'(x)", 2: "f''(x)", 3: "f'''(x)" };

  return Kit.dataFigure.module('k-calc-graphs', function (f) {
    var d = f.data, fn = C.fn(f, d.f, 'f'), rows = [].concat(d.rows || ['f', "f'", "f''"]).map(function (r) { return ROW[String(r).replace(/′/g, "'").replace(/″/g, "''")]; });
    f.need(d.rows == null || Array.isArray(d.rows), '"rows" phải là danh sách, ví dụ ["f", "f\'"].');
    f.need(rows.length > 0 && rows.length < 4 && rows.every(function (r) { return r != null; }), '"rows" nhận 1–3 hàng trong: "F", "f", "f\'", "f\'\'", "f\'\'\'".');
    f.need(rows.every(function (r, i) { return !i || r > rows[i - 1]; }), '"rows" xếp theo thứ tự F, f, f\', f\'\'.');
    var win = C.pair(f, d.x, 'x', [-3, 3]), at = d.at == null ? win[0] + (win[1] - win[0]) * .3 : C.bound(f, d.at, 'at', true).v, from = d.from == null ? Kit.clamp(0, win[0], win[1]) : C.bound(f, d.from, 'from', true).v;
    f.need(at >= win[0] && at <= win[1], '"at" phải nằm trong khoảng "x".');
    var sec = d.h != null, h = sec ? C.bound(f, d.h, 'h', true).v : 0, S, draw = null;

    C.bar(f, [C.formula({ value: d.f, set: function (c) { var old = fn; fn = c; try { load(); } catch (e) { fn = old; load(); throw e; } } })]);
    var eq = C.eqs(rows.length), pic = Kit.h('div'); f.stage.append(eq, pic);
    var sx = C.slider({ label: 'x', min: win[0], max: win[1], step: C.step(win[0], win[1]), value: at, fmt: function (v) { return C.num(v, 3); }, on: function (v) { at = v; if (draw) draw(); } });
    var hm = Math.max(Math.abs(h), (win[1] - win[0]) / 4), sh = sec ? C.slider({ label: 'h', min: -hm, max: hm, step: C.step(-hm, hm), value: h, fmt: function (v) { return C.num(Math.abs(v) < hm / 1000 ? 0 : v, 3); }, on: function (v) { h = Math.abs(v) < hm / 1000 ? 0 : v; paint(); } }) : null;
    var keys = rows.map(function (r) { return ['r' + (r + 1), NAME[r] + '(x)']; }).concat(sec ? [['q', 'Secant slope']] : []);
    var read = V.ui.readouts(keys);
    V.ui(f.fig, { ui: [V.ui.controls([sx.el].concat(sh ? [sh.el] : [])), read] });

    /** F tính sẵn trên lưới rồi cộng phần lẻ: vẽ nhanh mà vẫn đúng. */
    function accumulate(cuts) {
      [[from, win[0]], [from, win[1]]].forEach(function (p) {
        if (p[0] === p[1]) return; var I = M.integral(fn.ast, p[0], p[1]);
        if (I.bad || !isFinite(I.v)) throw { bad: 'không tính được tích phân của f từ ' + C.num(p[0], 4) + ' tới ' + C.num(p[1], 4) + ' (f vô cực hoặc không xác định trong khoảng ấy)' };
      });
      var N = 240, w = (win[1] - win[0]) / N, G = [], i, K = cuts.concat(from).sort(function (a, b) { return a - b; });
      function part(a, b) { var s = 0, p = a; K.filter(function (c) { return c > a && c < b; }).concat(b).forEach(function (q) { s += M.quad(fn.f, p, q); p = q; }); return s; }
      G[0] = 0; for (i = 1; i <= N; i++) G[i] = G[i - 1] + part(win[0] + (i - 1) * w, win[0] + i * w);
      function raw(x) { var k = Kit.clamp(Math.floor((x - win[0]) / w), 0, N - 1), a = win[0] + k * w; return G[k] + (x > a ? part(a, x) : 0); }
      var base = raw(from);
      return function (x) { return x < win[0] - 1e-9 || x > win[1] + 1e-9 ? NaN : raw(Kit.clamp(x, win[0], win[1])) - base; };
    }
    function load() {
      var cuts = C.breaks(fn.ast, win), list = rows.map(function (r) {
        if (r < 0) return { r: r, f: accumulate(cuts), cuts: [], tex: 'F(x)=\\int_{' + C.teX(from, M.named(from)) + '}^{x} f(t)\\,dt' };
        if (!r) return { r: r, f: fn.f, ast: fn.ast, cuts: cuts, tex: 'f(x)=' + C.fTex(fn) };
        var n = M.derivative(fn.n, r), q = Kit.calcExpr.fn(n), corner = C.breaks(n, win);
        /* f hoặc một đạo hàm trước đó không liên tục tại c thì đạo hàm này không có ở c, dù công thức rút gọn vẫn cho ra số: |x| có f″ = 0 trừ tại 0 */
        var gone = [], low = [fn.ast]; for (var k = 1; k < r; k++) low.push(M.derivative(fn.n, k));
        low.forEach(function (m) { C.breaks(m, win).forEach(function (c) { if (gone.indexOf(c) < 0 && isFinite(q(c)) && !M.kind(m, c).cont) gone.push(c); }); });
        return { r: r, f: q, ast: n, gone: gone, cuts: cuts.concat(corner), tex: TEX[r] + '=' + Kit.calcExpr.tex(n, { dec: fn.dec }) };
      });
      list.forEach(function (q) { q.y = C.fitY([q.f], win, q.r > 0 || rows[0] < 0 && !q.r ? [0] : []); });
      S = list;
      eq.set(list.map(function (q) { return q.tex; }));
      paint();
    }
    function paint() {
      if (!S) return;
      var w = V.innerW(f.stage, 240, 860), n = S.length, H = n > 2 ? 150 : n > 1 ? 200 : 300, gap = 10, tot = n * H + 24;
      V.clear(pic);
      var svg = V.svg(pic, { w: w, h: tot, label: 'Graphs of ' + S.map(function (q) { return NAME[q.r]; }).join(', ') + ' stacked over the same x axis', minFont: true }), P = [], curs = [];
      S.forEach(function (q, i) {
        var F = C.frame(w, H, { t: 8, b: 0 }); F.y1 += i * H; F.y0 = i * H + H - gap; F.h = F.y0 - F.y1;
        var p = P[i] = C.plane(svg, { x: win, y: q.y, frame: F, pi: win.pi, xAxis: false, yTicks: n > 2 ? 3 : 4 }), last = i === n - 1;
        if (last) V.axes(svg, { x: p.x, y: null, frame: F, xTicks: win.pi ? C.piTicks(win[0], win[1], w < 520 ? 5 : 8) : w < 520 ? 5 : 8, fmtX: win.pi ? C.piText : null });
        if (i) { [1, -1].forEach(function (s) { C.area(p.clip, p, function (x) { var v = q.f(x); return s * v > 0 ? v : 0; }, q.cuts, win[0], win[1], { color: s > 0 ? 'c1' : 'c2', opacity: .13 }); }); }
        q.live = V.el('g', null, p.clip);
        if (sec && q.r === 1 && h) C.curve(p.clip, p, function (x) { return (fn.f(x + h) - fn.f(x)) / h; }, q.cuts.concat(q.cuts.map(function (c) { return c - h; })).sort(function (a, b) { return a - b; }), { color: 'c5', dash: '6 5', class: 'k-dash-flow', width: 1.8 });
        C.curve(p.clip, p, q.f, q.cuts, { color: 'c1' });
        if (q.ast) C.holes(p.clip, p, q.ast, C.breaks(q.ast, win));
        (q.gone || []).forEach(function (c) { V.marker(p.clip, 'ring', p.x(c), p.y(q.f(c)), { r: 4.5, color: 'c1' }); });
        q.top = V.el('g', null, p.clip);
        var t0 = F.y1 + 4, b0 = F.y0 - 22, r0 = F.x1 - 26, l0 = F.x0 + 8, at0 = C.spot(p, [q.f, function () { return 0; }], 18, 16, [[l0, t0], [r0, t0], [l0, b0], [r0, b0], [l0 * .6 + r0 * .4, t0], [l0 * .6 + r0 * .4, b0]]);
        V.text(svg, at0[0], at0[1] + 12, NAME[q.r], { class: 'k-calc-graphs__name' });
        curs[i] = V.cursor(svg, { x: p.x, frame: F, onMove: function (v) { at = v; sx.set(v); draw(); } });
      });
      draw = function () {
        S.forEach(function (q, i) {
          var p = P[i], v = q.f(at), nx = S[i + 1] && S[i + 1].r === q.r + 1 ? S[i + 1] : null, F = p.f;
          V.clear(q.live); V.clear(q.top);
          if (q.r === 0 && i && S[i - 1].r < 0) C.area(q.live, p, fn.f, q.cuts, Math.min(from, at), Math.max(from, at), { color: 'c5', opacity: .3 });
          if (isFinite(v) && (nx || sec && !q.r)) {
            var m = nx ? nx.f(at) : NaN;
            if (isFinite(m)) V.el('line', { class: 'k-calc-graphs__tan', x1: F.x0, x2: F.x1, y1: p.y(v + m * (win[0] - at)), y2: p.y(v + m * (win[1] - at)) }, q.top);
            if (sec && !q.r) { var b = fn.f(at + h), k = (b - v) / h; if (h && isFinite(k)) { V.el('line', { class: 'k-calc-graphs__sec', x1: F.x0, x2: F.x1, y1: p.y(v + k * (win[0] - at)), y2: p.y(v + k * (win[1] - at)) }, q.top); V.marker(q.top, 'dot', p.x(at + h), p.y(b), { r: 4.5, color: 'c5' }); } }
          }
          if (i && isFinite(v)) V.el('line', { class: 'k-calc-graphs__val', style: '--c: ' + V.css(v >= 0 ? 'c1' : 'c2'), x1: p.x(at), x2: p.x(at), y1: p.y(0), y2: Kit.clamp(p.y(v), F.y1 - 9, F.y0 + 9) }, q.top);
          if (sec && q.r === 1 && h) { var s = (fn.f(at + h) - fn.f(at)) / h; if (isFinite(s)) V.marker(q.top, 'dot', p.x(at), p.y(s), { r: 4.5, color: 'c5' }); }
          curs[i].set(at, isFinite(v) ? [{ y: p.y(v), color: 'c2', halo: true }] : []);
          var o = {}; o['r' + (q.r + 1)] = isFinite(v) ? C.num(v) + (i && v ? v > 0 ? '  (+)' : '  (−)' : '') : 'undefined'; C.put(read, o);
        });
        if (sec) C.put(read, { q: h ? C.num((fn.f(at + h) - fn.f(at)) / h) : '0/0' });
      };
      draw();
    }
    load();
    V.onResize(f.stage, paint);
    var w = {}; keys.forEach(function (k) { w[k[0]] = '−12.3456 (−)'; }); V.hold(read, w);
  });
});
