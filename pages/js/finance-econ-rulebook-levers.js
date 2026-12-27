/* viz-nhnn-map — cần gạt của Ngân hàng Nhà nước → biến bị kéo → tài sản. LINK: cần gạt nối biến nào; NEXT: biến nối tài sản nào. Chọn một cần gạt thì sáng đường đi của nó. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById('viz-nhnn-map');
  if (!fig) return;
  var L = [['rate', 'Lãi điều hành', [0, 1]], ['cap', 'Trần lãi gửi', [1]], ['omo', 'Thị trường mở', [0]], ['reserve', 'Dự trữ bắt buộc', [0, 2]], ['room', 'Room tín dụng', [2]],
    ['ratio', 'Tỷ lệ an toàn', [1, 2]], ['fx', 'Tỷ giá, mua bán USD', [3, 0]], ['gold', 'Cửa nhập vàng', [4]]];
  var M = [['Lãi liên ngân hàng', [1, 2]], ['Lãi huy động', [0, 1, 2, 3]], ['Tín dụng mới', [2, 3]], ['USD/VND', [2, 4, 5]], ['Chênh vàng', [5]]];
  var A = ['Tiền gửi', 'Trái phiếu', 'Cổ phiếu', 'Nhà đất', 'Giữ USD', 'Vàng trong nước'], cur = 2;
  var sel = h('select', { class: 'k-select' }, L.map(function (l, i) { return h('option', { value: i, selected: i === cur }, l[1]); }));
  V.ui(fig, { ui: [V.ui.controls([h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, 'Cần gạt'), sel])]), V.ui.readouts([['lag', 'Trễ bao lâu']])] });
  var stage = fig.querySelector('[data-stage]'), box = stage.appendChild(h('div')), note = stage.appendChild(h('p', { class: 'k-mb-0', 'aria-live': 'polite' }));
  function draw() {
    V.clear(box);
    var w = V.innerW(box, 270, 820), H = 372, s = V.svg(box, { w: w, h: H, minFont: true, label: V.ui.text(fig, 'label').textContent }), gap = w < 520 ? 16 : 70, bw = (w - 2 * gap) / 3, bh = 34;
    var mids = L[cur][2], ends = mids.reduce(function (m, i) { return m.concat(M[i][1]); }, []);
    function ys(n) { return function (i) { return 34 + (i + .5) * (H - 40) / n; }; }
    var yl = ys(L.length), ym = ys(M.length), ya = ys(A.length);
    ['Cần gạt', 'Biến bị kéo', 'Tài sản'].forEach(function (t, c) { V.text(s, c * (bw + gap) + bw / 2, 16, t, { 'text-anchor': 'middle', class: 'k-t-muted' }); });
    function tie(x, y1, y2, hot) { V.bez(s, x, y1, x + gap, y2, { color: hot ? 'c2' : 'viz-axis', width: hot ? 2.5 : 1, opacity: hot ? 1 : .35 }); }
    [false, true].forEach(function (hot) {
      L.forEach(function (l, i) { l[2].forEach(function (m) { if ((i === cur) === hot) tie(bw, yl(i), ym(m), hot); }); });
      M.forEach(function (m, i) { m[1].forEach(function (a) { if ((mids.indexOf(i) >= 0) === hot) tie(2 * bw + gap, ym(i), ya(a), hot); }); });
    });
    function node(c, y, name, on, first, pick) {
      var g = V.el('g', pick == null ? {} : { style: 'cursor: pointer' }, s), x = c * (bw + gap), words = name.split(' '), max = Math.floor((bw - 8) / (6.4 * Math.max(1, V.fontK(s)))), rows = [''];
      V.el('rect', { x: x + 1, y: y - bh / 2, width: bw - 2, height: bh, rx: 7, fill: on ? V.tint('c2', first ? 30 : 16) : V.css('viz-card'), stroke: V.css(on ? 'c2' : 'viz-edge'), 'stroke-width': on ? 1.75 : 1 }, g);
      words.forEach(function (t) { var r = rows[rows.length - 1]; if (r && (r + ' ' + t).length > max) rows.push(t); else rows[rows.length - 1] = r ? r + ' ' + t : t; });
      rows.forEach(function (r, i) { V.text(g, x + bw / 2, y + 4 + (i - (rows.length - 1) / 2) * 13, r, { 'text-anchor': 'middle', class: on ? 'k-t-strong' : 'k-t-muted', style: 'font-size: calc(11px * var(--k-fk, 1))' }); });
      if (pick != null) g.addEventListener('click', function () { set(pick); });
    }
    L.forEach(function (l, i) { node(0, yl(i), l[1], i === cur, true, i); });
    M.forEach(function (m, i) { node(1, ym(i), m[0], mids.indexOf(i) >= 0); });
    A.forEach(function (a, i) { node(2, ya(i), a, ends.indexOf(i) >= 0); });
  }
  function say() { V.clear(note).appendChild(V.ui.text(fig, L[cur][0])); fig.querySelector('[data-k=lag]').textContent = V.ui.text(fig, L[cur][0] + '-lag').textContent; }
  function set(i) { cur = i; if (+sel.value !== i) { sel.value = i; sel.dispatchEvent(new Event('change', { bubbles: true })); return; } draw(); say(); }
  sel.addEventListener('change', function () { cur = +sel.value; draw(); say(); });
  V.onResize(box, draw); draw(); say();
  V.hold(note, function (snap) { L.forEach(function (l) { V.clear(note).appendChild(V.ui.text(fig, l[0])); snap(); }); say(); });
});
