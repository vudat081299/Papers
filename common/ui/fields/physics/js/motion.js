/* fields/physics/js/motion.js — Motion graphs: x–t, v–t, a–t của chuyển động thẳng, chung một con trỏ thời gian. figure.k-viz.k-phys-motion.
   JSON: { "x0"?: m, "v0"?: m/s, "segments": [ {"a": m/s², "duration": s} | {"v": m/s, "duration": s} ] }  hoặc  { "bodies": [ {"name", "x0", "v0", "segments"}, … ] } (một hoặc hai vật).
   {"v"}: đi đều với vận tốc ấy. "unit"?: "m", "axis"?: nhãn của trục x. Số nào viết {"value", "min", "max"} thì có thanh trượt.
   Vật hết đoạn sớm hơn thì đi tiếp với vận tốc cuối. Tính: js/calc.js (motion, meet). */
Kit.define('phys-motion', function (Kit) {
  'use strict';
  var V = Kit.viz, P = Kit.phys, C = ['c1', 'c2'];

  return Kit.dataFigure.module('k-phys-motion', function (f) {
    var d = f.data, B = d.bodies || [d], two = B.length > 1, unit = d.unit || 'm';
    f.need(B.length && B.length <= 2, '"bodies" nhận một hoặc hai vật.');
    B.forEach(function (b, i) { b.name = b.name || (two ? 'Body ' + (i + 1) : 'Body'); f.need(Array.isArray(b.segments) && b.segments.length && b.segments.every(function (s) { return s.duration; }), '"segments" cần các đoạn {"a": …, "duration": …} hoặc {"v": …, "duration": …}.'); });
    var list = P.params(B, function (o, k) {
      var b = B.filter(function (x) { return x === o || x.segments.indexOf(o) >= 0; })[0], of = two ? ' · ' + b.name : '';
      return { x0: { label: 'x_0' + of, unit: unit }, v0: { label: 'v_0' + of, unit: unit + '/s' }, a: { label: 'Acceleration' + of, unit: unit + '/s²' }, v: { label: 'Velocity' + of, unit: unit + '/s' }, duration: { label: 'Duration' + of, unit: 's' } }[k];
    });
    var M, T, rng, t = 0, cur, draw, meets = [];
    function solve() { M = B.map(P.calc.motion); T = Math.max.apply(null, M.map(function (m) { return m.T; })); }
    /** Miền trục: đủ cho mọi vị trí của thanh trượt, nên kéo thì đồ thị đổi còn trục đứng yên. */
    var X = [0, 0], U = [0, 0], A = [0, 0], TT = 0;
    function grow(r, v) { r[0] = Math.min(r[0], v); r[1] = Math.max(r[1], v); }
    P.extremes(list, function () {
      solve(); TT = Math.max(TT, T);
      M.forEach(function (m) {
        m.segs.forEach(function (s) { if (s.t0 >= T && s.t0 > 0) return; [s.t0, Math.min(s.t1, T)].forEach(function (q) { var p = m.on(s, q); grow(X, p.x); grow(U, p.v); grow(A, p.a); }); });
        m.turns.forEach(function (q) { grow(X, m.at(q).x); });
      });
    });
    [X, U, A].forEach(function (r) { if (r[0] === r[1]) { r[0] -= 1; r[1] += 1; } var p = (r[1] - r[0]) * .08; if (r[0] < 0) r[0] -= p; if (r[1] > 0) r[1] += p; });

    function size(r) { return Math.max(Math.abs(r[0]), Math.abs(r[1])); }
    var SC = [X, U, A].map(function (r) { return P.scale(size(r)); }), ST = P.scale(TT);

    var play = P.play(f, { T: function () { return T; }, rate: Math.max(1, TT / 7), onTime: function (v) { t = v; if (draw) move(); } });
    var read = V.ui.readouts(two ? B.map(function (b, i) { return ['b' + i, b.name]; }).concat([['meet', 'Meet at']]) : [['x', 'x'], ['v', 'v'], ['a', 'a'], ['d', 'Distance']]);
    var sl = P.sliders(list, function () { solve(); play.refresh(); t = play.get(); paint(); });
    if (sl) sl.insertBefore(play.range, sl.firstChild); else sl = V.ui.controls([play.range]);
    V.ui(f.fig, { head: V.ui.btns([]), ui: [sl, read] });
    Kit.$('.k-viz__head .k-btns', f.fig).appendChild(play.btn);
    if (two) V.legend(f.stage, B.map(function (b, i) { return { label: b.name, kind: 'line', color: C[i] }; }));

    var svg, x, ys, fr;
    function paint() {
      var w = V.innerW(f.stage, 240, 860), narrow = w < 520, top = 42 + 22 * B.length, h = narrow ? 104 : 116, gap = 24, H = top + 3 * (h + gap) + 14, L = narrow ? 34 : 46, r = 12;
      function lane(i) { return top - 42 - 21 * (B.length - 1 - i); }
      if (svg) svg.remove();
      svg = V.svg(null, { w: w, h: H, label: 'Position, velocity and acceleration against time', minFont: true });
      f.stage.insertBefore(svg, f.stage.firstChild);
      x = V.linear([0, TT], [L, w - r]);
      /* Đường đi: vật ở vị trí thật, vết chấm cách đều thời gian */
      var road = V.linear(X, [L + 10, w - r - 10]), rg = V.el('g', null, svg), dt = [.1, .2, .25, .5, 1, 2, 5, 10, 20, 30, 60].filter(function (s) { return TT / s <= 16; })[0] || TT / 12;
      V.el('line', { class: 'k-phys-motion__road', x1: L, x2: w - r, y1: top - 28, y2: top - 28 }, rg);
      road.ticks(narrow ? 4 : 8).forEach(function (v) { V.el('line', { class: 'k-phys-motion__road', x1: road(v), x2: road(v), y1: top - 28, y2: top - 23 }, rg); V.text(rg, road(v), top - 12, SC[0].fmt(v), { class: 'k-t-muted k-t-mono', 'text-anchor': 'middle' }); });
      V.text(rg, w - r, 12, (d.axis || 'x (' + unit + ')').replace('(', '(' + SC[0].u), { class: 'k-t-muted', 'text-anchor': 'end' });
      var trail = V.el('g', null, svg), cars = V.el('g', null, svg);
      /* Ba đồ thị */
      ys = [[X, 'x', unit], [U, 'v', unit + '/s'], [A, 'a', unit + '/s²']].map(function (q, i) {
        var y1 = top + 18 + i * (h + gap), y0 = y1 + h - 18, y = V.linear(q[0], [y0, y1]), fm = { x0: L, x1: w - r, y0: y0, y1: y1, w: w - r - L, h: y0 - y1 };
        V.axes(svg, { x: i === 2 ? x : null, y: y, frame: fm, xTicks: narrow ? 5 : 8, yTicks: 4, fmtX: ST.fmt, fmtY: SC[i].fmt });
        V.el('line', { class: 'k-phys-motion__zero', x1: L, x2: w - r, y1: y(0), y2: y(0) }, svg);
        var tt = P.sym(svg, L, y1 - 7, q[1], { class: 'k-t-strong' }); V.el('tspan', { class: 'k-t-muted', text: ' (' + SC[i].u + q[2] + ')' }, tt);
        return { y: y, f: fm };
      });
      V.text(svg, w - r, H - 2, 't (' + ST.u + 's)', { class: 'k-t-muted', 'text-anchor': 'end' });
      fr = { x0: L, x1: w - r, y1: ys[0].f.y1, y0: ys[2].f.y0 };
      var area = V.el('g', null, svg), lines = V.el('g', null, svg), tan = V.el('g', null, svg);
      M.forEach(function (m, i) {
        var S = m.segs.filter(function (s) { return s.t0 < T - 1e-9; });
        S.forEach(function (s, j) {
          var e = Math.min(s.t1, T), pts = V.fn(function (q) { return m.on(s, q).x; }, [s.t0, e], s.a ? 40 : 1);
          V.line(lines, pts, { x: x, y: ys[0].y, color: C[i], width: 2.4 });
          V.line(lines, [[s.t0, s.v0], [e, m.on(s, e).v]], { x: x, y: ys[1].y, color: C[i], width: 2.4 });
          V.line(lines, [[s.t0, s.a], [e, s.a]], { x: x, y: ys[2].y, color: C[i], width: 2.4 });
          var p = S[j - 1];
          if (p) [[1, m.on(p, s.t0).v, s.v0], [2, p.a, s.a]].forEach(function (q) { if (Math.abs(q[1] - q[2]) > 1e-9) V.el('line', { class: 'k-phys-motion__jump', style: '--c: ' + V.css(C[i]), x1: x(s.t0), x2: x(s.t0), y1: ys[q[0]].y(q[1]), y2: ys[q[0]].y(q[2]) }, lines); });
        });
        for (var q = 0; q <= T + 1e-9; q += dt) V.el('circle', { cx: road(m.at(q).x), cy: lane(i), r: 2.4, fill: V.css(C[i]), 'fill-opacity': .32 }, trail);
      });
      meets = two ? P.calc.meet(M[0], M[1], T).filter(function (q) { return q > 1e-6; }) : [];
      meets.forEach(function (q) { V.marker(lines, 'ring', x(q), ys[0].y(M[0].at(q).x), { r: 5, color: 'ink' }); });
      cur = V.cursor(svg, { x: x, frame: fr, onMove: function (v) { play.stop(); play.set(v); } });
      draw = function () {
        V.clear(area); V.clear(tan); V.clear(cars);
        M.forEach(function (m, i) {
          var p = m.at(t), y = ys[1].y, cy = lane(i);
          if (!two || i === 0) {   // diện tích dưới v–t tới lúc t chính là độ dời
            var dd = '';
            m.segs.forEach(function (s) { if (s.t0 >= t) return; var e = Math.min(s.t1, t); dd += 'M' + x(s.t0) + ',' + y(0) + 'L' + x(s.t0) + ',' + y(s.v0) + 'L' + x(e) + ',' + y(m.on(s, e).v) + 'L' + x(e) + ',' + y(0) + 'Z'; });
            if (dd) V.el('path', { d: dd, fill: V.css(C[i]), 'fill-opacity': .15 }, area);
          }
          var len = Math.min(TT * .11, TT), y0 = ys[0], cl = V.clipSeg([x(t - len), y0.y(p.x - p.v * len), x(t + len), y0.y(p.x + p.v * len)], y0.f);
          if (cl) V.el('line', { x1: cl[0], y1: cl[1], x2: cl[2], y2: cl[3], stroke: V.css('ink'), 'stroke-width': 1.5 }, tan);
          V.marker(cars, 'dot', road(p.x), cy, { r: 7, color: C[i], halo: true });
          var vx = p.v / Math.max(Math.abs(U[0]), Math.abs(U[1])) * Math.min(70, w * .14);
          V.vector(cars, road(p.x) + Math.sign(vx) * 9, cy, road(p.x) + Math.sign(vx) * 9 + vx, cy, { color: C[i], width: 2, head: 7 });
        });
        var dots = [];
        M.forEach(function (m, i) { var p = m.at(t); dots.push({ y: ys[0].y(p.x), color: C[i], halo: true }, { y: ys[1].y(p.v), color: C[i] }, { y: ys[2].y(p.a), color: C[i] }); });
        cur.set(t, dots);
        function put(k, s) { Kit.$('[data-k=' + k + ']', read).textContent = s; }
        M.forEach(function (m, i) {
          var p = m.at(t), s = [P.unit(p.x, unit, 3, 1e-9 * size(X)), P.unit(p.v, unit + '/s', 3, 1e-9 * size(U)), P.unit(p.a, unit + '/s²', 3, 0)];
          if (two) put('b' + i, s.join(' · ')); else s.forEach(function (v, j) { put('xva'.charAt(j), v); });
        });
        if (two) put('meet', meets.length ? meets.map(function (q) { return P.unit(q, 's'); }).join(', ') : 'none by ' + P.unit(T, 's'));
        else put('d', P.unit(path(M[0], t), unit));
      };
      draw();
    }
    function path(m, q) {   // quãng đường: cộng độ dời giữa các lần đổi chiều
      var cut = [0].concat(m.segs.map(function (s) { return s.t0; }), m.turns).filter(function (s) { return s < q; }).concat(q).sort(function (a, b) { return a - b; }), s = 0;
      for (var i = 1; i < cut.length; i++) s += Math.abs(m.at(cut[i]).x - m.at(cut[i - 1]).x);
      return s;
    }
    function move() { if (draw) draw(); }
    solve();
    t = Math.min(d.time == null ? TT * .36 : d.time, T); play.set(t);
    paint();
    V.onResize(f.stage, paint);
    var hold = { meet: '88.8 s, 88.8 s', d: '88,888 ' + unit };
    if (two) hold.b0 = hold.b1 = '88.8 ' + unit + ' · 88.8 ' + unit + '/s · 8.88 ' + unit + '/s²';
    else { hold.x = '−88.8 ' + unit; hold.v = '−88.8 ' + unit + '/s'; hold.a = '−8.88 ' + unit + '/s²'; }
    V.hold(read, hold);
  });
});
