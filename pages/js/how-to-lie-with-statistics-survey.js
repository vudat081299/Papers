/* Mô hình 1 — ai chịu trả lời khảo sát lương. Khả năng trả lời tỉ lệ với (lương / 20)^log2(h): lương gấp đôi thì gấp h lần. Trung bình 10 người mời có 1 người trả lời.
   X: mức lương, triệu đồng/tháng; S: % số người trong ngành (số minh hoạ). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var F = window.LIE_FMT, X = [8, 12, 16, 20, 25, 30, 40, 50, 70, 100], S = [6, 12, 16, 16, 14, 11, 10, 7, 5, 3];
  var INVITED = [1000, 3000, 10000, 30000, 100000, 300000, 1000000];
  function sum(f) { return X.reduce(function (a, x, i) { return a + f(x, i); }, 0); }
  window.LIE_LAB(Kit, 'lab-resp', {
    ranges: [['h', 'Lương cao hào hứng hơn', 50, 250, 5, 150, function (v) { return '×' + F(v / 100, 1); }],
      ['n', 'Số người được mời', 0, 6, 1, 1, function (v) { return F(INVITED[v]); }]],
    reads: [['say', 'Khảo sát nói', '', 1], ['true', 'Sự thật'], ['bias', 'Lệch do ai trả lời'], ['moe', 'Sai số may rủi']],
    legend: [{ label: 'cả ngành', kind: 'box', color: 'viz-mute' }, { label: 'người trả lời', kind: 'square', color: 'c1' }],
    draw: function (k, w) {
      var V = k.V, p = Math.log(k.v.h / 100) / Math.LN2, wt = X.map(function (x, i) { return S[i] * Math.pow(x / 20, p); }), all = sum(function (x, i) { return wt[i]; });
      var share = wt.map(function (v) { return v / all; }), real = sum(function (x, i) { return x * S[i] / 100; }), said = sum(function (x, i) { return x * share[i]; });
      var n = INVITED[k.v.n] / 10, spread = sum(function (x, i) { return share[i] * (x - said) * (x - said); }), moe = 1.96 * Math.sqrt(spread / n), bias = said - real;
      var err = '±' + F(moe, moe < 1 ? 2 : 1);
      k.out('say', F(said, 1) + ' tr'); k.sub('say', err + ' · ' + F(n) + ' phiếu');
      k.out('true', F(real, 1) + ' tr'); k.out('bias', (bias >= 0.05 ? '+' : '') + F(bias, 1) + ' tr'); k.out('moe', err + ' tr');

      var s = k.svg(w, 280), f = V.frame(s, { m: { t: 48, r: 8, b: 42, l: 40 } }), max = Math.max.apply(null, share.concat(S.map(function (v) { return v / 100; })));
      max = Math.max(0.2, Math.ceil(max * 20) / 20);
      var x = V.band(X.map(String), [f.x0, f.x1], 0.24), y = V.linear([0, max], [f.y0, f.y1]), bw = Math.min(18, x.bw / 2 - 1), ticks = [];
      for (var g = 0; g <= max + 1e-9; g += 0.1) ticks.push(g);
      V.axes(s, { x: x, y: y, frame: f, yTicks: ticks, fmtY: function (v) { return F(v * 100) + '%'; }, xLabel: 'lương, triệu đồng/tháng' });
      var tone = V.tone(s, 'c1', 'y');
      X.forEach(function (v, i) {
        var c = x.center(i), a = y(S[i] / 100), b = y(share[i]);
        V.el('rect', { x: c - bw - 1, y: a, width: bw, height: f.y0 - a, rx: 2, fill: V.tint('viz-mute', 18), stroke: V.css('viz-mute'), 'stroke-width': 1.2 }, s);
        V.el('rect', { x: c + 1, y: b, width: bw, height: Math.max(0, f.y0 - b), rx: 2, fill: tone }, s);
      });
      function at(v) {      // vị trí trên trục mười mức: nội suy giữa hai mức gần nhất
        for (var i = 0; i < X.length - 1; i++) if (v <= X[i + 1]) return x.center(i) + Math.max(0, v - X[i]) / (X[i + 1] - X[i]) * x.step;
        return x.center(X.length - 1);
      }
      var xt = at(real), xs = at(said);
      V.el('line', { x1: xt, x2: xt, y1: 10, y2: f.y0, stroke: V.css('viz-ink'), 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, s);
      V.el('line', { x1: xs, x2: xs, y1: 30, y2: f.y0, stroke: V.css('c2'), 'stroke-width': 2.25 }, s);
      V.labels(s, [{ x: xt, y: 14, r: 1, text: 'thật ' + F(real, 1), prefer: xs >= xt ? ['w', 'e'] : ['e', 'w'], class: 'k-t-muted' },
        { x: xs, y: 34, r: 1, text: 'khảo sát ' + F(said, 1), prefer: xs >= xt ? ['e', 'w'] : ['w', 'e'], color: 'c2' }], { segs: [[xt, 10, xt, f.y0, 2], [xs, 30, xs, f.y0, 2]] });
    }
  });
});
