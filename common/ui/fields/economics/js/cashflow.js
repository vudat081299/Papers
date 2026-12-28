/* fields/economics/js/cashflow.js — Cash-flow timeline: dòng tiền theo kỳ, giá trị hiện tại, giá trị tương lai, lãi kép, NPV, IRR. figure.k-viz.k-econ-cashflow.
   JSON: { "flows": [số của kỳ 0, 1, 2…] (tiền ra ghi âm, 2 tới 13 số), "rate": 0.08, "at"?: "start" | "end", "compounding"?: số lần nhập lãi mỗi kỳ, "period"?: "Year", "currency"?, "maxRate"? }
   Mũi tên: số tiền ghi trên giấy. Cột đặc: giá trị sau khi dời về mốc. Cách tính: js/calc.js (cash, irr). */
Kit.define('econ-cashflow', function (Kit) {
  'use strict';
  var V = Kit.viz, E = Kit.econ, SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  function pow(n) { return n === 1 ? '' : (n < 0 ? '⁻' : '') + String(Math.abs(n)).split('').map(function (c) { return SUP.charAt(+c); }).join(''); }
  return Kit.dataFigure.module('k-econ-cashflow', function (f) {
    var d = f.data, F = d.flows, cur = d.currency, per = d.period || 'Year', rate = d.rate, at = d.at === 'end' ? 'end' : 'start', T = (F || []).length - 1;
    f.need(Array.isArray(F) && F.length > 1 && F.length < 14 && F.every(E.isNum) && F.some(Boolean), '"flows" cần 2 tới 13 số, mỗi kỳ một số, bắt đầu từ kỳ 0; kỳ trống ghi 0, không phải cả dãy bằng 0.');
    f.need(typeof rate === 'number' && rate >= 0 && rate <= 1, '"rate" là lãi suất dạng số thập phân, ví dụ 0.08 cho 8%.');
    var maxR = d.maxRate || Math.max(.2, Math.min(1, rate * 2)), on = F.map(Boolean).lastIndexOf(true);
    if (at === 'end') on = F.map(Boolean).indexOf(true);
    function solve(r, a) { return E.calc.cash({ flows: F, rate: r, compounding: d.compounding, at: a }); }
    function money(v) { return E.money(v, cur, Math.abs(v) < 1000 ? null : 0); }

    var box = E.split(f.stage), tab = E.table([per, 'Flow', 'Factor', 'Value'], 'Cash flows and their value at the chosen date');
    box.side.appendChild(tab);
    var sR = E.slider({ label: 'Rate per ' + per.toLowerCase(), min: 0, max: maxR * 100, step: maxR > .4 ? 1 : .5, value: rate * 100, fmt: function (v) { return E.num(v, 1) + '%'; }, on: function (v) { rate = v / 100; board.paint(); } });
    var first = solve(rate, at), turns = first.changes;
    /* Đổi dấu nhiều hơn một lần: có thể không có, có một, hoặc có nhiều IRR */
    function irrText() { var a = first.irrs.map(function (r) { return E.pct(r, 1); }); return !a.length ? 'none, no rate gives NPV 0' : a.length === 1 ? a[0] : a.join(' and ') + ', so use NPV'; }
    var read = V.ui.readouts([['total', 'Net present value']].concat(turns ? [['irr', (d.compounding || 1) > 1 ? 'IRR, effective' : 'IRR']] : []).concat((d.compounding || 1) > 1 ? [['ear', 'Effective rate']] : [])), name = Kit.$('dt', read);
    V.ui(f.fig, { head: f.choice({ label: 'Value at', value: at, options: [['start', 'Value today'], ['end', 'Value at the end']], onChange: function (v) { at = v; board.paint(); } }), ui: [read, V.ui.controls([sR.el])] });
    var board = E.board(f, box.pic, { h: function (w) { return w < 420 ? 310 : 350; }, label: 'Cash-flow timeline', paint: paint });
    V.hold(read, turns ? { total: money(-88888888), irr: turns > 1 ? irrText() : '88.8%' } : { total: money(-88888888) });

    function paint(svg, w, h) {
      /* Một thang cho cả hai mốc, nên cùng một số tiền thì cột dài bằng nhau; chừa sẵn chỗ cho lãi suất lớn nhất, tới gấp đôi */
      var r = solve(rate, at), all = F.concat(solve(rate, 'end').rows.map(function (q) { return q.value; }), solve(maxR, 'end').rows.map(function (q) { return Math.min(Math.abs(q.value), Math.abs(q.flow) * 2) * Math.sign(q.flow); }));
      var top = Math.max.apply(null, all.concat(0)), bot = Math.min.apply(null, all.concat(0)), t0 = 88, b0 = h - 62, x0 = 24, x1 = w - 24, step = (x1 - x0) / T;
      if (!bot) b0 = h - 40;
      var y = V.linear([bot, top], [b0, t0]), Y0 = y(0), X = function (t) { return x0 + t * step; }, goal = at === 'end' ? T : 0, bw = Math.min(26, step * .52);
      V.el('rect', { x: X(goal) - Math.min(20, step / 2 + 4), y: 30, width: Math.min(40, step + 8), height: h - 38, rx: 8, fill: V.tint('c3', 10), stroke: V.tint('c3', 45), 'stroke-dasharray': '4 3' }, svg);
      V.text(svg, Kit.clamp(X(goal), 30, w - 30), 20, at === 'end' ? 'End' : 'Today', { 'text-anchor': 'middle', class: 'k-t-strong k-t-c', style: '--c: ' + V.css('c3') });
      V.el('line', { x1: x0 - 12, x2: x1 + 12, y1: Y0, y2: Y0, stroke: V.css('viz-ink'), 'stroke-width': 1.4 }, svg);
      r.rows.forEach(function (q) {
        var x = X(q.t), c = q.flow < 0 ? 'c2' : 'c1', yv = y(q.value), yf = y(q.flow), sel = q.t === on;
        V.el('line', { x1: x, x2: x, y1: Y0 - 4, y2: Y0 + 4, stroke: V.css('viz-ink'), 'stroke-width': 1.4 }, svg);
        var g = V.el('g', { 'data-key': q.t }, svg);
        if (q.flow) {
          var a = Math.min(Y0, yv), bh = Math.abs(yv - Y0);
          V.el('rect', { x: x - bw / 2, y: a, width: bw, height: Math.max(1, bh), rx: 3, fill: V.tint(c, sel ? 70 : 38) }, g);
          V.vector(g, x, Y0, x, yf, { color: c, width: sel ? 2.6 : 2, head: 8 });
          f.hot(g, { label: per + ' ' + q.t + ': ' + money(q.flow) + ', worth ' + money(q.value), pressed: sel, on: function () { on = q.t; board.paint(); }, x: x, y: (Y0 + yf) / 2, w: step * .9, h: Math.max(40, Math.abs(Y0 - yf) + 16) });
        }
        var hid = q.t === goal && q.t !== on && F[on] > 0 && q.flow < 0;   // chỗ này đã có nhãn mốc và chấm đích
        if (!hid && (T < 9 || w > 480 || q.t % 2 === 0)) V.text(svg, x, q.flow < 0 ? Y0 - 9 : Y0 + 18, String(q.t), { 'text-anchor': 'middle', class: 'k-t-mono' });
        var small = step < 10 + 7 * Math.max.apply(null, F.map(function (v) { return money(v).length; }));
        if (q.flow && (!small || sel || q.t === goal)) V.text(svg, Kit.clamp(x, 30, w - 30), (q.flow < 0 ? Math.max(yf, yv) + 15 : Math.min(yf, yv) - 7), money(q.flow), { 'text-anchor': 'middle', class: (sel ? 'k-t-strong' : 'k-t-muted') + ' k-t-halo', style: 'font-size: calc(12px * var(--k-fk, 1))' });
      });
      var s = r.rows[on], m = Math.abs(goal - on);
      if (s && s.flow && m) {   // dời khoản đang chọn về mốc: nhân hoặc chia (1 + r)^n
        var xa = X(on), xb = X(goal), up = s.flow > 0, yy = up ? Math.min(y(s.flow), y(s.value)) - 24 : Math.max(y(s.flow), y(s.value)) + 20, dir = Math.sign(xb - xa), lift = up ? 34 : h - 4;
        yy = Kit.clamp(yy, 46, h - 20);
        V.el('path', { class: 'k-hop k-dash-flow', d: 'M' + xa + ',' + yy + 'C' + (xa + dir * 4) + ',' + lift + ' ' + (xb - dir * 4) + ',' + lift + ' ' + (xb - dir * 5) + ',' + (up ? y(s.value) : yy), style: '--c: ' + V.css('c3') }, svg);
        V.marker(svg, 'dot', xb, y(s.value), { r: 4.5, color: 'c3', halo: true });
        V.chip(svg, Kit.clamp((xa + xb) / 2, 50, w - 50), up ? 46 : h - 14, (at === 'end' ? '× ' : '÷ ') + E.num(r.growth, 4) + pow(m), { color: 'c3' });
      }
      tab.fill(r.rows.map(function (q) { return { cells: [String(q.t), money(q.flow), E.fix(q.factor, 3), money(q.value)], on: q.t === on, pick: q.flow ? function () { on = q.t; board.paint(); } : null, label: per + ' ' + q.t }; }).concat({ cells: ['Sum', '', '', money(r.total)], sum: true }));
      name.textContent = at === 'end' ? 'Future value' : turns ? 'Net present value' : 'Present value';
      Kit.$('[data-k=total]', read).textContent = money(r.total);
      if (turns) Kit.$('[data-k=irr]', read).textContent = turns > 1 ? irrText() : r.irr != null ? E.pct(r.irr, 1) : '—';
      if (Kit.$('[data-k=ear]', read)) Kit.$('[data-k=ear]', read).textContent = E.pct(r.growth - 1, 2);
      svg.setAttribute('aria-label', 'Cash flows ' + F.map(money).join(', ') + ' at ' + E.pct(rate) + ': total ' + money(r.total));
    }
  });
});
