/* fields/statistics/js/intervals.js — Confidence intervals: lặp lại nghiên cứu 100 lần, khoảng nào trượt giá trị thật; đếm dồn tỉ lệ trúng. figure.k-viz.k-stat-intervals.
   JSON: { "kind"?: "mean" | "proportion", "mu"?: 100, "sd"?: 15, "p"?: 0.3, "n"?: 25, "confidence"?: 0.95, "method"?: "t" | "z" (trung bình) hoặc "wilson" | "wald" (tỉ lệ), "seed"?: 1 }
   z: coi σ đã biết. Cùng một hạt giống thì đổi mức tin cậy chỉ làm cùng những khoảng ấy rộng hẹp lại. */
Kit.define('stat-intervals', function (Kit) {
  'use strict';
  var V = Kit.viz, S = Kit.stat, C = S.calc, M = 100;
  return Kit.dataFigure.module('k-stat-intervals', function (f) {
    var d = f.data, kind = d.kind || 'mean', prop = kind === 'proportion', truth = prop ? (d.p == null ? .3 : d.p) : d.mu == null ? 100 : d.mu, sd = prop ? null : d.sd == null ? 15 : d.sd;
    var n = d.n == null ? 25 : d.n, conf = d.confidence == null ? .95 : d.confidence, opts = prop ? [['wilson', 'Wilson'], ['wald', 'Wald']] : [['t', 't, σ unknown'], ['z', 'z, σ known']], how = d.method || opts[0][0], seed = d.seed || 1, set = 0, D, pick = 0, sum = [0, 0];
    f.need(kind === 'mean' || prop, '"kind" cần là mean hoặc proportion.');
    f.need(prop ? S.isNum(truth) && truth > 0 && truth < 1 : S.isNum(truth) && S.isNum(sd) && sd > 0, prop ? '"p" cần nằm giữa 0 và 1.' : '"mu" cần là số, "sd" là số dương.');
    f.need(n === Math.round(n) && n >= 2 && n <= 500, '"n" cần là số nguyên từ 2 tới 500.');
    f.need(conf >= .5 && conf <= .999, '"confidence" cần từ 0.5 tới 0.999.');
    f.need(opts.some(function (o) { return o[0] === how; }), '"method" cần là ' + opts.map(function (o) { return o[0]; }).join(' hoặc ') + '.');
    if (prop) D = C.dist('binomial', { n: 1, p: truth });

    /* Mẫu của bộ thứ set: chỉ giữ số tóm tắt */
    function draw() {
      var rng = V.rng(seed * 104729 + set * 1009 + n * 31), rows = [];
      for (var i = 0; i < M; i++) {
        var a = [], k = 0;
        for (var j = 0; j < n; j++) { if (prop) k += rng() < D.params.p; else a.push(truth + sd * V.randn(rng)); }
        rows.push(prop ? { k: k, est: k / n } : { est: C.summary(a).mean, sd: C.summary(a).sd });
      }
      return rows;
    }
    function ci(r) {
      if (prop) return how === 'wald' ? C.wald(r.k, n, conf) : C.wilson(r.k, n, conf);
      var a = (1 - conf) / 2, h = how === 't' ? C.dist('t', { df: n - 1 }).inv(1 - a, a) * r.sd / Math.sqrt(n) : C.z.inv(1 - a, a) * sd / Math.sqrt(n);
      return [r.est - h, r.est + h];
    }
    var rows = draw(), all = [];
    function measure() { rows.forEach(function (r) { r.ci = ci(r); r.hit = r.ci[0] <= truth && truth <= r.ci[1]; }); }
    function restart() { set = 0; all = [draw()]; rows = all[0]; tally(); }
    function tally() { sum = [0, 0]; all.forEach(function (R) { rows = R; measure(); R.forEach(function (r) { sum[0] += r.hit; sum[1]++; }); }); }

    var line = S.line(f.stage), pic = Kit.h('div', { class: 'k-stat-pic' }); f.stage.appendChild(pic);
    var sc = S.slider({ label: 'Confidence level', min: 50, max: 99.9, step: .1, value: conf * 100, fmt: function (v) { return S.num(v, 1) + '%'; }, on: function (v) { conf = v / 100; tally(); upd(); } });
    var sn = S.slider({ label: 'Sample size n', min: 2, max: Math.max(100, n), step: 1, value: n, on: function (v) { n = v; restart(); upd(); } });
    var sp = S.slider({ label: 'Look at study', min: 1, max: M, step: 1, value: 1, fmt: function (v) { return S.num(v); }, on: function (v) { pick = v - 1; upd(); } });
    function more(k) { for (var i = 0; i < k && all.length < 200; i++) { set++; all.push(draw()); } tally(); }
    var out = V.ui.readouts([['one', 'This study'], ['all', 'All studies so far']]);
    V.ui(f.fig, { head: [f.choice({ label: 'Method', value: how, options: opts, onChange: function (k) { how = k; tally(); upd(); } }), S.btns([{ label: '100 more', on: function () { more(1); fresh = true; upd(); } }, { label: '1,000 more', on: function () { more(10); fresh = true; upd(); } }])], ui: [V.ui.controls([sc.el, sn.el, sp.el]), out] });
    restart();

    var frame, X, fresh = false;
    var board = S.board(f, pic, { h: function (w) { return w < 420 ? 292 : 332; }, label: 'Confidence intervals', paint: function (svg, w) {
      var fl = Math.max(w < 420 ? 32 : 44, prop ? 0 : 12 + 6.6 * S.num(+truth.toPrecision(3), Math.max(0, 1 - Math.floor(Math.log10(sd / Math.sqrt(n))))).length), full = (w - fl - 2) / M, step = Kit.px(full) < full * .85 ? full : Kit.px(full), x0 = S.left(svg, fl + (full - step) * M / 2), fr = frame = V.frame(svg, { m: { t: 8, r: w - x0 - step * M, b: 36, l: x0 } }), wide = prop ? [0, 1] : (function () { var h = (how === 'z' ? 4.6 : n < 4 ? 9 : n < 8 ? 6.2 : 5.4) * sd / Math.sqrt(n); return [truth - h, truth + h]; })();
      if (prop) { var h = 4.6 * Math.sqrt(truth * (1 - truth) / n) + 2 / n; wide = [Math.max(how === 'wald' ? -.12 : 0, truth - h), Math.min(how === 'wald' ? 1.12 : 1, truth + h)]; }
      var y = V.linear(wide, [fr.y0, fr.y1]); X = function (i) { return fr.x0 + step * i; };
      V.axes(svg, { x: null, y: y, frame: fr });
      V.text(svg, fr.x0, svg.H - 4, 'Study 1', { class: 'k-t-muted' }); V.text(svg, fr.x1, svg.H - 4, 'Study 100', { class: 'k-t-muted', 'text-anchor': 'end' });
      var g = V.clip(svg, { x: fr.x0 - 2, y: fr.y1 - 4, width: fr.w + 4, height: fr.h + 8 });
      V.el('rect', { x: X(pick) - 1, y: fr.y1, width: step + 2, height: fr.h, rx: 3, fill: V.css('c3'), 'fill-opacity': .2 }, g);
      rows.forEach(function (r, i) {
        var x = X(i) + Kit.px(step / 2), c = V.css(r.hit ? i === pick ? 'c1' : 'viz-3' : 'c2'), th = r.hit && i !== pick ? Math.max(1, Kit.px(Math.min(2, step - 1.3))) : Math.max(1.5, Kit.px(Math.min(3, step * .8)));
        var L = V.el('line', { class: 'k-stat-ci', x1: x, x2: x, y1: y(r.ci[0]), y2: y(r.ci[1]), stroke: c, 'stroke-width': th, 'stroke-linecap': 'round' }, g);
        if (fresh) S.move(L, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 260, delay: i * 4 });
        V.el('circle', { cx: x, cy: y(r.est), r: Math.min(2.6, step * .5), fill: c }, g);
        if (!r.hit) V.el('path', { d: 'M' + (x - 3) + ',' + (fr.y0 + 6) + 'l6,6m0,-6l-6,6', stroke: V.css('c2'), 'stroke-width': 1.5, fill: 'none' }, svg);
      });
      V.el('line', { x1: fr.x0, x2: fr.x1, y1: y(truth), y2: y(truth), stroke: V.css('ink'), 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }, svg);
      if (!svg.__pick) { svg.__pick = true; svg.style.touchAction = 'pan-y'; svg.addEventListener('pointerdown', function (e) { var p = V.point(svg, e); if (p.x < frame.x0 || p.x > frame.x1) return; pick = Kit.clamp(Math.floor((p.x - frame.x0) / (frame.w / M)), 0, M - 1); sp.set(pick + 1); upd(); }); }
    } });
    function upd() {
      board.paint(); fresh = false;
      var hit = V.sum(rows.map(function (r) { return +r.hit; })), r = rows[pick];
      line.say([Kit.h('b', null, S.num(hit) + ' of 100'), ' cover the true ' + (prop ? 'proportion ' : 'mean ') + S.num(truth)]);
      V.put(Kit.$('[data-k=one]', out), '[' + r.ci.map(S.near(prop ? .1 : sd / Math.sqrt(n))).join(', ') + '] ' + (r.hit ? 'covers it' : 'misses it'));
      V.put(Kit.$('[data-k=all]', out), S.num(sum[0]) + ' / ' + S.num(sum[1]) + ' = ' + S.pct(sum[0] / sum[1]));
      board.svg().setAttribute('aria-label', hit + ' of 100 confidence intervals cover the true value ' + S.num(truth));
    }
    upd();
    V.hold(out, { one: '[−123.45, 123.45] misses it', all: '19,123 / 20,000 = 95.1%' });
  });
});
