/* fields/calculus/js/limit.js — Limit: giới hạn hai phía, dải epsilon–delta, loại gián đoạn. figure.k-viz.k-calc-limit.
   JSON: { "f": "sin(x)/x", "at": 0 | "pi/2" | "inf" | "-inf", "x"?: [từ, đến], "y"?: [từ, đến], "epsilon"?: số, "editable"?: false }
   δ: khoảng lớn nhất trong khung sao cho 0 < |x − a| < δ kéo theo |f(x) − L| < ε (tìm bằng số). Giới hạn vô cực: ε đổi thành mức M. x → ±∞: δ đổi thành mốc N.
   Tính: js/analysis.js (limit, kind). */
Kit.define('calc-limit', function (Kit) {
  'use strict';
  var V = Kit.viz, C = Kit.calc, M = Kit.calcMath;
  var TYPE = { continuous: 'Continuous', removable: 'Removable gap', jump: 'Jump', infinite: 'Infinite', oscillating: 'Oscillates', end: 'One-sided', none: 'Not defined here', unknown: 'Not determined' };

  return Kit.dataFigure.module('k-calc-limit', function (f) {
    var d = f.data, fn = C.fn(f, d.f, 'f'), at = C.bound(f, d.at == null ? 0 : d.at, 'at'), win = C.pair(f, d.x, 'x'), yw = C.pair(f, d.y, 'y'), S = null, eps = d.epsilon, first = true;
    f.need(eps == null || eps > 0, '"epsilon" phải lớn hơn 0.');
    f.need(!win || !isFinite(at.v) || at.v >= win[0] && at.v <= win[1], '"at" phải nằm trong khoảng "x".');
    C.bar(f, [C.formula({ value: d.f, set: function (c) { fn = c; yw = null; load(); } }),
      { key: 'a', label: 'x →', name: 'Point a', value: String(d.at == null ? 0 : d.at), hint: '0, pi/2, inf', read: C.read, set: function (r) { at = r; win = yw = null; load(); } }]);
    var eq = C.eqs(1, 'k-calc-eqs--1'), pic = Kit.h('div');
    f.stage.append(eq, pic);
    var legend = V.legend(f.stage, []);
    var se = C.slider({ label: 'ε', name: 'Epsilon', min: 0, max: 1, step: .001, value: .5, fmt: function (v) { return C.num(S ? S.e0 * Math.pow(S.e1 / S.e0, v) : 0, 3); }, on: function (v) { eps = S.e0 * Math.pow(S.e1 / S.e0, v); paint(); } });
    var sh = C.slider({ label: 'h', name: 'Distance h from a', min: 0, max: 1, step: .005, value: .62, fmt: function (v) { return C.num(gap(v), 2); }, on: function () { paint(); } });
    var read = V.ui.readouts([['l', 'f(a − h)'], ['r', 'f(a + h)'], ['d', 'δ'], ['fa', 'f(a)'], ['type', 'At a']]), dts = Kit.$$('dt', read);
    V.ui(f.fig, { ui: [V.ui.controls([se.el, sh.el]), read] });

    /** Khoảng cách tới a (kéo sang trái là lại gần); x → ±∞: |x|, nửa trái thanh trượt còn trong khung, nửa phải ra xa tới 10⁴ lần. */
    function gap(t) { return !S ? 0 : S.fin ? Math.max(S.x[1] - at.v, at.v - S.x[0]) * .92 * Math.pow(1e-5, Math.pow(1 - t, 1.6)) : S.far / .3 * (t <= .5 ? .3 + 1.4 * t : Math.pow(1e4, 2 * t - 1)); }
    function load() {
      var fin = isFinite(at.v), up = at.v > 0, s = { fin: fin, x: win || (fin ? [at.v - 3, at.v + 3] : up ? [0, 20] : [-20, 0]) };
      s.pi = at.pi || win && win.pi;
      s.far = fin ? 0 : Math.max(Math.abs(s.x[0]), Math.abs(s.x[1])) * .3;
      if (fin) s.k = M.kind(fn.ast, at.v, at.node); else { var q = M.limit(fn.ast, at.v, up ? -1 : 1); s.k = { L: q, R: q, fa: null, type: q.k, lim: q.k === 'num' || q.k === 'inf' ? q : null }; }
      var side = s.k.L.k === 'dom' ? s.k.R : s.k.R.k === 'dom' ? s.k.L : null, l = s.lim = s.k.lim || (side && (side.k === 'num' || side.k === 'inf') ? side : null), one = function (k) { return s.k[k].k === 'num' ? s.k[k].v : null; };
      s.cuts = C.breaks(fn.ast, s.x);
      s.y = yw || C.fitY([fn.f], s.x, [one('L'), one('R'), s.k.fa]);
      s.inf = !!l && l.k === 'inf';
      s.c = s.inf ? null : l ? l.v : one('R') != null ? one('R') : one('L') != null ? one('L') : s.k.type === 'oscillating' ? 0 : null;   // không có giới hạn: dải quanh giới hạn phải, để thấy không δ nào đủ
      var span = s.y[1] - s.y[0], top = s.inf ? Math.max(1, Math.abs(l.s > 0 ? s.y[1] : s.y[0]) * .95) : span * .45;
      s.e1 = top; s.e0 = s.inf ? top / 20 : top / 110;
      var flip = !S || S.fin !== fin; S = s; eps = first && eps != null ? Kit.clamp(eps, s.e0, s.e1) : s.inf ? top * .6 : span * .13; first = false;
      Kit.$('.k-control__label', se.el).firstChild.data = s.inf ? 'Level M ' : 'ε ';
      Kit.$('.k-control__label', sh.el).firstChild.data = fin ? 'h ' : '|x| ';
      se.set(Math.log(eps / s.e0) / Math.log(s.e1 / s.e0)); sh.set(flip ? fin ? .62 : .3 : sh.get());
      dts[0].textContent = fin ? 'f(a − h)' : 'f(x)'; dts[1].textContent = fin ? 'f(a + h)' : 'Limit'; dts[2].textContent = fin ? 'δ' : 'N'; dts[4].textContent = fin ? 'At a' : 'As';
      legend.update([{ label: 'f(x)', kind: 'line' }, s.c == null && !s.inf ? null : { label: s.inf ? (l.s > 0 ? 'above M' : 'below −M') : l ? 'ε around L' : one('R') != null ? 'ε around the right limit' : 'ε around ' + C.num(s.c), kind: 'band', color: 'c3' }, s.c == null && !s.inf ? null : { label: fin ? 'δ around a' : up ? 'beyond N' : 'below N', kind: 'band', color: 'c2' }]);
      eq.set([title(s, up)]);
      paint();
    }
    function title(s, up) {
      var g = C.fTex(fn), a = s.fin ? C.teX(at.v, at.node) : up ? '+\\infty' : '-\\infty', sum = fn.ast.t === '+' || fn.ast.t === '-';
      if (g.length > 70 || fn.ast.t === 'case') g = 'f(x)'; else if (sum) g = '\\left(' + g + '\\right)';
      function lm(side, L, h) { return '\\lim_{x\\to ' + a + side + '}' + (h || g) + (L.k === 'num' ? (L.node ? '=' : '') + C.teX(L.v, L.node, fn.dec) : L.k === 'inf' ? '=' + (L.s > 0 ? '+' : '-') + '\\infty' : L.k === 'dom' ? '\\;\\text{: f is not defined there}' : L.k === '?' ? '\\;\\text{: not determined}' : '\\;\\text{does not exist}'); }
      var l = s.k.L, r = s.k.R;
      if (!s.fin) return lm('', l);
      if (l.k === 'dom' && r.k === 'dom') return lm('', l);
      if (l.k === 'dom') return lm('^{+}', r); if (r.k === 'dom') return lm('^{-}', l);
      return s.lim ? lm('', s.lim) : lm('^{-}', l) + ',\\qquad ' + lm('^{+}', r, 'f(x)');
    }
    function edge(bad, no, ok) { for (var i = 0; i < 60; i++) { var m = (no + ok) / 2; if (bad(m)) no = m; else ok = m; } return ok; }
    /** δ lớn nhất trong khung; x → ±∞: mốc N gần gốc nhất. null: không có. Điểm ngoài miền xác định không tính. */
    function delta() {
      var s = S, i, u, p, best; if (s.c == null && !s.inf || s.k.type === 'none' || s.k.type === 'dom') return null;
      function bad(x) { var v = fn.f(x); return isNaN(v) ? false : s.inf ? !(s.lim.s * v > eps) : !(Math.abs(v - s.c) < eps); }
      if (!s.fin) {
        var sg = at.v > 0 ? 1 : -1, big = s.far * 1e4, z = function (t) { return bad(sg * t); };
        if (z(big) || z(big * .831)) return null;
        for (i = 1, p = big; i <= 6000; i++) { u = big * Math.pow(1e-7, i / 6000); if (z(u)) return sg * edge(z, u, p); p = u; }
        return 0;
      }
      var w = best = Math.max(s.x[1] - at.v, at.v - s.x[0]);
      [-1, 1].forEach(function (sg) {
        function z(t) { return bad(at.v + sg * t); }
        for (i = 1, p = 0; i <= 5000; i++) { u = i < 2500 ? w * .02 * Math.pow(1e-7, 1 - i / 2500) : w * (.02 + .98 * (i - 2500) / 2500); if (u > best) break; if (z(u)) { best = i === 1 ? 0 : edge(z, u, p); break; } p = u; }
      });
      return best > w * 1e-8 ? best : null;
    }

    function paint() {
      if (!S) return;
      var s = S, w = V.innerW(f.stage, 240, 860), h = w < 520 ? 270 : 330, F = C.frame(w, h), dl = delta(), up = at.v > 0;
      V.clear(pic);
      var svg = V.svg(pic, { w: w, h: h, label: 'Graph near the point, with the epsilon and delta bands', minFont: true });
      var P = C.plane(svg, { x: s.x, y: s.y, frame: F, pi: s.pi, xTicks: w < 520 ? 5 : 8 }), g = P.clip, x = P.x, y = P.y;
      function band(x0, x1, y0, y1, c) { x0 = Math.max(F.x0, x0); x1 = Math.min(F.x1, x1); y0 = Math.max(F.y1, y0); y1 = Math.min(F.y0, y1); if (x1 > x0 && y1 > y0) V.el('rect', { class: 'k-calc-limit__band', style: '--c: ' + V.css(c), x: x0, y: y0, width: x1 - x0, height: y1 - y0 }, g); }
      if (s.inf) { band(F.x0, F.x1, s.lim.s > 0 ? F.y1 : y(-eps), s.lim.s > 0 ? y(eps) : F.y0, 'c3'); C.ref(g, P, 'y', s.lim.s * eps, 'c3'); }
      else if (s.c != null) { band(F.x0, F.x1, y(s.c + eps), y(s.c - eps), 'c3'); C.ref(g, P, 'y', s.c, 'c3'); }
      if (dl != null) band(s.fin ? x(at.v - dl) : up ? x(dl) : F.x0, s.fin ? x(at.v + dl) : up ? F.x1 : x(dl), F.y1, F.y0, 'c2');
      if (s.fin) C.ref(g, P, 'x', at.v);
      var cuts = s.fin ? s.cuts.concat(at.v).sort(function (a, b) { return a - b; }) : s.cuts;
      C.curve(g, P, fn.f, cuts);
      C.holes(g, P, fn.ast, s.cuts);
      var q = gap(sh.get()), vals = {};
      (s.fin ? [-1, 1] : [up ? 1 : -1]).forEach(function (sg) {
        var X0 = s.fin ? at.v + sg * q : sg * q, v = vals[sg] = fn.f(X0); if (isNaN(v) || X0 < s.x[0] || X0 > s.x[1]) return;
        V.el('line', { class: 'k-calc-limit__drop', x1: x(X0), x2: x(X0), y1: F.y0, y2: Kit.clamp(y(v), F.y1, F.y0) }, g);
        if (v >= s.y[0] && v <= s.y[1]) V.marker(g, 'dot', x(X0), y(v), { r: 5, color: 'c2', halo: true });
      });
      function L(l) { return l.k === 'num' ? C.num(l.v) : l.k === 'inf' ? (l.s > 0 ? '+∞' : '−∞') : l.k === 'osc' ? 'none' : l.k === '?' ? 'not found' : '—'; }
      C.put(read, { l: C.num(vals[s.fin ? -1 : up ? 1 : -1], 6), r: s.fin ? C.num(vals[1], 6) : L(s.k.L), d: s.c == null && !s.inf || s.k.type === 'none' ? '—' : dl == null ? 'none works' : C.num(dl, 4), fa: !s.fin ? '—' : s.k.fa == null ? 'undefined' : C.num(s.k.fa), type: s.fin ? TYPE[s.k.type] : up ? 'x → +∞' : 'x → −∞' });
    }
    load();
    V.onResize(f.stage, paint);
    V.hold(read, { l: '−0.123456', r: '−0.123456', d: 'none works', fa: 'undefined', type: 'Not defined here' });
  });
});
