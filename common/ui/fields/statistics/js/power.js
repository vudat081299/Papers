/* fields/statistics/js/power.js — Power and errors: hai đường H₀, H₁ của trung bình mẫu; α, β, power, cỡ mẫu cần có. figure.k-viz.k-stat-power.
   JSON: { "mu0"?: 0, "mu1": 5, "sd": 10, "n"?: 16, "alpha"?: 0.05, "tail"?: "two" | "greater" | "less", "groups"?: 1 | 2, "target"?: 0.8, "unit"?: "mmHg", "maxN"?: 100 }
   Kiểm định z (σ coi như đã biết). groups 2: hiệu của hai nhóm, mỗi nhóm n người, SE = σ √(2/n). */
Kit.define('stat-power', function (Kit) {
  'use strict';
  var V = Kit.viz, S = Kit.stat, C = S.calc;
  return Kit.dataFigure.module('k-stat-power', function (f) {
    var d = f.data, m0 = d.mu0 || 0, m1 = d.mu1 == null ? 5 : d.mu1, sd = d.sd == null ? 10 : d.sd, G = d.groups || 1, n = d.n == null ? 16 : d.n, al = d.alpha == null ? .05 : d.alpha, tail = d.tail || 'two', target = d.target == null ? .8 : d.target, unit = d.unit ? ' ' + d.unit : '';
    f.need(S.isNum(m0) && S.isNum(m1) && S.isNum(sd) && sd > 0, '"mu0", "mu1" cần là số, "sd" là số dương.');
    f.need(G === 1 || G === 2, '"groups" cần là 1 hoặc 2.');
    f.need(n === Math.round(n) && n >= 1 && n <= 1e5, '"n" cần là số nguyên dương.');
    f.need(d.maxN == null || S.isNum(d.maxN) && d.maxN >= 2, '"maxN" cần là số từ 2 trở lên.');
    f.need(al >= .001 && al <= .5, '"alpha" cần từ 0.001 tới 0.5.'); f.need(target > al && target < 1, '"target" cần lớn hơn alpha và nhỏ hơn 1.');
    f.need(['two', 'greater', 'less'].indexOf(tail) >= 0, '"tail" cần là two, greater hoặc less.');
    var maxN = Math.max(d.maxN || 100, n), span = Math.max(Math.abs(m1 - m0) * 1.8, sd * .2), ds = S.step(span, 60), se;
    var view = [m0, span];
    var line = S.line(f.stage), pic = Kit.h('div', { class: 'k-stat-pic' }), pic2 = Kit.h('div', { class: 'k-stat-pic' }); f.stage.appendChild(pic);
    var leg = V.legend(f.stage, []);
    f.stage.appendChild(pic2);
    var sE = S.slider({ label: 'Effect μ₁ − μ₀', min: -Math.ceil(span / ds) * ds, max: Math.ceil(span / ds) * ds, step: ds, value: m1 - m0, fmt: function (v) { return S.num(v) + unit; }, on: function (v) { m1 = m0 + v; upd(); } });
    var sN = S.slider({ label: G === 2 ? 'n per group' : 'Sample size n', min: 1, max: maxN, step: 1, value: n, on: function (v) { n = v; upd(); } });
    var sA = S.slider({ label: 'Significance level α', min: .001, max: .2, step: .001, value: al, fmt: function (v) { return S.num(v, 3); }, on: function (v) { al = v; upd(); } });
    if (al > .2) sA.range(.001, .5, .001, al);
    var out = V.ui.readouts([['crit', 'Reject H₀ when x̄'], ['d', 'Effect in SDs'], ['need', 'n for power ' + S.num(target)]]);
    if (G === 2) Kit.$('dt', out).textContent = 'Reject H₀ when difference';
    V.ui(f.fig, { head: f.choice({ label: 'Alternative', value: tail, options: [['two', 'H₁: ≠'], ['greater', 'H₁: >'], ['less', 'H₁: <']], onChange: function (k) { tail = k; upd(); } }), ui: [V.ui.controls([sE.el, sN.el, sA.el]), out] });

    function cuts() { var z = tail === 'two' ? C.z.inv(1 - al / 2, al / 2) : C.z.inv(1 - al, al); return [tail === 'greater' ? -Infinity : m0 - z * se, tail === 'less' ? Infinity : m0 + z * se]; }
    var b1 = S.board(f, pic, { h: function (w) { return w < 420 ? 230 : 260; }, label: 'Sampling distributions under H0 and H1', paint: function (svg, w) {
      se = sd * Math.sqrt(G / n);
      var fr = V.frame(svg, { m: { t: 26, r: 10, b: 28, l: 10 } }), half = Math.max(view[1] * 1.15, 3.6 * se), ends = [Math.min(m0, m1) - 3.6 * se, Math.max(m0, m1) + 3.6 * se], lo = Math.max(ends[0], m0 - half * 3), hi = Math.min(ends[1], m0 + half * 3), c = cuts();
      lo = Math.min(lo, m0 - view[1] * .9); hi = Math.max(hi, m0 + view[1] * .9);
      var x = V.linear([lo, hi], [fr.x0, fr.x1]), top = V.normal(0, 0, se), y = V.linear([0, top * 1.05], [fr.y0, fr.y1]), P = Math.max(120, Math.round(fr.w / 2));
      V.axes(svg, { x: x, y: null, frame: fr, xTicks: w < 420 ? 5 : 8 });
      function pts(m, a, b) { a = Math.max(a, lo, m - 8 * se); b = Math.min(b, hi, m + 8 * se); return b > a ? V.fn(function (u) { return V.normal(u, m, se); }, [a, b], P) : []; }
      var id = Kit.uid('k-pw'), pat = V.el('pattern', { id: id, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, V.defs(svg)); V.el('line', { x1: 1, x2: 1, y1: 0, y2: 6, stroke: V.css('c2'), 'stroke-width': 2 }, pat);
      function fill(q, a) { if (q.length) V.el('path', Object.assign({ d: S.area(q, x, y, fr.y0) }, a), svg); }
      fill(pts(m1, -Infinity, c[0]), { fill: V.css('c1'), 'fill-opacity': .3 }); fill(pts(m1, c[1], Infinity), { fill: V.css('c1'), 'fill-opacity': .3 });
      fill(pts(m1, c[0], c[1]), { fill: V.css('viz-axis'), 'fill-opacity': .34 });
      fill(pts(m0, -Infinity, c[0]), { fill: 'url(#' + id + ')' }); fill(pts(m0, c[1], Infinity), { fill: 'url(#' + id + ')' });
      V.line(svg, pts(m0, lo, hi), { x: x, y: y, color: 'viz-ink', width: 1.8 }); V.line(svg, pts(m1, lo, hi), { x: x, y: y, color: 'c1', width: 2.4 });
      c.forEach(function (v) { if (isFinite(v) && v > lo && v < hi) V.el('line', { x1: x(v), x2: x(v), y1: fr.y0, y2: fr.y1 - 4, stroke: V.css('c2'), 'stroke-width': 1.8, 'stroke-dasharray': '5 3' }, svg); });
      var near = Math.abs(x(m1) - x(m0)) < 40, right = m1 >= m0;
      V.text(svg, x(m0) + (near ? (right ? -8 : 8) : 0), 15, 'H₀', { 'text-anchor': near ? (right ? 'end' : 'start') : 'middle', class: 'k-t-strong' }); V.text(svg, x(m1) + (near ? (right ? 8 : -8) : 0), 15, 'H₁', { 'text-anchor': near ? (right ? 'start' : 'end') : 'middle', class: 'k-t-strong k-t-c', style: '--c: ' + V.css('c1') });
    } });
    var b2 = S.board(f, pic2, { h: function (w) { return w < 420 ? 170 : 180; }, label: 'Power against sample size', paint: function (svg, w) {
      var fr = V.frame(svg, { m: { t: 24, r: 14, b: 38, l: 46 } }), x = V.linear([0, maxN], [fr.x0, fr.x1]), y = V.linear([0, 1], [fr.y0, fr.y1]), dd = (m1 - m0) / sd;
      function pw(k) { return C.power(dd * Math.sqrt(k / G), al, tail); }
      V.axes(svg, { x: x, y: y, frame: fr, yTicks: [0, .2, .4, .6, .8, 1], xTicks: w < 420 ? 5 : 8, xLabel: G === 2 ? 'Size of each group n' : 'Sample size n' });
      V.text(svg, 0, 13, 'Power', { class: 'k-t-muted' });
      V.el('line', { x1: fr.x0, x2: fr.x1, y1: y(target), y2: y(target), stroke: V.css('viz-ink'), 'stroke-dasharray': '4 4' }, svg);
      V.line(svg, V.fn(pw, [Math.min(1, maxN / 200), maxN], 120), { x: x, y: y, color: 'c1', width: 2.2 });
      S.guide(svg, x(n), y(pw(n)), x(n), fr.y0);
      V.marker(svg, 'dot', x(n), y(pw(n)), { r: 5.5, color: 'c1', halo: true });
    } });
    function upd() {
      b1.paint(); b2.paint();
      var pw = C.power((m1 - m0) / se, al, tail), c = cuts(), null0 = m1 === m0, away = tail === 'greater' && m1 < m0 || tail === 'less' && m1 > m0, need = C.sampleSize((m1 - m0) / sd, al, tail, target, G);
      function u(v) { return S.num(v, Math.abs(v) >= 100 ? 1 : 3); }
      line.say(null0 ? ['No effect: H₀ is true, rejected ', Kit.h('b', null, S.pct(pw)), ' of the time'] : away ? ['Wrong side for H₁: rejected ', Kit.h('b', null, S.pct(pw)), ' of the time'] : ['Power ', Kit.h('b', null, S.pct(pw)), ' · β = ' + S.pct(1 - pw) + ' · α = ' + S.pct(al)]);
      leg.update([{ label: 'α, false alarm when H₀ is true', kind: 'hatch', color: 'c2' }, { label: 'β, missed when H₁ is true', kind: 'band', color: 'viz-axis' }, { label: 'Power, found when H₁ is true', color: V.tint('c1', 42) }]);
      function p(k, t) { V.put(Kit.$('[data-k=' + k + ']', out), t); }
      p('crit', tail === 'two' ? '< ' + u(c[0]) + ' or > ' + u(c[1]) : tail === 'greater' ? '> ' + u(c[1]) : '< ' + u(c[0])); p('d', S.sig((m1 - m0) / sd, 3)); p('need', isFinite(need) ? S.num(need) + (G === 2 ? ' per group' : '') : 'never');
      b1.svg().setAttribute('aria-label', 'Power ' + S.pct(pw) + ', beta ' + S.pct(1 - pw) + ', alpha ' + S.pct(al));
    }
    upd();
    V.hold(out, { crit: '< −12.345 or > 12.345', d: '−0.123', need: '12,345 per group' });
  });
});
