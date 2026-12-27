/* viz-house — giá nhà phải tăng g* = L·i + (1 − L)·d − y mỗi năm để hoà với gửi tiết kiệm. 5 tỷ, thuê 12 triệu/tháng (2.9%), vay 50%, 11% và 6.5%: g* = 5.9%, dòng tiền −131 triệu/năm. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var N = window.FER_NUM;
  window.FER_LAB(Kit, 'viz-house', {
    ranges: [['L', 'Phần vay trên giá nhà', 0, 80, 5, 50, function (v) { return v + '%'; }]],
    inputs: [['p', 'Giá nhà (tỷ đồng)', 5, .1], ['rent', 'Tiền thuê (triệu/tháng)', 12, .5], ['i', 'Lãi vay (%/năm)', 11, .1], ['d', 'Lãi tiền gửi (%/năm)', 6.5, .1]],
    reads: [['g', 'Giá phải tăng mỗi năm', 'không cần tăng'], ['cash', 'Tiền thuê trừ lãi vay', '−1,131 triệu/năm']],
    notes: ['need', 'free'],
    draw: function (k, w) {
      var v = k.v, L = v.L / 100, y = v.rent * 12 / (v.p * 1000) * 100, a = L * v.i, b = (1 - L) * v.d, cost = a + b, g = cost - y, max = Math.max(cost, y), cash = v.rent * 12 - L * v.p * 1000 * v.i / 100;
      window.FER_ROWS(k, w, [
        { name: k.T('row-cost'), val: N(cost, 1) + '%', parts: [[a, 'c1'], [b, 'viz-3']] },
        { name: k.T('row-rent'), val: N(y, 1) + '%', parts: [[y, 'c1']] },
        { name: k.T('row-gap'), val: N(Math.max(0, g), 1) + '%', hot: true, parts: [[Math.max(0, g), 'c2']] }], max);
      k.out('g', g > 0 ? N(g, 1) + '%' : 'không cần tăng'); k.out('cash', N(cash) + ' triệu/năm');
      k.say(g > 0 ? 'need' : 'free');
    }
  });
});
