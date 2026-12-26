/* Mô hình 3 — trung bình cộng, trung vị, yếu vị của xưởng 11 người khi chỉ lương chủ xưởng đổi (số minh hoạ, triệu đồng/tháng). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var F = window.LIE_FMT;
  var STAFF = [['Công nhân', 8], ['Công nhân', 8], ['Công nhân', 8], ['Công nhân', 8], ['Công nhân', 8], ['Tổ trưởng', 12], ['Tổ trưởng', 12], ['Kế toán', 15], ['Thợ cả', 18], ['Quản đốc', 25]];
  window.LIE_LAB(Kit, 'lab-avg', {
    ranges: [['s', 'Lương chủ xưởng', 25, 400, 5, 150, function (v) { return F(v) + ' tr'; }]],
    reads: [['mean', 'Trung bình cộng', '', 1], ['med', 'Trung vị'], ['mode', 'Yếu vị'], ['below', 'Dưới mức trung bình']],
    draw: function (k, w) {
      var V = k.V, rows = STAFF.concat([['Chủ xưởng', k.v.s]]), vals = rows.map(function (r) { return r[1]; }).sort(function (a, b) { return a - b; });
      var mean = vals.reduce(function (a, b) { return a + b; }, 0) / vals.length, med = vals[(vals.length - 1) / 2], seen = {}, mode = vals[0], most = 0;
      vals.forEach(function (v) { seen[v] = (seen[v] || 0) + 1; if (seen[v] > most) { most = seen[v]; mode = v; } });
      k.out('mean', F(mean, 1) + ' tr'); k.out('med', F(med) + ' tr'); k.out('mode', F(mode) + ' tr');
      k.out('below', vals.filter(function (v) { return v < mean; }).length + ' / ' + vals.length);
      var row = 23, s = k.svg(w, 46 + rows.length * row + 6), f = V.frame(s, { m: { t: 46, r: 40, b: 6, l: 82 } }), x = V.linear([0, Math.max(k.v.s, 25)], [f.x0, f.x1]);
      var xm = x(mean), xd = x(med), tone = V.tone(s, 'c1', 'x');
      V.el('line', { x1: xd, x2: xd, y1: 28, y2: f.y0, stroke: V.css('viz-ink'), 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, s);
      V.el('line', { x1: xm, x2: xm, y1: 8, y2: f.y0, stroke: V.css('c2'), 'stroke-width': 2.25 }, s);
      rows.forEach(function (r, i) {
        var y = f.y1 + i * row, boss = i === rows.length - 1;
        V.text(s, 2, y + 15, r[0], { class: boss ? 'k-t-strong' : 'k-t-muted' });
        V.el('rect', { x: f.x0, y: y + 4, width: Math.max(1, x(r[1]) - f.x0), height: 15, rx: 3, fill: boss ? tone : V.tint('c1', 38) }, s);
        var lx = x(r[1]) + 6, lw = F(r[1]).length * 7;   // số không đè lên hai vạch: chạm vạch nào thì sang phải vạch ấy
        [xd, xm].sort(function (a, b) { return a - b; }).forEach(function (q) { if (lx < q + 4 && lx + lw > q - 4) lx = q + 5; });
        V.text(s, lx, y + 15, F(r[1]), { class: 'k-t-mono k-t-halo' });
      });
      V.labels(s, [{ x: xm, y: 12, r: 1, text: 'trung bình cộng ' + F(mean, 1), prefer: ['e', 'w'], color: 'c2' }, { x: xd, y: 32, r: 1, text: 'trung vị ' + F(med), prefer: ['e', 'w'], class: 'k-t-muted' }],
        { segs: [[xm, 8, xm, f.y0, 2], [xd, 28, xd, f.y0, 2]], box: { x0: 1, y0: 1, x1: s.W - 1, y1: 44 } });
    }
  });
});
