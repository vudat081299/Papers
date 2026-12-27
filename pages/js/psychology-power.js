/* Hình lab-power — 200 nghiên cứu giống hệt nhau; mỗi nghiên cứu là một kiểm định t hai mẫu độc lập, hai phía, α = 0.05.
   P-hacking: đo 5 thang độc lập, giữ thang có p nhỏ nhất (cùng bậc tự do nên là |t| lớn nhất). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var K = 200, seed = 7, cache = '', R = null;
  function inside(t, df) {        // P(|T| < t), df chẵn: Abramowitz–Stegun 26.7.4
    var a = Math.atan(t / Math.sqrt(df)), c2 = Math.cos(a) * Math.cos(a), term = 1, sum = 1, i;
    for (i = 1; i < df / 2; i++) { term *= (2 * i - 1) / (2 * i) * c2; sum += term; }
    return Math.sin(a) * sum;
  }
  function critical(df) { var lo = 1, hi = 6, m; for (var i = 0; i < 40; i++) { m = (lo + hi) / 2; if (inside(m, df) < 0.95) lo = m; else hi = m; } return hi; }
  function study(n, d, tries, rand) {
    var best = null, V = Kit.viz;
    for (var j = 0; j < tries; j++) {
      var a = window.PSY_NORMALS(n, rand), b = window.PSY_NORMALS(n, rand), ma = V.sum(a) / n, mb = V.sum(b) / n, ss = 0;
      for (var i = 0; i < n; i++) ss += (a[i] - ma) * (a[i] - ma) + (b[i] - mb) * (b[i] - mb);
      var g = (mb + d - ma) / Math.sqrt(ss / (2 * n - 2)), t = g * Math.sqrt(n / 2);
      if (!best || Math.abs(t) > Math.abs(best.t)) best = { d: g, t: t };
    }
    return best;
  }
  function run(n, d, hack) {
    var key = [n, d, hack, seed].join();
    if (key === cache) return R;
    var rand = Kit.viz.rng(seed), tc = critical(2 * n - 2);
    R = Kit.viz.range(K).map(function () { var s = study(n, d, hack ? 5 : 1, rand); s.sig = Math.abs(s.t) > tc; return s; });
    cache = key;
    return R;
  }
  function mean(a) { return a.length ? a.reduce(function (s, x) { return s + x.d; }, 0) / a.length : NaN; }
  var hack = Kit.h('input', { type: 'checkbox', role: 'switch' });
  var lab = window.PSY_LAB(Kit, 'lab-power', {
    head: [{ label: 'Run again', act: 'again' }],
    ranges: [['d', 'Hiệu ứng thật d', 0, 0.8, 0.05, 0, function (v) { return v.toFixed(2); }], ['n', 'Cỡ mẫu mỗi nhóm', 10, 200, 5, 20]],
    controls: [Kit.h('label', { class: 'k-choice' }, [hack, Kit.h('span', null, 'P-hacking: đo 5 thang, kể thang đẹp nhất')])],
    reads: [['sig', 'Đạt p < 0.05', '200 / 200 (100%)'], ['all', 'd trung bình, tất cả', '−0.00'], ['pub', 'd trung bình, nhóm đạt', '−0.00']],
    notes: ['null', 'hack', 'low', 'high'],
    legend: [{ label: 'p < 0.05', kind: 'fill', color: 'c2' }, { label: 'không đạt', kind: 'fill', color: 'viz-2' }, { label: 'hiệu ứng thật', kind: 'dash', color: 'viz-ink' }],
    draw: function (k, w) {
      var V = k.V, S = run(k.v.n, k.v.d, hack.checked), sig = S.filter(function (s) { return s.sig; }), rate = sig.length / K;
      var step = 0.1, bin = {}, top = 0, reach = 1;
      S.forEach(function (s) {
        var b = Math.floor(s.d / step), c = bin[b] = bin[b] || [0, 0];
        c[s.sig ? 1 : 0]++; top = Math.max(top, c[0] + c[1]); reach = Math.max(reach, Math.abs(s.d) + 0.1);
      });
      var s = k.svg(w, 280), f = V.frame(s, { m: { l: 46, r: 14, t: 20, b: 42 } });
      var x = V.linear([-reach, reach], [f.x0, f.x1]), y = V.linear([0, top * 1.08], [f.y0, f.y1]);
      V.axes(s, { x: x, y: y, frame: f, xLabel: k.T('x'), yLabel: k.T('y') });
      Object.keys(bin).forEach(function (b) {
        var x0 = x(b * step) + 1, bw = Math.max(1, x(step) - x(0) - 2), c = bin[b];
        if (c[0]) V.el('rect', { x: x0, y: y(c[0]), width: bw, height: f.y0 - y(c[0]), fill: V.css('viz-2') }, s);
        if (c[1]) V.el('rect', { x: x0, y: y(c[0] + c[1]), width: bw, height: y(c[0]) - y(c[0] + c[1]), fill: V.css('c2') }, s);
      });
      V.el('line', { x1: x(k.v.d), x2: x(k.v.d), y1: f.y1, y2: f.y0, stroke: V.css('viz-ink'), 'stroke-width': 1.75, 'stroke-dasharray': '5 4' }, s);
      function num(v) { return isNaN(v) ? '—' : V.minus(v.toFixed(2)); }
      k.out('sig', sig.length + ' / ' + K + ' (' + (rate * 100).toFixed(1).replace('.0', '') + '%)'); k.out('all', num(mean(S))); k.out('pub', num(mean(sig)));
      k.say(k.v.d === 0 ? (hack.checked ? 'hack' : 'null') : rate < 0.5 ? 'low' : 'high');
    }
  });
  if (!lab) return;
  hack.addEventListener('change', lab.redraw);
  lab.fig.querySelector('[data-act="again"]').addEventListener('click', function () { seed++; lab.redraw(); });
});
