/* pages/js/tennis-dashboard-spots.js — đứng đâu thì hỏng: sân thuận và sân trái cạnh nhau, mỗi ô ghi tỉ lệ hỏng, cuối hàng là cả hàng. Chỉ tô san hô ô hỏng nhiều hơn mức chung của chính loại cú ấy. Khung đậm: chỗ đang nói tới; số đậm: ô khác hẳn.
   TD.ui.spots(chỗ đặt) → {update(TD.insight.spots(các buổi), {hand, kind, zone} đang nói tới | null)}. Lưới ở phía trên. Người chơi cầm vợt cả hai tay: mỗi tay một hàng sân, sân ghi tay nào. Màn hẹp: mỗi sân một hàng.
   Loại cú có why (thiếu video, chấm dở, ít kết quả) thì không vẽ sân; update trả về các loại ấy để thẻ nói lý do. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats;
  // HOT: hơn mức chung từng này thì đậm nhất
  var SIDES = ['left', 'middle', 'right'], ROWS = [['inside', 'Inside', 58], ['near', '0–1 m', 42], ['mid', '1–2 m', 42], ['far', 'Over 2 m', 42]], GAP = 3, HOT = .15, HEAD = 16, ALL = 38;

  U.spots = function (stage) {
    var h = U.h, V = U.V, host = h('div', { class: 'td-spots' }), list = [], at = null, both = false;
    stage.append(host);
    V.onResize(host, paint);

    function court(svg, k, x0, w, top) {
      var cw = (w - ALL - 2 * GAP) / 3, y = top, base, tight = narrow(w), name = U.askKind(k, both);
      V.text(svg, x0, top - 11, tight ? U.KIND[k.kind].label : name, { class: 'td-spots__name' });
      if (tight) y += 16;
      if (tight && both) V.text(svg, x0, top + 6, k.hand + ' hand', { class: 'k-t-muted' });
      V.text(svg, tight && !both ? x0 : x0 + w, tight ? top + 6 : top - 11, U.pct(k.rate) + ' missed', { class: 'k-t-muted', 'text-anchor': tight && !both ? 'start' : 'end' });
      SIDES.forEach(function (side, j) { V.text(svg, x0 + j * (cw + GAP) + cw / 2, y + 9, side, { class: 'k-t-muted', 'text-anchor': 'middle' }); });
      V.text(svg, x0 + w - ALL / 2, y + 9, 'all', { class: 'k-t-muted', 'text-anchor': 'middle' });
      y += HEAD;
      ROWS.forEach(function (r, i) {
        if (i === 1) { base = y + 1.5; y += 6; }
        SIDES.forEach(function (side, j) {
          var c = k.cells.filter(function (q) { return q.zone === r[0] && q.side === side; })[0], x = x0 + j * (cw + GAP), hot, box;
          if (!c || !c.n) return;
          hot = c.rate == null ? 0 : Math.min(1, Math.max(0, (c.rate - k.rate) / HOT));
          box = V.el(
            'rect',
            {
              x: x, y: y, width: cw, height: r[2], rx: 4,
              fill: hot > .06 ? 'color-mix(in oklab, var(--c2) ' + Math.round(12 + 50 * hot) + '%, var(--viz-bg))' : 'var(--ink)',
              'fill-opacity': hot > .06 ? 1 : c.rate == null ? .025 : .055
            },
            svg
          );
          V.el('title', { text: name + ', ' + U.ZONE[r[0]].toLowerCase() + ', ' + side + ': ' + c.k + ' of ' + c.n + ' missed' }, box);
          if (c.rate == null) return;
          V.text(svg, x + cw / 2, y + r[2] / 2 + 5, U.pct(c.rate), { class: 'td-spots__rate' + (c.bold ? ' is-bold' : ''), 'text-anchor': 'middle' });
        });
        var all = k.zones.filter(function (q) { return q.zone === r[0]; })[0];
        if (all.rate != null) V.el('title', { text: name + ', ' + U.ZONE[r[0]].toLowerCase() + ': ' + all.k + ' of ' + all.n + ' missed' }, V.text(svg, x0 + w - ALL / 2, y + r[2] / 2 + 5, U.pct(all.rate), { class: 'td-spots__all', 'text-anchor': 'middle' }));
        if (at && at.kind === k.kind && at.hand === k.hand && at.zone === r[0]) V.el(
          'rect', { x: x0 - 1, y: y - 1, width: w + 2, height: r[2] + 2, rx: 5, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2 }, svg
        );
        y += r[2] + GAP;
      });
      V.el('line', { x1: x0 - 2, x2: x0 + w - ALL + 2, y1: base + 1, y2: base + 1, stroke: 'var(--ink)', 'stroke-width': 2.5 }, svg);
    }
    /** Sân hẹp thì tên và tỉ lệ nằm hai dòng, không thì đè nhau. */
    function narrow(w) { return w < (both ? 230 : 160); }
    function uniq(key) { return list.map(function (k) { return k[key]; }).filter(function (v, i, all) { return all.indexOf(v) === i; }); }
    function paint() {
      if (!list.length || !host.clientWidth) return;
      var w = V.innerW(host, 240, 900), one = w < 420, hands = one ? list : uniq('hand'), kinds = one ? [null] : uniq('kind'), left = 54, mid = 28,
        cw = Math.min(420, (w - left - mid * (kinds.length - 1) - 3) / kinds.length), top = 26, head = top + (narrow(cw) ? 16 : 0) + HEAD,
        tall = head + ROWS.reduce(function (n, r) { return n + r[2] + GAP; }, 6), step = tall + 18, svg;
      host.replaceChildren();
      svg = V.svg(host, {
        w: w, h: tall + step * (hands.length - 1),
        label: 'Share of missed strokes by where you stood, ' + list.map(function (k) { return U.askKind(k, both).toLowerCase(); }).join(' and ')
      });
      hands.forEach(function (hand, n) {
        var y = n * step + head;
        ROWS.forEach(function (r, i) {
          if (i === 1) { V.text(svg, 0, y + 6, 'baseline', { class: 'td-spots__base' }); y += 6; }
          V.text(svg, 0, y + r[2] / 2 + 4, r[1], { class: 'k-t-muted' }); y += r[2] + GAP;
        });
      });
      list.forEach(function (k) { court(svg, k, left + (one ? 0 : kinds.indexOf(k.kind)) * (cw + mid), cw, hands.indexOf(one ? k : k.hand) * step + top); });
    }
    return { el: host, update: function (spots, on) {
      both = spots.some(function (k) { return k.hand === 'left'; }) && spots.some(function (k) { return k.hand === 'right'; }); at = on || null;
      list = spots.filter(function (k) { return !k.why && k.cells.some(function (c) { return c.rate != null; }); });
      host.hidden = !list.length; paint();
      return spots.filter(function (k) { return k.why; });
    } };
  };
})();
