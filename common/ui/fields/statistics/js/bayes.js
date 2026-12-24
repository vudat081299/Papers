/* fields/statistics/js/bayes.js — Bayesian updating: prior × likelihood → posterior, khoảng khả tín; Beta–Binomial cho tỉ lệ, Normal cho trung bình (σ đã biết). figure.k-viz.k-stat-bayes.
   JSON: { "model"?: "beta", "prior"?: {"a": 1, "b": 1}, "successes": 7, "trials": 10 }
         { "model": "normal", "prior": {"mean": 100, "sd": 15}, "data": {"mean": 110, "sd": 12, "n": 4} }
         Chung: "credible"?: 0.95, "compare"?: giá trị cần hỏi P(θ < …), "domain"?: [lo, hi], "xLabel"?, "unit"?, "maxPrior"?: 50 */
Kit.define('stat-bayes', function (Kit) {
  'use strict';
  var V = Kit.viz, S = Kit.stat, C = S.calc;
  return Kit.dataFigure.module('k-stat-bayes', function (f) {
    var d = f.data, model = d.model || 'beta', beta = model === 'beta', P = Object.assign(beta ? { a: 1, b: 1 } : {}, d.prior), D = d.data || {}, cred = d.credible == null ? .95 : d.credible, cmp = d.compare, unit = d.unit ? ' ' + d.unit : '', k = d.successes || 0, n = beta ? d.trials || 0 : D.n;
    f.need(beta || model === 'normal', '"model" cần là beta hoặc normal.');
    f.need(cred > 0 && cred < 1, '"credible" cần số giữa 0 và 1, ví dụ 0.95.'); f.need(cmp == null || S.isNum(cmp), '"compare" cần là số.');
    f.need(!d.domain || Array.isArray(d.domain) && d.domain[1] > d.domain[0], '"domain" cần hai số tăng dần.');
    C.known(d.prior, beta ? ['a', 'b'] : ['mean', 'sd'], '"prior"'); if (!beta) C.known(d.data, ['mean', 'sd', 'n'], '"data"');
    if (beta) { f.need(P.a > 0 && P.b > 0, '"prior" cần "a" và "b" dương.'); f.need([k, n].every(function (v) { return S.isNum(v) && v === Math.round(v) && v >= 0; }) && k <= n, '"successes", "trials" cần số nguyên không âm, successes không lớn hơn trials.'); }
    else { f.need(S.isNum(P.mean) && P.sd > 0, '"prior" cần "mean" và "sd" dương.'); f.need(S.isNum(D.mean) && D.sd > 0 && n === Math.round(n) && n >= 1, '"data" cần "mean", "sd" dương và "n" nguyên dương.'); }
    var start = { a: P.a, b: P.b, mean: P.mean, sd: P.sd, k: k, n: n };
    var line = S.line(f.stage), box = S.split(f.stage, 268), leg = V.legend(null, []), facts = S.facts(box.side), ctl, s1, s2, s3, acts = null;
    function moved(fn) { return function (v) { fn(v); busy++; shown = now(); upd(); }; }
    if (beta) {
      var top = Math.max(d.maxPrior || 50, P.a, P.b);
      s1 = S.slider({ label: 'Prior a', min: .5, max: top, step: .5, value: P.a, on: moved(function (v) { P.a = v; }) }); s2 = S.slider({ label: 'Prior b', min: .5, max: top, step: .5, value: P.b, on: moved(function (v) { P.b = v; }) });
      acts = Kit.h('div', { class: 'k-control' }, [Kit.h('span', { class: 'k-control__label' }, 'New data'), S.btns([{ label: '+1 success', on: function () { k++; n++; glide(); } }, { label: '+1 failure', on: function () { n++; glide(); } }])]);
      ctl = [acts, s1.el, s2.el];
    } else {
      var w0 = 4 * Math.max(P.sd, D.sd / Math.sqrt(n), Math.abs(P.mean - D.mean) / 2), st = S.step(w0, 100);
      s1 = S.slider({ label: 'Prior mean', min: +(P.mean - 60 * st).toPrecision(10), max: +(P.mean + 60 * st).toPrecision(10), step: st, value: P.mean, fmt: function (v) { return S.num(v) + unit; }, on: moved(function (v) { P.mean = v; }) });
      s2 = S.slider({ label: 'Prior SD', min: S.step(P.sd / 5, 10), max: S.step(P.sd * 4, 10) * 10, step: S.step(P.sd / 5, 10), value: P.sd, on: moved(function (v) { P.sd = v; }) });
      s3 = S.slider({ label: 'Sample size n', min: 1, max: Math.max(100, n), step: 1, value: n, on: moved(function (v) { n = v; }) }); ctl = [s1.el, s2.el, s3.el];
    }
    V.ui(f.fig, { head: S.btns((beta ? [{ label: 'Posterior → prior', on: function () { var q = C.betaPost(P.a, P.b, k, n); P = q; k = 0; n = 0; s1.range(.5, Math.max(+s1.input.max, Math.ceil(q.a)), .5, q.a); s2.range(.5, Math.max(+s2.input.max, Math.ceil(q.b)), .5, q.b); glide(); } }] : []).concat([{ label: 'Reset', ghost: true, act: 'reset', on: function () {
      P = { a: start.a, b: start.b, mean: start.mean, sd: start.sd }; k = start.k; n = start.n; s1.set(beta ? P.a : P.mean); s2.set(beta ? P.b : P.sd); if (s3) s3.set(n); glide(); } }])), ui: [V.ui.controls(ctl)] });

    function now() {
      if (beta) { var q = C.betaPost(P.a, P.b, k, n); return { pr: [P.a, P.b], li: [k + 1, n - k + 1], po: [q.a, q.b] }; }
      var z = C.normalPost(P.mean, P.sd, D.mean, D.sd, n); return { pr: [P.mean, P.sd], li: [D.mean, D.sd / Math.sqrt(n)], po: [z.mean, z.sd] };
    }
    function dist(p) { return beta ? C.dist('beta', { a: p[0], b: p[1] }) : C.dist('normal', { mean: p[0], sd: p[1] }); }
    var shown = now(), busy = 0;
    /* Đường trượt từ phân phối cũ sang mới */
    function glide() {
      var A = shown, B = now(), id = ++busy; upd(true);
      function mix(t) { var o = {}; Object.keys(B).forEach(function (q) { o[q] = B[q].map(function (v, i) { return A[q][i] + (v - A[q][i]) * t; }); }); return o; }
      V.tween(0, 1, 380, function (t) { if (id !== busy) return; shown = t < 1 ? mix(t) : B; board.paint(); });
    }
    var dom = d.domain || (beta ? [0, 1] : (function () { var a = P.mean - 3.4 * P.sd, b = P.mean + 3.4 * P.sd, e = 3.6 * D.sd / Math.sqrt(n); return [Math.min(a, D.mean - e), Math.max(b, D.mean + e)]; })());
    var board = S.board(f, box.pic, { h: function (w) { return w < 420 ? 270 : 300; }, label: 'Prior, likelihood and posterior', paint: function (svg, w) {
      var o = shown, po = dist(o.po), pr = dist(o.pr), li = dist(o.li), fr = V.frame(svg, { m: { t: 14, r: 12, b: 42, l: 12 } }), x = V.linear(dom, [fr.x0, fr.x1]), a = dom[0], b = dom[1], e = (b - a) / 600, N = Math.round(fr.w / 1.6);
      if (beta) { a = Math.max(a, e); b = Math.min(b, 1 - e); }
      function fn(q, u, v) {   // đỉnh hẹp hơn bước vẽ thì thêm điểm quanh đỉnh, khỏi vẽ hụt
        var p = V.fn(q.f, [u, v], N), s = Math.max(u, q.mean - 6 * q.sd), t = Math.min(v, q.mean + 6 * q.sd);
        return t > s && 12 * q.sd < (v - u) / 4 ? p.concat(V.fn(q.f, [s, t], 160)).sort(function (m, n) { return m[0] - n[0]; }) : p;
      }
      function peak(p) { return Math.max.apply(null, p.map(function (q) { return q[1]; })); }
      var A = fn(po, a, b), L = fn(li, a, b), R = fn(pr, a, b), top = Math.max(peak(A), peak(L), Math.min(peak(R), 3 * Math.max(peak(A), peak(L)))) * 1.06, y = V.linear([0, top], [fr.y0, fr.y1]), g = V.clip(svg, { x: fr.x0, y: fr.y1 - 6, width: fr.w, height: fr.h + 6 });
      V.axes(svg, { x: x, y: null, frame: fr, xTicks: w < 380 ? 5 : 8, xLabel: S.cut(d.xLabel || (beta ? 'Proportion θ' : 'Mean μ') + (d.unit ? ', ' + d.unit : ''), w - 20) });
      var c = ci(po), lo = Math.max(a, c[0]), hi = Math.min(b, c[1]);
      if (hi > lo) V.el('path', { d: S.area(fn(po, lo, hi), x, y, fr.y0), fill: V.css('c1'), 'fill-opacity': .24 }, g);
      V.line(g, R, { x: x, y: y, color: 'viz-ink', width: 1.7, dash: '6 6' }); if (n) V.line(g, L, { x: x, y: y, color: 'c3', width: beta && o.pr[0] === 1 && o.pr[1] === 1 ? 6 : 1.9 });   // prior phẳng: likelihood trùng posterior, vẽ rộng hơn để còn thấy
      V.line(g, A, { x: x, y: y, color: 'c1', width: 2.8 });
      if (cmp != null && cmp > dom[0] && cmp < dom[1]) { V.el('line', { x1: x(cmp), x2: x(cmp), y1: fr.y0, y2: fr.y1 - 6, stroke: V.css('c2'), 'stroke-width': 1.8, 'stroke-dasharray': '5 4' }, svg); V.text(svg, x(cmp) + (x(cmp) > w - 60 ? -5 : 5), fr.y1 + 4, S.num(cmp), { class: 'k-t-strong k-t-halo', 'text-anchor': x(cmp) > w - 60 ? 'end' : 'start' }); }
    } });
    box.pic.appendChild(leg.el);
    leg.update([{ label: 'Prior', kind: 'dash', color: 'viz-ink' }, { label: 'Likelihood, scaled', kind: 'line', color: 'c3' }, { label: 'Posterior', kind: 'line', color: 'c1' }]);
    function ci(q) { var h = (1 - cred) / 2; return [q.inv(h, 1 - h), q.inv(1 - h, h)]; }
    function upd(quiet) {
      var o = now(), po = dist(o.po), pr = dist(o.pr), c = ci(po), F = [];
      if (!quiet) board.paint();
      var dec = beta ? Math.max(3, S.dec(po.sd) - 1) : S.dec(po.sd);
      function s(v) { return S.num(v, dec); }
      function end(v) { return V.fmt(v, dec); }
      line.say(['Posterior mean ', Kit.h('b', null, s(po.mean) + unit)]);
      F.push(['Prior mean', s(pr.mean) + unit]); F.push(['Data', beta ? S.num(k) + ' / ' + S.num(n) + (n ? ' = ' + s(k / n) : '') : s(D.mean) + unit + ', n = ' + S.num(n)]);
      F.push(['Posterior', beta ? 'Beta(' + S.num(o.po[0]) + ', ' + S.num(o.po[1]) + ')' : 'SD ' + s(po.sd)]);
      F.push([S.pct(cred) + ' credible', end(c[0]) + ' to ' + end(c[1])]);
      var wt = beta ? n / (n + P.a + P.b) : C.normalPost(P.mean, P.sd, D.mean, D.sd, n).weight; F.push(['Weight of the data', S.pct(wt)]);
      if (cmp != null) { var t = po.tails(cmp)[0]; F.push(['P(' + (beta ? 'θ' : 'μ') + ' < ' + S.num(cmp) + ' | data)', t > .9999 ? '> 0.9999' : S.p(t)]); }
      facts.fill(F);
      board.svg().setAttribute('aria-label', 'Posterior mean ' + s(po.mean) + ', ' + S.pct(cred) + ' credible interval ' + s(c[0]) + ' to ' + s(c[1]));
    }
    shown = now(); upd();
  });
});
