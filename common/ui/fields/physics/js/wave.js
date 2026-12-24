/* fields/physics/js/wave.js — Wave: sóng sin truyền trên trục x, một hoặc nhiều sóng chồng chất. Trên: hình dạng lúc t (y theo x). Dưới: dao động của một điểm (y theo t). figure.k-viz.k-phys-wave.
   JSON: { "waves": [ {"name", "amplitude", "wavelength", "frequency", "phase"?: độ, "direction"?: 1 | -1} ], "speed"?: m/s, "length"?: m, "duration"?: s, "point"?: m, "unit"?: "m", "yUnit"?: "cm" }
   Có "speed" chung thì mỗi sóng chỉ cần frequency (λ = v / f) hoặc wavelength (f = v / λ). Số nào viết {"value", "min", "max"} thì có thanh trượt.
   y = Σ A sin(2π(x/λ ∓ f·t) + φ). Tính: js/calc.js (wave). */
Kit.define('phys-wave', function (Kit) {
  'use strict';
  var V = Kit.viz, P = Kit.phys, W = P.calc.wave, C = ['viz-3', 'c3', 'viz-axis'];

  return Kit.dataFigure.module('k-phys-wave', function (f) {
    var d = f.data, N = d.waves || [], many = N.length > 1, u = d.unit || 'm', yu = d.yUnit == null ? 'cm' : d.yUnit;
    f.need(N.length && N.length <= 3, '"waves" nhận từ một tới ba sóng.');
    var list = P.params(d, function (o, k) {
      var of = many && o !== d ? ' · ' + (o.name || 'Wave ' + (N.indexOf(o) + 1)) : '';
      return { amplitude: { label: (many ? 'A' : 'Amplitude') + of, unit: yu }, wavelength: { label: (many ? 'λ' : 'Wavelength') + of, unit: u }, frequency: { label: (many ? 'f' : 'Frequency') + of, unit: 'Hz' }, phase: { label: 'Phase' + of, unit: '°' }, speed: { label: 'Wave speed', unit: u + '/s' }, point: { label: 'Point x', unit: u } }[k];
    });
    N.forEach(function (o, i) { o.name = o.name || 'Wave ' + (i + 1); o.__l = o.wavelength == null; o.__f = o.frequency == null; f.need(!(o.__l && o.__f) && (d.speed || !(o.__l || o.__f)), 'Mỗi sóng cần "wavelength" và "frequency"; có "speed" chung thì chỉ cần một trong hai.'); });
    function solve() { N.forEach(function (o) { if (o.__l) o.wavelength = d.speed / o.frequency; if (o.__f) o.frequency = d.speed / o.wavelength; }); }
    solve();
    var L = d.length || 3 * N[0].wavelength, D = d.duration || 4 / N[0].frequency, top = 0, t = 0, draw, px = d.point == null ? L * .3 : d.point;
    P.extremes(list, function () { solve(); top = Math.max(top, P.calc.sum(N.map(function (o) { return Math.abs(o.amplitude); }))); });
    top *= 1.12;
    function same() { return N.every(function (o) { return Math.abs(o.frequency - N[0].frequency) < 1e-9; }); }

    var parts = true, env = !!d.envelope;
    var play = P.play(f, { T: function () { return D; }, rate: D / 8, repeat: true, onTime: function (v) { t = v; if (draw) draw(); } });
    var pt = V.ui.range({ label: 'Point x', min: 0, max: L, step: +(L / 120).toPrecision(1), value: px }), ptB;
    var read = V.ui.readouts(many ? [['y', 'y at the point now'], ['A', 'Amplitude at the point'], ['l', 'Wavelengths'], ['f', 'Frequencies']] : [['l', 'Wavelength λ'], ['f', 'Frequency f'], ['T', 'Period T'], ['v', 'Speed λf'], ['y', 'y at the point']]);
    var sl = P.sliders(list, function () { solve(); paint(); });
    if (sl) { sl.appendChild(pt); sl.appendChild(play.range); } else sl = V.ui.controls([pt, play.range]);
    V.ui(f.fig, { head: V.ui.btns([]), ui: [sl, read] });
    var btns = Kit.$('.k-viz__head .k-btns', f.fig);
    if (many) {
      btns.appendChild(f.toggle({ label: 'Parts', on: parts, onChange: function (v) { parts = v; paint(); } }));
      if (same()) btns.appendChild(f.toggle({ label: 'Envelope', on: env, onChange: function (v) { env = v; paint(); } }));
      V.legend(f.stage, N.map(function (o, i) { return { label: o.name, kind: 'line', color: C[i] }; }).concat([{ label: 'Sum', kind: 'line', color: 'c1' }, { label: 'Point', kind: 'dot', color: 'c2' }]));
    }
    btns.appendChild(play.btn);

    var svg;
    function paint() {
      var w = V.innerW(f.stage, 240, 860), narrow = w < 520, m = narrow ? 36 : 48, lift = many ? 0 : 16, h = many ? 150 : 138, gap = 54 + lift, H = 2 * h + 2 * gap + 10, r = 12;
      if (svg) svg.remove();
      svg = V.svg(null, { w: w, h: H, label: 'Wave', minFont: true });
      f.stage.insertBefore(svg, f.stage.firstChild);
      var x = V.linear([0, L], [m, w - r]), s = V.linear([0, D], [m, w - r]), F = [0, 1].map(function (i) { var y1 = 26 + lift + i * (h + gap); return { x0: m, x1: w - r, y1: y1, y0: y1 + h, w: w - r - m, h: h }; });
      var Y = F.map(function (q) { return V.linear([-top, top], [q.y0, q.y1]); });
      [[x, 'Snapshot at time t', 'x (' + u + ')'], [s, 'Motion of the point', 't (s)']].forEach(function (q, i) {
        V.axes(svg, { x: q[0], y: Y[i], frame: F[i], xTicks: narrow ? 5 : 8, yTicks: 4, fmtY: function (v) { return P.num(v); } });
        V.el('line', { class: 'k-phys-wave__zero', x1: m, x2: w - r, y1: Y[i](0), y2: Y[i](0) }, svg);
        V.text(svg, m, F[i].y1 - 9 - lift, q[1], { class: 'k-t-strong' });
        V.text(svg, w - r, F[i].y0 + 30, q[2], { class: 'k-t-muted', 'text-anchor': 'end' });
        if (!i) V.text(svg, w - r, F[i].y1 - 9 - lift, 'y (' + yu + ')', { class: 'k-t-muted', 'text-anchor': 'end' });
      });
      var g = V.el('g', null, svg), n = Math.round((w - m - r) / 2.5);
      ptB = V.cursor(svg, { x: x, frame: F[0], onMove: function (v) { bindP.set(v); } });
      draw = function () {
        V.clear(g);
        var fns = [[x, 0, L, function (o) { return function (v) { return W.y(o, v, t); }; }, function (v) { return W.sum(N, v, t); }], [s, 1, D, function (o) { return function (v) { return W.y(o, px, v); }; }, function (v) { return W.sum(N, px, v); }]];
        if (many && env && same()) {
          var E = V.fn(function (v) { return W.envelope(N, v); }, [0, L], 200), up = V.path(E, x, Y[0]), dn = E.map(function (p) { return [p[0], -p[1]]; });
          V.el('path', { class: 'k-phys-wave__env', d: up + V.path(dn.reverse(), x, Y[0]).replace('M', 'L') + 'Z' }, g);
          E.forEach(function (p, i) {   // nút: đáy của đường bao, dò tiếp giữa hai mẫu kề
            if (!i || i === E.length - 1 || p[1] > E[i - 1][1] || p[1] >= E[i + 1][1]) return;
            var a = E[i - 1][0], b = E[i + 1][0];
            for (var j = 0; j < 40; j++) { var q = (b - a) / 3; if (W.envelope(N, a + q) < W.envelope(N, b - q)) b -= q; else a += q; }
            if (W.envelope(N, a) < top * .01) V.marker(g, 'ring', x(a), Y[0](0), { r: 4.5, color: 'ink' });
          });
        }
        fns.forEach(function (q) {
          if (many && parts) N.forEach(function (o, i) { V.line(g, V.fn(q[3](o), [0, q[2]], n), { x: q[0], y: Y[q[1]], color: C[i], width: 1.6 }); });
          V.line(g, V.fn(q[4], [0, q[2]], n), { x: q[0], y: Y[q[1]], color: 'c1', width: 2.6, area: many ? false : .16, y0: 0 });
        });
        if (!many) {   // λ trên hình dạng sóng, T trên dao động của điểm: hai khoảng khác trục, khác đơn vị
          var o = N[0], dir = o.direction || 1, pk = o.wavelength * (dir * o.frequency * t + .25 - (o.phase || 0) / 360), qk = (dir * (px / o.wavelength - .25) + dir * (o.phase || 0) / 360) / o.frequency;
          pk = ((pk % o.wavelength) + o.wavelength) % o.wavelength; qk = ((qk % (1 / o.frequency)) + 1 / o.frequency) % (1 / o.frequency);
          span(x, Y[0], pk, o.wavelength, L, 'λ', o.amplitude); span(s, Y[1], qk, 1 / o.frequency, D, 'T', o.amplitude);
        }
        var y = W.sum(N, px, t);
        ptB.set(px, [{ y: Y[0](y), color: 'c2', halo: true, r: 6 }]);
        V.el('line', { class: 'k-cursor__line', x1: s(t), x2: s(t), y1: F[1].y0, y2: F[1].y1 }, g);
        V.marker(g, 'dot', s(t), Y[1](y), { r: 6, color: 'c2', halo: true });
        function put(k, v) { Kit.$('[data-k=' + k + ']', read).textContent = v; }
        put('y', P.unit(Math.abs(y) < top * 1e-6 ? 0 : y, yu));
        put('l', list3(N.map(function (o) { return P.num(o.wavelength); })) + ' ' + u); put('f', list3(N.map(function (o) { return P.num(o.frequency); })) + ' Hz');
        if (many) put('A', same() ? P.unit(W.envelope(N, px), yu) : 'changes with time'); else { put('T', P.unit(1 / N[0].frequency, 's')); put('v', P.unit(N[0].wavelength * N[0].frequency, u + '/s')); }
      };
      function span(sc, y, a, len, end, name, A) {
        if (a + len > end) return;
        P.span(g, sc(a), sc(a + len), y(A) - 9, name, { color: 'c3', class: 'k-t-strong', style: 'font-size: 16px' });
      }
      draw();
    }
    function list3(a) { return a.filter(function (v, i) { return a.indexOf(v) === i; }).join(', '); }
    var bindP = V.bind(Kit.$('input', pt), function (v) { px = v; if (draw) draw(); }, { output: Kit.$('output', pt), fmt: function (v) { return P.unit(v, u); } });
    play.set(d.time == null ? D * .3 : d.time);
    paint();
    V.onResize(f.stage, paint);
    var many2 = many && list.some(function (p) { return /wavelength|frequency|speed/.test(p.key); }) ? '88.8, 88.8 ' : '88.8 ';
    V.hold(read, { y: '−8.88 ' + yu, A: same() ? '8.88 ' + yu : 'changes with time', l: many2 + u, f: many2 + 'Hz', T: '88.8 s', v: '88.8 ' + u + '/s' });
  });
});
