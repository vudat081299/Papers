/* fields/statistics/js/sampling.js — Sampling distribution: tổng thể → mẫu → phân phối của trung bình mẫu; hoặc một mẫu lớn dần (luật số lớn). figure.k-viz.k-stat-sampling.
   JSON: { "population": {"dist": "exponential", "params": {"rate": 0.25}} hoặc {"values": [số, …]}, "n"?: 5, "statistic"?: "mean" | "median" | "max", "view"?: "many" | "one",
           "seed"?: 1, "xLabel"?: "Minutes", "start"?: số mẫu lấy sẵn (mặc định 1), với view one là số lần rút sẵn (mặc định 200) }
   "values": rút có hoàn lại từ đúng các số ấy. Bấm lại từ đầu thì ra đúng những mẫu cũ (hạt giống cố định). */
Kit.define('stat-sampling', function (Kit) {
  'use strict';
  var V = Kit.viz, S = Kit.stat, C = S.calc, STAT = { mean: 'Mean', median: 'Median', max: 'Maximum' };

  return Kit.dataFigure.module('k-stat-sampling', function (f) {
    var d = f.data, pop = d.population || { dist: 'exponential' }, vals = pop.values, st = d.statistic || 'mean', view = d.view || 'many', n = d.n == null ? 5 : d.n, D, mu, sd, dom, seed = d.seed || 1, fresh = false;
    f.need(STAT[st], '"statistic" cần là mean, median hoặc max.');
    f.need(view === 'many' || view === 'one', '"view" cần là many hoặc one.');
    f.need(n === Math.round(n) && n >= 1 && n <= 100, '"n" cần là số nguyên từ 1 tới 100.');
    if (vals) {
      f.need(Array.isArray(vals) && vals.length > 1 && vals.length <= 5000 && vals.every(S.isNum), '"population.values" cần từ 2 tới 5,000 số.');
      var sm = C.summary(vals); mu = sm.mean; sd = Math.sqrt(sm.ss / sm.n); f.need(sd > 0, 'Mọi số trong tổng thể bằng nhau: mẫu nào cũng giống nhau.');
      dom = [sm.min, sm.max];
    } else {
      D = C.dist(pop.dist || 'normal', pop.params); mu = D.mean; sd = D.sd;
      var q1 = D.inv(.25), q3 = D.inv(.75), iw = q3 - q1 || sd || 1; dom = [Math.max(D.inv(.0005), q1 - 4 * iw), Math.min(D.inv(.9995), q3 + 4 * iw)];
      if (isFinite(D.lo) && D.lo > dom[0] - iw) dom[0] = D.lo; if (isFinite(D.hi) && D.hi < dom[1] + iw) dom[1] = D.hi;
      if (D.discrete) dom = [Math.floor(dom[0]) - .5, Math.ceil(dom[1]) + .5];
    }
    if (vals) { var pad = (dom[1] - dom[0]) * .04; dom = [dom[0] - pad, dom[1] + pad]; }
    var has = S.isNum(mu), finite = has && S.isNum(sd), pull = vals ? null : C.sampler(D), rng, last, stats, runs;
    function draw1() { return vals ? vals[Math.floor(rng() * vals.length)] : pull(rng()); }
    function calc(a) { return st === 'mean' ? V.sum(a) / a.length : st === 'median' ? C.median(a) : Math.max.apply(null, a); }
    function reset() { rng = V.rng(seed * 7919 + (view === 'one' ? 17 : 0)); last = []; stats = []; runs = [[]]; }
    function take(k) {
      if (view === 'one') { var r = runs[runs.length - 1]; for (var i = 0; i < k && r.length < 50000; i++) { var s = r.length ? r[r.length - 1][2] : 0, x = draw1(); r.push([r.length + 1, (s + x) / (r.length + 1), s + x]); } return; }
      for (var j = 0; j < k && stats.length < 50000; j++) { last = []; for (var m = 0; m < n; m++) last.push(draw1()); stats.push(calc(last)); }
    }
    function begin() { reset(); take(view === 'one' ? d.view === 'one' && d.start || 200 : d.start == null || d.view === 'one' ? 1 : Math.max(0, Math.min(10000, d.start | 0))); }
    begin();

    var pic = Kit.h('div', { class: 'k-stat-pic' }); f.stage.appendChild(pic);
    var sn = S.slider({ label: 'Sample size n', min: 1, max: 100, step: 1, value: n, on: function (v) { n = v; begin(); upd(); } });
    var many = S.btns([{ label: '+1 sample', on: function () { take(1); fresh = true; upd(); } }, { label: '+100', on: function () { take(100); upd(); } }, { label: '+1,000', on: function () { take(1000); upd(); } }]);
    var one = S.btns([{ label: '+100 draws', on: function () { take(100); upd(); } }, { label: '+1,000', on: function () { take(1000); upd(); } }, { label: 'New run', on: function () { if (runs.length > 5) runs.shift(); runs.push([]); take(runs[0] && runs[0].length || 200); upd(); } }]);
    var rst = S.btns([{ label: 'Reset', act: 'reset', ghost: true, on: function () { begin(); upd(); } }]);
    var stSel = S.select({ label: 'Statistic', value: st, options: Object.keys(STAT).map(function (k) { return [k, STAT[k]]; }), on: function (k) { st = k; begin(); upd(); } });
    var acts = Kit.h('div', { class: 'k-stat-sampling__acts' }, [many, one]), actBox = Kit.h('div', { class: 'k-control' }, [Kit.h('span', { class: 'k-control__label' }, 'Draw'), acts]);
    var out = V.ui.readouts([['count', 'Samples'], ['mean', 'Centre'], ['sd', 'Spread'], ['theory', 'Theory']]);
    V.ui(f.fig, { head: [f.choice({ label: 'View', value: view, options: [['many', 'Many samples'], ['one', 'One growing sample']], onChange: function (v) { view = v; begin(); upd(); } }), rst], ui: [V.ui.controls([actBox, sn.el, stSel.el]), out] });

    var board = S.board(f, pic, { h: function (w) { return w < 420 ? 400 : 430; }, label: 'Sampling distribution', paint: function (svg, w, h) { (view === 'one' ? paintOne : paintMany)(svg, w, h); } });
    function upd() {
      many.hidden = view === 'one'; one.hidden = view !== 'one'; sn.input.disabled = stSel.select.disabled = view === 'one';
      board.paint();
      Kit.$$('dt', out).forEach(function (t, i) { t.textContent = (view === 'one' ? ['Draws', 'Running mean', 'Off by', 'Theory'] : ['Samples', 'Centre', 'Spread', 'Theory'])[i]; });
      function p(k, t) { V.put(Kit.$('[data-k=' + k + ']', out), t); }
      if (view === 'one') { var r = runs[runs.length - 1], z = r[r.length - 1]; p('count', S.num(r.length)); p('mean', S.num(z[1])); p('sd', has ? S.num(Math.abs(z[1] - mu)) : '—'); p('theory', has ? 'μ = ' + S.num(mu) : 'no mean'); return; }
      var s = stats.length > 1 ? C.summary(stats) : null;
      p('count', S.num(stats.length)); p('mean', stats.length ? S.num(s ? s.mean : stats[0]) : '—'); p('sd', s ? S.num(s.sd) : '—');
      p('theory', st !== 'mean' ? '—' : !has ? 'no mean' : !finite ? 'σ is infinite' : 'σ / √n = ' + S.num(sd / Math.sqrt(n)));
    }

    function paintMany(svg, w, h) {
      var fr = V.frame(svg, { m: { t: 0, r: 12, b: d.xLabel ? 42 : 26, l: 12 } }), x = V.linear(dom, [fr.x0, fr.x1]), H1 = h * .27, yS = H1 + 48, y0 = fr.y0, y2 = yS + 34, i, END = { class: 'k-t-strong k-t-halo', 'text-anchor': 'end' };
      V.axes(svg, { x: x, y: null, frame: fr, xTicks: w < 420 ? 5 : 8, xLabel: d.xLabel ? S.cut(d.xLabel, w) : null });
      function bar(g, a, b, y, hh, c) { var one = 1 / (window.devicePixelRatio || 1), gap = b - a >= 4 * one ? Math.max(2 * one, b - a >= 7 ? Kit.px(2) : one) : 0, l = S.snap(a); V.el('rect', { x: l, y: y, width: Math.max(.5, S.snap(b) - l - gap), height: hh, rx: b - a > 8 ? 1.5 : 0, fill: V.css(c) }, g); }
      /* 1. Tổng thể */
      V.text(svg, fr.x1, 13, 'Population', END);
      var disc = D && D.discrete, g = V.el('g', null, svg), pts = [], top = 0;
      if (vals) { var nb = Math.min(30, Math.max(8, Math.round(Math.sqrt(vals.length) * 1.6))), b = S.bins(vals, dom, nb), mx = Math.max.apply(null, b), bw = (fr.x1 - fr.x0) / nb; b.forEach(function (c, k) { if (c) bar(g, fr.x0 + bw * k, fr.x0 + bw * (k + 1), H1 - c / mx * (H1 - 26), c / mx * (H1 - 26), 'viz-2'); }); }
      else if (disc) { for (i = Math.ceil(dom[0]); i <= dom[1]; i++) pts.push([i, D.f(i)]); top = Math.max.apply(null, pts.map(function (p) { return p[1]; })); var w1 = Math.max(1, Math.min(22, (x(1) - x(0)) * .74)); pts.forEach(function (p) { var hh = p[1] / top * (H1 - 26); if (hh > .1) V.el('rect', { x: x(p[0]) - w1 / 2, y: H1 - hh, width: w1, height: hh, fill: V.css('viz-2') }, g); }); }
      else { for (i = 0; i <= 200; i++) { var u = dom[0] + (dom[1] - dom[0]) * i / 200; pts.push([u, Math.min(D.f(u), 4 * D.f(D.inv(.5)))]); } top = Math.max.apply(null, pts.map(function (p) { return p[1]; })); var y1 = V.linear([0, top], [H1, 26]); V.el('path', { d: S.area(pts, x, y1, H1), fill: V.css('viz-2'), 'fill-opacity': .6 }, g); V.line(g, pts, { x: x, y: y1, color: 'viz-3', width: 1.8 }); }
      V.el('line', { x1: fr.x0, x2: fr.x1, y1: H1, y2: H1, stroke: V.css('viz-axis') }, svg);
      if (finite && st === 'mean') { S.guide(svg, x(mu), 20, x(mu), y0); V.text(svg, x(mu) + (x(mu) > w - 60 ? -5 : 5), 30, 'μ = ' + S.num(mu), { class: 'k-t-muted k-t-halo', 'text-anchor': x(mu) > w - 80 ? 'end' : 'start' }); }
      /* 2. Mẫu vừa rút */
      V.text(svg, fr.x1, H1 + 24, 'Latest sample, n = ' + n, END);
      var used = {}, gg = V.clip(svg, { x: fr.x0 - 6, y: H1, width: fr.w + 12, height: y2 - H1 + 12 });
      last.forEach(function (v) { var X = Math.round(x(v) / 5), k = used[X] = (used[X] || 0) + 1; V.el('circle', { cx: x(v), cy: yS - (Math.min(k, 6) - 1) * 4 + 4, r: 4, fill: V.css('c1'), 'fill-opacity': .7, stroke: V.css('viz-card'), 'stroke-width': .8 }, gg); });
      V.el('line', { x1: fr.x0, x2: fr.x1, y1: yS + 9, y2: yS + 9, stroke: V.css('viz-grid') }, svg);
      /* 3. Phân phối của thống kê mẫu */
      V.text(svg, fr.x1, y2 + 4, STAT[st] + ' of each sample', END);
      if (!stats.length) return;
      var se = finite ? sd / Math.sqrt(n) : (dom[1] - dom[0]) / 12, step = S.step(Math.max(se * 6, (dom[1] - dom[0]) / 40), 18), px = x(dom[0] + step) - x(dom[0]);
      while (px < 5) { step *= 2; px *= 2; }
      var a0 = Math.floor(dom[0] / step) * step, m = Math.ceil((dom[1] - a0) / step), cnt = S.bins(stats, [a0, a0 + m * step], m), area = y0 - y2 - 16, dens = finite && st === 'mean' ? 1 / (se * Math.sqrt(2 * Math.PI)) * step * stats.length : 0, most = Math.max(Math.max.apply(null, cnt), dens, 5), sy = area / most;
      var z = V.clip(svg, { x: fr.x0, y: y2 - 8, width: fr.w, height: y0 - y2 + 8 });
      cnt.forEach(function (c, k) { if (c) bar(z, x(a0 + k * step), x(a0 + (k + 1) * step), y0 - c * sy, c * sy, 'c1'); });
      if (finite && st === 'mean') { var N = V.range(161).map(function (k) { var u = mu + (k / 80 - 1) * 4 * se; return [u, V.normal(u, mu, se) * step * stats.length]; }); V.line(z, N, { x: x, y: V.linear([0, most], [y0, y0 - area]), color: 'c3', width: 2, dash: '5 3' }); }
      var v = stats[stats.length - 1], X = x(v);
      if (X >= fr.x0 && X <= fr.x1) { V.vector(svg, X, yS + 12, X, y2 + 12, { color: 'c2', width: 1.8, head: 7 }); V.marker(svg, 'diamond', X, yS + 4, { r: 5.5, color: 'c2', halo: true });
        if (fresh && !V.reduced) {   // trung bình của mẫu vừa rút rơi xuống nhập vào hình dưới
          var gh = V.el('g', null, svg), hy = y0 - (cnt[Math.min(m - 1, Math.max(0, Math.floor((v - a0) / step)))] || 0) * sy; V.marker(gh, 'diamond', X, yS + 4, { r: 5.5, color: 'c2' });
          S.move(gh, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(' + (hy - yS - 4) + 'px)', opacity: 1, offset: .85 }, { transform: 'translateY(' + (hy - yS - 4) + 'px)', opacity: 0 }], { duration: 520, fill: 'both' });
        }
        fresh = false; }
      else V.text(svg, fr.x1, y2 + 20, 'latest: ' + S.num(v) + ' (off the chart)', { class: 'k-t-muted', 'text-anchor': 'end' });
      svg.setAttribute('aria-label', 'Population, latest sample of ' + n + ', and the distribution of ' + stats.length + ' sample ' + st + 's');
    }
    function paintOne(svg, w) {
      var fr = V.frame(svg, { m: { t: 30, r: 14, b: 40, l: 50 } }), N = Math.max.apply(null, runs.map(function (r) { return r.length; })), x = V.log([1, Math.max(100, N)], [fr.x0, fr.x1]);
      var all = [].concat.apply([], runs.map(function (r) { return r.slice(3).map(function (p) { return p[1]; }); })).sort(function (a, b) { return a - b; }), lo, hi;
      if (finite) { lo = mu - 2.2 * sd; hi = mu + 2.2 * sd; } else { lo = C.quantile(all, .01); hi = C.quantile(all, .99); if (has) { lo = Math.min(lo, mu); hi = Math.max(hi, mu); } var e = (hi - lo) * .15 || 1; lo -= e; hi += e; }
      var y = V.linear([lo, hi], [fr.y0, fr.y1]);
      V.axes(svg, { x: x, y: y, frame: fr, xMinor: true, xLabel: 'Number of draws', fmtX: function (v) { return S.num(v, 0); } });
      V.text(svg, 0, 14, 'Running mean', { class: 'k-t-muted' });
      var g = V.clip(svg, fr);
      if (finite) {
        var band = V.range(81).map(function (k) { var u = Math.pow(10, Math.log10(Math.max(100, N)) * k / 80); return [u, 1.96 * sd / Math.sqrt(u)]; });
        V.el('path', { d: V.path(band.map(function (p) { return [p[0], mu + p[1]]; }).concat(band.slice().reverse().map(function (p) { return [p[0], mu - p[1]]; })), x, y) + 'Z', fill: V.css('c1'), 'fill-opacity': .13 }, g);
      }
      if (has) {
        V.el('line', { x1: fr.x0, x2: fr.x1, y1: y(mu), y2: y(mu), stroke: V.css('viz-ink'), 'stroke-width': 1.4, 'stroke-dasharray': '5 4' }, g);
        V.text(svg, fr.x1, 14, 'μ = ' + S.num(mu) + (finite ? ', band μ ± 1.96 σ/√n' : ', σ is infinite: slow to settle'), { 'text-anchor': 'end', class: 'k-t-muted' });
      } else V.text(svg, fr.x1, 14, 'no finite mean: it never settles', { 'text-anchor': 'end', class: 'k-t-muted' });
      runs.forEach(function (r, i) {
        var now = i === runs.length - 1, k = 1, pts = r.filter(function (p) { if (p[0] < k && p[0] !== r.length) return false; k = Math.max(p[0] + 1, p[0] * 1.012); return true; });
        V.line(g, pts, { x: x, y: y, color: now ? 'c2' : 'viz-3', width: now ? 2.2 : 1.3 });
      });
      var r = runs[runs.length - 1], z = r[r.length - 1]; if (z[1] > lo && z[1] < hi) V.marker(svg, 'dot', x(z[0]), y(z[1]), { r: 5, color: 'c2', halo: true });
      svg.setAttribute('aria-label', 'Running mean after ' + r.length + ' draws: ' + S.num(z[1]));
    }
    upd();
    V.hold(out, { count: '50,000', mean: '12.345', sd: '1.2345', theory: 'σ / √n = 1.2345' });
  });
});
