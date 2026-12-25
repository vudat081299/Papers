/* KHUÔN JS CỦA MỘT HÌNH — chép thành pages/js/<tên>-<hình>.js hoặc llm-foundations/js/chNN-<hình>.js, gắn <script src> ở cuối trang.
   Khung và lời của hình là khối "viz" trong file JSON (id phải trùng). Ở đây chỉ có nút, thanh trượt, readout và phép tính.
   Hình khác: chép từ common/ui/demo/snippets/ (bảng chọn: common/ui/CATALOG.md). Hàm vẽ: common/ui/README.md, mục viz-helpers.
   Điền xong thì xoá ghi chú này: lint báo chữ của khuôn còn sót. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-main');
  if (!fig) return;
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.controls([V.ui.range({ label: 'Weight', output: '0.5', min: -2, max: 2, step: 0.1, value: 0.5, attrs: { 'data-w': '' } })]),
      V.ui.readouts([['out', 'Output at x = 1']])]
  });
  var stage = fig.querySelector('[data-stage]'), label = V.ui.text(fig, 'label').textContent;   // lời của hình: trường texts của khối viz trong JSON
  function draw(w) {
    V.clear(stage);
    var svg = V.svg(stage, { w: 560, h: 240, label: label });
    var f = V.frame(svg), x = V.linear([-3, 3], [f.x0, f.x1]), y = V.linear([-1, 1], [f.y0, f.y1]), out = Math.tanh(w);
    V.axes(svg, { x: x, y: y, frame: f, xLabel: 'x', yLabel: 'y' });
    V.line(svg, V.fn(function (t) { return Math.tanh(w * t); }, [-3, 3]), { x: x, y: y, color: 'c1' });
    V.marker(svg, 'dot', x(1), y(out), { r: 6, color: 'c2', halo: true });
    fig.querySelector('[data-k=out]').textContent = V.fmt(out, 3);
  }
  var w = V.bind(fig.querySelector('[data-w]'), draw, { fmt: function (v) { return v.toFixed(1); } });   // gọi draw ngay và mỗi lần kéo
  fig.querySelector('[data-act=reset]').addEventListener('click', function () { w.set(0.5); });
});
