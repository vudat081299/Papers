/* fields/calculus/js/taylor.js — Taylor polynomial: đa thức Taylor bậc n quanh a, sai số, khoảng hội tụ. figure.k-viz.k-calc-taylor.
   JSON: { "f": "sin(x)", "center"?: 0, "degree"?: 3, "max"?: 12, "at"?: số, "x"?: [từ, đến], "y"?: [từ, đến], "editable"?: false }
   Hệ số: chuỗi luỹ thừa tính trên cây biểu thức (js/analysis.js: taylor). Bán kính hội tụ: khoảng cách tới điểm kỳ dị gần nhất trên mặt phẳng phức;
   không giải được điểm kỳ dị thì ước lượng từ hệ số và ghi "≈". */
Kit.define('calc-taylor', function (Kit) {
  'use strict';
  var V = Kit.viz, C = Kit.calc, M = Kit.calcMath, X = Kit.calcExpr;

  return Kit.dataFigure.module('k-calc-taylor', function (f) {
    var d = f.data, fn = C.fn(f, d.f, 'f'), a = C.bound(f, d.center == null ? 0 : d.center, 'center', true), max = d.max || 12, n = d.degree == null ? 3 : d.degree, at = d.at, win = C.pair(f, d.x, 'x'), yw = C.pair(f, d.y, 'y'), S, G;
    f.need(max === Math.round(max) && max > 0 && max <= 20, '"max" là bậc lớn nhất, từ 1 tới 20.');
    f.need(n === Math.round(n) && n >= 0 && n <= max, '"degree" là số nguyên từ 0 tới "max".');
    if (at != null) at = C.bound(f, at, 'at', true).v;
    C.bar(f, [C.formula({ value: d.f, set: function (c) { swap(function () { fn = c; }); } }), { key: 'a', label: 'Centre a', value: String(d.center == null ? 0 : d.center), hint: '0, 1, pi/4', read: C.read, set: function (r) { swap(function () { a = r; }); } }]);
    var eq = C.eqs(2, 'k-calc-eqs--1'), pic = Kit.h('div'); f.stage.append(eq, pic);
    V.legend(f.stage, [{ label: 'f(x)', kind: 'line' }, { label: 'P(x)', kind: 'line', color: 'c2' }, { label: 'error', kind: 'band', color: 'c2' }, { label: 'series converges', kind: 'band', color: 'c1' }]);
    var sn = C.slider({ label: 'Degree n', min: 0, max: max, step: 1, value: n, fmt: String, on: function (v) { n = v; poly(); } });
    var sx = C.slider({ label: 'x', min: -1, max: 1, step: .01, value: 0, fmt: function (v) { return C.num(v, 3); }, on: function (v) { at = v; tell(); } });
    var read = V.ui.readouts([['f', 'f(x)'], ['p', 'P(x)'], ['e', 'Error f − P'], ['r', 'Radius']]);
    V.ui(f.fig, { ui: [V.ui.controls([sn.el, sx.el]), read] });
    function swap(change) { var o = [fn, a]; change(); win = yw = null; at = null; try { if (!isFinite(a.v)) throw { bad: 'tâm phải hữu hạn' }; load(); } catch (e) { fn = o[0]; a = o[1]; load(); throw e; } }
    function load() {
      var T = M.taylor(fn.ast, a.v, max); if (!T) throw { bad: 'f không khai triển Taylor được quanh a = ' + C.num(a.v) + ' (không xác định, hoặc không có đủ đạo hàm tại đó)' };
      var R = M.radius(fn.ast, a.v), r = R.R, w = isFinite(r) ? Math.min(Math.max(r * 2, .5), 2 * Math.PI) : 6;
      S = { c: T.c, R: R, x: win || [a.v - w, a.v + w] };
      if (!win && a.pi) S.x.pi = true;
      S.cuts = C.breaks(fn.ast, S.x); S.y = yw || C.fitY([fn.f], S.x, []);
      if (!yw) { var s = (S.y[1] - S.y[0]) * .12; S.y = [S.y[0] - s, S.y[1] + s]; }
      if (at == null || at < S.x[0] || at > S.x[1]) at = Math.min(S.x[1], a.v + (isFinite(r) ? Math.min(r * .7, w * .7) : 2));
      var st = C.step(S.x[0], S.x[1]); sx.range(S.x[0], S.x[1], st); sx.set(at);
      paint();
    }
    function P(x) { var h = x - a.v, v = 0; for (var i = n; i >= 0; i--) v = v * h + S.c[i]; return v; }
    /** Dạng đúng của hệ số: đoán f⁽ⁱ⁾(a) = hệ số · i! trước, vì con số ấy gọn hơn. */
    function nice(m, fac) { var q = M.named(m) || X.guess(m, 20000, 1e-13 * m); if (q) return q; q = M.named(m * fac); return q ? X.norm(X.mul([q, X.Q(1, fac)])) : null; }
    function tex() {
      var out = '', u = a.v === 0 ? 'x' : a.v > 0 || !a.node ? '(x' + (a.v < 0 ? '+' + C.teX(-a.v) : '-' + C.teX(a.v, a.node)) + ')' : '(x+' + C.teX(-a.v, M.named(-a.v)) + ')', approx = false, fac = 1;
      for (var i = 0; i <= n; i++) {
        fac *= i || 1; var c = S.c[i]; if (!c) continue;
        var m = Math.abs(c), q = nice(m, fac), t = q ? X.tex(q, {}) : C.teX(m).replace('\\approx ', ''), p = i ? u + (i > 1 ? '^{' + i + '}' : '') : ''; if (!q) approx = true;
        if (i && t === '1') t = ''; else if (i && !q && /cdot/.test(t)) t += '\\cdot ';
        out += (c < 0 ? '-' : out ? '+' : '') + t + p;
      }
      return 'P_{' + n + '}(x)' + (approx ? '\\approx ' : '=') + (out || '0');
    }
    function paint() {
      if (!S) return;
      var w = V.innerW(f.stage, 240, 860), h = w < 520 ? 280 : 340, F = C.frame(w, h); V.clear(pic);
      var svg = V.svg(pic, { w: w, h: h, label: 'f and its Taylor polynomial', minFont: true }), p = C.plane(svg, { x: S.x, y: S.y, frame: F, pi: S.x.pi, xTicks: w < 520 ? 5 : 8 }), R = S.R.R;
      if (isFinite(R) && R > 0) { var l = Math.max(F.x0, p.x(a.v - R)), r = Math.min(F.x1, p.x(a.v + R)); V.el('rect', { class: 'k-calc-taylor__in', x: l, width: Math.max(0, r - l), y: F.y1, height: F.h }, p.clip); [a.v - R, a.v + R].forEach(function (x) { C.ref(p.clip, p, 'x', x, 'c1'); }); }
      G = { p: p, err: V.el('path', { class: 'k-calc-taylor__err k-calc-move' }, p.clip) };
      C.curve(p.clip, p, fn.f, S.cuts);
      C.holes(p.clip, p, fn.ast, S.cuts);
      G.poly = V.el('path', { class: 'k-calc-taylor__p k-calc-move' }, p.clip);
      if (isFinite(fn.f(a.v))) V.marker(p.clip, 'square', p.x(a.v), p.y(fn.f(a.v)), { r: 5, color: 'c1' });
      G.live = V.el('g', null, p.clip);
      G.cur = V.cursor(svg, { x: p.x, frame: F, onMove: function (v) { at = v; sx.set(v); tell(); } });
      poly();
    }
    /** Luôn cùng số điểm, nên đổi bậc thì đường cong uốn dần sang bậc mới. */
    function poly() {
      var p = G.p, F = p.f, N = 220, top = F.y1 - F.h, bot = F.y0 + F.h, up = '', dn = '', e = '';
      for (var i = 0; i <= N; i++) { var x = S.x[0] + (S.x[1] - S.x[0]) * i / N, X0 = p.x(x).toFixed(1), y = Kit.clamp(p.y(P(x)), top, bot), v = fn.f(x), z = isFinite(v) ? Kit.clamp(p.y(v), top, bot) : y; up += (i ? 'L' : 'M') + X0 + ',' + y.toFixed(1); e += (i ? 'L' : 'M') + X0 + ',' + y.toFixed(1); dn = 'L' + X0 + ',' + z.toFixed(1) + dn; }
      C.path(G.poly, up); C.path(G.err, e + dn + 'Z');
      eq.set(['f(x)=' + C.fTex(fn) + '\\qquad R' + (S.R.exact ? '=' + (isFinite(S.R.R) ? C.teX(S.R.R, S.R.node) : '\\infty') : isFinite(S.R.R) ? '\\approx ' + +S.R.R.toPrecision(2) : '\\text{ not determined}'), tex()]);
      tell();
    }
    function tell() {
      if (!G) return;
      var p = G.p, y = fn.f(at), q = P(at), e = y - q; V.clear(G.live);
      if (isFinite(y)) V.el('line', { class: 'k-calc-taylor__gap', x1: p.x(at), x2: p.x(at), y1: Kit.clamp(p.y(y), p.f.y1 - 9, p.f.y0 + 9), y2: Kit.clamp(p.y(q), p.f.y1 - 9, p.f.y0 + 9) }, G.live);
      G.cur.set(at, [isFinite(y) ? { y: p.y(y), color: 'c1' } : null, { y: p.y(q), color: 'c2', halo: true }].filter(Boolean));
      C.put(read, { f: isFinite(y) ? C.num(y, 6) : 'undefined', p: C.num(q, 6), e: isFinite(e) ? Math.abs(e) < 1e-14 * Math.max(1, Math.abs(y)) ? '0' : C.num(e, 3) : '—', r: isFinite(S.R.R) ? (S.R.exact ? '' : '≈ ') + C.num(S.R.R, S.R.exact ? 4 : 2) : S.R.exact ? '∞ (every x)' : 'not determined' });
    }
    try { load(); } catch (e) { f.need(e.bad == null, e.bad); throw e; }
    V.onResize(f.stage, paint);
    V.hold(read, { f: '−0.1234567', p: '−1.234 × 10⁻¹⁰', e: '−1.23 × 10⁻¹⁰', r: 'not determined' });
  });
});
