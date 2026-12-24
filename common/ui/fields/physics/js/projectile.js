/* fields/physics/js/projectile.js — Projectile: quỹ đạo, vận tốc và hai thành phần tại một thời điểm, không lực cản. figure.k-viz.k-phys-projectile.
   JSON: { "speed": m/s, "angle": độ, "height"?: m, "g"?: 9.8, "compare"?: [góc…], "target"?: {"x", "y", "name"} }
   Số nào viết {"value", "min", "max"} thì có thanh trượt. Hai trục cùng tỉ lệ, nên góc vẽ ra là góc thật. Tính: js/calc.js (shot). */
Kit.define('phys-projectile', function (Kit) {
  'use strict';
  var V = Kit.viz, P = Kit.phys;

  return Kit.dataFigure.module('k-phys-projectile', function (f) {
    var d = f.data, S, t = 0, draw, X = 0, Y = 0;
    var list = P.params(d, function (o, k) { return { speed: { label: 'Speed', unit: 'm/s' }, angle: { label: 'Angle', unit: '°' }, height: { label: 'Height', unit: 'm' }, g: { label: 'g', unit: 'm/s²' } }[k]; });
    f.need(typeof d.speed === 'number' && typeof d.angle === 'number', 'Cần "speed" (m/s) và "angle" (độ).');
    var cmp = (d.compare || []).slice(0, 5), vmax = 0;
    function other(a) { return P.calc.shot(Object.assign({}, d, { angle: a })); }
    P.extremes(list, function () { S = P.calc.shot(d); vmax = Math.max(vmax, d.speed, Math.hypot(S.vx, S.at(S.T).vy)); [S].concat(cmp.map(other)).forEach(function (s) { X = Math.max(X, s.R); Y = Math.max(Y, s.H); }); });
    if (list.some(function (p) { return p.key === 'angle'; })) list.filter(function (p) { return p.key === 'angle'; }).forEach(function (p) { var a = d.angle; for (var q = p.min; q <= p.max; q += 5) { d.angle = q; P.extremes(list.filter(function (o) { return o !== p; }), function () { var s = P.calc.shot(d); X = Math.max(X, s.R); Y = Math.max(Y, s.H); }); } d.angle = a; });
    if (d.target) { X = Math.max(X, d.target.x * 1.08); Y = Math.max(Y, d.target.y * 1.15); }
    f.need(X > 0 || Y > 0, 'Vật chạm đất ngay lúc ném: cần "speed" và "angle" lớn hơn 0, hoặc "height" lớn hơn 0.');
    S = P.calc.shot(d);

    var play = P.play(f, { T: function () { return S.T; }, rate: Math.max(.5, S.T / 5), onTime: function (v) { t = v; if (draw) draw(); } });
    var read = V.ui.readouts([['T', 'Time of flight'], ['R', 'Range'], ['H', 'Max height'], ['v', 'Speed now'], d.target ? ['hit', 'At ' + (d.target.name || 'target')] : ['p', 'Position now']]);
    var sl = P.sliders(list, function () { var k = S.T ? t / S.T : 0; S = P.calc.shot(d); play.refresh(); play.set(k * S.T); paint(); });
    if (sl) sl.appendChild(play.range); else sl = V.ui.controls([play.range]);
    V.ui(f.fig, { head: V.ui.btns([]), ui: [sl, read] });
    Kit.$('.k-viz__head .k-btns', f.fig).appendChild(play.btn);

    function miss() {
      if (S.R < d.target.x) return 'falls short';
      var e = S.y(d.target.x) - d.target.y;
      return Math.abs(e) < Math.min(.05, .01 * Math.max(X, Y)) ? 'on target' : P.unit(Math.abs(e), 'm') + ' too ' + (e > 0 ? 'high' : 'low');
    }

    var svg;
    function paint() {
      var w = V.innerW(f.stage, 240, 860), narrow = w < 520, m = { t: 30, r: 26, b: 70, l: narrow ? 30 : 42 }, H = narrow ? 320 : 410;
      var k = Math.min((w - m.l - m.r) / (X * 1.04), (H - m.t - m.b) / (Y * 1.1)), h = Math.min(H, Math.ceil(Y * 1.1 * k + m.t + m.b)), W = (w - m.l - m.r) / k;
      if (svg) svg.remove();
      svg = V.svg(f.stage, { w: w, h: h, label: 'Projectile path', minFont: true });
      var fr = V.frame(svg, { m: m }), top = (h - m.t - m.b) / k, sx = P.scale(W), sy = P.scale(top), x = V.linear([0, W], [fr.x0, fr.x1]), y = V.linear([0, top], [fr.y0, fr.y1]);
      V.axes(svg, { x: x, y: y, frame: fr, xTicks: narrow ? 5 : 8, yTicks: Math.max(2, Math.round((h - 100) / 62)), fmtX: sx.fmt, fmtY: sy.fmt });
      V.text(svg, fr.x1, fr.y0 + 32, 'x (' + sx.u + 'm)', { class: 'k-t-muted', 'text-anchor': 'end' }); V.text(svg, 0, 12, 'y (' + sy.u + 'm)', { class: 'k-t-muted' });
      V.el('rect', { class: 'k-phys-projectile__ground', x: fr.x0, y: fr.y0, width: fr.w, height: 5 }, svg);
      if (d.height) { V.el('rect', { class: 'k-phys-projectile__stand', x: fr.x0, y: y(d.height), width: 7, height: fr.y0 - y(d.height) }, svg); }
      var g = V.el('g', null, svg), lab = [], sg = [];
      function path(s) { return V.fn(function (q) { return q; }, [0, s.T], 72).map(function (q) { var p = s.at(q[0]); return [p.x, p.y]; }); }
      cmp.forEach(function (a) {
        if (Math.abs(a - d.angle) < .01) return;
        var s = other(a), q = path(s), top = s.at(s.tH);
        V.line(g, q, { x: x, y: y, color: 'viz-3', width: 1.4 }); sg = sg.concat(V.segs(q, x, y, 2));
        lab.push({ key: 'c' + a, x: x(top.x), y: y(top.y), r: 2, text: a + '°', class: 'k-t-mono', prefer: 'n' });
      });
      var pts = path(S), i, dt = [.02, .05, .1, .2, .25, .5, 1, 2, 5, 10].filter(function (q) { return S.T / q <= 14; })[0] || S.T / 12;
      V.line(g, pts, { x: x, y: y, color: 'c1', width: 2.4 }); sg = sg.concat(V.segs(pts, x, y, 3));
      for (i = 0; i * dt <= S.T + 1e-9; i++) { var p = S.at(i * dt); V.el('circle', { cx: x(p.x), cy: y(p.y), r: 3.4, fill: V.css('viz-3'), stroke: V.css('viz-card'), 'stroke-width': 1 }, g); }
      if (S.tH > .02) { var a = S.at(S.tH); V.el('line', { class: 'k-phys-projectile__drop', x1: x(a.x), x2: x(a.x), y1: y(a.y), y2: fr.y0 }, g); V.marker(g, 'ring', x(a.x), y(a.y), { r: 4.5, color: 'c1' }); }
      V.marker(g, 'square', x(S.R), fr.y0, { r: 5, color: 'c1' });
      /* góc ném */
      if (d.angle > 3) { var r = 34, th = d.angle * Math.PI / 180, ox = x(0), oy = y(d.height || 0);
        V.el('line', { class: 'k-phys-projectile__drop', x1: ox, x2: ox + r + 14, y1: oy, y2: oy }, g);
        V.el('path', { d: 'M' + (ox + r) + ',' + oy + 'A' + r + ',' + r + ' 0 0 0 ' + (ox + r * Math.cos(th)) + ',' + (oy - r * Math.sin(th)), fill: 'none', stroke: V.css('viz-ink'), 'stroke-width': 1.25 }, g); }
      if (d.target) {
        V.marker(g, 'star', x(d.target.x), y(d.target.y), { r: 7, color: 'c3' });
        lab.push({ key: 't', x: x(d.target.x), y: y(d.target.y), r: 8, text: d.target.name || 'Target', prefer: 'ne' });
      }
      V.labels(svg, lab, { box: { x0: fr.x0, y0: 2, x1: w - 2, y1: fr.y0 }, segs: sg });
      var still = [].map.call(svg.querySelectorAll('text'), function (n) { return n.getBBox(); });
      function clear(cx, by) { return !still.some(function (b) { return b.x < cx + 10 && b.x + b.width > cx - 10 && b.y < by + 4 && b.y + b.height > by - 11; }); }   // chữ v_x không đè số trục, nhãn góc
      var now = V.el('g', null, svg), L = 54 / vmax;
      draw = function () {
        var p = S.at(t), px = x(p.x), py = y(p.y);
        V.clear(now);
        [[p.vx, 0, 'v_x'], [0, p.vy, 'v_y']].forEach(function (q) {
          V.vector(now, px, py, px + q[0] * L, py - q[1] * L, { color: 'c3', width: 1.75, head: 7 });
          var n = Math.hypot(q[0], q[1]) * L;
          var side = -12, ly = Math.min(py - q[1] * L + (q[1] > 0 ? 2 : 6), Math.max(py, fr.y0 - 6));   // v_y: không xuống tới số trục, gặp dấu đích thì sang phải
          if (q[1] && d.target && Math.abs(x(d.target.x) - (px - 14)) < 20 && Math.abs(y(d.target.y) - (ly - 4)) < 18) side = 13;
          if (n > 14) P.sym(now, px + q[0] * L + (q[0] ? 10 : side), q[1] ? ly : py - q[1] * L + (p.vy > 0 && clear(px + q[0] * L + 10, py + 14) ? 14 : -7), q[2], { class: 'k-t-c k-t-halo', style: '--c: var(--c3); font-size: 14px', 'text-anchor': 'middle' });
        });
        V.vector(now, px, py, px + p.vx * L, py - p.vy * L, { color: 'c2', width: 2.75, head: 9 });
        var sp = Math.hypot(p.vx, p.vy);
        if (sp * L > 16 && Math.min(Math.abs(p.vx), Math.abs(p.vy)) * L > 12) P.sym(now, px + p.vx * L + 11 * p.vx / sp, py - p.vy * L - 11 * p.vy / sp + (p.vy >= 0 ? 0 : 8), 'v', { class: 'k-t-c k-t-halo k-t-strong', style: '--c: var(--c2); font-size: 15px', 'text-anchor': 'middle' });
        V.marker(now, 'dot', px, py, { r: 6.5, color: 'c2', halo: true });
        function put(k, s) { Kit.$('[data-k=' + k + ']', read).textContent = s; }
        put('T', P.unit(S.T, 's')); put('R', P.unit(S.R, 'm')); put('H', P.unit(S.H, 'm')); put('v', P.unit(sp, 'm/s')); if (!d.target) put('p', '(' + P.num(p.x) + ', ' + P.num(p.y) + ') m'); else put('hit', miss());
        svg.setAttribute('aria-label', 'Projectile launched at ' + P.unit(d.speed, 'm/s') + ', ' + P.num(d.angle) + ' degrees: range ' + P.unit(S.R, 'm') + ', maximum height ' + P.unit(S.H, 'm'));
      };
      draw();
    }
    play.set(S.T * (d.at == null ? .28 : d.at));
    paint();
    V.onResize(f.stage, paint);
    V.hold(read, { T: '88.8 s', R: '88.8 m', H: '88.8 m', v: '88.8 m/s', p: '(88.8, 88.8) m', hit: '0.888 m too high' });
  });
});
