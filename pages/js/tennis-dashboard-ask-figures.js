/* pages/js/tennis-dashboard-ask-figures.js — hình của tám câu ở trang Questions. TD.ui.askFigure[mã](card, trả lời) vẽ vào card.stage, đặt chú giải và lời đọc hình; trả null khi không có gì để vẽ, {draw} khi hình có cú bấm được.
   Màu: san hô (--c2) là hỏng, ngọc là phần còn lại. Mọi số lấy từ plot của TD.insight, không tính lại. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats, F = U.askFigure = {}, MIN = TD.insight.MIN, DAY = 864e5, MISS = 'var(--c2)', IN = 'var(--c1)';

  /** Một svg vẽ lại theo bề rộng thật của chỗ đứng. paint(host, w) */
  function sized(parent, paint) {
    var host = U.h('div');
    parent.append(host);
    U.V.onResize(host, function () { host.replaceChildren(); paint(host, U.V.innerW(host, 200, 1100)); });
    return host;
  }
  function legend(card, items) { var box = U.h('div', { lang: 'en' }); U.V.legend(box, items); card.foot.replaceChildren(box); }
  function mute(svg, x, y, s, anchor) { return U.V.text(svg, x, y, s, { class: 'k-t-muted', 'text-anchor': anchor || 'middle' }); }
  function strong(svg, x, y, s, anchor) { return U.V.text(svg, x, y, s, { 'text-anchor': anchor || 'middle', style: 'font-weight: 650; fill: var(--ink)' }); }
  function whisker(svg, x, a, b, color) { U.V.el('line', { x1: x, x2: x, y1: a, y2: b, stroke: color, 'stroke-width': 2, 'stroke-opacity': .5, 'stroke-linecap': 'round' }, svg); }
  function top(bins) { return Math.min(1, Math.max.apply(null, bins.map(function (b) { return b.n ? b.ci[1] : 0; })) * 1.12 || 1); }
  function dot(svg, x, y, r, color, hollow) { return U.V.el('circle', { cx: x, cy: y, r: r, fill: hollow ? 'var(--viz-bg)' : color, stroke: color, 'stroke-width': 1.8 }, svg); }

  /* 1. Loại cú × chỗ đứng: mỗi nhóm một thanh, dài theo số cú, phần đậm là hỏng */
  F.lost = function (card, a) {
    var V = U.V, all = a.plot.cells, big = all.filter(function (c) { return c.n >= MIN; }), rows = (big.length ? big : all).slice().sort(function (x, y) { return y.rate - x.rate; }), most = Math.max.apply(null, rows.map(function (c) { return c.n; }));
    sized(card.stage, function (host, w) {
      var thin = w < 560, left = thin ? 0 : 236, right = thin ? 0 : 128, ROW = thin ? 50 : 36, BAR = 16, svg = V.svg(host, { w: w, h: rows.length * ROW + 4, label: 'Missed strokes by stroke type and position' }), x = V.linear([0, most], [0, w - left - right]);
      rows.forEach(function (c, i) {
        var on = a.top && c === a.top, y = i * ROW + (thin ? 26 : (ROW - BAR) / 2), base = thin ? i * ROW + 17 : y + 12, g = V.el('g', null, svg), end = left + x(c.k);
        V.el('title', { text: c.k + ' missed of ' + c.n }, g);
        (on ? strong : mute)(g, 0, base, U.KIND[c.kind].label + (c.zone ? ' · ' + U.ZONE[c.zone].toLowerCase() : ''), 'start').style.fontSize = '13px';
        V.el('rect', { x: left, y: y, width: Math.max(2, x(c.n)), height: BAR, rx: 4, fill: 'var(--viz-mute)', 'fill-opacity': .5 }, g);
        if (c.k) V.el('rect', { x: left, y: y, width: Math.max(2, end - left), height: BAR, rx: 4, fill: MISS, 'fill-opacity': on ? 1 : .55 }, g);
        strong(g, w - 74, base, U.pct(c.rate), 'end').style.fontSize = '13px'; mute(g, w, base, c.k + '/' + c.n, 'end');
      });
    });
    legend(card, [{ label: 'Missed', kind: 'dot', color: 'c2' }, { label: 'All strokes of the group', kind: 'dot', color: 'viz-mute' }]);
    if (all.length > rows.length) card.foot.append(U.h('p', { class: 'td-fine', lang: 'en' }, U.count(all.length - rows.length, 'group') + ' under ' + MIN + ' strokes not drawn'));
    card.note(U.T.lostSee);
    return {};
  };

  /* 2. Tháng này và 90 ngày trước, từng bài một */
  F.month = function (card, a) {
    var V = U.V, h = U.h, T = U.T, all = a.plot.points, drills = {}, now, host;
    all.forEach(function (p) { drills[p.drill] = (drills[p.drill] || 0) + (p.part === 'now' ? 1e3 : 1); });
    var names = Object.keys(drills).sort(function (x, y) { return drills[y] - drills[x]; }), pick = U.select('Drill', function (v) { now = v; draw(); });
    now = names[0]; pick.fill(names.map(function (n) { return [n, n]; }), now);
    if (names.length > 1) card.tools.replaceChildren(h('span', { class: 'td-ask__pick' }, pick));
    function mean(q) { return q.reduce(function (s, p) { return s + p.value; }, 0) / q.length; }
    function draw() {
      var w = V.innerW(host, 200, 1100), end = all[all.length - 1].session.start, pts = all.filter(function (p) { return p.drill === now && p.session.start > end - 135 * DAY; }), H = 320, svg = (host.replaceChildren(), V.svg(host, { w: w, h: H, label: 'In rate by session, last 30 days against the 90 days before' })), f = V.frame(svg, { m: { t: 46, r: 10, b: 28, l: 44 } });
      if (!pts.length) return;
      var ci = pts.map(function (p) { return S.wilson(Math.round(p.value * p.n), p.n); }), lo = Math.min.apply(null, ci.map(function (c) { return c[0]; })), hi = Math.max.apply(null, ci.map(function (c) { return c[1]; })), y = V.linear([Math.max(0, lo - .03), Math.min(1, hi + .03)], [f.y0, f.y1]);
      var x = V.linear([Math.min(pts[0].session.start, end - 60 * DAY) - 3 * DAY, end + 3 * DAY], [f.x0, f.x1]), cut = Math.max(f.x0, x(end - 30 * DAY)), back = Math.max(f.x0, x(end - 120 * DAY));
      V.el('rect', { x: cut, y: 4, width: f.x1 - cut, height: f.y0 - 4, rx: 8, fill: 'var(--viz-1)', 'fill-opacity': .7 }, svg);
      V.axes(svg, { x: null, y: y, frame: f, yTicks: 5, fmtY: U.pct });
      V.el('line', { x1: f.x0, x2: f.x1, y1: f.y0, y2: f.y0, stroke: 'var(--c-axis)' }, svg);
      for (var i = 0, n = w < 480 ? 3 : 6; i < n; i++) { var t = x.invert(f.x0 + (i + .5) / n * f.w); mute(svg, x(t), f.y0 + 18, U.day(t)); }
      [['before', back, cut - 4, 'ink-3', '90 days before'], ['now', cut + 4, f.x1 - 4, 'c1', w < 480 ? '30 days' : 'Last 30 days']].forEach(function (s) {
        var q = pts.filter(function (p) { return p.part === s[0]; }), m = (s[1] + s[2]) / 2;
        mute(svg, m, 20, s[4]);
        strong(svg, m, 38, q.length ? U.pct(mean(q)) : '—');
        if (q.length) V.el('line', { x1: s[1], x2: s[2], y1: y(mean(q)), y2: y(mean(q)), stroke: V.css(s[3]), 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-opacity': .85 }, svg);
      });
      pts.forEach(function (p, i) {
        var c = p.part === 'now' ? IN : 'var(--ink-3)', g = V.el('g', { opacity: p.part === 'older' ? .45 : null }, svg);
        V.el('title', { text: U.date(p.session.start) + ': ' + U.pct(p.value) + ' in, of ' + p.n }, g);
        whisker(g, x(p.session.start), y(ci[i][0]), y(ci[i][1]), c); dot(g, x(p.session.start), y(p.value), 4.6, c);
      });
    }
    host = sized(card.stage, draw);
    card.note(T.ask.month.see + (names.length > 1 ? ' ' + T.ask.month.pooled : ''));
    return {};
  };

  /* 3. Độ đều: mỗi buổi một cột chấm */
  F.even = function (card, a) {
    var all = a.plot.sessions, pts = [], cv, B = 46, L = 44;
    var kind = a.kind, sp = all.map(function (p) { return S.spread(p.off.map(function (q) { return q.v; })); }), far = all.map(function (p) { return p.off.map(function (q) { return Math.abs(q.v); }); }).reduce(function (x, y) { return x.concat(y); }, []).sort(function (x, y) { return x - y; }), cap = Math.max(.15, S.quantile(far, .985) * 1.08);
    function draw(c, w, H, col) {
      var n = Math.min(all.length, w < 480 ? 6 : 12), from = all.length - n, cw = (w - L - 6) / n, y = U.V.linear([-cap, cap], [H - B, 10]), sel = TD.app.sel, hit = null;
      pts = []; c.font = col.mono;
      y.ticks(5).forEach(function (t) { c.strokeStyle = Math.abs(t) < 1e-9 ? col.axis : col.grid; c.lineWidth = 1; c.beginPath(); c.moveTo(L, y(t)); c.lineTo(w - 6, y(t)); c.stroke(); c.fillStyle = col.ink3; c.textAlign = 'right'; c.fillText((t > 1e-9 ? '+' : t < -1e-9 ? '−' : '') + Math.round(Math.abs(t) * 100) + '%', L - 7, y(t) + 4); });
      all.slice(from).forEach(function (p, i) {
        var x = L + (i + .5) * cw, q = sp[from + i], half = Math.min(26, cw * .4);
        c.fillStyle = col.kind[kind]; c.globalAlpha = .24; c.beginPath(); c.roundRect(x - half, y(q.q3), 2 * half, Math.max(2, y(q.q1) - y(q.q3)), 5); c.fill();
        c.globalAlpha = p.off.length > 60 ? .5 : .7;
        p.off.forEach(function (o, j) { var m = { s: o.s, x: x + ((j * .618034) % 1 - .5) * half * 1.6, y: y(U.Kit.clamp(o.v, -cap, cap)) }; pts.push(m); if (sel === o.s) { hit = m; return; } c.beginPath(); c.arc(m.x, m.y, 2.3, 0, 7); c.fill(); });
        c.globalAlpha = 1; c.textAlign = 'center';
        c.fillStyle = col.ink; c.fillText('±' + Math.round(p.value * 100) + '%', x, H - 24);
        if (cw > 46 || i % 2 === (n - 1) % 2) { c.fillStyle = col.ink3; c.fillText(U.day(p.session.start), x, H - 6); }
      });
      if (hit) U.ring(c, hit.s, hit.x, hit.y, 4, col);
    }
    cv = U.canvas(card.stage, { label: 'Swing speed of every stroke against the usual speed of its session', h: 330, draw: draw, near: function (x, y) { return U.nearest(pts, x, y, 12); }, at: function (s) { return U.spot(pts, s); } });
    card.note(U.say(U.T.ask.even.see, { kind: U.T.ask.kinds[kind] }));
    return cv;
  };

  /* 4. Năm nhóm từ nhẹ tới mạnh */
  F.speed = function (card, a) {
    var V = U.V, bins = a.plot.bins, up = bins[4].rate >= bins[0].rate;
    sized(card.stage, function (host, w) {
      var svg = V.svg(host, { w: w, h: 310, label: 'Miss rate by swing speed against the usual' }), f = V.frame(svg, { m: { t: 14, r: 18, b: 46, l: 46 } }), off = bins.map(function (b) { return b.off; }), pad = (off[4] - off[0]) * .09 || .01, x = V.linear([off[0] - pad, off[4] + pad], [f.x0, f.x1]), y = V.linear([0, top(bins)], [f.y0, f.y1]);
      V.axes(svg, { x: null, y: y, frame: f, yTicks: 4, fmtY: U.pct });
      V.el('line', { x1: f.x0, x2: f.x1, y1: f.y0, y2: f.y0, stroke: 'var(--c-axis)' }, svg);
      V.el('path', { d: 'M' + bins.map(function (b) { return x(b.off) + ' ' + y(b.rate); }).join('L'), fill: 'none', stroke: MISS, 'stroke-width': 2.4, 'stroke-linejoin': 'round' }, svg);
      bins.forEach(function (b) {
        var o = Math.round(b.off * 100);
        whisker(svg, x(b.off), y(b.ci[0]), y(b.ci[1]), MISS); dot(svg, x(b.off), y(b.rate), 6, MISS, b.n < MIN);
        strong(svg, x(b.off) + (up ? -9 : 9), y(b.rate) - 9, U.pct(b.rate), up ? 'end' : 'start');       // phía trên đường nối, dù nó lên hay xuống
        mute(svg, x(b.off), f.y0 + 18, o > 0 ? '+' + o + '%' : o < 0 ? '−' + -o + '%' : 'usual');
      });
      mute(svg, f.x0, f.y0 + 38, '← softer', 'start'); mute(svg, f.x1, f.y0 + 38, 'harder →', 'end');
    });
    legend(card, [{ label: 'Missed, of about ' + U.int(bins[2].n) + ' strokes each', kind: 'dot', color: 'c2' }]);
    return {};
  };

  /* 5. Cú thứ mấy trong pha */
  F.rally = function (card, a) {
    var V = U.V, bins = a.plot.bins, NTH = ['1st', '2nd', '3rd', '4th', '5th', '6th +'];
    sized(card.stage, function (host, w) {
      var svg = V.svg(host, { w: w, h: 310, label: 'Miss rate by stroke number in the rally' }), f = V.frame(svg, { m: { t: 20, r: 6, b: 46, l: 46 } }), b = V.band(6, [f.x0, f.x1], .34), y = V.linear([0, top(bins)], [f.y0, f.y1]);
      V.axes(svg, { x: null, y: y, frame: f, yTicks: 4, fmtY: U.pct });
      V.el('line', { x1: f.x0, x2: f.x1, y1: f.y0, y2: f.y0, stroke: 'var(--c-axis)' }, svg);
      bins.forEach(function (q, i) {
        var x = b.center(i), bw = Math.min(b.bw, 76);
        mute(svg, x, f.y0 + 18, NTH[i]); mute(svg, x, f.y0 + 36, 'n ' + U.int(q.n));
        if (!q.n) return;
        V.el('rect', { x: x - bw / 2, y: y(q.rate), width: bw, height: Math.max(1, f.y0 - y(q.rate)), rx: 4, fill: 'var(--viz-hot)', 'fill-opacity': q.n < MIN ? .3 : .85 }, svg);
        V.el('line', { x1: x, x2: x, y1: y(q.ci[0]), y2: y(q.ci[1]), stroke: 'var(--ink-2)', 'stroke-width': 1.8, 'stroke-linecap': 'round' }, svg);
        strong(svg, x, y(q.ci[1]) - 7, U.pct(q.rate));
      });
    });
    legend(card, [{ label: 'Missed, by stroke number in the rally', kind: 'dot', color: 'viz-hot' }]);
    card.note(U.T.ask.rally.see + (a.fed ? ' ' + U.say(U.T.ask.rally.fed, { fed: a.fed }) : ''));
    return {};
  };

  /* 6. Chỗ đứng giữa hai cú, nhìn từ trên */
  F.back = function (card, a) {
    var V = U.V, h = U.h, p = a.plot, HOME = TD.insight.HOME_M, map = h('div'), next = h('div', { class: 'td-ask__next', lang: 'en' }), low = Math.max(p.back.rate || 0, p.late.rate || 0);
    card.stage.append(h('div', { class: 'td-ask__two' }, [map, next]));
    sized(map, function (host, w) {
      var H = Math.min(w, 380), W = Math.min(w, 560), svg = V.svg(host, { w: w, h: H, label: 'Where I stood halfway between two strokes, around my usual waiting spot' }), u = Math.min(W / 9, H / 7), cx = w / 2, cy = H / 2, late = 0;
      var clip = V.clip(svg, { x: cx - W / 2, y: 0, width: W, height: H }, null, 12), dots = V.el('g', null, clip);
      V.el('rect', { x: cx - W / 2, y: 0, width: W, height: H, fill: 'var(--viz-bg-2)' }, dots);
      V.el('circle', { cx: cx, cy: cy, r: HOME * u, fill: 'var(--viz-1)' }, dots);
      p.points.forEach(function (q) {
        var o = p.homes.get(q.to.s.drill || ''), x = cx + (q.at[1] - o[1]) * u, y = cy - (q.at[0] - o[0]) * u;
        if (Math.abs(x - cx) > W / 2 || Math.abs(y - cy) > H / 2) { late++; return; }
        V.el('circle', q.back ? { cx: x, cy: y, r: 2.6, fill: IN, 'fill-opacity': .6 } : { cx: x, cy: y, r: 2.8, fill: 'none', stroke: MISS, 'stroke-width': 1.3, 'stroke-opacity': .8 }, dots);
      });
      V.el('circle', { cx: cx, cy: cy, r: HOME * u, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1.8 }, dots);
      function tag(x, y, s) { V.text(svg, x, y, s, { class: 'k-t-muted', 'text-anchor': 'middle', style: 'paint-order: stroke; stroke: var(--viz-bg-2); stroke-width: 5px; stroke-linejoin: round' }); }
      tag(cx, 18, '↑ net'); tag(cx, cy + HOME * u + 16, '1.5 m');
      if (late) tag(cx, H - 8, late + ' farther away');
    });
    [['Back in time', p.back, 'in'], ['Not back yet', p.late, 'miss']].forEach(function (r) {
      var q = r[1], bar = h('i');
      bar.style.width = (q.rate ? q.rate / Math.max(.5, low) * 100 : 0) + '%';
      next.append(h('div', { class: 'td-ask__bar is-' + r[2] }, [h('p', null, [h('i', { 'aria-hidden': 'true' }), r[0]]), h('b', null, q.n ? U.pct(q.rate) : '—'), h('small', null, 'next stroke missed, of ' + U.int(q.n)), h('div', { class: 'td-meter__track', 'aria-hidden': 'true' }, bar)]));
    });
    return {};
  };

  /* 7. Hai lưới 100 ô */
  F.after = function (card, a) {
    var h = U.h;
    card.stage.append(h('div', { class: 'td-ask__two td-ask__two--even', lang: 'en' }, [['After a stroke in', a.plot.in], ['After a miss', a.plot.miss]].map(function (r) {
      var k = Math.round(r[1].rate * 100), cells = [];
      for (var i = 0; i < 100; i++) cells.push(h('i', { 'data-tone': i < k ? 'bad' : 'mute' }));
      return h('div', { class: 'td-waffle k-units' }, [h('p', null, [h('b', null, r[0]), h('span', null, k + ' of 100 missed'), h('small', null, 'n ' + U.int(r[1].n))]), h('div', { class: 'k-units__fit' }, h('div', { class: 'k-units__grid', role: 'img', 'aria-label': r[0] + ': ' + k + ' of 100 missed' }, cells))]);
    })));
    return {};
  };

  /* 8. Hai đường vung trung bình, và chúng cách nhau bao xa theo giờ */
  F.path = function (card, a) {
    var V = U.V, h = U.h, p = a.plot, form = p.in, v = p.apart, at = a.at, arms = null, cur = null, frame = null, last = form.from + (v.length - 1) * form.step, two = h('div', { class: 'td-ask__two td-ask__two--even' }), left = h('div'), found = a.grade === 'clear' || a.grade === 'hint', parts = found && a.parts.length ? a.parts : null;
    card.stage.append(two);
    if (U.arms) {
      two.append(left);
      arms = U.arms({ stage: left }, { label: 'Mean forearm path of strokes in and missed', h: function (w) { return Math.min(420, Math.max(280, w * .9)); } });
    }
    function show(t) {
      at = U.Kit.clamp(t, form.from, last);
      var k = U.Kit.clamp(Math.round((at - form.from) / form.step), 0, v.length - 1);
      if (arms) arms.update({ hand: p.ins[0].s.hand === 'left' ? 'left' : 'right', at: at, lines: [{ path: p.in, color: 'c1', dash: false, width: 3.4, alpha: 1, parts: parts, stick: true, s: null }, { path: p.miss, color: 'c2', dash: true, width: 3.4, alpha: 1, parts: parts, stick: true, s: null }] });
      if (cur) cur.set(at, [{ y: frame(v[k]), color: 'ink' }]);
      told.textContent = V.fmt(at, 2) + ' s: ' + Math.round(v[k]) + '° apart';
      side.setAttribute('aria-valuenow', at.toFixed(2)); side.setAttribute('aria-valuetext', told.textContent);
    }
    var told = h('p', { class: 'td-ask__at', lang: 'en' }), side = h('div', { class: 'td-plot', tabindex: '0', role: 'slider', 'aria-label': 'Time from the peak of the swing', 'aria-valuemin': form.from, 'aria-valuemax': last.toFixed(2) });
    two.append(h('div', { class: 'td-ask__apart' }, [told, side]));
    side.addEventListener('keydown', function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); show(at + d * form.step); } });
    sized(side, function (host, w) {
      var svg = V.svg(host, { w: w, h: 250, label: 'Degrees between the two mean paths over time' }), f = V.frame(svg, { m: { t: 12, r: 14, b: 28, l: 40 } }), x = V.linear([form.from, last], [f.x0, f.x1]), y = V.linear([0, Math.max(10, Math.max.apply(null, v) * 1.12)], [f.y0, f.y1]);
      (parts || []).forEach(function (q) { V.el('rect', { x: x(Math.max(form.from, q.from - form.step)), y: f.y1, width: x(Math.min(last, q.to + form.step)) - x(Math.max(form.from, q.from - form.step)), height: f.h, rx: 4, fill: 'var(--viz-hot-soft)' }, svg); });
      V.axes(svg, { x: null, y: y, frame: f, yTicks: 4, fmtY: function (t) { return t + '°'; } });
      V.el('line', { x1: f.x0, x2: f.x1, y1: f.y0, y2: f.y0, stroke: 'var(--c-axis)' }, svg);
      x.ticks(5).forEach(function (t) { mute(svg, x(t), f.y0 + 18, Math.abs(t) < 1e-9 ? 'peak' : V.fmt(t, 1) + ' s'); });
      V.el('line', { x1: x(0), x2: x(0), y1: f.y1, y2: f.y0, stroke: 'var(--c-axis)', 'stroke-dasharray': '4 3' }, svg);
      V.el('path', { d: 'M' + v.map(function (d, i) { return x(form.from + i * form.step).toFixed(1) + ' ' + y(d).toFixed(1); }).join('L'), fill: 'none', stroke: 'var(--ink-2)', 'stroke-width': 2.4, 'stroke-linejoin': 'round' }, svg);
      frame = y; cur = V.cursor(svg, { x: x, frame: f, onMove: show });
      show(at);
    });
    legend(card, [{ label: 'In, n ' + U.int(p.ins.length), kind: 'line', color: 'c1' }, { label: 'Missed, n ' + U.int(p.misses.length), kind: 'dash', color: 'c2' }]);
    return arms;
  };
})();
