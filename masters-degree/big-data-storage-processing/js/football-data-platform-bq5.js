/* masters-degree/big-data-storage-processing/js/football-data-platform-bq5.js — hình viz-bq5: ba đầu mối tấn công của đối thủ; bấm một tên ra bản đồ nhận bóng, đặt cạnh người cùng vị trí ở đội khác. */
FDP.figure('viz-bq5', function (fig, D, ctx) {
  'use strict';
  var V = ctx.V, h = ctx.h, O = D.opponents, cur = 0, who = 0, FROM = 40;
  var BX = [[0, 60], [60, 80], [80, 120]], BAND = ['phần sân nhà', 'ngay trên vạch giữa sân', '35 m cuối'];
  V.ui(fig, { ui: [V.ui.controls([['label.k-control', ['span.k-control__label', 'Đối thủ'], ['select.k-select', { 'data-opp': '' }].concat(O.map(function (x, i) { return ['option', i ? { value: i } : { value: i, selected: '' }, x.name + ' · ' + FDP.date(x.date)]; }))]])] });
  var say = h('p', { class: 'fdp-say' }), bars = h('div'), sub = h('p', { class: 'fdp-note' }), duo = h('div', { class: 'fdp-duo', style: 'margin-top: var(--s4)' }), rest = h('span', { class: 'fdp-team' }), more = h('button', { class: 'k-btn k-btn--sm', type: 'button' });
  var row = h('div', { class: 'fdp-row' }, [more, rest]), maps = [0, 1].map(function () { var c = { t: h('p', { class: 'fdp-team' }), box: h('div') }; duo.appendChild(h('div', null, [c.t, c.box])); return c; });
  ctx.stage.append(say, bars, sub, duo, row);
  var tip = V.tip(ctx.stage);
  function P() { return O[cur].hubs[who]; }
  function open(cell) { var p = P(); FDP.drill({ fig: fig, opp: O[cur], bq: 'BQ5', who: p.name, cell: cell, title: p.name + (cell ? ' · ô đang chọn' : ' · các đợt có mặt') }); }
  function drawBars() {
    var w = V.innerW(bars, 280, 720), H = O[cur].hubs, rh = 46, nw = w < 480 ? 128 : 170;
    V.clear(bars);
    var svg = V.svg(bars, { w: w, h: rh * 3 + 20, minFont: true, label: H.map(function (p) { return p.name + ' ' + FDP.pct(p.share); }).join(', ') }), x = V.linear([0, 1], [nw, w - 46]);
    H.map(function (p, i) { return i; }).sort(function (a, b) { return H[b].share - H[a].share; }).forEach(function (i, r) {
      var p = H[i], y = r * rh, on = i === who, g = FDP.hit(svg, [0, y + 1, w, rh - 3], p.name + ': ' + FDP.pct(p.share), function () { who = i; all(); });
      if (on) V.el('rect', { x: 0, y: y + 1, width: w, height: rh - 3, rx: 6, fill: 'var(--viz-hot-soft)' }, g);
      V.text(g, 10, y + rh / 2 + 4, p.name, { class: on ? 'k-t-strong' : null });
      V.el('rect', { class: 'k-track', x: x(0), y: y + 12, width: x(1) - x(0), height: rh - 25, rx: 4 }, g);
      V.el('rect', { x: x(0), y: y + 12, width: x(p.share) - x(0), height: rh - 25, rx: 4, fill: on ? 'var(--viz-hot)' : 'var(--viz-3)' }, g);
      V.el('path', { d: 'M' + x(p.share - p.ci) + ' ' + (y + rh / 2 - 1) + 'H' + x(Math.min(1, p.share + p.ci)), stroke: 'var(--ink)', 'stroke-width': 2, fill: 'none' }, g);
      V.text(g, w - 4, y + rh / 2 + 5, FDP.pct(p.share), { class: 'fdp-big', 'text-anchor': 'end' });
    });
    [0, .5, 1].forEach(function (v) { V.text(svg, x(v), rh * 3 + 13, v === 1 ? 'mọi đợt' : v ? (w < 480 ? 'một nửa' : 'một nửa số đợt') : '0', { class: 'k-t-muted', 'text-anchor': v === 1 ? 'end' : v ? 'middle' : 'start' }); });
  }
  function heat(c, vals, max, live) {
    var w = V.innerW(c.box, 250, 420), k = w / 80, p = P(), z = p.zone, bx = BX[Math.floor(z[0] / 5)], l = z[0] % 5;
    V.clear(c.box);
    var svg = V.svg(c.box, { w: w, h: (120 - FROM) * k + 12, minFont: true, label: c.t.textContent }), s = FDP.pitch(svg, { x: 0, y: 11, w: w, from: FROM, to: 120 });
    vals.forEach(function (v, i) {
      var gx = Math.floor(i / 8), gy = i % 8, x = s.X(gy * 10), y = s.Y(gx * 10 + 10);
      if (gx * 10 < FROM || v < .25) return;
      var lv = Math.min(5, Math.max(1, Math.ceil(v / max * 5))), r = { x: x + 1.5, y: y + 1.5, width: 10 * k - 3, height: 10 * k - 3, rx: 3, fill: 'var(--viz-' + lv + ')' };
      if (!live) { V.el('rect', r, svg); return; }
      var g = FDP.hit(svg, [x + 1, y + 1, 10 * k - 2, 10 * k - 2], v + ' lần nhận bóng ở ô này', function () { open([gx, gy]); });
      g.insertBefore(V.el('rect', r), g.firstChild);
      g.addEventListener('pointerenter', function () { var a = g.getBoundingClientRect(), b = ctx.stage.getBoundingClientRect(); tip.show(a.left - b.left + a.width / 2, a.top - b.top, v + ' lần'); });
      g.addEventListener('pointerleave', function () { tip.hide(); });
    });
    svg.appendChild(s.lines); s.lines.setAttribute('pointer-events', 'none');
    if (z[3]) V.el('rect', { x: s.X(FDP.LANE_Y[l]) + 1.5, y: s.Y(bx[1]) + 1.5, width: (FDP.LANE_Y[l + 1] - FDP.LANE_Y[l]) * k - 3, height: (bx[1] - Math.max(FROM, bx[0])) * k - 3, rx: 4, fill: 'none', stroke: live ? 'var(--c2)' : 'var(--ink-3)', 'stroke-width': live ? 3.5 : 2, 'stroke-dasharray': live ? null : '5 4', 'pointer-events': 'none' }, svg);
  }
  function words() {
    var o = O[cur], p = P(), z = p.zone;
    ctx.say(say, 'names', { team: o.name });
    ctx.say(sub, z[3] ? 'zone' : 'no-zone', { name: p.name, zone: FDP.LANES[z[0] % 5] + ', ' + BAND[Math.floor(z[0] / 5)], share: FDP.pct(z[1]), base: FDP.pct(z[2]), played: p.played[0], all: p.played[1] });
    var deep = p.grid.slice(0, FROM / 10 * 8).reduce(function (a, b) { return a + b; }, 0);
    maps[0].t.textContent = p.name + ': ' + p.receipts + ' lần nhận bóng';
    maps[1].t.textContent = 'Người cùng vị trí, cùng số lần';
    rest.textContent = deep ? deep + ' lần nhận sâu ở sân nhà, không vẽ' : '';
    more.textContent = 'Xem ' + p.attacks + ' đợt có ' + p.name;
  }
  function drawMaps() {
    var p = P(), base = p.base.map(function (v) { return v / 10000 * p.receipts; }), max = Math.max.apply(null, p.grid.concat(base));
    heat(maps[0], p.grid, max, true); heat(maps[1], base, max, false);
  }
  function all() { words(); drawBars(); drawMaps(); }
  all();
  more.addEventListener('click', function () { open(null); });
  fig.querySelector('[data-opp]').addEventListener('change', function (e) { cur = +e.target.value; who = 0; all(); });
  V.onResize(duo, function () { drawBars(); drawMaps(); });
  V.legend(ctx.stage, [{ label: 'Ít lần nhận', color: 'viz-1' }, { label: 'Nhiều lần nhận', color: 'viz-5' }, { label: 'Khu nên chặn', kind: 'box', color: 'c2' }]);
  V.hold([say, sub, maps[0].t, row], function (snap) { var a = cur, b = who; for (cur = 0; cur < O.length; cur++) for (who = 0; who < 3; who++) { words(); snap(); } cur = a; who = b; words(); });
});
