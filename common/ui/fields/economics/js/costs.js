/* fields/economics/js/costs.js — Cost curves: MC, ATC, AVC, doanh thu biên, sản lượng lãi nhất, lãi hoặc lỗ. figure.k-viz.k-econ-costs.
   JSON: { "cost": {"fixed", "linear", "quadratic", "cubic"}, "price": số } — hãng nhận giá thị trường; hoặc "demand": {"intercept", "slope"} — độc quyền.
         "unit"?: "cakes per day", "currency"?, "max"?: [Q, P], "output"?: sản lượng lúc mở trang (bỏ: sản lượng tốt nhất) }
   TC = fixed + linear·Q + quadratic·Q² + cubic·Q³. Cách tính: js/calc.js (firm). */
Kit.define('econ-costs', function (Kit) {
  'use strict';
  var V = Kit.viz, E = Kit.econ;
  var SAY = { profit: 'Produce, making a profit', 'break-even': 'Produce, breaking even', loss: 'Produce at a loss, price covers AVC', shut: 'Shut down, price is below AVC' };

  return Kit.dataFigure.module('k-econ-costs', function (f) {
    var d = f.data, cur = d.currency, c = d.cost, mono = !!d.demand;
    f.need(c && typeof c === 'object', '"cost" cần {"fixed", "linear", "quadratic", "cubic"}.');
    ['fixed', 'linear', 'quadratic', 'cubic'].forEach(function (k) { f.need(c[k] == null || E.isNum(c[k]), '"cost.' + k + '" phải là số.'); });
    f.need(mono ? E.isNum(d.demand.intercept) && d.demand.intercept > 0 && d.demand.slope < 0 : E.isNum(d.price) && d.price >= 0, 'Cần "price" (hãng nhận giá) hoặc "demand": {"intercept", "slope"} với slope âm (độc quyền).');
    f.need((c.cubic || 0) > 0 || !c.cubic && (c.quadratic || 0) > 0 || mono && !c.cubic && !c.quadratic, 'MC phải tăng khi sản lượng lớn: "cubic" dương, hoặc "quadratic" dương khi không có "cubic".');
    f.need((c.fixed || 0) >= 0 && (c.linear || 0) >= 0 && (!(c.quadratic < 0) || c.quadratic * c.quadratic <= 3 * c.cubic * (c.linear || 0)), 'Chi phí biên xuống dưới 0 ở một đoạn: tăng "linear" hoặc "cubic", hoặc bớt "quadratic" âm (cần quadratic² ≤ 3 × cubic × linear).');
    function solve() { return E.calc.firm(d); }
    var r = solve(), Qm = (d.max || [])[0], Pm = (d.max || [])[1];
    if (!Qm) Qm = mono ? -d.demand.intercept / d.demand.slope : (r.Q || r.qAtc || 10) * 1.45;
    if (!Pm) Pm = mono ? d.demand.intercept * 1.05 : Math.max(d.price, r.minAtc) * 2;
    var Pt = mono ? Pm : Math.min(Pm, r.mc(Qm)), dq = E.step(Qm, 100), dp = E.step(Pm, 100), follow = d.output == null, Q = d.output;
    function money(v) { return E.money(v, cur); }

    var box = E.split(f.stage), tab = E.table(['', 'Now', 'Best'], 'Revenue and cost at the chosen and at the best output');
    box.side.appendChild(tab);
    var sQ = E.slider({ label: 'Output', min: 0, max: Math.floor(Qm / dq) * dq, step: 'any', value: follow ? r.Q : Q, fmt: function (v) { return E.num(v, 1); }, on: function (v) { move(Math.round(v / dq) * dq); } });
    var sP = E.slider({ label: mono ? 'Demand: highest price' : 'Market price', min: 0, max: Math.max(mono ? 0 : d.price, Math.floor(Pt / dp) * dp), step: dp, value: mono ? d.demand.intercept : d.price, fmt: money, on: function (v) { if (mono) d.demand.intercept = v; else d.price = v; board.paint(); } });
    var fm = Math.max(c.fixed || 0, E.step(Pm * Qm * .1, 5)) * 2, sF = E.slider({ label: 'Fixed cost', min: 0, max: fm, step: E.step(fm, 60), value: c.fixed || 0, fmt: money, on: function (v) { c.fixed = v; board.paint(); } });
    var best = f.toggle({ label: 'Best output', on: follow, onChange: function (on) { follow = on; if (!on) Q = sQ.get(); board.paint(); } });
    var read = V.ui.readouts([['rule', 'At this output'], ['say', 'Best decision']]);
    V.ui(f.fig, { head: best, ui: [read, V.ui.controls([sQ.el, sP.el, sF.el])] });
    function move(q) { Q = Kit.clamp(q, 0, Qm); follow = false; best.set(false); board.paint(); }

    var X, from = 0;
    var board = E.board(f, box.pic, { h: function (w) { return w < 420 ? 320 : 372; }, label: 'Cost curves', paint: paint, drag: {
      start: function () { from = Q; }, move: function (k, p, p0) { move(Math.round((from + X.invert(p.x) - X.invert(p0.x)) / dq) * dq); sQ.set(Q); }, key: function (k, dx, dy) { move(Q + (dx || dy) * dq); sQ.set(Q); }
    } });
    V.hold(read, { rule: 'MR $88.88 > MC $88.88, make more', say: SAY.loss });

    function paint(svg, w, h) {
      r = solve();
      if (follow || Q == null) { Q = r.Q; sQ.set(Q); }
      var fr = V.frame(svg, { m: { t: 32, r: w < 420 ? 34 : 42, b: 40, l: 46 } }), x = X = V.linear([0, Qm], [fr.x0, fr.x1]), y = V.linear([0, Pm], [fr.y0, fr.y1]);
      V.axes(svg, { x: x, y: y, frame: fr, grid: 'both', xTicks: w < 420 ? 4 : 6, fmtX: E.ticks(Qm), fmtY: E.ticks(Pm), xLabel: E.axisName('Output', d.unit, w) });
      V.text(svg, 0, 12, 'Price, cost per unit' + (cur === '' ? '' : ' (' + String(cur || '$').trim() + ')'), { class: 'k-t-muted' });
      var g = V.clip(svg, fr), P = r.p(Q), A = r.atc(Q), eps = Qm / 400;
      if (Q > eps && isFinite(A)) {
        var win = P >= A, t = y(Math.max(P, A)), b = y(Math.min(P, A)), col = win ? 'c1' : 'c2';
        V.el('rect', { x: fr.x0, y: t, width: x(Q) - fr.x0, height: Math.max(0, b - t), fill: V.tint(col, 26) }, g);
      }
      if (mono && Q < r.comp - eps) {
        var id = Kit.uid('k-econ-h'), pat = V.el('pattern', { id: id, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, V.defs(svg));
        V.el('line', { x1: 1, y1: 0, x2: 1, y2: 6, stroke: V.css('viz-ink'), 'stroke-width': 1.6 }, pat);
        var up = V.fn(r.p, [Q, r.comp], 20), lo = V.fn(r.mc, [Q, r.comp], 20).reverse();
        V.el('path', { d: V.path(up.concat(lo), x, y) + 'Z', fill: 'url(#' + id + ')' }, g);
      }
      var labels = [], segs = [];
      function curve(fn, color, name, o) {
        o = o || {};
        var pts = V.fn(fn, [eps, Qm], 200).filter(function (p) { return p[1] < Pm * 3 && p[1] > -Pm; }), last = pts.filter(function (p) { return p[1] <= Pm && p[1] >= 0; }).pop();
        V.line(g, pts, { x: x, y: y, color: color, width: o.width || 2.25, dash: o.dash, halo: true });
        segs = segs.concat(V.segs(pts.filter(function (p) { return p[1] <= Pm * 1.02 && p[1] >= 0; }), x, y, 3));
        if (last) labels.push({ key: name, x: x(last[0]), y: y(last[1]), r: 2, text: name, color: color, prefer: last[0] > Qm * .985 ? ['e', 'ne', 'se'] : last[1] > Pm / 2 ? ['nw', 'n', 'w'] : ['ne', 'e'] });
      }
      if (c.quadratic || c.cubic) curve(r.avc, 'c5', 'AVC', { width: 1.75, dash: '6 3' });
      curve(r.atc, 'c1', 'ATC');
      if (mono) curve(r.mr, 'c3', 'MR', { width: 1.75, dash: '5 4' });
      curve(r.p, 'c3', mono ? 'D' : 'P = MR');
      curve(r.mc, 'c2', 'MC');
      function guide(a, b, c2, d2) { V.el('line', { class: 'k-econ-guide', x1: a, y1: b, x2: c2, y2: d2 }, g); }
      var q = x(Q), hot = V.el('g', { 'data-drag': 'q', tabindex: 0, role: 'slider', 'aria-label': 'Output, arrow keys change it', 'aria-valuemin': 0, 'aria-valuemax': +Qm.toFixed(2), 'aria-valuenow': +Q.toFixed(2), 'aria-valuetext': E.num(Q, 1), style: '--c: ' + V.css('ink') }, svg), line = 'M' + q + ',' + fr.y0 + 'V' + fr.y1;
      V.el('path', { class: 'k-econ-glow', d: line }, hot);
      V.el('line', { x1: q, x2: q, y1: fr.y0, y2: fr.y1, class: 'k-cursor__line' }, hot);
      V.el('path', { class: 'k-econ-hit', d: line }, hot);
      if (Q > eps) {
        if (P <= Pm) guide(fr.x0, y(P), q, y(P)); if (A <= Pm) guide(fr.x0, y(A), q, y(A));
        if (A <= Pm) V.marker(g, 'dot', q, y(A), { r: 4.5, color: 'c1' });
        if (r.mc(Q) <= Pm) V.marker(g, 'dot', q, y(r.mc(Q)), { r: 4.5, color: 'c2' });
        V.marker(g, 'dot', q, y(P), { r: 5.5, color: 'c3', halo: true });
      }
      svg.setAttribute('role', 'group');
      var gain = r.profit(Q), ar = Q > eps && isFinite(A) ? (x(Q) - fr.x0) * Math.abs(y(P) - y(A)) : 0;
      if (ar > 1800 && Math.abs(y(P) - y(A)) > 17) V.text(g, (fr.x0 + q) / 2, (y(Kit.clamp(P, 0, Pm)) + y(Kit.clamp(A, 0, Pm))) / 2 + 4, gain >= 0 ? 'Profit' : 'Loss', { 'text-anchor': 'middle', class: 'k-t-strong k-t-halo' });
      V.labels(svg, labels, { box: { x0: fr.x0 + 2, x1: w - 1, y0: fr.y1 - 14, y1: fr.y0 - 3 }, segs: segs });
      E.chip(svg, q, fr.y0 + 13, E.num(Q, 1), { color: 'ink' });

      var B = r.Q;
      function row(name, fn, color, kind, sum) { return { cells: [name, money(fn(Q)), B ? money(fn(B)) : '—'], color: color, kind: kind, sum: sum }; }
      tab.fill([{ cells: ['Output', E.num(Q, 1), E.num(B, 1)] }, row(mono ? 'Price' : 'Price = MR', r.p, 'c3', 'line'), mono ? row('Marginal revenue', r.mr, 'c3', 'dash') : null, row('Marginal cost', r.mc, 'c2', 'line'), row('Average total cost', r.atc, 'c1', 'line'), row('Average variable', r.avc, 'c5', 'dash'),
        row('Revenue', function (q) { return r.p(q) * q; }), { cells: ['Total cost', money(r.tc(Q)), money(r.tc(B))] }, { cells: ['Profit', money(gain), money(r.best)], sum: true }, mono ? { cells: ['Deadweight loss', money(Math.abs(r.waste(Q))), money(r.dwl)], color: 'viz-ink', kind: 'hatch' } : null].filter(Boolean));
      var k = r.mr(Q) - r.mc(Q), near = Math.abs(Q - B) < dq * .75 && B > 0;
      Kit.$('[data-k=rule]', read).textContent = near ? 'MR = MC ' + money(r.mr(Q)) + ', stay here' : 'MR ' + money(r.mr(Q)) + (k > 0 ? ' > MC ' : ' < MC ') + money(r.mc(Q)) + (k > 0 ? ', make more' : Q > eps ? ', make less' : '');
      Kit.$('[data-k=say]', read).textContent = SAY[r.state];
      svg.setAttribute('aria-label', 'Cost curves: output ' + E.num(Q, 1) + ', price ' + money(P) + ', average cost ' + money(A) + ', profit ' + money(gain));
    }
  });
});
