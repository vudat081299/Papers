/* viz-cost — chi phí mỗi năm = một vòng mua bán / số năm giữ + phí trừ hằng năm. Chênh mua bán của sáng 25/12/2026:
   USD tiền mặt 25,740 / 26,150 = 1.57%; SJC 131.5 / 135.5 = 2.95%; nhẫn PNJ 126 / 130.5 = 3.45%. Cổ phiếu: 0.15% hai chiều + thuế 0.1%. Quỹ mở: phí bán 2% / 1.5% / 0% theo thời gian giữ, thuế 0.1% (miễn từ 24 tháng), 1.75%/năm. Nhà: 2% + 0.5%. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var N = window.FER_NUM, LIST = [
    ['Tiền gửi đủ kỳ hạn', function () { return [0, 0]; }],
    ['Cổ phiếu tự mua', function () { return [.4, 0]; }],
    ['Quỹ ETF VN30', function () { return [.4, .8]; }],
    ['USD ở ngân hàng', function () { return [(26150 - 25740) / 26150 * 100, 0]; }],
    ['Nhà (thuế, trước bạ)', function () { return [2.5, 0]; }],
    ['Vàng miếng SJC', function () { return [4 / 135.5 * 100, 0]; }],
    ['Vàng nhẫn PNJ', function () { return [4.5 / 130.5 * 100, 0]; }],
    ['Quỹ mở cổ phiếu', function (m) { return [m < 12 ? 2.1 : m < 24 ? 1.6 : 0, 1.75]; }]];
  window.FER_LAB(Kit, 'viz-cost', {
    ranges: [['m', 'Giữ bao lâu rồi bán', 3, 60, 1, 12, function (v) { return v + ' tháng'; }]],
    legend: [{ label: 'trả một lần, chia cho số năm giữ', kind: 'square', color: 'c1' }, { label: 'phí trừ đều mỗi năm', kind: 'square', color: 'c2' }],
    draw: function (k, w) {
      var H = k.v.m / 12, rows = LIST.map(function (l) { var c = l[1](k.v.m); return { name: l[0], val: N(c[0] / H + c[1], 1) + '%/năm', parts: [[c[0] / H, 'c1'], [c[1], 'c2']] }; });
      window.FER_ROWS(k, w, rows, Math.max.apply(null, rows.map(function (r) { return r.parts[0][0] + r.parts[1][0]; })));
    }
  });
});
