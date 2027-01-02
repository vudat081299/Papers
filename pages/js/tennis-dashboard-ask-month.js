/* pages/js/tennis-dashboard-ask-month.js — hình của câu “Am I better this month?”: mỗi loại cú ở mỗi bài một hàng, so với chính nó; dưới đó là từng buổi của hàng đang chọn.
   Không vẽ tỉ lệ vào sân gộp: con số gộp là trung bình của các hiệu, các hàng có mức vào sân khác nhau nên gộp mức thì sai. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats, I = TD.insight, P = U.plain, NOW = 'var(--ink)', OLD = 'var(--ink-3)';
  function found(r) { return r.grade === 'clear' || r.grade === 'hint'; }
  function signed(d) { var v = Math.round(d * 100); return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v); }

  U.askFigure.month = function (card, a) {
    var rows = a.plot.rows, now = rows.filter(found)[0] || rows[0], end, sessions, told = U.h('p', { class: 'td-ask__row' });
    if (!rows.length) return null;
    end = a.plot.points[a.plot.points.length - 1].session.start;
    function name(r) { return U.askKind(r, a.hands) + ' · ' + r.drill; }
    P.sized(card.stage, function (host, w) { changes(host, w, rows, name); });
    if (rows.length > 1) {
      var pick = U.select('Stroke and drill', function (v) { now = rows[+v]; show(); });
      pick.fill(rows.map(function (r, i) { return [String(i), name(r)]; }), String(rows.indexOf(now)));
      card.stage.append(U.h('div', { class: 'td-ask__pick td-ask__pick--wide' }, pick));
    }
    card.stage.append(told); sessions = P.sized(card.stage, draw);
    told.append(U.askChip(now));
    function show() { told.replaceChildren(U.askChip(now)); draw(); }
    function draw() { sessions.replaceChildren(); days(sessions, U.V.innerW(sessions, 200, 1100), now, end); }
    card.note(U.T.ask.month.see);
    return {};
  };

  /** Mỗi hàng một chấm: đổi bao nhiêu điểm %, kèm khoảng đã tính cho mọi hàng cùng lúc. */
  function changes(host, w, rows, name) {
    var V = U.V, thin = w < 620, left = thin ? 8 : 300, ROW = thin ? 50 : 34, H = rows.length * ROW, ends = rows.reduce(function (v, r) { return v.concat(r.d, r.lo || 0, r.hi || 0); }, [0]);
    var svg = V.svg(host, { w: w, h: H + 24, label: 'Change of the in rate for every stroke and drill' }), x = V.linear([Math.max(-.6, Math.min.apply(null, ends)), Math.min(.6, Math.max.apply(null, ends))], [left, w - 52]);
    x.ticks(thin ? 3 : 5).forEach(function (t) {
      rows.forEach(function (_, i) { P.line(svg, x(t), i * ROW + (thin ? 24 : 0), x(t), (i + 1) * ROW - (thin ? 6 : 0), t ? 'var(--c-grid)' : 'var(--c-axis)'); });   // màn hẹp: chừa dòng tên
      P.mute(svg, x(t), H + 17, t ? signed(t) : 'no change');
    });
    rows.forEach(function (r, i) {
      var y = i * ROW + (thin ? 34 : ROW / 2), sure = found(r), color = sure ? NOW : OLD, g = V.el('g', null, svg);
      function at(v) { return U.Kit.clamp(x(v), left, w - 52); }
      P.title(g, name(r) + ': ' + signed(r.d) + ' points, ' + U.count(r.now + r.before, 'session'));
      (sure ? P.strong : P.mute)(g, 0, thin ? y - 16 : y + 4, name(r), 'start').style.fontSize = '13px';
      if (r.lo != null) P.line(g, at(r.lo), y, at(r.hi), y, color, 3).setAttribute('stroke-opacity', .4);
      P.dot(g, at(r.d), y, 5.5, color);
      (sure ? P.strong : P.mute)(g, w, y + 4, signed(r.d), 'end').style.fontSize = '13px';
    });
  }

  /** Từng buổi của một hàng. Vạch ngang là trung bình các buổi của mỗi quãng: hiệu hai vạch đúng bằng con số của hàng ấy, trừ khi bị kẹp ở 100%. */
  function days(host, w, row, end) {
    var V = U.V, from = end - I.DAYS * P.DAY, pts = row.points.filter(function (p) { return p.part !== 'older'; }), ci = pts.map(function (p) { return S.wilson(Math.round(p.value * p.n), p.n); });
    var svg = V.svg(host, { w: w, h: 280, label: 'In rate by session, last 30 days against the 90 days before' }), f = V.frame(svg, { m: { t: 46, r: 10, b: 28, l: 44 } });
    var lo = Math.min.apply(null, ci.map(function (c) { return c[0]; })), hi = Math.max.apply(null, ci.map(function (c) { return c[1]; })), y = V.linear([Math.max(0, lo - .03), Math.min(1, hi + .03)], [f.y0, f.y1]);
    var x = V.linear([Math.min(pts[0].session.start, end - 2 * I.DAYS * P.DAY) - 3 * P.DAY, end + 3 * P.DAY], [f.x0, f.x1]), cut = x(from);
    P.after(svg, f, cut); V.axes(svg, { x: null, y: y, frame: f, yTicks: 5, fmtY: U.pct }); P.line(svg, f.x0, f.y0, f.x1, f.y0, 'var(--c-axis)'); P.days(svg, f, x, w);
    [['before', f.x0, cut - 4, OLD, '90 days before'], ['now', cut + 4, f.x1 - 4, NOW, w < 480 ? '30 days' : 'Last 30 days']].forEach(function (s) {
      var m = U.within(P.mean(pts.filter(function (p) { return p.part === s[0]; }))), mid = (s[1] + s[2]) / 2;
      P.mute(svg, mid, 20, s[4]); P.strong(svg, mid, 38, U.pct(m)); P.line(svg, s[1], y(m), s[2], y(m), s[3], 3.5);
    });
    pts.forEach(function (p, i) {
      var color = p.part === 'now' ? NOW : OLD, g = V.el('g', null, svg);
      P.title(g, U.date(p.session.start) + ': ' + U.pct(U.within(p.value)) + ' in, of ' + p.n);
      P.whisker(g, x(p.session.start), y(ci[i][0]), y(ci[i][1]), color); P.dot(g, x(p.session.start), y(U.within(p.value)), 4.6, color);
    });
  }
})();
