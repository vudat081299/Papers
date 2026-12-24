/* fields/calculus/js/contour.js — Contour map: hàm hai biến, đường mức + mặt 3D, gradient, điểm tới hạn, điều kiện Lagrange. figure.k-viz.k-calc-contour.
   JSON: { "f": "x^2 - y^2", "x"?: [từ, đến], "y"?: [từ, đến], "at"?: [1, 1], "direction"?: 30 (độ), "levels"?: 10, "constraint"?: "x^2 + y^2 = 4", "surface"?: false, "critical"?: false, "editable"?: false }
   Hai trục cùng đơn vị dài khi khung cho phép, nên gradient nhìn thấy vuông góc với đường mức. Tính: js/analysis.js (partials, contour, critical, lagrange). */
Kit.define('calc-contour', function (Kit) {
  'use strict';
  var V = Kit.viz, C = Kit.calc, M = Kit.calcMath, X = Kit.calcExpr, XY = ['x', 'y'];

  return Kit.dataFigure.module('k-calc-contour', function (f) {
    var d = f.data, fn = C.fn(f, d.f, 'f', XY), x = C.pair(f, d.x, 'x', [-3, 3]), y = C.pair(f, d.y, 'y', [-3, 3]), th = d.direction == null ? 30 : +d.direction, p = d.at || [x[0] + (x[1] - x[0]) * .7, y[0] + (y[1] - y[0]) * .68], con = d.constraint ? eqn(d.constraint) : null, S, G, scene, count = d.levels || 10;
    f.need(Array.isArray(p) && p.length === 2 && p.every(function (v) { return isFinite(v); }) && p[0] >= x[0] && p[0] <= x[1] && p[1] >= y[0] && p[1] <= y[1], '"at" là điểm [x, y] nằm trong khung.');
    f.need(count >= 3 && count <= 24, '"levels" từ 3 tới 24.');
    p = [+p[0], +p[1]];
    function eqn(s) { var t = String(s).split('='); f.need(t.length === 2, '"constraint" cần đúng một dấu "=", ví dụ "x^2 + y^2 = 4".'); var c = C.fn(f, '(' + t[0] + ') - (' + t[1] + ')', 'constraint', XY); c.l = C.fn(f, t[0], 'constraint', XY); c.r = C.fn(f, t[1], 'constraint', XY); return c; }
    var box = { x0: x[0], x1: x[1], y0: y[0], y1: y[1] }, solid = d.surface !== false;
    C.bar(f, [C.formula({ label: 'f(x, y) =', name: 'Function f of x and y', value: d.f, hint: 'x^2 - y^2, x y, sin(x) cos(y), e^(-x^2 - y^2)', vars: XY, set: function (c) { var o = fn; fn = c; try { load(); } catch (e) { fn = o; load(); throw e; } } })]);
    var eq = C.eqs(3, 'k-calc-eqs--3'), pic = Kit.h('div'), tri = Kit.h('div'); f.stage.append(eq, solid ? Kit.h('div', { class: 'k-calc-split k-calc-contour__split' }, [pic, tri]) : pic);
    V.legend(f.stage, [{ label: 'gradient', kind: 'line', color: 'c2' }, { label: 'direction u', kind: 'line', color: 'c3' }, { label: 'level through the point', kind: 'line', color: 'c1' }].concat(con ? [{ label: 'constraint', kind: 'line', color: 'c4' }] : []));
    var sd = C.slider({ label: 'Direction of u', min: 0, max: 360, step: 5, value: ((th % 360) + 360) % 360, fmt: function (v) { return v + '°'; }, on: function (v) { th = v; live(); } });
    var read = V.ui.readouts([['p', 'Point'], ['f', 'f'], ['g', 'Gradient'], ['n', 'Length'], ['u', 'Slope along u']].concat(con ? [['l', 'On the constraint']] : []));
    var toGrad = V.ui.btns([{ label: 'Point u along the gradient', act: 'grad' }]);
    toGrad.firstChild.addEventListener('click', function () { var g = grad(); if (Math.hypot(g[0], g[1]) > 1e-12) { th = (Math.atan2(g[1], g[0]) * 180 / Math.PI + 360) % 360; sd.set(Math.round(th)); live(); } });
    V.ui(f.fig, { ui: [V.ui.controls([sd.el, toGrad]), read] });

    function grad() { return [S.D.x(p[0], p[1]), S.D.y(p[0], p[1])]; }
    function load() {
      var P = M.partials(fn.n), nx = 90, ny = 90, g = M.sample(fn.f, box, nx, ny), all = [].concat.apply([], g).filter(isFinite).sort(function (a, b) { return a - b; });
      if (all.length < 40) throw { bad: 'f không xác định trong khung này' };
      var q = function (t) { return all[Math.round(t * (all.length - 1))]; }, lo = q(.0), hi = q(1), a = q(.02), b = q(.98); if (hi - lo > 4 * (b - a)) { lo = a - (b - a) * .3; hi = b + (b - a) * .3; }      // có cực: bỏ phần vọt lên vô cực
      if (!(hi - lo > 1e-12)) { lo -= 1; hi += 1; }
      var raw = (hi - lo) / count, e = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map(function (k) { return k * e; }).filter(function (k) { return k >= raw * .82; })[0], L = [];
      for (var i = Math.ceil(lo / st + 1e-9); i * st < hi - 1e-9 * st; i++) L.push(+(i * st).toPrecision(12));
      S = { P: P, D: M.fns(P), lo: lo, hi: hi, L: L, st: st, grid: g, nx: nx, lines: L.map(function (v) { return M.contour(fn.f, box, nx, ny, v, g); }), crit: d.critical === false ? { list: [] } : M.critical(fn.n, box), lag: null };
      var gm = []; for (i = 0; i < 400; i++) { var v = Math.hypot(S.D.x(x[0] + (x[1] - x[0]) * ((i % 20) + .5) / 20, y[0] + (y[1] - y[0]) * (Math.floor(i / 20) + .5) / 20), S.D.y(x[0] + (x[1] - x[0]) * ((i % 20) + .5) / 20, y[0] + (y[1] - y[0]) * (Math.floor(i / 20) + .5) / 20)); if (isFinite(v)) gm.push(v); }
      gm.sort(function (m, n) { return m - n; }); S.gm = gm[Math.floor(gm.length * .9)] || 1;
      if (con) { S.con = M.contour(con.f, box, 160, 160, 0); S.lag = M.lagrange(fn.n, con.n, box); }
      eq.set(['f(x,y)=' + C.fTex(fn), '\\dfrac{\\partial f}{\\partial x}=' + X.tex(P.x, { dec: fn.dec }), '\\dfrac{\\partial f}{\\partial y}=' + X.tex(P.y, { dec: fn.dec })]);
      tellPts(); paint(); if (scene) scene.draw();
    }
    function band(v) { var i = 0; while (i < S.L.length && v >= S.L[i]) i++; return i / Math.max(1, S.L.length); }
    /** Màu của dải mức thứ t ∈ [0, 1]: nhạt → đậm, giữ nền đủ sáng để đọc nét vẽ trên nó. */
    function tone(t, c, k) { return V.mix(c.card, V.ramp([c.v1, c.v2, c.v3, c.v4], t), k); }
    function paint() {
      if (!S) return;
      var w = V.innerW(pic, 220, 860), hMax = solid ? 360 : 440, F0 = C.frame(w, hMax, { l: 38, t: 8 }), rx = x[1] - x[0], ry = y[1] - y[0], u = Math.min(F0.w / rx, F0.h / ry), eqv = Math.max(F0.w / rx, F0.h / ry) / u < 2.6, h = eqv ? Math.max(180, Math.round(u * ry) + 34) : Math.min(hMax, 300), F = C.frame(w, h, { l: 38, t: 8 });
      if (eqv) { var W = Math.round(u * rx), m = Math.round((F.w - W) / 2); F.x0 += m; F.x1 = F.x0 + W; F.w = W; }
      V.clear(pic);
      var svg = V.svg(pic, { w: w, h: h, label: 'Contour map of f with the gradient at a point', minFont: true }), X1 = V.linear([x[0], x[1]], [F.x0, F.x1]), Y1 = V.linear([y[0], y[1]], [F.y0, F.y1]), c = V.colors(pic);
      /* nền: mỗi dải mức một màu */
      var N = 200, cv = document.createElement('canvas'), ctx = cv.getContext('2d'), im = ctx.createImageData(N, N), k = 0, cols = []; cv.width = cv.height = N;
      for (var t = 0; t <= S.L.length; t++) cols.push(V.rgb(tone(t / Math.max(1, S.L.length), c, .62)));
      for (var j = 0; j < N; j++) for (var i = 0; i < N; i++, k += 4) { var v = fn.f(X1.invert(F.x0 + (i + .5) / N * F.w), Y1.invert(F.y1 + (j + .5) / N * F.h)); if (isNaN(v)) continue; var r = cols[Math.round(band(v) * S.L.length)]; im.data[k] = r[0]; im.data[k + 1] = r[1]; im.data[k + 2] = r[2]; im.data[k + 3] = 255; }
      ctx.putImageData(im, 0, 0);
      V.el('image', { x: F.x0, y: F.y1, width: F.w, height: F.h, preserveAspectRatio: 'none', href: cv.toDataURL() }, svg);
      V.axes(svg, { x: X1, y: Y1, frame: F, yLine: true, xTicks: 6, yTicks: 6 });
      var P = { x: X1, y: Y1, f: F }, g = P.clip = V.clip(svg, F), lab = [], busy = (S.crit.list || []).map(function (q) { var r = X1(q.x) > F.x1 - 50; return [X1(q.x) + (r ? -22 : 22), Y1(q.y) - 6, 48]; }).concat((S.lag || []).map(function (q) { return [X1(q.x), Y1(q.y)]; }));
      S.lines.forEach(function (list, i) {
        V.el('path', { class: 'k-calc-contour__l', d: C.d(list, P) }, g);
        var best = null, len = 0; list.forEach(function (q) { var s = 0; for (var n = 1; n < q.length; n++) s += Math.hypot(X1(q[n][0]) - X1(q[n - 1][0]), Y1(q[n][1]) - Y1(q[n - 1][1])); if (s > len) { len = s; best = q; } });
        if (best && len > 70) [.5, .3, .7, .15, .85].some(function (t) { var q = best[Math.floor(t * (best.length - 1))], a = X1(q[0]), b = Y1(q[1]); if (a < F.x0 + 16 || a > F.x1 - 16 || b < F.y1 + 10 || b > F.y0 - 8 || lab.concat(busy).some(function (o) { return Math.abs(o[0] - a) < (o[2] === 48 ? 48 : 36) && Math.abs(o[1] - b) < 17; })) return false; lab.push([a, b, S.L[i]]); return true; });
      });
      if (con) V.el('path', { class: 'k-calc-contour__con', d: C.d(S.con, P) }, g);
      lab.forEach(function (o) { V.text(g, o[0], o[1] + 4, C.num(o[2], 4), { class: 'k-calc-contour__n', 'text-anchor': 'middle' }); });
      G = { P: P, live: V.el('g', null, g), svg: svg };
      (S.crit.list || []).forEach(function (q) { V.marker(g, q.type === 'saddle' ? 'diamond' : q.type === 'unclear' ? 'box' : 'square', X1(q.x), Y1(q.y), { r: 5, color: 'ink' }); tag(q.type === 'unclear' ? '?' : q.type, X1(q.x), Y1(q.y)); });
      (S.lag || []).forEach(function (q) { V.marker(g, 'star', X1(q.x), Y1(q.y), { r: 5.5, color: 'c4' }); });
      function tag(s, a, b) { var r = a > F.x1 - 50; V.text(g, a + (r ? -9 : 9), b + (b < F.y1 + 20 ? 16 : -7), s, { class: 'k-calc-contour__t', 'text-anchor': r ? 'end' : 'start' }); }
      G.sc = V.scatter(svg, pt(), { x: X1, y: Y1, step: [C.step(x[0], x[1]) * 5, C.step(y[0], y[1]) * 5], bounds: [x, y], onMove: function (id, a, b) { p = [a, b]; live(); } });
      live();
    }
    function pt() { return [{ id: 'p', x: p[0], y: p[1], drag: true, color: 'c2', on: true, aria: 'Point' }]; }
    function live() {
      if (!G) return;
      var P = G.P, g = grad(), n = Math.hypot(g[0], g[1]), v = fn.f(p[0], p[1]), a = P.x(p[0]), b = P.y(p[1]), kx = P.f.w / (x[1] - x[0]), ky = P.f.h / (y[1] - y[0]), k0 = Math.min(kx, ky);
      V.clear(G.live);
      if (isFinite(v)) V.el('path', { class: 'k-calc-contour__cur', d: C.d(M.contour(fn.f, box, S.nx, S.nx, v, S.grid), P) }, G.live);
      function arrow(dx, dy, len, col, w) { var m = Math.hypot(dx, dy); if (!(m > 1e-12)) return; dx = dx / m * len / k0 * kx; dy = dy / m * len / k0 * ky; V.vector(G.live, a, b, a + dx, b - dy, { color: 'viz-card', width: w + 3, head: 0 }); V.vector(G.live, a, b, a + dx, b - dy, { color: col, width: w }); }
      var r = th * Math.PI / 180; arrow(Math.cos(r), Math.sin(r), 44, 'c3', 2.2);
      if (isFinite(n)) arrow(g[0], g[1], 18 + 58 * Math.min(1.25, n / S.gm), 'c2', 2.8);
      G.sc.update(pt());
      C.put(read, { p: '(' + C.num(p[0], 3) + ', ' + C.num(p[1], 3) + ')', f: isFinite(v) ? C.num(v) : 'undefined', g: isFinite(n) ? '(' + C.num(g[0], 4) + ', ' + C.num(g[1], 4) + ')' : 'undefined', n: C.num(n, 4), u: isFinite(n) ? C.num(Math.abs(g[0] * Math.cos(r) + g[1] * Math.sin(r)) < 1e-12 * (1 + n) ? 0 : g[0] * Math.cos(r) + g[1] * Math.sin(r), 4) : '—' });
      if (scene) scene.draw();
    }
    function tellPts() {
      if (!con) return;
      /* Đường điều kiện chạy ra khỏi khung thì giá trị có thể còn lớn hơn, nhỏ hơn: chỉ gọi là max, min khi không điểm nào trong khung vượt qua. */
      var L = S.lag, v = [].concat.apply([], S.con).map(function (q) { return fn.f(q[0], q[1]); }).filter(isFinite), e = 1e-3 * (S.hi - S.lo), lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), o = [];
      if (L.length && L[0].f <= lo + e) o.push('min ' + C.num(L[0].f, 4)); if (L.length && L[L.length - 1].f >= hi - e) o.push('max ' + C.num(L[L.length - 1].f, 4));
      C.put(read, { l: o.join(', ') || (L.length ? 'no min or max here' : 'no extremum found') });
    }
    /* Mặt z = f(x, y) */
    function build(c) {
      var Q = [], N = 32, zr = S.hi - S.lo, sx = 1 / Math.max(x[1] - x[0], y[1] - y[0]) * 2, kz = 1.15 / zr, mx = (x[0] + x[1]) / 2, my = (y[0] + y[1]) / 2, i, j;
      function P(a, b, lift) { var v = fn.f(a, b); return isFinite(v) ? [(a - mx) * sx, (b - my) * sx, (Kit.clamp(v, S.lo, S.hi) - (S.lo + S.hi) / 2) * kz + (lift || 0)] : null; }
      var g = []; for (i = 0; i <= N; i++) { g[i] = []; for (j = 0; j <= N; j++) g[i][j] = P(x[0] + (x[1] - x[0]) * i / N, y[0] + (y[1] - y[0]) * j / N); }
      for (i = 0; i < N; i++) for (j = 0; j < N; j++) { var q = [g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]]; if (q.some(function (r) { return !r; })) continue; var z = (q[0][2] + q[2][2]) / 2 / kz + (S.lo + S.hi) / 2; Q.push({ p: q, c: tone(Kit.clamp((z - S.lo) / zr, 0, 1), c, .95) }); }
      function wire(list, col, w) { list.forEach(function (l) { for (i = 1; i < l.length; i++) { var a = P(l[i - 1][0], l[i - 1][1], .012), b = P(l[i][0], l[i][1], .012); if (a && b) Q.push({ p: [a, b], c: col, w: w, line: true, bias: -.05 }); } }); }
      if (con) wire(S.con, c.c4, 3);
      var v = fn.f(p[0], p[1]); if (isFinite(v) && v > S.lo && v < S.hi) wire(M.contour(fn.f, box, 60, 60, v), c.c1, 2.6);
      var e = P(p[0], p[1], .02); if (e) Q.push({ p: [e], c: c.c2, dot: 5.5, bias: -.3 });
      return Q;
    }
    try { load(); } catch (e) { f.need(e.bad == null, e.bad); throw e; }
    if (solid) scene = C.scene(tri, { h: tri.clientWidth < 420 ? 270 : 330, label: 'Surface z = f(x, y)', yaw: -.6, pitch: .62, ext: function () { var m = Math.max(x[1] - x[0], y[1] - y[0]); return [Math.hypot(x[1] - x[0], y[1] - y[0]) / m, .6]; }, build: build });
    V.onResize(pic, paint); V.onTheme(paint);
    V.hold(read, { p: '(−1.23, −1.23)', f: 'undefined', g: '(−1.234, −1.234)', n: '1.234', u: '−1.234', l: 'min −1.234, max 1.234' });

  });
});
