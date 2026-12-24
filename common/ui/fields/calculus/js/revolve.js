/* fields/calculus/js/revolve.js — Solid of revolution: miền phẳng quay quanh một trục, cắt thành đĩa, vòng hoặc vỏ trụ. figure.k-viz.k-calc-revolve.
   JSON: { "f": "sqrt(x)", "g"?: "0", "from": 0, "to": 4, "axis"?: "x" | "y" | "y = -1" | "x = 5", "slices"?: 8, "max"?: 24, "sweep"?: 300, "editable"?: false }
   Trục ngang (y = c): lát cắt vuông góc trục là đĩa hoặc vòng. Trục đứng (x = c): lát cắt song song trục là vỏ trụ. Thể tích: js/analysis.js (volume).
   Khối 3D xoay được bằng kéo hoặc phím mũi tên; chiều dọc trục tự co khi miền quá dài so với bán kính. */
Kit.define('calc-revolve', function (Kit) {
  'use strict';
  var V = Kit.viz, C = Kit.calc, M = Kit.calcMath, X = Kit.calcExpr;

  function axisOf(s) {
    var t = String(s == null ? 'x' : s).trim(), m;
    if (/^(ox|x)$/i.test(t)) return { k: 'x', c: 0, node: X.ZERO, name: 'y = 0' };
    if (/^(oy|y)$/i.test(t)) return { k: 'y', c: 0, node: X.ZERO, name: 'x = 0' };
    if (!(m = t.match(/^([xy])\s*=\s*(.+)$/i))) throw { bad: 'trục cần dạng x, y, "y = -1" hoặc "x = 5"', at: null };
    var r = C.read(m[2]); return { k: m[1].toLowerCase() === 'y' ? 'x' : 'y', c: r.v, node: r.node, name: m[1].toLowerCase() + ' = ' + C.num(r.v, 4) };
  }

  return Kit.dataFigure.module('k-calc-revolve', function (f) {
    var d = f.data, fn = C.fn(f, d.f, 'f'), gn = C.fn(f, d.g == null ? '0' : d.g, 'g'), a = C.bound(f, d.from, 'from', true), b = C.bound(f, d.to, 'to', true), ax, n = d.slices || 8, max = d.max || 24, sweep = d.sweep == null ? 300 : d.sweep, mode = 'slices', S, at = null, scene;
    try { ax = axisOf(d.axis); } catch (e) { f.need(e.bad == null, '"axis": ' + e.bad); throw e; }
    f.need(a.v < b.v, '"from" phải nhỏ hơn "to".');
    f.need(n === Math.round(n) && n > 0 && n <= max && max <= 40, '"slices" là số nguyên dương, không quá "max" (tối đa 40).');
    f.need(sweep > 0 && sweep <= 360, '"sweep" là góc quay, trên 0 tới 360 độ.');
    C.bar(f, [C.formula({ value: d.f, hint: 'x^2, sqrt(x), 2 - x', set: function (c) { swap(function () { fn = c; }); } }),
      C.formula({ key: 'g', label: 'g(x) =', name: 'Function g of x', value: d.g == null ? '0' : String(d.g), hint: 'đường biên còn lại', wide: false, set: function (c) { swap(function () { gn = c; }); } }),
      { key: 'ax', label: 'Axis', name: 'Axis of rotation', value: d.axis || 'x', hint: 'x, y, y = -1', read: axisOf, set: function (r) { swap(function () { ax = r; }); } }]);
    var eq = C.eqs(1, 'k-calc-eqs--1'), pic = Kit.h('div'), box = Kit.h('div'); f.stage.append(eq, Kit.h('div', { class: 'k-calc-split k-calc-revolve__split' }, [pic, box]));
    V.legend(f.stage, [{ label: 'region between f and g', kind: 'band', color: 'c1' }, { label: 'one slice', kind: 'fill', color: 'c2' }, { label: 'axis of rotation', kind: 'dash', color: 'c3' }]);
    var look = f.choice({ label: 'Solid', options: [['slices', 'Slices'], ['solid', 'Exact solid']], value: mode, onChange: function (v) { mode = v; scene.draw(); } });
    var si = C.slider({ label: 'Slice', name: 'Which slice', min: 1, max: n, step: 1, value: Math.ceil(n * .6), fmt: function (v) { return Math.min(v, n) + ' of ' + n; }, on: function (v) { at = v - 1; flat(); scene.draw(); } });
    var sn = C.slider({ label: 'Number of slices', min: 1, max: max, step: 1, value: n, fmt: String, on: function (v) { var t = (at + .5) / n; n = v; at = Kit.clamp(Math.floor(t * n), 0, n - 1); si.range(1, n, 1); si.set(at + 1); flat(); scene.draw(); } });
    var sw = C.slider({ label: 'Angle turned', min: 5, max: 360, step: 5, value: sweep, fmt: function (v) { return v + '°'; }, on: function (v) { sweep = v; scene.draw(); } });
    var read = V.ui.readouts([['R', 'R'], ['r', 'r'], ['dv', 'Slice volume'], ['s', 'Sum of slices'], ['v', 'Exact volume']]), dts = Kit.$$('dt', read);
    V.ui(f.fig, { head: [look], ui: [V.ui.controls([si.el, sn.el, sw.el]), read] });
    at = si.get() - 1;

    function swap(change) { var o = [fn, gn, ax]; change(); try { load(); } catch (e) { fn = o[0]; gn = o[1]; ax = o[2]; load(); throw e; } }
    function load() {
      var v = M.volume(fn.ast, gn.ast, a.v, b.v, ax.k, ax.c);
      if (v.bad === 'inside') throw { bad: 'trục ' + ax.name + ' cắt ngang miền: chọn trục nằm ngoài khoảng [' + C.num(a.v, 4) + ', ' + C.num(b.v, 4) + ']' };
      if (v.bad === 'inf') throw { bad: 'f hoặc g ra vô cực tại x = ' + C.num(v.at, 4) + ': miền không bị chặn' };
      if (v.bad || !isFinite(v.v)) throw { bad: 'f hoặc g không xác định trên cả khoảng [' + C.num(a.v, 4) + ', ' + C.num(b.v, 4) + ']' };
      var lo = Infinity, hi = -Infinity, wide = 0, rm = 0, hole = false, i, x, p, q;
      for (i = 0; i <= 400; i++) { x = a.v + (b.v - a.v) * (i + .5) / 401; p = fn.f(x); q = gn.f(x); lo = Math.min(lo, p, q); hi = Math.max(hi, p, q); wide = Math.max(wide, Math.abs(p - q)); rm = Math.max(rm, v.R(x)); if (ax.k === 'x' && v.r(x) > 1e-9 * (1 + rm)) hole = true; }
      if (!(wide > 1e-9 * Math.max(1, Math.abs(hi), Math.abs(lo)))) throw { bad: 'f và g trùng nhau: không có miền nào để quay' };
      S = { v: v, lo: lo, hi: hi, rm: ax.k === 'x' ? rm : Math.max(Math.abs(a.v - ax.c), Math.abs(b.v - ax.c)), hole: hole };
      eq.set([formula()]); flat(); if (scene) scene.draw();
    }
    /** Công thức có f, g thật khi thứ tự của hai đường và phía của trục không đổi trên cả khoảng; không thì viết bằng R, r. */
    function formula() {
      var t = [.013, .2, .41, .63, .87, .991].map(function (k) { return a.v + (b.v - a.v) * k; }), up = t.map(function (x) { return Math.sign(fn.f(x) - gn.f(x)); }), one = up.every(function (s) { return s === up[0] && s; }), V0 = S.v.v, k = M.named(V0 / Math.PI), val = (k ? '=' + C.teX(0, X.norm(X.mul([k, X.PI]))) : '') + '\\approx ' + C.teX(V0).replace('\\approx ', ''), I = '\\int_{' + C.teX(a.v, a.node) + '}^{' + C.teX(b.v, b.node) + '}';
      function minus(u, w) { return X.tex(X.add([X.norm(u), X.mul([X.NEG, X.norm(w)])]), {}); }
      var F = fn.ast, G = gn.ast, cn = ax.node || M.named(ax.c);
      if (ax.k === 'x') {
        var far = t.map(function (x) { return Math.sign(Math.abs(fn.f(x) - ax.c) - Math.abs(gn.f(x) - ax.c)); }), side = t.every(function (x) { return (fn.f(x) - ax.c) * (gn.f(x) - ax.c) >= -1e-12; });
        if (!cn || !side || !far.every(function (s) { return s === far[0] && s; })) return 'V=\\pi' + I + '\\left(R^2-r^2\\right)dx' + val;
        var o = far[0] > 0 ? F : G, q = far[0] > 0 ? G : F, r = minus(q, cn);
        return 'V=\\pi' + I + (r === '0' ? minus(o, cn).length === 1 ? minus(o, cn) + '^2' : '\\left(' + minus(o, cn) + '\\right)^2' : '\\left[\\left(' + minus(o, cn) + '\\right)^2-\\left(' + r + '\\right)^2\\right]') + 'dx' + val;
      }
      var rad = cn ? ax.c <= a.v ? minus({ t: 'v', v: 'x' }, cn) : minus(cn, { t: 'v', v: 'x' }) : 'r';
      return 'V=2\\pi' + I + (/[+-]/.test(rad) ? '\\left(' + rad + '\\right)' : rad) + (one ? '\\left(' + (up[0] > 0 ? minus(F, G) : minus(G, F)) + '\\right)' : '\\,h(x)') + 'dx' + val;
    }
    function slice(i) { var h = (b.v - a.v) / n, x0 = a.v + i * h, m = x0 + h / 2; return { x0: x0, x1: x0 + h, m: m, h: h, p: fn.f(m), q: gn.f(m), R: S.v.R(m), r: ax.k === 'x' ? S.v.r(m) : 0, H: S.v.h(m) }; }

    /* Mặt cắt phẳng */
    function flat() {
      var w = V.innerW(pic, 220, 560), h = w < 420 ? 250 : 300, F = C.frame(w, h, { l: 38 }); V.clear(pic);
      var x0 = Math.min(a.v, ax.k === 'y' ? ax.c : a.v), x1 = Math.max(b.v, ax.k === 'y' ? ax.c : b.v), y0 = Math.min(S.lo, ax.k === 'x' ? ax.c : S.lo), y1 = Math.max(S.hi, ax.k === 'x' ? ax.c : S.hi), px = (x1 - x0) * .1, py = (y1 - y0) * .1;
      var svg = V.svg(pic, { w: w, h: h, label: 'The region, the axis of rotation and one slice', minFont: true }), P = C.plane(svg, { x: [x0 - px, x1 + px], y: [y0 - py, y1 + py], frame: F, xTicks: 5, yTicks: 5, pi: a.pi || b.pi }), c = P.clip, up = [], dn = [], N = 160;
      for (var i = 0; i <= N; i++) { var x = a.v + (b.v - a.v) * Kit.clamp(i / N, 1e-9, 1 - 1e-9), p = fn.f(x), q = gn.f(x); up.push([x, p]); dn.unshift([x, q]); }
      V.el('path', { class: 'k-calc-revolve__reg', d: C.d([up.concat(dn)], P) + 'Z' }, c);
      var s = slice(at), top = Math.min(P.y(s.p), P.y(s.q)), ht = Math.abs(P.y(s.p) - P.y(s.q));
      V.el('rect', { class: 'k-calc-revolve__one', x: P.x(s.x0), y: top, width: Math.max(2, P.x(s.x1) - P.x(s.x0)), height: ht }, c);
      C.curve(c, P, fn.f, C.breaks(fn.ast, P.x.domain)); C.curve(c, P, gn.f, C.breaks(gn.ast, P.x.domain), { color: 'c5' });
      C.ref(c, P, ax.k === 'x' ? 'y' : 'x', ax.c, 'c3').setAttribute('class', 'k-calc-ref k-calc-revolve__ax');
      function dim(xa, ya, xb, yb, t) { V.el('line', { class: 'k-calc-revolve__dim', x1: xa, y1: ya, x2: xb, y2: yb }, c); V.text(svg, (xa + xb) / 2 + (xa === xb ? 6 : 0), (ya + yb) / 2 + (xa === xb ? 4 : -6), t, { class: 'k-calc-revolve__lab', 'text-anchor': xa === xb ? 'start' : 'middle' }); }
      var mx = P.x(s.m);
      if (ax.k === 'x') { var far = Math.abs(s.p - ax.c) >= Math.abs(s.q - ax.c) ? s.p : s.q; dim(mx, P.y(ax.c), mx, P.y(far), 'R'); if (s.r > 1e-9) { var nr = far === s.p ? s.q : s.p, qx = Math.min(mx + 16, F.x1 - 14); dim(qx, P.y(ax.c), qx, P.y(nr), 'r'); } }
      else { var my = (P.y(s.p) + P.y(s.q)) / 2; dim(P.x(ax.c), my, mx, my, 'R'); }
      [['f', fn.f], ['g', gn.f]].forEach(function (k, j) { if (j && !d.g && gn.f(a.v) === 0 && gn.f(b.v) === 0) return; var cs = []; [.9, .75, .6, .4, .2].forEach(function (t) { var X1 = a.v + (b.v - a.v) * t, v = k[1](X1); if (isFinite(v)) cs.push([P.x(X1) - 5, P.y(v) - 24], [P.x(X1) - 5, P.y(v) + 8]); }); var sx0 = P.x(s.x0) - 14, sx1 = P.x(s.x1) + 30, open = cs.filter(function (c) { return c[0] + 10 < sx0 || c[0] > sx1; }), q = C.spot(P, [fn.f, gn.f], 10, 15, open.length ? open : cs); if (q) V.text(svg, q[0], q[1] + 12, k[0], { class: 'k-t-c k-calc-revolve__n', style: '--c: ' + V.css(j ? 'c5' : 'c1') }); });
      var dv = ax.k === 'x' ? Math.PI * (s.R * s.R - s.r * s.r) * s.h : 2 * Math.PI * s.R * s.H * s.h;
      dts[1].textContent = ax.k === 'x' ? 'r' : 'height';
      C.put(read, { R: C.num(s.R, 4), r: C.num(ax.k === 'x' ? s.r : s.H, 4), dv: C.num(dv, 4), s: C.num(S.v.sum(n), 6), v: C.num(S.v.v, 6) });
    }

    /** Nửa chiều dọc trục của khối trong khung 3D. */
    function tall() { var axial = ax.k === 'x' ? b.v - a.v : S.hi - S.lo, z = 1.1 / axial; return axial / 2 * Kit.clamp(1 / S.rm, z * .75, z * 1.25); }
    /* Khối 3D: trục ngang nằm dọc theo x của khung, trục đứng dựng lên theo z */
    function build(c) {
      var T = sweep * Math.PI / 180, nt = Math.max(3, Math.round(sweep / 9)), Q = [], hz = ax.k === 'x', L = b.v - a.v, k = 1 / S.rm, axial = hz ? L : S.hi - S.lo, ka = 1.1 / axial, i, j;
      ka = Kit.clamp(k, ka * .75, ka * 1.25);        // chiều dọc trục: đúng tỉ lệ nếu vừa khung, không thì co cho vừa
      var mid = hz ? (a.v + b.v) / 2 : (S.lo + S.hi) / 2, sg = hz ? (function () { var m = 0; for (var t = .1; t < 1; t += .2) { var x = a.v + L * t; m += fn.f(x) + gn.f(x) - 2 * ax.c; } return m < 0 ? -1 : 1; })() : ax.c >= b.v ? -1 : 1;
      function pt(u, r, t) { return hz ? [(u - mid) * ka, -r * k * Math.sin(t) * sg, r * k * Math.cos(t) * sg] : [sg * r * k * Math.cos(t), sg * r * k * Math.sin(t), (u - mid) * ka]; }
      function skin(u0, r0, u1, r1, col, al) { for (j = 0; j < nt; j++) { var t0 = T * j / nt, t1 = T * (j + 1) / nt; Q.push({ p: [pt(u0, r0, t0), pt(u0, r0, t1), pt(u1, r1, t1), pt(u1, r1, t0)], c: col, a: al }); } }
      function ring(u, r0, r1, col) { if (Math.abs(r1 - r0) > 1e-9 * S.rm) skin(u, r0, u, r1, col); }
      function cut(poly, col) { if (sweep >= 360) return; [0, T].forEach(function (t) { Q.push({ p: poly.map(function (q) { return pt(q[0], q[1], t); }), c: col, bias: -.004 }); }); }
      if (mode === 'slices') for (i = 0; i < n; i++) {
        var s = slice(i), col = i === at ? c.c2 : i % 2 ? c.v3 : c.v4;
        if (hz) { skin(s.x0, s.R, s.x1, s.R, col); if (s.r > 1e-9) skin(s.x0, s.r, s.x1, s.r, col); ring(s.x0, s.r, s.R, col); ring(s.x1, s.r, s.R, col); cut([[s.x0, s.r], [s.x1, s.r], [s.x1, s.R], [s.x0, s.R]], col); }
        else { var r0 = Math.min(Math.abs(s.x0 - ax.c), Math.abs(s.x1 - ax.c)), r1 = r0 + s.h, y0 = Math.min(s.p, s.q), y1 = Math.max(s.p, s.q); skin(y0, r1, y1, r1, col); if (r0 > 1e-9) skin(y0, r0, y1, r0, col); ring(y0, r0, r1, col); ring(y1, r0, r1, col); cut([[y0, r0], [y0, r1], [y1, r1], [y1, r0]], col); }
      } else {
        var N = 30, prev = null;
        for (i = 0; i <= N; i++) {
          var x = a.v + L * Kit.clamp(i / N, 1e-9, 1 - 1e-9), p = fn.f(x), q = gn.f(x), o = hz ? { x: x, R: S.v.R(x), r: S.v.r(x) } : { x: x, r: Math.abs(x - ax.c), hi: Math.max(p, q), lo: Math.min(p, q) };
          if (!i || i === N) { if (hz) ring(x, o.r, o.R, c.v4); else if (o.hi - o.lo > 1e-9 && o.r > 1e-9) skin(o.lo, o.r, o.hi, o.r, c.v4); }
          if (prev) {
            if (hz) { skin(prev.x, prev.R, x, o.R, c.v4); if (prev.r + o.r > 1e-9) skin(prev.x, prev.r, x, o.r, c.v3); cut([[prev.x, prev.r], [x, o.r], [x, o.R], [prev.x, prev.R]], c.v2); }
            else { skin(prev.hi, prev.r, o.hi, o.r, c.v4); skin(prev.lo, prev.r, o.lo, o.r, c.v3); cut([[prev.lo, prev.r], [o.lo, o.r], [o.hi, o.r], [prev.hi, prev.r]], c.v2); }
          }
          prev = o;
        }
      }
      var e = axial * .5 * ka + .28; Q.push({ p: hz ? [[-e, 0, 0], [e, 0, 0]] : [[0, 0, -e], [0, 0, e]], c: c.c3, w: 1.8, line: true, dash: [6, 4], bias: -9 });
      return Q;
    }
    try { load(); } catch (e) { f.need(e.bad == null, e.bad); throw e; }
    scene = C.scene(box, { h: box.clientWidth < 420 ? 250 : 300, label: 'Solid of revolution', yaw: ax.k === 'x' ? -.55 : -.5, pitch: ax.k === 'x' ? .32 : .55, ext: function () { var t = tall() + .28; return ax.k === 'x' ? [Math.max(1, t), 1] : [1, t]; }, build: build });
    V.onResize(pic, flat);
    V.hold(read, { R: '12.345', r: '12.345', dv: '1,234.5', s: '1,234.567', v: '1,234.567' });
  });
});
