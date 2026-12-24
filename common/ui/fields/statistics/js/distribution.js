/* fields/statistics/js/distribution.js — Distribution tables: thay bảng tra. Kéo ngưỡng để đọc xác suất, gõ xác suất để ra giá trị tới hạn; 14 phân phối. figure.k-viz.k-stat-distribution.
   JSON: { "dist"?: "normal", "params"?: {…}, "find"?: "left" | "right" | "between" | "outside", "a"?: số, "b"?: số, "p"?: xác suất (thay cho a, b), "choices"?: [tên phân phối], "xLabel"?: "Height (cm)" }
   Tên phân phối, tham số: C.DISTS ở js/calc.js. Biến rời rạc: hai đầu a, b đều được tính vào. */
Kit.define('stat-distribution', function (Kit) {
  'use strict';
  var V = Kit.viz, S = Kit.stat, C = S.calc;
  var FIND = [['left', 'X ≤ b'], ['right', 'X ≥ a'], ['between', 'Between'], ['outside', 'Two tails']], USES = { left: 'b', right: 'a', between: 'ab', outside: 'ab' };

  return Kit.dataFigure.module('k-stat-distribution', function (f) {
    var d = f.data, find = d.find || 'left', ids = d.choices || Object.keys(C.DISTS), id = d.dist || ids[0], q = Object.assign({}, d.params), asked = null, D, a, b, dom;
    f.need(Array.isArray(ids) && ids.length && ids.every(function (k) { return C.DISTS[k]; }), '"choices" chỉ gồm: ' + Object.keys(C.DISTS).join(', ') + '.');
    if (ids.indexOf(id) < 0) ids = [id].concat(ids);
    f.need(USES[find], '"find" cần là left, right, between hoặc outside.');
    ['a', 'b', 'p'].forEach(function (k) { f.need(d[k] == null || S.isNum(d[k]), '"' + k + '" cần là số.'); });
    f.need(d.p == null || d.p > 0 && d.p < 1, '"p" cần nằm giữa 0 và 1.');
    D = C.dist(id, q);

    function range() {   // vùng vẽ: gần hết xác suất, đuôi rất dài thì cắt theo khoảng tứ phân vị
      var q1 = D.inv(.25), q3 = D.inv(.75), w = q3 - q1 || 1, lo = Math.max(D.inv(.0005), q1 - 4 * w), hi = Math.min(D.inv(.9995), q3 + 5 * w);
      if (isFinite(D.lo) && D.lo > lo - (hi - lo) * .25) lo = D.lo;
      if (isFinite(D.hi) && D.hi < hi + (hi - lo) * .25) hi = D.hi;
      var span = hi - lo || 1; [a, b].forEach(function (v) { if (v > hi && v < hi + span) hi = v + span * .04; if (v < lo && v > lo - span) lo = v - span * .04; });
      if (D.discrete) { lo = Math.floor(lo) - .7; hi = Math.ceil(hi) + .7; }
      dom = [lo, hi];
    }
    function near() { return dom; }
    function tick() { return D.discrete ? 1 : S.step(dom[1] - dom[0], 200); }
    function fromP(p) { var c = D.cut(find, p); if (c[0] != null) a = c[0]; if (c[1] != null) b = c[1]; }
    a = b = null; range();
    if (d.p != null) { fromP(d.p); asked = d.p; }
    (function () { var c = D.cut(find, find === 'left' || find === 'between' ? .95 : .05); if (a == null) a = d.a != null ? d.a : c[0] != null ? c[0] : D.inv(.025); if (b == null) b = d.b != null ? d.b : c[1] != null ? c[1] : D.inv(.975); if (b < a) { if (d.a != null) b = a; else a = b; } })();
    range();

    var line = S.line(f.stage), pic = Kit.h('div', { class: 'k-stat-pic' }); f.stage.appendChild(pic);
    var fa = S.field({ label: 'Lower cut-off a', step: tick, near: near, on: function (v) { put('a', v, true); } }), fb = S.field({ label: 'Upper cut-off b', step: tick, near: near, on: function (v) { put('b', v, true); } });
    var fp = S.field({ label: 'Probability', step: function () { return .01; }, on: function (p) { if (!(p > 0 && p < 1)) { fp.bad(true); line.bad('Probability must be between 0 and 1.'); return; } asked = p; fromP(p); range(); sync('p'); } });
    var sel = S.select({ label: 'Distribution', options: ids.map(function (k) { return [k, C.DISTS[k].name]; }), value: id, on: function (k) { change(k, {}, 'dist'); } });
    var slots = [0, 1, 2].map(function (i) { var s = S.field({ label: '', step: function () { return (C.DISTS[id].params[i] || {}).step; }, on: function (v) { var o = {}; o[C.DISTS[id].params[i].key] = v; change(id, Object.assign({}, D.params, o), i); } }); return s; });
    var out = V.ui.readouts([['mean', 'Mean'], ['sd', 'SD'], ['median', 'Median'], ['rest', 'The rest']]);
    var cuts = V.ui.controls([fa.el, fb.el, fp.el]), par = V.ui.controls([sel.el].concat(slots.map(function (s) { return s.el; })));
    cuts.classList.add('k-stat-distribution__cuts'); par.classList.add('k-stat-distribution__par');
    V.ui(f.fig, { head: f.choice({ label: 'Find', value: find, options: FIND, onChange: setFind }), ui: [cuts, out, par] });

    /** Đổi phía: giữ ngưỡng đang có; từ một phía sang hai phía thì lấy khoảng giữa 95%. */
    function setFind(k) {
      var one = USES[find].length < 2;
      if (USES[k].length === 2) { if (one) { var c = D.cut('between', .95); a = c[0]; b = c[1]; } } else if (one) { if (k === 'left') b = a; else a = b; }
      find = k; asked = null; range(); sync();
    }
    /** Đổi phân phối hoặc tham số: giữ xác suất đang hỏi, ngưỡng tính lại. */
    function change(k, params, from) {
      var next, p = asked != null ? asked : D.P(find, a, b);
      try { next = C.dist(k, params); } catch (e) { if (!e.bad) throw e; if (typeof from === 'number') slots[from].bad(true); line.bad(english(k, params)); return; }
      id = k; D = next; if (!(p > 0 && p < 1)) p = find === 'left' || find === 'between' ? .95 : .05;
      if (from === 'dist' || asked != null) fromP(p);
      range(); sync(from);
    }
    function english(k, params) {
      var w = C.DISTS[k].params.filter(function (p) { var v = params[p.key]; return v != null && !(isFinite(v) && (p.gt == null || v > p.gt) && (p.min == null || v >= p.min) && (p.max == null || v <= p.max) && (!p.int || v === Math.round(v))); })[0];
      if (!w) return k === 'uniform' ? 'Maximum must be above the minimum.' : 'K and n cannot be larger than N.';
      return w.label + ' must be ' + (w.int ? 'a whole number' : 'a number') + (w.gt != null ? ' above ' + w.gt : w.min != null ? ' from ' + w.min : '') + (w.max != null ? (w.gt != null ? ', at most ' : ' to ') + S.num(w.max) : '') + '.';
    }
    function put(k, v, typed) {
      if (D.discrete) v = Math.round(v);
      asked = null;
      if (k === 'a') { a = v; if (USES[find] === 'ab' && a > b) b = a; } else { b = v; if (USES[find] === 'ab' && b < a) a = b; }
      if (typed) range();
      sync(typed ? k : null);
    }
    function sync(from) {
      var uses = USES[find];
      if (from !== 'a') fa.set(a); if (from !== 'b') fb.set(b); if (from !== 'p') fp.set(+D.P(find, a, b).toPrecision(5));
      fa.input.disabled = uses.indexOf('a') < 0; fb.input.disabled = uses.indexOf('b') < 0;
      C.DISTS[id].params.forEach(function (p, i) { slots[i].label(p.label); if (from !== i) slots[i].set(D.params[p.key]); });
      slots.forEach(function (s, i) { s.el.style.visibility = C.DISTS[id].params[i] ? '' : 'hidden'; });
      board.paint();
    }

    var board = S.board(f, pic, { h: function (w) { return w < 420 ? 250 : 310; }, label: 'Distribution', paint: paint, drag: {
      move: function (k, p) { var s = tick(); put(k, Kit.clamp(+(Math.round(X.invert(p.x) / s) * s).toPrecision(12), dom[0] + (D.discrete ? .7 : 0), dom[1] - (D.discrete ? .7 : 0))); },
      key: function (k, dx, dy) { put(k, +((k === 'a' ? a : b) + (dx || dy) * tick()).toPrecision(12)); }
    } }), X;
    function paint(svg, w) {
      var fr = V.frame(svg, { m: { t: 12, r: 12, b: d.xLabel ? 44 : 28, l: 46 } }), disc = D.discrete, uses = USES[find], i, pts = [], top = 0;
      X = V.linear(dom, [fr.x0, fr.x1]);
      if (disc) for (i = Math.ceil(dom[0]); i <= dom[1]; i++) pts.push([i, D.f(i)]);
      else { var n = Math.round(fr.w / 2); for (i = 0; i <= n; i++) { var u = dom[0] + (dom[1] - dom[0]) * i / n; pts.push([u, D.f(u)]); } }
      var cap = disc ? Infinity : 4 * D.f(D.inv(.5));
      pts.forEach(function (p) { p[1] = Math.min(p[1], cap); top = Math.max(top, p[1]); });
      var y = V.linear([0, top * 1.08], [fr.y0, fr.y1]);
      V.axes(svg, { x: X, y: y, frame: fr, xTicks: disc && dom[1] - dom[0] < (w < 420 ? 9 : 22) ? V.range(Math.round(dom[1] - dom[0] - .4)).map(function (k) { return Math.ceil(dom[0]) + k; }) : w < 420 ? 5 : 9, yTicks: 4, xLabel: d.xLabel ? S.cut(d.xLabel, w) : null });
      function on(v) { return find === 'left' ? v <= b : find === 'right' ? v >= a : find === 'between' ? v >= a && v <= b : v <= a || v >= b; }
      var g = V.clip(svg, { x: fr.x0, y: 0, width: fr.w, height: fr.y0 });
      if (disc) {
        var bw = Math.max(.6, Math.min(26, (X(1) - X(0)) * (X(1) - X(0) < 4 ? 1 : .74)));
        pts.forEach(function (p) { if (y(p[1]) < fr.y0 - .05) V.el('rect', { x: X(p[0]) - bw / 2, y: y(p[1]), width: bw, height: fr.y0 - y(p[1]), rx: bw > 6 ? 2 : 0, fill: on(p[0]) ? V.css('c1') : V.css('viz-2'), 'fill-opacity': on(p[0]) ? 1 : .55 }, g); });
      } else {
        [[dom[0], find === 'left' || find === 'between' ? b : find === 'outside' ? a : null, find === 'between' ? a : dom[0]], find === 'right' ? [null, dom[1], a] : find === 'outside' ? [null, dom[1], b] : null].forEach(function (z) {
          if (!z || z[1] == null) return;
          var s = Math.max(z[2], dom[0]), e = Math.min(z[1], dom[1]); if (!(e > s)) return;
          var inside = pts.filter(function (p) { return p[0] > s && p[0] < e; }); function at(u) { return [u, Math.min(cap, D.f(u))]; }
          V.el('path', { d: S.area([at(s)].concat(inside, [at(e)]), X, y, fr.y0), fill: V.css('c1'), 'fill-opacity': .34 }, g);
        });
        V.line(g, pts, { x: X, y: y, color: 'c1', width: 2.4 });
      }
      [['a', a], ['b', b]].forEach(function (c) {
        if (uses.indexOf(c[0]) < 0) return;
        var off = c[1] < dom[0] ? '← ' : c[1] > dom[1] ? ' →' : '', px = X(Kit.clamp(c[1], dom[0], dom[1]));
        S.handle(svg, { key: c[0], x: px, y0: fr.y0, y1: fr.y1, color: 'c2', value: c[1], label: (c[0] === 'a' ? 'Lower' : 'Upper') + ' cut-off, arrow keys move it', text: off === '← ' ? off + S.num(c[1], disc ? 0 : null) : S.num(c[1], disc ? 0 : c[1] >= 10 ? 2 : 3) + off });
      });
      var P = D.P(find, a, b), rest = D.Q(find, a, b), A = S.num(a), B = S.num(b), ev = find === 'left' ? 'P(X ≤ ' + B + ')' : find === 'right' ? 'P(X ≥ ' + A + ')' : find === 'between' ? 'P(' + A + ' ≤ X ≤ ' + B + ')' : 'P(X ≤ ' + A + ') + P(X ≥ ' + B + ')';
      line.say([ev + (P > .99995 && rest > 0 ? ' ' : ' = '), Kit.h('b', null, P > .99995 && rest > 0 ? '> 0.9999' : S.sig(P, 4)), disc && asked != null && Math.abs(P - asked) > 1e-9 ? Kit.h('small', null, 'closest to ' + S.num(asked)) : '']);
      var put1 = function (k, t) { V.put(Kit.$('[data-k=' + k + ']', out), t); };
      put1('mean', S.num(D.mean)); put1('sd', S.num(D.sd)); put1('median', S.num(D.inv(.5))); put1('rest', rest > .99995 && P > 0 ? '> 0.9999' : S.sig(rest, 4));
      svg.setAttribute('aria-label', D.name + ' distribution. ' + ev + ' = ' + S.sig(P, 4));
    }
    sync();
    V.hold(out, { mean: '1,234.5', sd: '1,234.5', median: '1,234.5', rest: '1.234 × 10⁻¹²' });
  });
});
