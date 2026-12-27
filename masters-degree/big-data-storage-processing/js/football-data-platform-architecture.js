/* masters-degree/big-data-storage-processing/js/football-data-platform-architecture.js — hình viz-architecture: sơ đồ Lambda, đường nào sáng trước, trong, sau trận; bấm một thành phần xem nó làm gì và hỏng thì sao.
   Nguồn: docs/architecture.md mục 2, 2.1, 4, 8. Lời của từng thành phần: texts "<id>-role", "<id>-fail" trong JSON. */
FDP.figure('viz-architecture', function (fig, D, ctx) {
  'use strict';
  var V = ctx.V, h = ctx.h, phase = 'before', on = 'hdfs', ids = {};
  /* [id, tên, dòng nhỏ, cột & hàng ở màn rộng, cột & hàng ở màn hẹp] */
  var NODES = [['files', 'File trận cũ', D.matches.all.toLocaleString('en-US') + ' trận', 0, 0, 0, 0], ['hdfs', 'HDFS', 'kho gốc', 1, 0, 0, 1], ['batch', 'Spark, lô', 'tính cả mùa', 2, 0, 0, 2], ['trino', 'Trino', 'hỏi tự do', 4, 0, 0, 3.1],
    ['replay', 'Bộ phát lại', 'trận đang đá', 0, 2, 1, 0], ['kafka', 'Kafka', 'hàng đợi sự kiện', 1, 2, 1, 1], ['stream', 'Spark, luồng', 'tính từng phút', 2, 2, 1, 2], ['cassandra', 'Cassandra', 'đáp án có sẵn', 3, 1, 1, 3.1], ['dash', 'Dashboard', 'ban huấn luyện', 4, 1, .5, 4.2]];
  /* [từ, tới, pha sáng, chữ trên dây] */
  var EDGES = [['files', 'hdfs', 'before'], ['hdfs', 'batch', 'before after'], ['batch', 'cassandra', 'before after'], ['hdfs', 'trino', 'before after'], ['trino', 'dash', 'before after'], ['cassandra', 'dash', 'before during after'],
    ['replay', 'kafka', 'during'], ['kafka', 'stream', 'during'], ['stream', 'cassandra', 'during'], ['kafka', 'hdfs', 'during', 'lưu nguyên văn'], ['hdfs', 'stream', 'during', 'mức thường']];
  V.ui(fig, { head: h('div', { class: 'k-btn-group', role: 'group', 'aria-label': 'Match phase' }, [['before', 'Trước trận'], ['during', 'Trong trận'], ['after', 'Sau trận']].map(function (p) { return h('button', { class: 'k-btn k-btn--sm', type: 'button', 'data-p': p[0], 'aria-pressed': String(p[0] === phase) }, p[1]); })) });
  var lead = h('p', { class: 'fdp-note', style: 'margin-top: 0 !important' }), box = h('div'), name = h('p', { class: 'fdp-say' }), role = h('p', { class: 'fdp-note' }), fail = h('p', { class: 'fdp-note' });
  ctx.stage.append(lead, box, h('div', { class: 'k-viz__card', style: 'margin-top: var(--s3)' }, [name, role, fail]));
  function words() { ctx.say(lead, phase); name.textContent = NODES.filter(function (n) { return n[0] === on; })[0][1]; ctx.say(role, on + '-role'); ctx.say(fail, on + '-fail'); }
  var dots = [], loop = V.loop(function (dt, t) {
    dots.forEach(function (d) { var q = ((t * 70 + d.at) % d.len), p = d.path.getPointAtLength(q); d.el.setAttribute('cx', p.x); d.el.setAttribute('cy', p.y); });
  }, box), rest = 0;
  function flow(ms) { if (V.reduced) return; loop.start(); clearTimeout(rest); if (ms) rest = setTimeout(function () { loop.stop(); }, ms); }
  function draw() {
    var w = V.innerW(box, 280, 720), wide = w >= 560, nw = wide ? 116 : Math.min(140, (w - 34) / 2), nh = wide ? 54 : 50, H = wide ? 284 : 372, live = {};
    V.clear(box); dots = [];
    var svg = V.svg(box, { w: w, h: H, minFont: true, label: 'Sơ đồ hệ thống, pha ' + fig.querySelector('[data-p=' + phase + ']').textContent });
    NODES.forEach(function (n) {
      ids[n[0]] = wide ? { x: 4 + nw / 2 + n[3] * (w - nw - 8) / 4, y: 40 + n[4] * 104 } : { x: 12 + nw / 2 + n[5] * (w - nw - 16), y: 30 + n[6] * 74 };
    });
    var under = V.el('g', null, svg), lit = V.el('g', null, svg), over = V.el('g', null, svg);
    EDGES.forEach(function (e) {
      var a = ids[e[0]], b = ids[e[1]], act = e[2].split(' ').indexOf(phase) >= 0, d, dx = b.x - a.x, dy = b.y - a.y, sx = Math.sign(dx), sy = Math.sign(dy), ha = nw / 2, hb = nh / 2;
      if (act) live[e[0]] = live[e[1]] = 1;
      if (wide && e[0] === 'hdfs' && e[1] === 'trino') d = 'M' + a.x + ' ' + (a.y - hb) + 'C' + a.x + ' ' + (a.y - 58) + ' ' + b.x + ' ' + (b.y - 58) + ' ' + b.x + ' ' + (b.y - hb - 4);
      else if (!wide && e[0] === 'hdfs' && e[1] === 'trino') d = 'M' + (a.x - ha) + ' ' + a.y + 'C' + (a.x - ha - 16) + ' ' + a.y + ' ' + (a.x - ha - 16) + ' ' + b.y + ' ' + (b.x - ha - 4) + ' ' + b.y;
      else if (Math.abs(dy) < 8) d = 'M' + (a.x + sx * ha) + ' ' + a.y + 'H' + (b.x - sx * (ha + 5));
      else if (Math.abs(dx) < 8) d = 'M' + a.x + ' ' + (a.y + sy * hb) + 'V' + (b.y - sy * (hb + 5));
      else if (wide && e[1] !== 'stream') { var y1 = a.y, y2 = b.y + (e[1] === 'dash' ? sy * -8 : e[1] === 'cassandra' ? sy * -8 : 0), x1 = a.x + ha, x2 = b.x - ha - 5, m = (x1 + x2) / 2; if (e[0] === 'trino') { d = 'M' + x1 + ' ' + y1 + 'C' + b.x + ' ' + y1 + ' ' + b.x + ' ' + y1 + ' ' + b.x + ' ' + (b.y - hb - 5); } else d = 'M' + x1 + ' ' + y1 + 'C' + b.x + ' ' + y1 + ' ' + b.x + ' ' + y1 + ' ' + b.x + ' ' + (b.y - sy * (hb + 5)); }
      else if (wide) d = 'M' + (a.x + ha * .6) + ' ' + (a.y + hb) + 'L' + (b.x - ha * .5) + ' ' + (b.y - hb - 5);
      else d = 'M' + (a.x + sx * ha * .55) + ' ' + (a.y + hb) + 'L' + (b.x - sx * ha * .55) + ' ' + (b.y - hb - 5);
      var p = V.el('path', { d: d, fill: 'none', stroke: act ? 'var(--c1)' : 'var(--viz-mute)', 'stroke-width': act ? 2.5 : 1.25, 'stroke-dasharray': act ? null : '3 4', 'marker-end': V.arrow(svg, { color: act ? 'c1' : 'viz-mute', size: act ? 4 : 6 }) }, act ? lit : under);
      if (!act) return;
      var len = p.getTotalLength(), n = Math.max(1, Math.round(len / 60));
      for (var i = 0; i < n; i++) { var at = len * (i + .5) / n, q = p.getPointAtLength(at); dots.push({ path: p, len: len, at: at, el: V.el('circle', { r: 3.5, cx: q.x, cy: q.y, fill: 'var(--c1)', stroke: 'var(--viz-bg)', 'stroke-width': 1.5 }, lit) }); }
      if (e[3]) {
        var c = p.getPointAtLength(len * (e[0] === 'kafka' && wide ? .5 : wide ? .5 : .5));
        V.text(over, wide ? c.x + (e[0] === 'kafka' ? -8 : 10) : c.x, wide ? c.y + 4 : c.y + (e[0] === 'kafka' ? -8 : 4), wide || e[0] !== 'kafka' ? e[3] : '', { class: 'k-t-muted k-t-halo', 'text-anchor': wide ? (e[0] === 'kafka' ? 'end' : 'start') : 'middle' });
      }
    });
    NODES.forEach(function (n) {
      var p = ids[n[0]], x = p.x - nw / 2, y = p.y - nh / 2, sel = n[0] === on, g = FDP.hit(svg, [x, y, nw, nh], n[1] + ': ' + n[2], function () { on = n[0]; words(); draw(); });
      g.insertBefore(V.el('rect', { x: x, y: y, width: nw, height: nh, rx: 8, fill: sel ? 'var(--viz-hot-soft)' : live[n[0]] ? 'var(--viz-card)' : 'var(--viz-bg)', stroke: sel ? 'var(--c2)' : live[n[0]] ? 'var(--viz-4)' : 'var(--viz-edge)', 'stroke-width': sel ? 2.5 : live[n[0]] ? 1.75 : 1.25 }), g.firstChild);
      V.text(g, p.x, p.y - 2, n[1], { class: live[n[0]] || sel ? 'k-t-strong' : null, 'text-anchor': 'middle' });
      V.text(g, p.x, p.y + 15, n[2], { class: 'k-t-muted', 'text-anchor': 'middle' });
    });
  }
  Kit.$$('[data-p]', fig).forEach(function (b) { b.addEventListener('click', function () { phase = b.getAttribute('data-p'); Kit.$$('[data-p]', fig).forEach(function (q) { q.setAttribute('aria-pressed', String(q === b)); }); words(); draw(); flow(9000); }); });
  box.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') flow(0); });
  box.addEventListener('pointerleave', function () { clearTimeout(rest); loop.stop(); });
  words(); draw(); V.onResize(box, draw);
  V.legend(ctx.stage, [{ label: 'Đường đang chạy', kind: 'line', color: 'c1' }, { label: 'Đường đang nghỉ', kind: 'dash', color: 'viz-mute' }]);
  V.hold([lead, role, fail], function (snap) { var a = phase, b = on; NODES.forEach(function (n, i) { on = n[0]; phase = ['before', 'during', 'after'][i % 3]; words(); snap(); }); phase = a; on = b; words(); });
});
