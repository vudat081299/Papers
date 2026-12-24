/* viz/bar.js — biểu đồ cột ngang (xác suất token, điểm attention…).
   const chart = V.bars(container, values, {labels, max, fmt, color, colors, highlight, accent, w, rowH, label});
     color: màu mọi thanh (mặc định c1); colors[i]: màu riêng thanh i; highlight: thanh nhấn, màu accent (mặc định c2), nhãn và số đậm lên.
   chart.update(values, {highlight}) vẽ lại tại chỗ (thanh có chuyển động độ dài). Nhãn dài bị cắt bằng "…". */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.bars = function (container, values, o) {
    o = o || {};
    var n = values.length, rowH = o.rowH || 26, w = o.w || 560, labW = o.labelW || 110, valW = 56;
    var svg = V.svg(container, { w: w, h: n * rowH + 8, label: o.label || 'Bar chart' });
    var rows = [];
    for (var i = 0; i < n; i++) {
      var g = V.el('g', { transform: 'translate(0,' + (4 + i * rowH) + ')' }, svg);
      var lab = String((o.labels || [])[i] == null ? i : o.labels[i]);
      if (lab.length > 16) lab = lab.slice(0, 15) + '…';
      var labT = V.text(g, labW - 8, rowH / 2 + 4, lab, { 'text-anchor': 'end', class: 'k-t-mono' });
      V.el('rect', { x: labW, y: 4, width: w - labW - valW, height: rowH - 8, rx: Math.min(5, (rowH - 8) / 3), class: 'k-track' }, g);
      var bar = V.el('rect', { x: labW, y: 4, width: 0, height: rowH - 8, rx: Math.min(5, (rowH - 8) / 3) }, g);
      bar.style.transition = 'width .25s var(--ease)';
      var val = V.text(g, w - valW + 6, rowH / 2 + 4, '', { class: 'k-t-mono' });
      rows.push({ g: g, bar: bar, val: val, lab: labT });
    }
    function update(vals, opt) {
      opt = opt || {};
      var max = o.max || Math.max.apply(null, vals.map(Math.abs).concat([1e-9]));
      var hl = opt.highlight != null ? opt.highlight : o.highlight;
      vals.forEach(function (v, i) {
        if (!rows[i]) return;
        rows[i].bar.setAttribute('width', Math.max(0, (w - labW - valW) * Math.abs(v) / max));
        var c = i === hl ? o.accent || 'c2' : (o.colors || [])[i] || o.color || 'c1';
        if (rows[i].c !== c) { rows[i].c = c; rows[i].bar.setAttribute('fill', V.tone(rows[i].g, c, 'x')); }
        [rows[i].lab, rows[i].val].forEach(function (t) { t.classList.toggle('k-t-on', i === hl); });
        rows[i].val.textContent = V.minus((o.fmt || function (x) { return V.fmt(x, 3); })(v));
      });
    }
    update(values);
    return { el: svg, update: function (v, opt) { values = v; update(v, opt); } };
  };
})(window.Kit);
