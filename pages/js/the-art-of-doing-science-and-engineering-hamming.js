/* Mã Hamming (7,4). Kiểm k (1, 2, 4) gom mọi vị trí i có (i & k) ≠ 0; các phép kiểm sai cộng lại đọc ra vị trí bit lỗi.
   SENT: từ mã của dữ liệu 1001, ví dụ trong chương 12; mở trang thì bit 6 đang bị lật. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById('viz-hamming'), CHECKS = [1, 2, 4];
  var SENT = [0, 0, 1, 1, 0, 0, 1], recv = [0, 0, 1, 1, 0, 1, 1];
  if (!fig) return;
  function syndrome(w) {
    var s = 0;
    CHECKS.forEach(function (k) {
      var par = 0;
      for (var i = 1; i <= 7; i++) if (i & k) par ^= w[i - 1];
      if (par) s |= k;
    });
    return s;
  }
  V.ui(fig, { ui: [V.ui.btns(SENT.map(function (b, i) { return { label: 'Bit ' + (i + 1), pressed: false, attrs: { 'data-bit': i, 'aria-label': 'Lật bit ở vị trí ' + (i + 1) + (CHECKS.indexOf(i + 1) >= 0 ? ', bit kiểm' : ', bit dữ liệu') } }; }))] });
  var stage = fig.querySelector('[data-stage]'), box = stage.appendChild(h('div')), out = stage.appendChild(h('p', { class: 'k-mb-0', 'aria-live': 'polite' })), bits = Kit.$$('[data-bit]', fig);
  V.legend(stage, [{ label: 'bit 1', kind: 'dot', color: 'c1' }, { label: 'bit 0', kind: 'ring', color: 'c1' }, { label: 'bit kiểm', color: V.tint('c1', 20) }, { label: 'bit bị lật', kind: 'dot', color: 'c2' }]);
  stage.appendChild(out);   // câu đọc kết quả đứng dưới chú giải
  function draw() {
    V.clear(box);
    var w = V.innerW(box, 256, 620), s = V.svg(box, { w: w, h: 246, minFont: true, label: V.ui.text(fig, 'label').textContent }), wide = w >= 420, left = wide ? 96 : 66, right = wide ? 76 : 34, step = (w - left - right) / 7, syn = syndrome(recv);
    function cx(i) { return left + (i + .5) * step; }
    function row(name, y) { V.text(s, 2, y + 4, name, { class: 'k-t-muted' }); }
    function rule(y) { V.el('line', { x1: 2, x2: w - 2, y1: y, y2: y, stroke: V.css('viz-axis'), 'stroke-width': 1 }, s); }
    function tile(i, y, bit, bad, check) {
      var a = Math.min(34, step - 5);
      V.el('rect', { x: cx(i) - a / 2, y: y - 14, width: a, height: 28, rx: 6, fill: bad ? V.tint('c2', 22) : check ? V.tint('c1', 20) : V.css('viz-card'), stroke: V.css(bad ? 'c2' : 'viz-edge'), 'stroke-width': bad ? 1.75 : 1 }, s);
      V.text(s, cx(i), y + 4.5, String(bit), { class: 'k-t-strong', 'text-anchor': 'middle' });
    }
    row('Vị trí', 14); row('Nhị phân', 38); row('Gửi', 70); row('Nhận', 106); rule(132);
    SENT.forEach(function (b, i) {
      V.text(s, cx(i), 18, String(i + 1), { class: 'k-t-strong', 'text-anchor': 'middle' });
      V.text(s, cx(i), 42, (i + 1).toString(2).padStart(3, '0'), { class: 'k-t-mono', 'text-anchor': 'middle' });
      tile(i, 70, b, false, CHECKS.indexOf(i + 1) >= 0);
      tile(i, 106, recv[i], recv[i] !== b, false);
    });
    V.text(s, w - 4, 122, 'lẻ?', { class: 'k-t-muted', 'text-anchor': 'end' });
    CHECKS.forEach(function (k, j) {
      var y = 156 + j * 34, bad = !!(syn & k);
      row('Kiểm ' + k, y);
      for (var i = 0; i < 7; i++) if ((i + 1) & k) V.marker(s, recv[i] ? 'dot' : 'ring', cx(i), y, { r: 5, color: recv[i] !== SENT[i] ? 'c2' : 'c1' });
      V.text(s, w - 4, y + 5, (wide ? (bad ? 'lẻ · ' : 'chẵn · ') : '') + (bad ? '1' : '0'), { class: 'k-t-strong', 'text-anchor': 'end', style: bad ? 'fill: ' + V.textColor('c2') : null });
    });
  }
  function bin(s) { return [4, 2, 1].map(function (k) { return s & k ? '1' : '0'; }).join(''); }
  function say() {
    var s = syndrome(recv), diff = recv.filter(function (b, i) { return b !== SENT[i]; }).length;
    V.clear(out).append('Kiểm 4, 2, 1 cho ' + bin(s) + ' → ', h('b', null, s ? 'sửa bit ' + s : 'không thấy lỗi'), '. ');
    if (diff > 1) out.append('Có ' + diff + ' ');
    out.append(V.ui.text(fig, diff > 1 ? 'dn' : 'd' + diff));
  }
  function paint() {
    bits.forEach(function (b, i) { b.setAttribute('aria-pressed', String(recv[i] !== SENT[i])); });
    say(); draw();
  }
  bits.forEach(function (b, i) { b.addEventListener('click', function () { recv[i] ^= 1; paint(); }); });
  paint();
  V.onResize(box, draw);
  V.hold(out, function (snap) { var now = recv; recv = [1, 1, 0, 1, 0, 1, 1]; say(); snap(); recv = now; say(); });
});
