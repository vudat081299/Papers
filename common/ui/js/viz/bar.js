/* viz/bar.js — biểu đồ cột ngang (xác suất token, điểm attention…).
   const chart = V.bars(container, values, {labels, max, fmt, color, colors, highlight, accent, w, rowH, barH, label});
     w: bề rộng viewBox (mặc định 560). Khung hẹp hơn w thì hình tự vẽ lại ở bề rộng thật của khung, nên chữ không co theo.
     fmt(v): chữ của số; bỏ trống: số nguyên thì không có phần lẻ, còn lại tối đa 3 chữ số thập phân, mọi thanh cùng số chữ số.
     barH: độ dày thanh (mặc định rowH − 8), canh giữa hàng.
     color: màu mọi thanh (mặc định c1); colors[i]: màu riêng thanh i; highlight: thanh nhấn, màu accent (mặc định c2), nhãn và số đậm lên.
     card: true hoặc chữ tiêu đề — các thanh nằm trong một thẻ, nhãn và số ở phía trên thanh (rowH mặc định 38, không cần labelW).
     limit: v — vạch đứt xuyên các thanh (sức chứa, ngưỡng); thanh vượt mang màu accent, phần quá vạch nhạt đi. Đổi được ở update.
   chart.update(values, {highlight, marks, limit}) vẽ lại tại chỗ (thanh có chuyển động độ dài); marks: [v…] vòng tròn nhỏ trên từng thanh, giá trị thứ hai để so
     (null = không vẽ; chỉ ở dạng card). Nhãn dài bị cắt bằng "…". */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  /** Số chữ số thập phân cần để ghi mọi giá trị: số nguyên 0; dưới 10 (xác suất, điểm) 3; lớn hơn thì đúng số chữ số đang có, tối đa 2. */
  function digits(vals) {
    var v = vals.filter(isFinite), top = Math.max.apply(null, v.map(Math.abs).concat(0));
    if (v.every(function (x) { return Math.abs(x - Math.round(x)) < 1e-9; })) return 0;
    if (top < 10) return 3;
    return v.every(function (x) { return Math.abs(x * 10 - Math.round(x * 10)) < 1e-6; }) ? 1 : 2;
  }
  V.bars = function (container, values, o) {
    o = o || {};
    var n = values.length, card = !!o.card, pad = 16, head = typeof o.card === 'string' ? 40 : card ? 12 : 4, full = o.w || 560;
    var rowH = o.rowH || (card ? 38 : 26), barH = o.barH || (card ? 10 : rowH - 8), by = card ? 18 : (rowH - barH) / 2, rx = Math.min(5, card ? barH / 2 : barH / 3);
    var h = n * rowH + head + (card ? 8 : 4), labW = card ? pad : o.labelW || 110, valW = card ? pad : 56, last = {}, dig = 0, w, len, rows, lim;
    var svg = V.svg(container, { w: full, h: h, label: o.label || 'Bar chart' });
    function show(v) { return V.minus(o.fmt ? o.fmt(v) : V.fmt(v, dig)); }
    function fit() { return container && container.clientWidth ? V.innerW(container, Math.min(160, full), full) : w || full; }
    function build() {
      w = fit(); rows = [];
      V.clear(svg);
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h); svg.setAttribute('width', w); svg.W = w;
      if (!card) valW = Math.max(56, 12 + 6.7 * Math.max.apply(null, values.map(function (v) { return show(v).length; }).concat(0)));
      len = Math.max(20, w - labW - valW);
      if (card) V.card(svg, 1, 1, w - 2, n * rowH + head + 2, { r: 10 });
      if (head === 40) V.text(svg, pad, 25, o.card, { class: 'k-t-strong' });
      for (var i = 0; i < n; i++) {
        var g = V.el('g', { transform: 'translate(0,' + (head + i * rowH) + ')' }, svg);
        var lab = String((o.labels || [])[i] == null ? i : o.labels[i]);
        if (!card && lab.length > 16) lab = lab.slice(0, 15) + '…';
        var labT = V.text(g, card ? pad : labW - 8, card ? 12 : rowH / 2 + 4, lab, { 'text-anchor': card ? 'start' : 'end', class: 'k-t-mono' });
        V.el('rect', { x: labW, y: by, width: len, height: barH, rx: rx, class: 'k-track' }, g);
        var bar = V.el('rect', { x: labW, y: by, width: 0, height: barH, rx: rx }, g);
        bar.style.transition = 'width .25s var(--ease)';
        var over = V.el('rect', { x: labW, y: by, width: 0, height: barH, rx: rx, 'fill-opacity': .36 }, g);
        g.insertBefore(over, bar);
        var val = V.text(g, card ? w - pad : w - valW + 6, card ? 12 : rowH / 2 + 4, '', { class: 'k-t-mono', 'text-anchor': card ? 'end' : 'start' });
        rows.push({ g: g, bar: bar, over: over, val: val, lab: labT });
      }
      lim = V.el('line', { class: 'k-bar-limit k-dash-flow', y1: head - 2, y2: head + n * rowH + 2, style: '--c: ' + V.css(!o.accent || o.accent === 'viz-hot' ? 'c2' : o.accent) }, svg);
    }
    function update(vals, opt) {
      opt = last = opt || {};
      dig = Math.max(dig, digits(vals));   // chỉ tăng: kéo thanh trượt thì số chữ số không nhảy qua lại
      if ('limit' in opt) o.limit = opt.limit;
      var L = o.limit, max = o.max || Math.max.apply(null, vals.map(Math.abs).concat([1e-9], L == null ? [] : L * 1.12)), lx = L == null ? 0 : len * Math.min(1, L / max);
      lim.style.display = L == null ? 'none' : ''; lim.setAttribute('x1', labW + lx); lim.setAttribute('x2', labW + lx);
      var hl = opt.highlight != null ? opt.highlight : o.highlight;
      vals.forEach(function (v, i) {
        if (!rows[i]) return;
        var bw = len * Math.abs(v) / max, past = L != null && Math.abs(v) > L;
        rows[i].bar.setAttribute('width', past ? lx : bw); rows[i].over.setAttribute('width', past ? bw : 0);
        var c = i === hl || past ? o.accent || 'c2' : (o.colors || [])[i] || o.color || 'c1';
        if (rows[i].c !== c) { rows[i].c = c; rows[i].bar.setAttribute('fill', V.tone(rows[i].g, c, 'x')); rows[i].over.style.fill = V.css(c); }
        [rows[i].lab, rows[i].val].forEach(function (t) { t.classList.toggle('k-t-on', i === hl); });
        if (rows[i].mark) rows[i].mark.remove();
        var m = card && opt.marks ? opt.marks[i] : null;
        rows[i].mark = m == null ? null : V.marker(rows[i].g, 'ring', labW + len * Kit.clamp(m / max, 0, 1), by + barH / 2, { r: 5.5, color: 'viz-ink' });
        rows[i].val.textContent = show(v);
      });
    }
    dig = digits(values);
    build(); update(values);
    if (container && container.nodeType === 1) {
      var ro = new ResizeObserver(function () {
        if (!svg.isConnected) return ro.disconnect();
        if (container.clientWidth && Math.abs(fit() - w) > 1) { build(); update(values, last); }
      });
      ro.observe(container);
    }
    return { el: svg, update: function (v, opt) { values = v; update(v, opt); } };
  };
})(window.Kit);
