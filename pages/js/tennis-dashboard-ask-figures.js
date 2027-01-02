/* pages/js/tennis-dashboard-ask-figures.js — hình của các câu ở trang Questions (change, month: tennis-dashboard-ask-change.js, -ask-month.js).
   TD.ui.askFigure[mã](card, trả lời, st) vẽ vào card.stage, đặt chú giải và lời đọc hình; trả null khi không có gì để vẽ, {draw} khi hình phải vẽ lại lúc trang hiện ra.
   TD.ui.plain: bút dùng chung của các hình này.
   Màu: san hô (--c2) là hỏng, ngọc là vào sân. Mọi số lấy từ plot của TD.insight, không tính lại. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, F = U.askFigure = {}, P = U.plain = {}, MIN = TD.insight.MIN, DAY = 864e5, MISS = 'var(--c2)', IN = 'var(--c1)';

  /* ---------- bút dùng chung ---------- */
  /** Một svg vẽ lại theo bề rộng thật của chỗ đứng. paint(host, w) */
  P.sized = function (parent, paint) {
    var host = U.h('div');
    parent.append(host);
    U.V.onResize(host, function () { host.replaceChildren(); paint(host, U.V.innerW(host, 200, 1100)); });
    return host;
  };
  P.legend = function (card, items) { var box = U.h('div', { lang: 'en' }); U.V.legend(box, items); card.foot.replaceChildren(box); };
  P.mute = function (svg, x, y, s, anchor) { return U.V.text(svg, x, y, s, { class: 'k-t-muted', 'text-anchor': anchor || 'middle' }); };
  P.strong = function (svg, x, y, s, anchor) { return U.V.text(svg, x, y, s, { 'text-anchor': anchor || 'middle', style: 'font-weight: 650; fill: var(--ink)' }); };
  P.line = function (svg, x1, y1, x2, y2, color, width) { return U.V.el('line', { x1: x1, x2: x2, y1: y1, y2: y2, stroke: color, 'stroke-width': width || 1, 'stroke-linecap': width ? 'round' : null }, svg); };
  P.whisker = function (svg, x, a, b, color) { P.line(svg, x, a, x, b, color, 2).setAttribute('stroke-opacity', .5); };
  P.dot = function (svg, x, y, r, color, hollow) { return U.V.el('circle', { cx: x, cy: y, r: r, fill: hollow ? 'var(--viz-bg)' : color, stroke: color, 'stroke-width': 1.8 }, svg); };
  P.bar = function (svg, x, y, w, h, color, opacity) { return U.V.el('rect', { x: x, y: y, width: Math.max(1, w), height: h, rx: 4, fill: color, 'fill-opacity': opacity == null ? 1 : opacity }, svg); };
  P.title = function (g, text) { U.V.el('title', { text: text }, g); };
  P.mean = function (points) { return points.reduce(function (s, p) { return s + p.value; }, 0) / points.length; };
  /** Hình theo ngày: nền mực mờ từ `cut` tới hết khung, là quãng đang hỏi. */
  P.after = function (svg, f, cut) { U.V.el('rect', { x: cut, y: 4, width: f.x1 - cut, height: f.y0 - 4, rx: 8, fill: 'var(--ink)', 'fill-opacity': .045 }, svg); };
  P.days = function (svg, f, x, w) {
    for (var i = 0, n = w < 480 ? 3 : 6, t; i < n; i++) { t = x.invert(f.x0 + (i + .5) / n * f.w); P.mute(svg, x(t), f.y0 + 18, U.day(t)); }
  };
  P.DAY = DAY;
  function found(a) { return a.grade === 'clear' || a.grade === 'hint'; }

  /* 1. Đứng đâu thì hỏng: hai sân nhỏ. Không có chỗ đứng, hay điều nói ra là về một kiểu cú, thì mỗi nhóm một thanh dài theo số cú, phần đậm là hỏng */
  F.lost = function (card, a, st) {
    var top = a.top, spots = top && top.scope === 'way' ? [] : TD.insight.spots(st.all).filter(function (k) { return k.cells.some(function (c) { return c.rate != null; }); });
    if (!spots.length) return groups(card, a);
    U.spots(card.stage).update(spots, top && top.zone ? top : null);
    card.note(U.T.ask.lost.see);
    return {};
  };
  function groups(card, a) {
    var V = U.V, all = a.plot.cells, big = all.filter(function (c) { return c.n >= MIN; }), rows = (big.length ? big : all).slice().sort(function (x, y) { return y.rate - x.rate; });
    var most = Math.max.apply(null, rows.map(function (c) { return c.n; }));
    function name(c) { return U.askKind(c, a.hands) + (c.zone ? ' · ' + U.ZONE[c.zone].toLowerCase() : c.way ? ' · ' + U.swingName({ group: c.way }) : ''); }
    P.sized(card.stage, function (host, w) {
      var thin = w < 560, left = thin ? 0 : 236, right = thin ? 0 : 128, ROW = thin ? 50 : 36, BAR = 16;
      var svg = V.svg(host, { w: w, h: rows.length * ROW + 4, label: 'Missed strokes by group' }), x = V.linear([0, most], [0, w - left - right]);
      rows.forEach(function (c, i) {
        var on = a.top && c === a.top, y = i * ROW + (thin ? 26 : (ROW - BAR) / 2), base = thin ? i * ROW + 17 : y + 12, g = V.el('g', null, svg);
        P.title(g, c.k + ' missed of ' + c.n);
        (on ? P.strong : P.mute)(g, 0, base, name(c), 'start').style.fontSize = '13px';
        P.bar(g, left, y, x(c.n), BAR, 'var(--viz-mute)', .5);
        if (c.k) P.bar(g, left, y, x(c.k), BAR, MISS, on ? 1 : .55);
        P.strong(g, w - 74, base, U.pct(c.rate), 'end').style.fontSize = '13px'; P.mute(g, w, base, c.k + '/' + c.n, 'end');
      });
    });
    P.legend(card, [{ label: 'Missed', kind: 'dot', color: 'c2' }, { label: 'All strokes of the group', kind: 'dot', color: 'viz-mute' }]);
    if (all.length > rows.length) card.foot.append(U.h('p', { class: 'td-fine', lang: 'en' }, U.count(all.length - rows.length, 'group') + ' under ' + MIN + ' strokes not drawn'));
    card.note(U.T.ask.lost.bars);
    return {};
  }

  /* 2. Mỗi kiểu một hàng: đường cổ tay thu nhỏ, chiếm bao nhiêu, vào sân bao nhiêu */
  F.ways = function (card, a) {
    var V = U.V, h = U.h, TALL = 104, figs = [], rows = h('div', { class: 'td-kinds', lang: 'en' }), rates = [];
    a.plot.kinds.forEach(function (k) {
      rows.append(h('h3', { class: 'td-rest__name' }, [U.dot(U.KIND[k.kind].color), U.askKind(k, a.hands)]));
      k.ways.forEach(function (w) { rows.append(row(k, w)); });
    });
    card.stage.append(rows);
    var ends = [].concat.apply([], rates.map(function (r) { return r.miss.ci; })), lo = 1 - Math.max.apply(null, ends), hi = 1 - Math.min.apply(null, ends);
    rates.forEach(rate);

    function row(k, w) {
      var box = h('span', { class: 'td-group__plot' }), cell = h('span', { class: 'td-kinds__rate' }), ghosts = U.some(w.way.strokes, 24), name = U.swingName({ group: w.way });
      var fig = U.paths(box, { still: true, h: TALL, label: U.KIND[k.kind].label + ', ' + U.swingName({ group: w.way }) + ', wrist path seen from behind' });
      fig.look('behind', true);
      figs.push({ box: box, tall: TALL, fig: fig, scene: {
        hand: k.hand, ghosts: ghosts, lines: w.way.mean ? [{ path: w.way.mean, width: 4, arrow: true }] : [], bounds: U.pathBounds(ghosts.map(U.wristPath), TD.wrist.VIEWS.behind(k.hand))
      } });
      if (w.miss.n >= MIN && a.why !== 'scored') rates.push({ cell: cell, miss: w.miss }); else cell.append(h('small', null, a.why === 'scored' ? 'scored only in part' : w.miss.n ? 'under ' + MIN + ' results' : 'no results yet'));
      return h('div', { class: 'td-kinds__row' }, [box, h('span', { class: 'td-kinds__name' }, [h('b', null, name), h('small', null, U.pct(w.share) + ' of strokes · ' + U.count(w.n, 'stroke'))]), cell]);
    }
    function rate(r) {
      P.sized(r.cell, function (host, w) {
        var q = r.miss, pad = .03, x = V.linear([Math.max(0, lo - pad), Math.min(1, hi + pad)], [8, w - 8]), svg = V.svg(host, { w: w, h: 48, label: U.pct(1 - q.rate) + ' in, of ' + q.n });
        P.line(svg, 0, 34, w, 34, 'var(--c-grid)');
        P.line(svg, x(1 - q.ci[1]), 34, x(1 - q.ci[0]), 34, IN, 3).setAttribute('stroke-opacity', .45);
        P.dot(svg, x(1 - q.rate), 34, 6, IN); P.strong(svg, U.Kit.clamp(x(1 - q.rate), 30, w - 30), 18, U.pct(1 - q.rate) + ' in');
      });
    }
    function fit() { U.oneScale(figs); }
    V.onResize(rows, fit);
    return { draw: fit };
  };

  /* 4. Đứng và chạy; phần hỏng thêm chia làm hai khi chia được */
  F.chase = function (card, a) {
    var V = U.V, p = a.plot, q = a.parts, parts = [];
    if (!p.stand.n || !p.run.n) return null;
    if (found(a) && a.d > 0 && q && q.style.d > 0 && q.same.d > 0) parts = [{ d: q.style.d, color: 'c5', label: 'Another way of swinging' }, { d: q.same.d, color: 'c2', label: 'Same way, more misses' }];
    P.sized(card.stage, function (host, w) {
      var left = w < 560 ? 0 : 150, H = 58, most = Math.max(p.stand.ci[1], p.run.ci[1], p.stand.rate + (a.d || 0)) * 1.05;
      var svg = V.svg(host, { w: w, h: 2 * H + 4, label: 'Miss rate standing and running' }), x = V.linear([0, most], [left, w - 56]);
      [['Standing', p.stand, p.stand.rate], ['Running', p.run, parts.length ? p.stand.rate : p.run.rate]].forEach(function (r, i) {
        var y = i * H + 24, end = r[2];
        P.strong(svg, 0, left ? y + 17 : y - 6, r[0], 'start'); P.mute(svg, left ? 0 : 70, left ? y + 32 : y - 6, U.count(r[1].n, 'stroke'), 'start');
        P.bar(svg, left, y, x(end) - left, 24, 'var(--td-miss-soft)');
        if (i) parts.forEach(function (s) { P.bar(svg, x(end) + 2, y, x(end + s.d) - x(end) - 2, 24, V.css(s.color)); end += s.d; });
        P.strong(svg, x(end) + 8, y + 17, U.pct(end), 'start');
      });
    });
    P.legend(card, [{ label: 'Missed', kind: 'dot', color: 'td-miss-soft' }].concat(parts.map(function (s) { return { label: s.label, kind: 'dot', color: s.color }; })));
    return {};
  };

  /* 6. Phiên thử: mỗi lượt một chấm */
  F.trial = function (card, a, st) {
    var V = U.V, L = U.T.ask.trial, blocks = a.plot.blocks;
    if (!blocks.length) return null;
    P.sized(card.stage, function (host, w) {
      var left = 86, H = 74, svg = V.svg(host, { w: w, h: 2 * H + 26, label: 'In rate of every block, old way and new way' }), x = V.linear([0, 1], [left, w - 16]);
      [0, .25, .5, .75, 1].forEach(function (t) { P.line(svg, x(t), 0, x(t), 2 * H, 'var(--c-grid)'); P.mute(svg, x(t), 2 * H + 18, U.pct(t)); });
      [['old', 'Old way', 'var(--ink-3)'], ['new', 'New way', IN]].forEach(function (r, i) {
        var own = blocks.filter(function (b) { return b.arm === r[0]; }), y = i * H + H / 2, m = own.reduce(function (s, b) { return s + b.in / b.n; }, 0) / own.length, seen = {};
        P.strong(svg, 0, y + 4, r[1], 'start');
        own.forEach(function (b) {
          var v = b.in / b.n, k = Math.round(v * 40), n = seen[k] = (seen[k] || 0) + 1;
          P.title(V.el('circle', { cx: x(v), cy: y + (n % 2 ? -1 : 1) * Math.floor(n / 2) * 8, r: 4.5, fill: r[2], 'fill-opacity': .55 }, svg), U.date(b.session.start) + ': ' + b.in + ' of ' + b.n + ' in');
        });
        if (own.length) P.line(svg, x(m), y - 26, x(m), y + 26, 'var(--ink)', 3);
      });
    });
    card.note(L.see + ' ' + U.say(L.at, { date: U.vnDate(st.answers.at) }) + (st.newest > st.answers.at ? ' ' + L.older : ''));
    return {};
  };

  /* 7. Năm nhóm từ nhẹ tới mạnh */
  F.power = function (card, a) {
    var V = U.V, bins = a.plot.bins, most = Math.min(1, Math.max.apply(null, bins.map(function (b) { return b.ci[1]; })) * 1.12);
    P.sized(card.stage, function (host, w) {
      var svg = V.svg(host, { w: w, h: 310, label: 'Miss rate by how hard the swing was, within one way' }), f = V.frame(svg, { m: { t: 22, r: 24, b: 46, l: 46 } });
      var pad = (bins[4].off - bins[0].off) * .09 || .01, x = V.linear([bins[0].off - pad, bins[4].off + pad], [f.x0, f.x1]), y = V.linear([0, most], [f.y0, f.y1]);
      V.axes(svg, { x: null, y: y, frame: f, yTicks: 4, fmtY: U.pct });
      P.line(svg, f.x0, f.y0, f.x1, f.y0, 'var(--c-axis)');
      V.el('path', { d: 'M' + bins.map(function (b) { return x(b.off) + ' ' + y(b.rate); }).join('L'), fill: 'none', stroke: MISS, 'stroke-width': 2.4, 'stroke-linejoin': 'round' }, svg);
      bins.forEach(function (b) {
        var o = Math.round(b.off * 100);
        P.whisker(svg, x(b.off), y(b.ci[0]), y(b.ci[1]), MISS); P.dot(svg, x(b.off), y(b.rate), 6, MISS, b.n < MIN);
        P.strong(svg, x(b.off), y(b.ci[1]) - 7, U.pct(b.rate));                                              // trên đầu vạch: đường nối không bao giờ lên tới đó
        P.mute(svg, x(b.off), f.y0 + 18, o > 0 ? '+' + o + '%' : o < 0 ? '−' + -o + '%' : 'usual');
      });
      P.mute(svg, f.x0, f.y0 + 38, '← softer', 'start'); P.mute(svg, f.x1, f.y0 + 38, 'harder →', 'end');
    });
    P.legend(card, [{ label: 'Missed, of about ' + U.int(bins[2].n) + ' strokes each', kind: 'dot', color: 'c2' }]);
    return {};
  };

  /* 8. Mỗi 10 phút một chấm, so với 10 phút đầu */
  F.tired = function (card, a, st, again, tell) {
    var V = U.V, NAME = { miss: 'Missed', turn: 'Speed into the ball', main: 'Usual swing' }, bins = a.plot.bins, ids = a.plot.measures.map(function (m) { return m.id; }), now = a.measure || ids[0], host;
    if (ids.length > 1) card.tools.replaceChildren(U.seg('Measure', ids.map(function (id) { return [id, NAME[id]]; }), now, function (v) { now = v; draw(); if (a.grade !== 'few') tell(own(v)); }));
    /** Câu trả lời của riêng số đo đang xem: lời phải đi cùng hình. */
    function own(id) {
      var m = a.plot.measures.filter(function (q) { return q.id === id; })[0];
      return id === a.measure ? a : Object.assign({}, a, m, { id: 'tired', measure: id, one: true, same: null, from: null, mixed: id === 'miss' ? null : a.mixed });
    }
    function signed(t) { var v = Math.round(t * 100); return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + (now === 'turn' ? '%' : ''); }
    function at(b) { var c = b.change[now], f = now === 'turn' ? U.turnShare : Number; return { d: f(c.d), lo: c.lo == null ? null : f(c.lo), hi: c.hi == null ? null : f(c.hi) }; }
    function draw() {
      host.replaceChildren();
      var got = bins.filter(function (b) { return b.change[now]; }), color = now === 'miss' ? MISS : 'var(--c5)';
      var far = Math.max(.05, Math.max.apply(null, got.map(function (b) { var c = at(b); return Math.max(Math.abs(c.d), Math.abs(c.lo), Math.abs(c.hi)); })) * 1.08);
      var svg = V.svg(host, { w: V.innerW(host, 200, 1100), h: 290, label: NAME[now] + ' against the first ten minutes' }), f = V.frame(svg, { m: { t: 14, r: 12, b: 46, l: 58 } });
      var x = V.linear([0, bins.length * 10], [f.x0, f.x1]), y = V.linear([-far, far], [f.y0, f.y1]);
      V.axes(svg, { x: null, y: y, frame: f, yTicks: 5, fmtY: signed });
      P.line(svg, f.x0, y(0), f.x1, y(0), 'var(--c-axis)');
      V.el('path', { d: 'M' + got.map(function (b) { return x(b.from + 5) + ' ' + y(at(b).d); }).join('L'), fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-opacity': .5 }, svg);
      bins.forEach(function (b) { P.mute(svg, x(b.from + 5), f.y0 + 18, b.from + '–' + b.to); });
      got.forEach(function (b) {
        var c = at(b), g = V.el('g', null, svg);
        P.title(g, 'Minutes ' + b.from + '–' + b.to + ', ' + U.count(b.n, 'stroke'));
        if (c.lo != null) P.whisker(g, x(b.from + 5), y(c.lo), y(c.hi), color);
        P.dot(g, x(b.from + 5), y(c.d), 5.5, color, b.from === 0);
      });
      P.mute(svg, (f.x0 + f.x1) / 2, f.y0 + 38, 'minutes into the session');
    }
    host = P.sized(card.stage, draw);
    return {};
  };
})();
