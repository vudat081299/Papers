/* fields/physics/js/energy.js — Energy bars: xe trượt trên đường do người dùng vẽ bằng các điểm; động năng, thế năng, nhiệt ở từng lúc và theo thời gian. figure.k-viz.k-phys-energy.
   JSON: { "mass": kg, "track": [[x, độ cao], …], "v0"?: m/s, "friction"?: N, "g"?: 9.8, "tmax"?: 20 }
   friction: lực ma sát trượt có độ lớn không đổi, nên nhiệt = friction × quãng đường. Số nào viết {"value", "min", "max"} thì có thanh trượt.
   Thế năng tính từ độ cao 0. Vật coi là chất điểm bám đường. Tính: js/calc.js (ride). */
Kit.define('phys-energy', function (Kit) {
  'use strict';
  var V = Kit.viz, P = Kit.phys, PART = [['K', 'Kinetic', 'c1'], ['U', 'Potential', 'c3'], ['Q', 'Thermal', 'c2']];

  return Kit.dataFigure.module('k-phys-energy', function (f) {
    var d = f.data, R, t = 0, draw, top = 0;
    var list = P.params(d, function (o, k) { return { mass: { label: 'Mass', unit: 'kg' }, friction: { label: 'Friction force', unit: 'N' }, v0: { label: 'Starting speed', unit: 'm/s' }, g: { label: 'g', unit: 'm/s²' } }[k]; });
    f.need(d.mass > 0 && Array.isArray(d.track) && d.track.length > 1, 'Cần "mass" (kg) và "track": ít nhất hai điểm [x, độ cao].');
    f.need(d.track.every(function (p) { return p[1] >= 0; }), 'Độ cao trong "track" không được âm: lấy mốc 0 ở điểm thấp nhất của đường.');
    f.need(d.track.every(function (p, i) { return !i || p[0] > d.track[i - 1][0]; }), 'Các điểm của "track" phải có x tăng dần.');
    P.extremes(list, function () { top = Math.max(top, d.mass * (d.v0 || 0) * (d.v0 || 0) / 2 + d.mass * (d.g || P.calc.G) * d.track[0][1]); });
    f.need(top > 0, 'Xe không có năng lượng: cho điểm đầu của "track" cao hơn 0, hoặc đặt "v0".');
    var hi = Math.max.apply(null, d.track.map(function (p) { return p[1]; }));
    function solve() { R = P.calc.ride(d); }
    solve();
    function at(q) {   // nội suy giữa hai mẫu
      var S = R.S, a = 0, b = S.length - 1;
      while (b - a > 1) { var m = (a + b) >> 1; if (S[m].t <= q) a = m; else b = m; }
      var k = S[b].t > S[a].t ? Kit.clamp((q - S[a].t) / (S[b].t - S[a].t), 0, 1) : 0, o = {};
      Object.keys(S[a]).forEach(function (n) { o[n] = S[a][n] + (S[b][n] - S[a][n]) * k; });
      return o;
    }
    var play = P.play(f, { T: function () { return R.T; }, rate: Math.max(1, R.T / 9), onTime: function (v) { t = v; if (draw) draw(); } });
    var read = V.ui.readouts([['v', 'Speed'], ['h', 'Height'], ['E', 'Total energy'], ['say', 'End of the run']]);
    var sl = P.sliders(list, function () { solve(); play.refresh(); t = play.get(); paint(); });
    if (sl) sl.appendChild(play.range); else sl = V.ui.controls([play.range]);
    V.ui(f.fig, { head: V.ui.btns([]), ui: [sl, read] });
    Kit.$('.k-viz__head .k-btns', f.fig).appendChild(play.btn);
    var u = top >= 2e9 ? ['GJ', 1e9] : top >= 2e6 ? ['MJ', 1e6] : top >= 2000 ? ['kJ', 1000] : top < .1 ? ['mJ', .001] : ['J', 1];

    var svg;
    function paint() {
      var w = V.innerW(f.stage, 240, 860), narrow = w < 520, L = narrow ? 32 : 40, r = 10, h1 = narrow ? 130 : 170, y2 = h1 + 66, h2 = narrow ? 130 : 150, H = y2 + h2 + 36, bw = narrow ? 112 : 190;
      if (svg) svg.remove();
      svg = V.svg(f.stage, { w: w, h: H, label: 'Energy along a track', minFont: true });
      var sh = P.scale(hi), tr = R.track, x = V.linear([tr.x0, tr.x1], [L + 8, w - r - 8]), y = V.linear([0, hi * 1.12], [h1 + 12, 24]), fr = { x0: L, x1: w - r, y0: h1 + 12, y1: 24 };
      V.axes(svg, { x: null, y: y, frame: fr, yTicks: 4, fmtY: sh.fmt });
      V.text(svg, 0, 11, 'height (' + sh.u + 'm)', { class: 'k-t-muted' });
      var pts = V.fn(tr.h, [tr.x0, tr.x1], 160);
      V.el('path', { class: 'k-phys-energy__hill', d: V.path(pts, x, y) + 'L' + x(tr.x1) + ',' + (h1 + 12) + 'L' + x(tr.x0) + ',' + (h1 + 12) + 'Z' }, svg);
      V.el('path', { class: 'k-phys-energy__rail', d: V.path(pts, x, y) }, svg);
      /* Mức cao nhất còn lên được: (E₀ − nhiệt) / mg */
      var line = V.el('line', { class: 'k-phys-energy__level', x1: L, x2: w - r }, svg), car = V.el('g', null, svg);
      /* Cột năng lượng lúc t */
      var e = V.linear([0, top * 1.06 / u[1]], [y2 + h2, y2]), fb = { x0: L, x1: L + bw, y0: y2 + h2, y1: y2 }, bars;
      V.axes(svg, { x: null, y: e, frame: fb, yTicks: 4, fmtY: function (v) { return P.num(v); } });
      bars = V.el('g', null, svg);
      V.text(svg, 0, y2 - 12, 'energy (' + u[0] + ')', { class: 'k-t-muted' });
      V.el('line', { class: 'k-phys-energy__sum', x1: L, x2: w - r, y1: e(R.E0 / u[1]), y2: e(R.E0 / u[1]) }, svg);
      var bx = PART.map(function (_, i) { return L + bw * (i + .5) / 3; }), bh = Math.min(38, bw / 3 - 10);
      PART.forEach(function (p, i) { V.text(svg, bx[i], y2 + h2 + 17, p[0], { 'text-anchor': 'middle', class: 'k-t-c k-t-strong', style: '--c: ' + V.css(p[2]) + '; font-size: 14px' }); });
      /* Năng lượng chồng nhau theo thời gian */
      var ax = L + bw + (narrow ? 14 : 26), s = V.linear([0, R.T || 1], [ax, w - r]), fs = { x0: ax, x1: w - r, y0: y2 + h2, y1: y2 }, step = Math.max(1, Math.floor(R.S.length / 260)), Z = R.S.filter(function (_, i) { return i % step === 0 || i === R.S.length - 1; });
      V.axes(svg, { x: s, y: null, frame: fs, xTicks: narrow ? 4 : 7, fmtX: function (v) { return P.num(v); } });
      V.text(svg, w - r, H - 3, 't (s)', { class: 'k-t-muted', 'text-anchor': 'end' });
      var base = Z.map(function () { return 0; });
      ['U', 'K', 'Q'].forEach(function (n) {
        var c = PART.filter(function (p) { return p[0] === n; })[0][2], up = Z.map(function (z, i) { return base[i] + z[n] / u[1]; });
        var a = Z.map(function (z, i) { return s(z.t).toFixed(1) + ',' + e(up[i]).toFixed(1); }), b = Z.map(function (z, i) { return s(z.t).toFixed(1) + ',' + e(base[i]).toFixed(1); }).reverse();
        V.el('path', { d: 'M' + a.concat(b).join('L') + 'Z', fill: V.tint(c, 34) }, svg); V.el('path', { d: 'M' + a.join('L'), fill: 'none', stroke: V.css(c), 'stroke-width': 1.5 }, svg);
        base = up;
      });
      var cur = V.cursor(svg, { x: s, frame: fs, onMove: function (v) { play.stop(); play.set(v); } });
      draw = function () {
        var p = at(t), sl = tr.slope(p.x) * (y(0) - y(1)) / (x(1) - x(0)), a = Math.atan(-sl), n = [Math.sin(a), -Math.cos(a)], cx = x(p.x) + n[0] * 8, cy = y(p.h) + n[1] * 8;
        V.clear(car); V.clear(bars);
        V.marker(car, 'dot', cx, cy, { r: 7.5, color: 'ink', halo: true });
        var sp = Math.abs(p.v), len = Math.sign(p.v) * Math.min(1, sp / Math.sqrt(2 * top / d.mass || 1)) * 62;
        V.vector(car, cx + 11 * Math.sign(len) * Math.cos(a), cy + 11 * Math.sign(len) * Math.sin(a), cx + (11 * Math.sign(len) + len) * Math.cos(a), cy + (11 * Math.sign(len) + len) * Math.sin(a), { color: 'c1', width: 2.5, head: 8 });
        var lv = y((R.E0 - p.Q) / (d.mass * (d.g || P.calc.G)));
        line.setAttribute('y1', lv); line.setAttribute('y2', lv); line.style.visibility = lv < 14 ? 'hidden' : '';
        PART.forEach(function (q, i) {
          var v = p[q[0]] / u[1], y0 = e(0), yv = e(v);
          V.el('rect', { x: bx[i] - bh / 2, y: Math.min(y0, yv), width: bh, height: Math.max(1.5, Math.abs(y0 - yv)), rx: 3, fill: V.css(q[2]), 'fill-opacity': .85 }, bars);
          var ly = Math.min(y0, yv) - 5, le = e(R.E0 / u[1]);
          if (ly > le - 2 && ly < le + 12) ly = le - 4;   // số không nằm vắt qua vạch tổng
          V.text(bars, bx[i], ly, P.fix(v, top / u[1]), { 'text-anchor': 'middle', class: 'k-t-mono k-t-halo k-t-strong' });
        });
        cur.set(t, []);
        function put(k, s) { Kit.$('[data-k=' + k + ']', read).textContent = s; }
        put('v', P.unit(sp < 1e-3 ? 0 : sp, 'm/s')); put('h', P.unit(Math.abs(p.h) < 1e-3 ? 0 : p.h, 'm')); put('E', P.unit(R.E0 / u[1], u[0]));
        put('say', R.end === 'end' && R.S[R.S.length - 1].x <= tr.x0 ? 'rolls back out at ' + P.unit(R.T, 's') : R.end === 'end' ? 'leaves the track at ' + P.unit(R.T, 's') : R.end === 'rest' ? 'stops at ' + P.unit(R.T, 's') : 'still moving at ' + P.unit(R.T, 's'));
      };
      draw();
    }
    V.legend(f.stage, PART.map(function (p) { return { label: p[1] + ' ' + p[0], color: p[2] }; }));
    var lg = f.stage.lastChild;
    play.set(R.T * (d.at == null ? .22 : d.at));
    var first = paint; paint = function () { first(); f.stage.appendChild(lg); };
    paint();
    V.onResize(f.stage, function () { paint(); });
    V.hold(read, { v: '88.8 m/s', h: '88.8 m', E: '88.8 ' + u[0], say: 'leaves the track at 88.8 s' });
  });
});
