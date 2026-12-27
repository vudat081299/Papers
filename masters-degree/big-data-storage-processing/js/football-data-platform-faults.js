/* masters-degree/big-data-storage-processing/js/football-data-platform-faults.js — hình viz-faults: tắt một máy, theo giây: lúc tắt, lúc hệ thống nhận ra, lúc đủ số.
   Số: D.faults (results/bench/F2, F4, F6, F7, series.csv). Giây 0 là lúc tắt; bốn lần thử dùng chung một thang. Vẽ một lần chạy; các lần khác nằm trong lời.
   Lời: texts "<mã>-say", "<mã>-note", "<mã>-1..3" (ba mốc). */
FDP.figure('viz-faults', function (fig, D, ctx) {
  'use strict';
  var V = ctx.V, h = ctx.h, F = D.faults, on = 'F7', k = 1, run = 0, T0 = -36, T1 = 152, n0 = function (v) { return v.toLocaleString('en-US'); }, r0 = Math.round;
  var f2 = F.F2, f4 = F.F4, f6 = F.F6, f7 = F.F7;
  /* hàng = [tên, đoạn[]]; đoạn = [từ, tới, kiểu, chữ]; kiểu: on máy chạy, app chạy và có app, off tắt, wait đứng, late làm bù; hoặc {ticks} mỗi vạch là một lượt xong */
  function dead(n) { return ['Máy ' + n, [[-35, 0, 'on'], [0, T1, 'off', 'tắt']]]; }
  function done(n) { return { ticks: f2.work[n].filter(function (d) { return d[1] && d[0] <= f2.end; }) }; }
  var CASES = {
    F7: { name: 'Máy đang chạy app', marks: [0, f7.app[0], f7.done[0]], end: f7.done[0],
      rows: [1, 2, 3].map(function (n) { return n === f7.dead ? ['Máy ' + n + ' · app ở đây', [[f7.from, 0, 'app'], [0, 110, 'off', 'tắt']]] : n === f7.new ? ['Máy ' + n + ' · app dời sang', [[f7.from, f7.app[0], 'on'], [f7.app[0], 110, 'app']]] : ['Máy ' + n, [[f7.from, 110, 'on']]]; })
        .concat([['Số mới ra màn hình', [[f7.from, 0, 'app'], [0, f7.app[0], 'wait', 'chưa có app'], [f7.app[0], f7.done[0], 'late', 'tính bù'], [f7.done[0], 110, 'app']]]]) },
    F4: { name: 'Một máy Kafka', marks: [0, f4.lost, f4.full], end: f4.done,
      rows: [['Kafka 1', [[f4.from, f4.done, 'on']]], ['Kafka 2', [[f4.from, 0, 'on'], [0, f4.back, 'off', 'tắt'], [f4.back, f4.done, 'on']]], ['Kafka 3', [[f4.from, f4.done, 'on']]], ['Nhận tin từ sân', [[f4.from, 0, 'app'], [0, f4.lost, 'wait'], [f4.lost, f4.done, 'app']]]] },
    F6: { name: 'Từng app một', marks: [0, f6.speed[0], f6.done], end: f6.done,
      rows: [['App lưu nguyên văn', [[f6.from, 0, 'app'], [f6.archive[0], f6.archive[1], 'off', 'tắt'], [f6.archive[1], f6.done, 'app']]], ['App tính lấn sân', [[f6.from, f6.speed[0], 'app'], [f6.speed[0], f6.speed[1], 'off', 'tắt'], [f6.speed[1], f6.done, 'app']]],
        ['Kafka giữ tin chờ', [[f6.from, f6.done, 'on']]], ['Mỗi lần có số mới', { ticks: f6.ticks.map(function (t) { return [t, 3]; }) }]] },
    F2: { name: 'Máy đang làm sạch dữ liệu', marks: [0, f2.seen, f2.end], end: f2.end, base: f2.baseEnd,
      rows: [['Máy 1: việc làm xong', done(1)], dead(2), ['Máy 3: việc làm xong', done(3)], ['Cả bước làm sạch', [[f2.from, 0, 'app'], [0, f2.seen, 'wait', 'chưa biết máy đã tắt'], [f2.seen, f2.end, 'late', 'làm lại phần thiếu']]]] }
  };
  V.ui(fig, { ui: [['div.k-btns', {}, ['div.k-btn-group', { role: 'group', 'aria-label': 'What we switched off' }].concat(Object.keys(CASES).map(function (c) { return ['button.k-btn.k-btn--sm', { type: 'button', 'data-c': c, 'aria-pressed': String(c === on) }, CASES[c].name]; }))]] });
  var say = h('p', { class: 'fdp-say', 'aria-live': 'polite' }), box = h('div'), steps = h('ol', { class: 'fdp-steps' }), note = h('p', { class: 'fdp-note' }), cells = [0, 1, 2].map(function () { var c = { b: h('b'), t: h('span') }; steps.appendChild(h('li', null, [c.b, c.t])); return c; });
  ctx.stage.append(say, box, steps, note);
  var FILL = { on: ['var(--viz-1)', 'var(--viz-3)'], app: ['var(--viz-4)', 'none'], off: ['var(--viz-bg)', 'var(--viz-axis)'], wait: ['var(--viz-hot-soft)', 'var(--c2)'], late: ['var(--viz-2)', 'none'] };
  function words() {
    var c = CASES[on], v = { app: f7.app[0].toFixed(1), app2: f7.app[1].toFixed(1), done: r0(f7.done[0]), done1: f7.done[0].toFixed(1), done2: f7.done[1].toFixed(1), end: r0(f7.replayEnd), sent: n0(f4.sent), kept: n0(f6.kept), lost: r0(f4.lost), wait: r0(Math.max.apply(0, f4.wait)), slow: r0(Math.max.apply(0, f4.slow)), full: r0(f4.full - f4.back), from: r0(f2.base), to: r0(f2.runs[1]), lo: r0(f2.runs[0]), hi: r0(f2.runs[2]), more: r0(f2.runs[1] - f2.base), rows: n0(f2.rows), again: f2.redone[1], new: f7.new, dead: f7.dead };
    ctx.say(say, on + '-say', v); ctx.say(note, on + '-note', v);
    cells.forEach(function (q, i) { q.b.textContent = i || on === 'F6' ? 'Giây ' + r0(c.marks[i]) : 'Giây 0'; ctx.say(q.t, on + '-' + (i + 1), v); });
  }
  function draw() {
    var c = CASES[on], w = V.innerW(box, 280, 720), wide = w > 560, L = wide ? 168 : 0, rh = wide ? 34 : 45, top = 44, H = top + rh * 4 + 24, X = V.linear([T0, T1], [L, w - 4]), now = T0 + (T1 - T0) * k;
    V.clear(box);
    var svg = V.svg(box, { w: w, h: H, minFont: true, label: CASES[on].name + ': ' + say.textContent }), y1 = top + rh * 4;
    for (var t = 0; t <= 150; t += 50) { V.el('line', { x1: X(t), x2: X(t), y1: top - 6, y2: y1, stroke: 'var(--viz-grid)' }, svg); V.text(svg, X(t), H - 6, t ? t + ' giây' : '0', { class: 'k-t-muted', 'text-anchor': t === 150 ? 'end' : 'middle' }); }
    var g = V.clip(svg, { x: 0, y: 0, width: Math.max(0, X(now)), height: H }, svg);
    c.rows.forEach(function (r, i) {
      var y = top + i * rh, by = wide ? y + 7 : y + 18, bh = 20, long = X(50) - X(0);
      if (r[1].ticks) {
        V.el('rect', { x: X(T0), y: by, width: X(c.end) - X(T0), height: bh, rx: 3, fill: 'var(--viz-1)' }, g);
        r[1].ticks.forEach(function (d) { V.el('rect', { x: X(d[0]) - 1.5, y: by + 2, width: Math.max(3, X(5) - X(0) - 1.5), height: bh - 4, rx: 1.5, fill: 'var(--viz-4)' }, g); });
        return;
      }
      r[1].forEach(function (s) {
        var a = X(Math.max(T0, s[0])), b = X(Math.min(T1, s[1]));
        V.el('rect', { x: a + .75, y: by, width: Math.max(2, b - a - 1.5), height: bh, rx: 3, fill: FILL[s[2]][0], stroke: FILL[s[2]][1], 'stroke-width': 1.25, 'stroke-dasharray': s[2] === 'off' ? '4 3' : null }, g);
        var snug = s[2] === 'off' && b - a < 80;                          // chỗ hẹp: né vạch mốc ở giữa
        if (s[3]) V.text(g, snug ? b - 6 : (a + b) / 2, by + 14.5, long < 110 && s[3].length > 18 ? 'đứng chờ' : s[3], { class: s[2] === 'off' ? 'k-t-muted' : null, 'text-anchor': snug ? 'end' : 'middle' });
      });
    });
    if (c.base) { V.el('line', { x1: X(c.base), x2: X(c.base), y1: 30, y2: top + rh * 3, stroke: 'var(--ink-2)', 'stroke-width': 1.5, 'stroke-dasharray': '2 3' }, svg); }
    var names = V.el('g', null, svg), px = -99, low = false;
    c.marks.forEach(function (m, i) {
      var x = X(m), first = !i; low = x - px < 21 && !low; px = x;
      if (m > now + .5) return;
      V.el('line', { x1: x, x2: x, y1: low ? 40 : 21, y2: y1, stroke: first ? 'var(--c2)' : 'var(--ink)', 'stroke-width': first ? 2 : 1.5 }, svg);
      V.el('circle', { cx: x, cy: low ? 31 : 12, r: 9.5, fill: 'var(--ink)' }, svg);
      V.text(svg, x, (low ? 31 : 12) + 4.2, String(i + 1), { class: 'fdp-num', 'text-anchor': 'middle' });
    });
    svg.appendChild(names);
    c.rows.forEach(function (r, i) { V.text(names, 0, top + i * rh + (wide ? 22 : 13), r[0], { class: (i === 3 ? 'k-t-strong' : '') + ' k-t-halo' }); });
    if (c.base) V.text(svg, X(c.base) + 5, 39, wide ? 'không mất máy thì xong ở đây' : 'lẽ ra xong', { class: 'k-t-muted' });
  }
  Kit.$$('button[data-c]', fig).forEach(function (b) { b.addEventListener('click', function () {
    on = b.getAttribute('data-c'); Kit.$$('button[data-c]', fig).forEach(function (q) { q.setAttribute('aria-pressed', String(q === b)); });
    words(); var me = ++run; V.tween(.19, 1, 1800, function (v) { if (me === run) { k = v; draw(); } });
  }); });
  words(); draw(); V.onResize(box, draw);
  V.legend(ctx.stage, [{ label: 'Đang làm việc', color: 'viz-4' }, { label: 'Máy vẫn bật', color: 'viz-1' }, { label: 'Đứng chờ', color: 'viz-hot-soft' }, { label: 'Máy hoặc app đang tắt', kind: 'dash', color: 'viz-axis' }]);
  V.hold([say, steps, note], function (snap) { var a = on; Object.keys(CASES).forEach(function (c) { on = c; words(); snap(); }); on = a; words(); });
});
