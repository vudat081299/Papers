/* fields/statistics/js/test.js — Hypothesis test: từ số liệu tới thống kê kiểm định, p-value, khoảng tin cậy, cỡ hiệu ứng và một câu đọc kết quả đúng nghĩa. figure.k-viz.k-stat-test.
   JSON: { "test": "one", "sample": [số…], "mu": 0 }                          t một mẫu
         { "test": "paired", "before": […], "after": […] }                    t bắt cặp, tính trên after − before
         { "test": "welch", "groups": [[…], […]], "equalVariance"?: false }   t hai mẫu độc lập (nhóm 1 − nhóm 2)
         { "test": "proportions", "successes": [21, 14], "trials": [24, 24] } z hai tỉ lệ, kèm Fisher chính xác
         { "test": "chi2", "observed": bảng số đếm }                          độc lập; "observed" một hàng + "expected"?: tỉ lệ, "estimated"?: số tham số đã ước lượng → phù hợp phân phối
         { "test": "anova", "groups": [[…], […], […]] }                       một yếu tố
   Mỗi nhóm số có thể thay bằng {"n", "mean", "sd"} (trừ paired). Chung: "names"?: tên nhóm / hàng, "columns"?: tên cột, "unit"?, "confidence"?: 0.95, "tail"?: "two" | "greater" | "less", "view"?: "data" | "null" | "qq" */
Kit.define('stat-test', function (Kit) {
  'use strict';
  var V = Kit.viz, S = Kit.stat, C = S.calc;
  var NAME = { one: 'One-sample t', paired: 'Paired t', welch: 'Welch t', proportions: 'Two-proportion z', chi2: 'Chi-square', anova: 'One-way ANOVA' };

  return Kit.dataFigure.module('k-stat-test', function (f) {
    var d = Object.assign({}, f.data), r = C.test(d), view = d.view || 'data', unit = d.unit ? ' ' + d.unit : '', names = d.names || [], cols = d.columns || [];
    var located = r.tail !== 'upper', numeric = !!r.groups, raw = numeric && r.groups.every(function (g) { return g.raw; }), cells = !numeric && !located, single = !!r.diff || d.test === 'one';
    f.need(Array.isArray(names) && Array.isArray(cols), '"names", "columns" cần là danh sách chữ.');
    function when() {   // điều kiện áp dụng của từng kiểm định
      var near = 'gần phân phối chuẩn, hoặc n đủ lớn';
      return { one: 'các quan sát độc lập và ' + near, paired: 'các cặp độc lập nhau; chênh lệch ' + near, welch: 'mọi quan sát độc lập; từng nhóm ' + near + (d.equalVariance === true ? '; hai phương sai bằng nhau' : ''), anova: 'mọi quan sát độc lập; từng nhóm gần phân phối chuẩn; phương sai các nhóm bằng nhau', proportions: 'mọi quan sát độc lập; số kỳ vọng của mỗi ô từ 5 trở lên', chi2: 'mỗi người, mỗi vật chỉ đếm một lần, vào một ô; số kỳ vọng của mỗi ô từ 5 trở lên' }[d.test];
    }
    function name(i, base) { return names[i] != null ? String(names[i]) : base + ' ' + (i + 1); }
    var views = [['data', 'Data'], ['null', 'p-value']].concat(raw ? [['qq', 'Q–Q plot']] : []);
    f.need(views.some(function (v) { return v[0] === view; }), '"view" cần là ' + views.map(function (v) { return v[0]; }).join(', ') + '.');
    var rows = numeric ? (single ? 1 : r.groups.length) : cells ? r.observed.length : 2;
    f.need(rows < 41, 'Tối đa 40 nhóm hoặc hàng.');

    var line = S.line(f.stage), box = S.split(f.stage, 290), facts = S.facts(box.side), read = Kit.h('p', { class: 'k-stat-read', lang: 'vi' });
    f.stage.appendChild(read);
    f.stage.appendChild(Kit.h('p', { class: 'k-stat-read k-stat-test__when', lang: 'vi' }, 'Dùng được khi ' + when() + '.'));
    var sA = S.slider({ label: 'Level α', min: .001, max: .2, step: .001, value: +r.alpha.toFixed(3), fmt: function (v) { return S.num(v, 3); }, on: function (v) { d.confidence = +(1 - v).toFixed(6); upd(); } }), ctl = [sA.el];
    if (r.alpha > .2) sA.range(.001, .5, .001, r.alpha);
    if (located) ctl.unshift(S.select({ label: 'Alternative H₁', value: r.tail, options: [['two', 'Two-sided'], ['greater', 'Greater'], ['less', 'Less']], on: function (v) { d.tail = v; upd(); } }).el);
    V.ui(f.fig, { head: f.choice({ label: 'View', value: view, options: views, onChange: function (k) { view = k; fresh = true; board.paint(); fresh = false; } }), ui: [V.ui.controls(ctl)] });

    var fresh = false, board = S.board(f, box.pic, { h: function () { return numeric ? Math.max(264, rows * 58 + 56) : cells && !r.fit ? Math.max(264, rows * 50 + 60) : 264; }, label: NAME[d.test], paint: function (svg, w, h) {
      (view === 'null' ? paintNull : view === 'qq' ? paintQQ : numeric ? paintStrips : cells ? r.fit ? paintFit : paintCells : paintShares)(svg, w, h);
    } });

    /* ---------- Data ---------- */
    function meanCI(g) { var h = C.dist('t', { df: g.n - 1 }).inv(1 - r.alpha / 2, r.alpha / 2) * g.sd / Math.sqrt(g.n); return [g.mean - h, g.mean + h]; }
    function whisker(svg, x, y, ci, m) {
      V.el('line', { x1: x(ci[0]), x2: x(ci[1]), y1: y, y2: y, stroke: V.css('c2'), 'stroke-width': 3, 'stroke-linecap': 'round' }, svg);
      V.marker(svg, 'diamond', x(m), y, { r: 6, color: 'c2' });
    }
    function lead(svg, x, y, w, a, b, short) { if ((a.length + b.length) * 6.4 > w - 24) b = b.replace(/ · SD.*/, ''); if (short && (Math.min(a.length, 12) + b.length) * 6.7 > w - 24) b = short; var t = V.text(svg, x, y, '', { class: 'k-t-halo' }); V.el('tspan', { 'font-weight': 700, text: S.cut(a, (w - b.length * 6.3 - 24) * .94) }, t); V.el('tspan', { text: b, dx: 8 }, t); }
    function paintStrips(svg, w) {
      var fr = V.frame(svg, { m: { t: 4, r: 12, b: 42, l: 12 } }), all = [], cis = r.groups.map(function (g) { return g.sd > 0 ? meanCI(g) : [g.mean, g.mean]; });
      r.groups.forEach(function (g, i) { all = all.concat(g.raw || [g.mean - 2 * g.sd, g.mean + 2 * g.sd], cis[i][1] - cis[i][0] < 12 * g.sd ? cis[i] : []); });
      if (single) all.push(r.null0);
      var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), pad = (hi - lo) * .06 || 1, x = V.linear([lo - pad, hi + pad], [fr.x0, fr.x1]), step = fr.h / rows, ref = single ? r.null0 : d.test === 'anova' ? r.grand : null;
      V.axes(svg, { x: x, y: null, frame: fr, xTicks: w < 380 ? 5 : 7, xLabel: (r.diff ? 'Difference, after − before' : 'Value') + (d.unit ? ', ' + d.unit : '') });
      if (ref != null) V.range(rows).forEach(function (i) { V.el('line', { x1: x(ref), x2: x(ref), y1: fr.y1 + step * i + (single ? 44 : 19), y2: fr.y1 + step * (i + 1), stroke: V.css('viz-ink'), 'stroke-dasharray': '5 4', 'stroke-width': 1.3 }, svg); });
      var g0 = V.clip(svg, { x: 0, y: 0, width: w, height: fr.y0 });
      r.groups.forEach(function (g, i) {
        var top = fr.y1 + step * i, y = single ? fr.y1 + fr.h * .68 : top + step - 14, used = {};
        lead(svg, fr.x0, top + 14, w, single ? names[0] || (r.diff ? 'Pairs' : 'Sample') : name(i, 'Group'), 'n = ' + S.num(g.n) + ' · mean ' + S.num(g.mean) + ' · SD ' + S.num(g.sd, 3), 'n = ' + V.compact(g.n) + ' · mean ' + V.compact(g.mean, 4));
        if (g.raw) g.raw.forEach(function (v) { var X = x(v), k = Math.round(X / 7), n = used[k] = (used[k] || 0) + 1; V.el('circle', { cx: X, cy: y - 13 - (Math.min(n, single ? 12 : 3) - 1) * 6, r: 4, fill: V.css('c1'), 'fill-opacity': .62, stroke: V.css('viz-bg'), 'stroke-width': .8 }, g0); });
        else V.el('rect', { x: x(g.mean - g.sd), y: y - 18, width: x(g.mean + g.sd) - x(g.mean - g.sd), height: 9, rx: 3, fill: V.css('c1'), 'fill-opacity': .25 }, g0);
        whisker(g0, x, y, cis[i], g.mean);
      });
      if (single) V.text(svg, x(ref), fr.y1 + 38, 'H₀: ' + S.num(ref) + unit, { class: 'k-t-muted k-t-halo', 'text-anchor': x(ref) > w - 60 ? 'end' : x(ref) < 60 ? 'start' : 'middle' });
    }
    function paintShares(svg, w) {
      var fr = V.frame(svg, { m: { t: 4, r: 14, b: 42, l: 12 } }), x = V.linear([0, 1], [fr.x0, fr.x1]), step = fr.h / 2;
      V.axes(svg, { x: x, y: null, frame: fr, fmtX: function (v) { return Math.round(v * 100) + '%'; }, xLabel: 'Share, with ' + S.pct(r.conf) + ' Wilson interval' });
      r.props.forEach(function (p, i) {
        var y = fr.y1 + step * i + 24;
        lead(svg, fr.x0, y - 8, w, name(i, 'Group'), S.num(r.k[i]) + ' / ' + S.num(r.n[i]) + ' = ' + S.pct(p));
        V.el('rect', { x: fr.x0, y: y, width: fr.w, height: 26, rx: 4, fill: V.css('viz-grid'), 'fill-opacity': .5 }, svg);
        if (p) V.el('rect', { x: fr.x0, y: y, width: x(p) - fr.x0, height: 26, rx: 4, fill: V.css('c1'), 'fill-opacity': .75 }, svg);
        V.el('line', { x1: x(r.pool), x2: x(r.pool), y1: y - 4, y2: y + 50, stroke: V.css('viz-ink'), 'stroke-dasharray': '5 4', 'stroke-width': 1.3 }, svg);
        whisker(svg, x, y + 40, C.wilson(r.k[i], r.n[i], r.conf), p);
      });
    }
    function key(svg, x, y, list) { list.forEach(function (q) { if (q[2]) V.el('line', { x1: x, x2: x + 14, y1: y - 4, y2: y - 4, stroke: V.css(q[1]), 'stroke-width': 3, 'stroke-linecap': 'round' }, svg); else V.el('rect', { x: x + 2, y: y - 9, width: 10, height: 10, rx: 3, fill: V.css(q[1]) }, svg); V.text(svg, x + 20, y, q[0], {}); x += 34 + q[0].length * 6.6; }); }
    function paintCells(svg, w, h) {
      var R = r.observed.length, K = r.observed[0].length, lw = Math.min(110, w * .3, Math.max.apply(null, r.observed.map(function (_, i) { return name(i, 'Row').length * 7.2 + 10; }))), cw = Kit.px((w - lw - 2) / K), x0 = S.left(svg, lw), y0 = 26, ch = Math.floor(Math.min(84, (h - y0 - 34) / R)), word = ('expected ' + S.num(Math.max.apply(null, [].concat.apply([], r.expected)), 1)).length * 6.3 < cw - 6 ? 'expected ' : '';
      r.observed[0].forEach(function (_, j) { V.text(svg, x0 + cw * (j + .5), 17, S.cut(cols[j] != null ? cols[j] : 'Column ' + (j + 1), (cw - 6) * .94), { 'text-anchor': 'middle', class: 'k-t-strong' }); });
      r.observed.forEach(function (row, i) {
        V.text(svg, 0, y0 + ch * (i + .5) + 4, S.cut(name(i, 'Row'), (lw - 8) * .9), { class: 'k-t-strong' });
        row.forEach(function (o, j) {
          var z = r.residuals[i][j], x = x0 + cw * j, y = y0 + ch * i, two = ch >= 40;
          V.el('rect', { x: x, y: y, width: cw - 3, height: ch - 3, rx: 6, fill: V.tint(z >= 0 ? 'c1' : 'c2', Math.min(58, 5 + Math.abs(z) * 6.5)) }, svg);
          V.text(svg, x + cw / 2, y + ch / 2 + (two ? -3 : 3), S.fit(o, (cw - 8) * .8), { 'text-anchor': 'middle', class: 'k-t-strong', style: two ? 'font-size: calc(14px * var(--k-fk, 1))' : null });
          if (two) V.text(svg, x + cw / 2, y + ch / 2 + 13, word + (word ? S.num(r.expected[i][j], 1) : S.fit(r.expected[i][j], cw - 6, 1)), { 'text-anchor': 'middle' });
        });
      });
      key(svg, x0 + 190 > w ? 0 : x0, y0 + ch * R + 22, [['above expected', 'c1'], ['below', 'c2']]);
    }
    function paintFit(svg, w, h) {
      var O = r.observed[0], E = r.expected[0], K = O.length, fr = V.frame(svg, { m: { t: 26, r: 6, b: 24, l: 44 } }), y = V.linear([0, Math.max(Math.max.apply(null, O), Math.max.apply(null, E)) * 1.08], [fr.y0, fr.y1]), step = Kit.px(fr.w / K), bw = Kit.px(Math.min(46, step * .62)), x0 = S.left(svg, fr.x0), each = Math.ceil(40 / step);
      V.axes(svg, { x: null, y: y, frame: fr }); V.el('line', { x1: fr.x0, x2: fr.x1, y1: fr.y0, y2: fr.y0, stroke: V.css('viz-axis') }, svg);
      O.forEach(function (o, i) {
        var X = x0 + step * i + Kit.px((step - bw) / 2);
        V.el('rect', { x: X, y: y(o), width: bw, height: fr.y0 - y(o), rx: 2, fill: V.css('c1'), 'fill-opacity': .75 }, svg);
        V.el('line', { x1: X - 4, x2: X + bw + 4, y1: y(E[i]), y2: y(E[i]), stroke: V.css('c2'), 'stroke-width': 3, 'stroke-linecap': 'round' }, svg);
        if (i % each === 0) V.text(svg, X + bw / 2, h - 7, S.cut(cols[i] != null ? cols[i] : names[i] != null ? names[i] : i + 1, step * each - 2), { 'text-anchor': 'middle' });
      });
      key(svg, fr.x0, 13, [['observed', 'c1'], ['expected', 'c2', true]]);
    }

    /* ---------- Phân phối của thống kê khi H₀ đúng ---------- */
    function paintNull(svg, w) {
      var D = r.dist, v = r.value, fr = V.frame(svg, { m: { t: 40, r: 12, b: 42, l: 12 } }), lo, hi, a = Math.abs(v);
      if (located) { hi = Math.max(3.6, a * 1.12, Math.min(9, r.crit * 1.25)); lo = -hi; } else { lo = 0; hi = Math.max(Math.min(D.inv(.999, .001), 8 * r.crit), v * 1.12); }
      var x = V.linear([lo, hi], [fr.x0, fr.x1]), top = located ? D.f(0) : Math.min(Math.max.apply(null, V.fn(D.f, [hi / 400, hi], 200).map(function (p) { return p[1]; })), 3 * D.f(D.inv(.4))), y = V.linear([0, top * 1.04], [fr.y0, fr.y1]);
      V.axes(svg, { x: x, y: null, frame: fr, xTicks: w < 380 ? 5 : 8, xLabel: r.stat + ' when H₀ is true' });
      function pts(p, q) { return q > p ? V.fn(function (u) { return Math.min(D.f(u), top * 1.03); }, [Math.max(p, lo || hi / 1e4), q], 160) : []; }
      function fill(p, q) { var k = pts(p, q); if (k.length) V.el('path', { d: S.area(k, x, y, fr.y0), fill: V.css('c2'), 'fill-opacity': .55 }, svg); }
      if (!located || r.tail === 'greater') fill(v, hi); else if (r.tail === 'less') fill(lo, v); else { fill(a, hi); fill(lo, -a); }
      V.line(svg, pts(lo, hi), { x: x, y: y, color: 'c1', width: 2.2 });
      (r.tail === 'two' ? [-r.crit, r.crit] : [r.tail === 'less' ? -r.crit : r.crit]).forEach(function (c, i, all) {
        if (c <= lo || c >= hi) return;
        V.el('line', { x1: x(c), x2: x(c), y1: fr.y0, y2: fr.y1 - 14, stroke: V.css('viz-ink'), 'stroke-dasharray': '4 4' }, svg);
        if (i === all.length - 1) V.text(svg, x(c) + (x(c) > w - 96 ? -5 : 5), fr.y1 - 6, 'critical ' + S.num(c, 3), { class: 'k-t-muted k-t-halo', 'text-anchor': x(c) > w - 96 ? 'end' : 'start' });
      });
      if (r.tail === 'two') S.guide(svg, x(-v), fr.y0 - 26, x(-v), fr.y0);
      var g = V.el('g', null, svg);
      V.vector(g, x(v), fr.y0 - 58, x(v), fr.y0 - 3, { color: 'c2', width: 2.4 });
      V.text(g, x(v), fr.y0 - 64, r.stat + ' = ' + S.num(v, 3), { 'text-anchor': x(v) > w - 50 ? 'end' : x(v) < 50 ? 'start' : 'middle', class: 'k-t-strong k-t-halo' });
      if (fresh) S.move(g, [{ transform: 'translateX(' + (x(located ? 0 : lo) - x(v)) + 'px)' }, { transform: 'none' }], { duration: 480 });   // thống kê đi từ chỗ H₀ mong đợi tới chỗ đã thấy
    }

    /* ---------- Q–Q ---------- */
    function paintQQ(svg) {
      var pts = []; r.groups.forEach(function (g) { g.raw.forEach(function (v) { pts.push(v - g.mean); }); });
      pts.sort(function (a, b) { return a - b; });
      var q = C.scores(pts.length), s = Math.sqrt(C.sum(pts.map(function (v) { return v * v; })) / (pts.length - r.groups.length)), fr = V.frame(svg, { m: { t: 24, r: 12, b: 42, l: 50 } }), Q = q[q.length - 1] * 1.1 || 1, m = Math.max(Q * s, -pts[0], pts[pts.length - 1]) * 1.06, x = V.linear([-Q, Q], [fr.x0, fr.x1]), y = V.linear([-m, m], [fr.y0, fr.y1]);
      V.axes(svg, { x: x, y: y, frame: fr, xLabel: 'Normal score', xTicks: 6 });
      V.text(svg, 0, 13, (r.groups.length > 1 ? 'Value − group mean' : 'Value − mean') + (d.unit ? ', ' + d.unit : ''), { class: 'k-t-muted' });
      V.el('line', { x1: x(-Q), y1: y(-Q * s), x2: x(Q), y2: y(Q * s), stroke: V.css('viz-ink'), 'stroke-dasharray': '5 4', 'stroke-width': 1.4 }, svg);
      pts.forEach(function (v, i) { V.el('circle', { cx: x(q[i]), cy: y(v), r: pts.length > 200 ? 2.6 : 4.2, fill: V.css('c1'), 'fill-opacity': .75, stroke: V.css('viz-bg'), 'stroke-width': .8 }, svg); });
    }

    /* ---------- Chữ ---------- */
    var H0 = { one: 'trung bình thật bằng ' + S.num(d.mu || 0) + unit, paired: 'chênh lệch trung bình bằng ' + S.num(d.mu || 0) + unit, welch: d.mu ? 'hai trung bình lệch nhau đúng ' + S.num(d.mu) + unit : 'hai trung bình bằng nhau', proportions: 'hai tỉ lệ bằng nhau', chi2: r.fit ? 'dữ liệu theo đúng tỉ lệ kỳ vọng' : 'hàng và cột độc lập', anova: 'mọi nhóm cùng một trung bình' }[d.test];
    function share(p) { return p < 1e-4 ? 'chưa tới 0.01%' : p > .995 ? 'gần 100%' : 'khoảng ' + S.pct(p, p < .01 ? 2 : p < .1 ? 1 : 0); }
    function upd() {
      r = C.test(d);
      var df = r.df.map(function (v) { return S.num(v, 2); }).join(', '), F = [], per = d.test === 'proportions';
      var pd = per ? Math.max(1, S.dec(r.se * 100) - 1) : 0;
      function share2(v) { return V.fmt(v * 100, pd) + '%'; }
      function e(v) { return per ? share2(v) : S.num(v); }
      line.say([Kit.h('i', null, r.stat), (df ? '(' + df + ')' : '') + ' = ' + S.num(r.value, Math.abs(r.value) < 10 ? 3 : 2) + ', ', Kit.h('b', null, 'p ' + S.eq(r.p))]);
      F.push(['Test', r.pooled ? 'Pooled t' : r.fit ? 'Goodness of fit' : NAME[d.test]]);
      if (located) { F.push([{ one: 'Mean', paired: 'Mean difference', welch: 'Mean 1 − mean 2', proportions: 'Share 1 − share 2' }[d.test], e(r.est) + (per ? '' : unit)]); F.push([S.pct(r.conf) + ' CI' + (r.tail === 'two' ? '' : ', one-sided'), '[' + r.ci.map(per ? share2 : S.near(r.se)).join(', ') + ']']); }
      else if (numeric) { F.push(['MS between groups', S.num(r.msb)]); F.push(['MS within groups', S.num(r.msw)]); }
      else F.push(['Total count', S.num(r.n)]);
      F.push([r.effect[0], S.num(r.effect[1], 3)]);
      if (r.fisher != null) F.push(['Fisher exact p', S.p(r.fisher)]);
      F.push(['Critical value', (r.tail === 'two' ? '±' : r.tail === 'less' ? '−' : '') + S.num(r.crit, 3)]);
      facts.fill(F); board.paint();
      var t = sentence(r.p <= r.alpha * (1 + 1e-12));
      read.replaceChildren(t[0], Kit.h('b', null, t[1]), t[2]);
      board.svg().setAttribute('aria-label', NAME[d.test] + ': ' + r.stat + ' = ' + S.num(r.value, 3) + ', p ' + S.eq(r.p));
    }
    function sentence(rej) {
      var small = r.expected ? [].concat.apply([], r.expected).filter(function (v) { return v < 5; }).length : 0;
      return ['Nếu H₀ đúng (' + H0 + '), ' + share(r.p) + ' số lần lặp lại sẽ cho ' + r.stat + ' ' + ({ two: 'cách 0 xa ít nhất như thế này', less: 'nhỏ bằng hoặc hơn thế này' }[r.tail] || 'lớn ít nhất như thế này') + '. ',
        rej ? 'p\u00a0≤\u00a0α: bác bỏ H₀' : 'p\u00a0>\u00a0α: chưa đủ bằng chứng để bác bỏ H₀',
        (rej ? ' ở mức α\u00a0=\u00a0' + S.num(r.alpha, 3) + '.' : ', nhưng cũng không chứng tỏ H₀ đúng.') + (small ? ' Có ' + small + ' ô kỳ vọng dưới 5: p này chỉ gần đúng' + (r.fisher != null ? ', nên xem p của Fisher.' : '.') : '')];
    }
    upd();
    V.hold(read, [sentence(true).join(''), sentence(false).join('') + ' 0000']);
  });
});
