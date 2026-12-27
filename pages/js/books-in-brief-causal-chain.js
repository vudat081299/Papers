/* Diamond — chuỗi nhân quả: hai làn (cây trồng → lương thực dư → người không làm ruộng → súng, thép; vật nuôi → vi trùng) gặp nhau ở Cajamarca. Mũi tên: "tạo điều kiện cho". */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, B = window.BRIEF(Kit, 'diamond-chain');
  if (!B) return;
  /* r: hàng; a, b: mép trái, phải (phần của bề rộng). */
  var NODES = [
    { r: 0, a: 0, b: 1, t: 'Địa lý', s: 'loài hoang dễ thuần · lục địa trải Đông–Tây' },
    { r: 1, a: 0, b: .47, t: 'Cây trồng', s: 'lúa mì, lúa mạch, đậu' }, { r: 1, a: .53, b: 1, t: 'Vật nuôi', s: 'cừu, dê, bò, lợn, ngựa' },
    { r: 2, a: 0, b: .64, t: 'Lương thực dư', s: 'dân đông · ở yên một chỗ · có kho' }, { r: 3, a: 0, b: .64, t: 'Người không làm ruộng', s: 'thợ, lính, quan lại, người ghi sổ' },
    { r: 4, a: 0, b: .64, t: 'Súng, thép, ngựa chiến, tàu', s: 'chữ viết, nhà nước' }, { r: 4, a: .72, b: 1, t: 'Vi trùng', s: 'và miễn dịch' },
    { r: 5, a: .2, b: .96, t: 'Cajamarca, 1532', end: true }];
  var LINKS = [[0, 1, .235], [0, 2, .765], [1, 3, .235], [2, 3, .585], [3, 4, .32], [4, 5, .32], [2, 6, .86], [5, 7, .32], [6, 7, .86]];
  B.chart(function (W, box) {
    var svg = V.svg(box, { w: W, h: 10, label: B.fig.querySelector('.k-viz__title').lastChild.textContent, minFont: true }), k = V.fontK(svg), CW = Math.min(W, 620), x0 = (W - CW) / 2, GAP = 30;
    /* Khung hẹp: đẩy cột mũi tên giữa sang phải để chừa chỗ cho nhãn "nguyên nhân gần". */
    var mid = CW < 420 ? .46 : .32;
    function X(f) { return x0 + f * CW; }
    function fold(s, cls, w) {
      var probe = V.text(svg, 0, 0, '', { class: cls }), rows = [''];
      s.split(' ').forEach(function (t) { var i = rows.length - 1, n = rows[i] ? rows[i] + ' ' + t : t; probe.textContent = n; if (rows[i] && probe.getComputedTextLength() > w) rows.push(t); else rows[i] = n; });
      probe.remove();
      return rows;
    }
    var h = [0, 0, 0, 0, 0, 0], top = [], y = 24;
    var list = NODES.map(function (n) {
      var w = (n.b - n.a) * CW, o = { n: n, x: X(n.a), w: w, t: fold(n.t, 'k-t-strong', w - 14), s: n.s ? fold(n.s, 'k-t-muted', w - 14) : [] };
      o.h = 18 + (16 * o.t.length + 15 * o.s.length) * k;
      h[n.r] = Math.max(h[n.r], o.h);
      return o;
    });
    h.forEach(function (v, r) { if (r === 4) y += 12; top.push(y); y += v + GAP; });
    var H = y - GAP + 4;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('height', H); svg.H = H;
    list.forEach(function (o) {
      var n = o.n, yy = top[n.r], hh = h[n.r], ty = yy + (hh - (16 * o.t.length + 15 * o.s.length) * k) / 2 + 12 * k;
      if (n.end) V.el('rect', { x: o.x, y: yy, width: o.w, height: hh, rx: 8, fill: V.tint('c2', 16), stroke: 'var(--c2)', 'stroke-width': 1.25 }, svg);
      else V.el('rect', { class: 'k-vcard', x: o.x + .5, y: yy + .5, width: o.w - 1, height: hh - 1, rx: 8 }, svg);
      o.t.forEach(function (s) { V.text(svg, o.x + o.w / 2, ty, s, { class: 'k-t-strong', 'text-anchor': 'middle' }); ty += 16 * k; });
      o.s.forEach(function (s) { V.text(svg, o.x + o.w / 2, ty, s, { class: 'k-t-muted', 'text-anchor': 'middle' }); ty += 15 * k; });
    });
    LINKS.forEach(function (l) { var lx = X(l[2] === .32 ? mid : l[2]); V.vector(svg, lx, top[NODES[l[0]].r] + h[NODES[l[0]].r], lx, top[NODES[l[1]].r], { color: 'viz-4', width: 1.75, from: 2, to: 3 }); });
    /* Lương thực dư (dân đông) nhập vào làn vi trùng. */
    V.vector(svg, X(.64), top[2] + h[2] / 2, X(.86), top[2] + h[2] / 2, { color: 'viz-4', width: 1.75, from: 2, to: 8 });
    V.marker(svg, 'dot', X(.86), top[2] + h[2] / 2, { r: 5, color: 'viz-4' });
    V.text(svg, x0, top[0] - 9, 'nguyên nhân sâu', { class: 'k-t-muted' }); V.text(svg, x0, top[4] - 9, 'nguyên nhân gần', { class: 'k-t-muted' });
  });
});
