/* Cỗ máy thời gian: lợi suất kép bình quân của mọi khung h năm liên tiếp, 1928–2025. Số liệu: data/hidden-curriculum-returns.json (Damodaran). */
(function () {
  'use strict';
  var url = new URL('../data/hidden-curriculum-returns.json', document.currentScript.src).href;
  (window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
    var H = window.HC(Kit, 'lab-time');
    if (!H) return;
    var V = H.V, D = null, W0 = [], sel = -1, h = 20, run;
    var asset = H.choice('Asset', 'asset', [['sp', 'US stocks'], ['gold', 'Gold'], ['bill', 'T-bills']], 'sp', all);
    var real = H.choice('Measured', 'real', [[true, 'After inflation'], [false, 'Nominal']], true, all);
    V.ui(H.fig, { ui: [H.note(), V.ui.controls([H.range('Hold for', 'h', 1, 30, 1, 20)]), V.ui.controls([asset.el, real.el]),
      V.ui.readouts([['neg', 'Windows that lost'], ['worst', 'Worst, a year'], ['mid', 'Median, a year'], ['best', 'Best, a year']])] });
    function series() {
      var out = [], end = D.start + D.cpi.length;
      for (var y = asset.get() === 'gold' ? D.goldStart + 1 : D.start; y < end; y++) {
        var r = asset.get() === 'gold' ? D.gold[y - D.goldStart] / D.gold[y - 1 - D.goldStart] - 1 : D[asset.get()][y - D.start] / 100;
        out.push([y, real.get() ? (1 + r) / (1 + D.cpi[y - D.start] / 100) - 1 : r]);
      }
      return out;
    }
    function windows(s) {
      var res = [];
      for (var i = 0; i + h <= s.length; i++) {
        var g = 1;
        for (var j = i; j < i + h; j++) g *= 1 + s[j][1];
        res.push([s[i][0], Math.pow(g, 1 / h) - 1, g]);
      }
      return res;
    }
    function read(i) {
      sel = Math.max(0, Math.min(W0.length - 1, i));
      var w = W0[sel];
      H.put('note', H.say('read', { a: w[0], b: w[0] + h - 1, r: H.spct(w[1], 2), x: H.times(w[2]) }));
      var m = H.stage.querySelector('[data-mark]');
      if (m) m.setAttribute('x', +m.dataset.x0 + (w[0] - D.start) * +m.dataset.dx);
    }
    run = H.chart(function (W, box) {
      var svg = H.svg(box, W, 290), fr = V.frame(svg, { m: { l: 48, r: 10, t: 22, b: 38 } });
      if (!D) return;
      var end = D.start + D.cpi.length, x = V.linear([D.start, end], [fr.x0, fr.x1]), vals = W0.map(function (w) { return w[1]; });
      var y = V.linear([Math.min(0, Math.min.apply(null, vals) * 1.05), Math.max(0.02, Math.max.apply(null, vals) * 1.05)], [fr.y0, fr.y1]), dx = x(1) - x(0), bw = Math.max(1.4, dx - (dx > 5 ? 1.5 : .6));
      V.axes(svg, { x: x, y: y, frame: fr, xTicks: W < 460 ? [1930, 1960, 1990, 2020] : [1930, 1950, 1970, 1990, 2010], fmtX: String, yTicks: V.ticks(y.invert(fr.y0), y.invert(fr.y1), 5), fmtY: function (v) { return H.short(v * 100, 1) + '%'; }, xLabel: H.say('x') });
      V.text(svg, fr.x0, 13, H.say('y'), { class: 'k-t-muted' });
      W0.forEach(function (w) {
        V.el('rect', { x: x(w[0]) + (dx - bw) / 2, y: Math.min(y(0), y(w[1])), width: bw, height: Math.max(.8, Math.abs(y(w[1]) - y(0))), fill: w[2] < 1 ? 'var(--c2)' : 'var(--c1)', opacity: .85 }, svg);
      });
      V.refLine(svg, 0, { y: y, frame: fr });
      V.el('rect', { 'data-mark': '', 'data-x0': x(D.start), 'data-dx': dx, x: x(D.start), y: fr.y1, width: Math.max(dx, 4), height: fr.y0 - fr.y1, fill: 'var(--viz-ink)', 'fill-opacity': .1, stroke: 'var(--viz-ink)', 'stroke-width': 1 }, svg);
      svg.setAttribute('tabindex', '0');
      function hit(e) { read(Math.floor(x.invert(V.point(svg, e).x)) - W0[0][0]); }
      svg.addEventListener('click', hit);
      svg.addEventListener('pointermove', function (e) { if (Kit.follow(e)) hit(e); });
      svg.addEventListener('keydown', function (e) {
        var k = { ArrowLeft: sel - 1, ArrowRight: sel + 1, Home: 0, End: W0.length - 1 }[e.key];
        if (k == null) return;
        e.preventDefault(); read(k);
      });
      read(sel);
    });
    V.legend(H.stage, [{ label: H.say('win'), kind: 'square', color: 'c1' }, { label: H.say('lose'), kind: 'square', color: 'c2' }]);
    function all() {
      if (!D) return;
      W0 = windows(series());
      var s = W0.slice().sort(function (a, b) { return a[1] - b[1]; }), n = s.length, neg = W0.filter(function (w) { return w[2] < 1; }).length;
      H.put('neg', neg + ' / ' + n); H.put('worst', H.spct(s[0][1], 2)); H.put('best', H.spct(s[n - 1][1], 2));
      H.put('mid', H.spct(n % 2 ? s[(n - 1) / 2][1] : (s[n / 2 - 1][1] + s[n / 2][1]) / 2, 2));
      sel = W0.indexOf(s[0]);
      run();
    }
    H.slide('h', function (v) { h = v; all(); }, function (v) { return v + (v === 1 ? ' year' : ' years'); });
    fetch(url).then(function (r) { return r.json(); }).then(function (d) { D = d; all(); });
  });
})();
