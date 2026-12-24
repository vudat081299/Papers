/* fields/statistics/js/resample.js — Resampling: xáo nhãn hai nhóm (permutation test) hoặc rút lại có hoàn lại từ mẫu (bootstrap). figure.k-viz.k-stat-resample.
   JSON: { "mode": "permutation", "groups": [[số…], [số…]], "names"?: [A, B], "tail"?: "two" | "greater" | "less" }   thống kê: nhóm 1 − nhóm 2
         { "mode": "bootstrap", "sample": [số…], "confidence"?: 0.95 }                                              khoảng phần vị
         Chung: "statistic"?: "mean" | "median", "unit"?, "seed"?: 1, "start"?: số lần làm sẵn (mặc định 1)
   p = (b + 1) / (B + 1): tính cả cách chia nhóm đã thấy, nên không bao giờ bằng 0. */
Kit.define('stat-resample', function (Kit) {
  'use strict';
  var V = Kit.viz, S = Kit.stat, C = S.calc;
  return Kit.dataFigure.module('k-stat-resample', function (f) {
    var d = f.data, mode = d.mode || (d.groups ? 'permutation' : 'bootstrap'), perm = mode === 'permutation', st = d.statistic || 'mean', tail = d.tail || 'two', conf = d.confidence == null ? .95 : d.confidence, unit = d.unit ? ' ' + d.unit : '', names = d.names || ['Group 1', 'Group 2'], G = perm ? d.groups : [d.sample];
    f.need(perm || mode === 'bootstrap', '"mode" cần là permutation hoặc bootstrap.');
    f.need(st === 'mean' || st === 'median', '"statistic" cần là mean hoặc median.');
    f.need(['two', 'greater', 'less'].indexOf(tail) >= 0, '"tail" cần là two, greater hoặc less.');
    f.need(conf >= .5 && conf <= .999, '"confidence" cần từ 0.5 tới 0.999.');
    f.need(Array.isArray(G) && G.length === (perm ? 2 : 1) && G.every(function (g) { return Array.isArray(g) && g.length > 1 && g.length <= 300 && g.every(S.isNum); }), perm ? '"groups" cần hai danh sách, mỗi danh sách từ 2 tới 300 số.' : '"sample" cần từ 2 tới 300 số.');
    var all = [].concat.apply([], G), n1 = G[0].length, N = all.length, lo = Math.min.apply(null, all), hi = Math.max.apply(null, all);
    f.need(hi > lo, 'Mọi số bằng nhau: xáo hay rút lại đều ra như cũ.');
    function est(a) { return st === 'mean' ? C.sum(a) / a.length : C.median(a); }
    function stat(o) { return perm ? est(o.slice(0, n1).map(val)) - est(o.slice(n1).map(val)) : est(o.map(val)); }
    function val(i) { return all[i]; }
    function welch() { try { return S.p(C.test({ test: 'welch', groups: G, tail: tail }).p); } catch (e) { if (!e.bad) throw e; return '—'; } }   // hai nhóm đều không dao động: không có t
    var ident = V.range(N), rng, order, stats, obs, half, seen, fresh = false;
    function next(r) {
      if (!perm) return ident.map(function () { return Math.floor(r() * N); });
      var a = ident.slice(); for (var i = N - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a;
    }
    function reset() {
      rng = V.rng((d.seed || 1) * 7919); order = ident; stats = []; obs = stat(ident);
      var probe = V.rng(77), t = V.range(300).map(function () { return Math.abs(stat(next(probe)) - (perm ? 0 : obs)); }).sort(function (a, b) { return a - b; });
      half = Math.max(t[296] * 1.25, perm ? Math.abs(obs) * 1.14 : 0) || (hi - lo) / 10;
    }
    function take(k) { for (var i = 0; i < k && stats.length < 100000; i++) { order = next(rng); stats.push(stat(order)); } }
    reset(); take(d.start == null ? 1 : Math.max(0, Math.min(20000, d.start | 0)));

    var line = S.line(f.stage), box = S.split(f.stage, 262), facts = S.facts(box.side), one = perm ? '+1 shuffle' : '+1 resample';
    var sel = [S.select({ label: perm ? 'Compare' : 'Statistic', value: st, options: perm ? [['mean', 'Means'], ['median', 'Medians']] : [['mean', 'Mean'], ['median', 'Median']], on: function (v) { st = v; reset(); take(1000); upd(); } })];
    if (perm) sel.push(S.select({ label: 'Alternative H₁', value: tail, options: [['two', 'Two-sided'], ['greater', 'Greater'], ['less', 'Less']], on: function (v) { tail = v; upd(); } }));
    else sel.push(S.slider({ label: 'Confidence level', min: 50, max: 99.9, step: .1, value: conf * 100, fmt: function (v) { return S.num(v) + '%'; }, on: function (v) { conf = v / 100; upd(); } }));
    var acts = Kit.h('div', { class: 'k-control' }, [Kit.h('span', { class: 'k-control__label' }, perm ? 'Shuffle the labels' : 'Draw again'), S.btns([{ label: one, on: function () { take(1); fresh = true; upd(); } }, { label: '+100', on: function () { take(100); upd(); } }, { label: '+1,000', on: function () { take(1000); upd(); } }])]);
    V.ui(f.fig, { head: S.btns([{ label: 'Reset', ghost: true, act: 'reset', on: function () { reset(); upd(); } }]), ui: [V.ui.controls([acts].concat(sel.map(function (s) { return s.el; })))] });

    /* Chấm: mỗi quan sát giữ một chấm, xáo thì trượt sang hàng kia. Lớp hình dưới vẽ lại mỗi lần */
    var dots = [], back;
    var board = S.board(f, box.pic, { h: function (w) { return w < 420 ? 378 : 398; }, label: perm ? 'Permutation test' : 'Bootstrap', keep: true, paint: function (svg, w, h) {
      if (!back) { back = V.el('g', null, svg); dots = ident.map(function () { return V.el('circle', { r: 4.4, class: 'k-stat-dot', style: '--c: ' + V.css('c1') }, svg); }); }
      V.clear(back);
      var x0 = 12, x1 = w - 12, X = V.linear([lo, hi], [x0 + 8, x1 - 8]), rowY = [58, 132], cur = stats.length ? order : ident, i;
      var titles = perm ? names.map(function (nm, q) { var info = 'n = ' + G[q].length + ', ' + st + ' ' + S.fit(est((q ? cur.slice(n1) : cur.slice(0, n1)).map(val)), w * .55 - 90); return [S.cut(nm, (w - 32 - info.length * 6.5) * .92), info]; }) : [['Sample', 'n = ' + N + ', ' + st + ' ' + S.num(obs)], ['Latest resample', st + ' ' + S.num(stat(cur))]];
      titles.forEach(function (t, q) {
        V.el('line', { x1: x0, x2: x1, y1: rowY[q] + 9, y2: rowY[q] + 9, stroke: V.css('viz-axis') }, back);
        var T = V.text(back, x0, rowY[q] - 44, ''); V.el('tspan', { 'font-weight': 700, text: t[0] }, T); V.el('tspan', { text: t[1], dx: 8 }, T);
      });
      V.text(back, x0, rowY[1] + 24, S.num(lo) + unit, {}); V.text(back, x1, rowY[1] + 24, S.num(hi) + unit, { 'text-anchor': 'end' });
      function place(list, q, make) {
        var used = {}; list.slice().sort(function (a, b) { return all[a] - all[b]; }).forEach(function (id) { var px = X(all[id]), kk = Math.round(px / 7), c = used[kk] = (used[kk] || 0) + 1; make(id, px, rowY[q] - (Math.min(c, 6) - 1) * 6.5); });
      }
      function put(id, px, py) { dots[id].style.transform = 'translate(' + px + 'px, ' + py + 'px)'; }
      if (perm) {
        place(cur.slice(0, n1), 0, put); place(cur.slice(n1), 1, put);
        ident.forEach(function (id) { dots[id].style.setProperty('--c', V.css(id < n1 ? 'c1' : 'c3')); });
      } else {
        place(ident, 0, put);
        if (stats.length) place(cur, 1, function (id, px, py) { var c = V.el('circle', { cx: px, cy: py, r: 4.4, fill: V.css('c1'), 'fill-opacity': .55, stroke: V.css('viz-bg'), 'stroke-width': .8 }, back); if (fresh) S.move(c, [{ transform: 'translateY(' + (rowY[0] - rowY[1]) + 'px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 460 }); });
      }

      /* Phân phối của thống kê qua các lần làm lại */
      var mid = perm ? 0 : obs, x = V.linear([mid - half, mid + half], [x0, x1]), y0 = h - 34, yT = rowY[1] + 60, px = (x1 - x0) / Math.min(48, Math.round(w / 9)), step = 2 * half * px / (x1 - x0), a = Math.abs(obs);
      if (perm && a > step) step = a / Math.round(a / step);   // mép ô rơi đúng vào thống kê đã thấy
      var nb = Math.ceil(half / step), cnt = {}, most = 1, lim = perm ? null : ci();
      stats.forEach(function (v) { var u = v - mid, i = Math.floor(Math.abs(u) / step + 1e-7), j = u < 0 ? -1 - i : i; cnt[j] = (cnt[j] || 0) + 1; most = Math.max(most, cnt[j]); });
      var axes = V.axes(back, { x: x, y: null, frame: { x0: x0, x1: x1, y0: y0, y1: yT, w: x1 - x0, h: y0 - yT }, xTicks: w < 380 ? 5 : 7 });
      Kit.$$('text', axes).forEach(function (t) { t.setAttribute('y', y0 + 26); });   // chừa hàng cho tam giác chỉ lần làm lại mới nhất, giữa trục và số
      var sy = (y0 - yT) / Math.max(most, 6);
      for (i = -nb; i < nb; i++) if (cnt[i]) {
        var L = Math.max(x0, S.snap(x(mid + i * step))), R = Math.min(x1, S.snap(x(mid + (i + 1) * step))), e = step * 1e-6, out = perm ? tail === 'two' ? (i >= 0 ? i * step : -(i + 1) * step) >= a - e : tail === 'greater' ? i * step >= obs - e : (i + 1) * step <= obs + e : mid + (i + .5) * step < lim[0] || mid + (i + .5) * step > lim[1];
        if (R > L) V.el('rect', { x: L, y: y0 - cnt[i] * sy, width: Math.max(.5, R - L - (R - L > 6 ? 2 : 1)), height: cnt[i] * sy, rx: 1, fill: V.css(perm ? out ? 'c2' : 'viz-3' : out ? 'viz-2' : 'c1') }, back);
      }
      (perm ? tail === 'two' ? [obs, -obs] : [obs] : lim).forEach(function (v, q) { if (v == null || isNaN(v)) return; V.el('line', { x1: x(v), x2: x(v), y1: y0, y2: yT - 10, stroke: V.css('c2'), 'stroke-width': 2, 'stroke-dasharray': perm && !q ? null : '5 4' }, back); });
      if (perm) V.text(back, x(obs) + (obs > 0 ? -6 : 6), yT - 2, 'observed ' + S.num(obs), { class: 'k-t-strong k-t-halo', 'text-anchor': obs > 0 ? 'end' : 'start' });
      if (stats.length) { var lx = x(stats[stats.length - 1]); if (lx > x0 && lx < x1) { V.el('path', { d: 'M' + lx + ',' + (y0 + 3) + 'l4.5,7h-9Z', fill: V.css('viz-ink') }, back); } }
      fresh = false;
    } });
    function ci() { if (stats.length < 20) return [NaN, NaN]; var s = seen && seen.n === stats.length && seen.st === st ? seen.s : stats.slice().sort(function (a, b) { return a - b; }); seen = { n: stats.length, st: st, s: s }; return [C.quantile(s, (1 - conf) / 2), C.quantile(s, 1 - (1 - conf) / 2)]; }
    function upd() {
      board.paint();
      var B = stats.length, F = [];
      if (perm) {
        var e = Math.abs(obs) * 1e-9 + 1e-12, b = stats.filter(function (v) { return tail === 'two' ? Math.abs(v) >= Math.abs(obs) - e : tail === 'greater' ? v >= obs - e : v <= obs + e; }).length, p = (b + 1) / (B + 1);
        line.say(B ? [S.num(b) + ' of ' + S.num(B) + ' as extreme, ', Kit.h('b', null, ('p ' + S.eq(p)).replace(/ /g, '\u00a0'))] : 'The groups as observed');
        F = [['Observed difference', S.num(obs) + unit], ['Shuffles B', S.num(B)], ['As extreme b', S.num(b)], ['p = (b + 1) / (B + 1)', B ? S.p(p) : '—'], ['Welch t test p', welch()]];
      } else {
        var c = ci(), s = B > 1 ? C.summary(stats).sd : NaN, ok = !isNaN(c[0]);
        line.say(ok ? [S.pct(conf) + ' interval ', Kit.h('b', null, S.num(c[0]) + ' to ' + S.num(c[1]) + unit)] : 'Draw at least 20 resamples');
        F = [['Sample ' + st, S.num(obs) + unit], ['Resamples', S.num(B)], ['Bootstrap SE', S.num(s)]];
        var t = st === 'mean' ? C.test({ test: 'one', sample: G[0], confidence: conf }).ci : null; F.push(['t interval', t ? S.num(t[0]) + ' to ' + S.num(t[1]) : 'for means only']);
      }
      facts.fill(F);
      board.svg().setAttribute('aria-label', line.el.textContent);
    }
    upd();
  });
});
