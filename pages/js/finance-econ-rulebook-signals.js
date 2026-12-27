/* viz-sig — bốn phép so với tiền gửi. Lãi thực = lãi gửi − lạm phát. Phần bù cổ phiếu = 100/PE − lãi thực; sau phí trừ thêm 0.4%/số năm giữ và phí quỹ. Nhà: lãi vay − lợi suất thuê + 2.5%/số năm giữ.
   Số điền sẵn 25/12/2026: +2.1% · +7.6% (sau phí +6.7%) · 8.4%/năm · +18.0% · +0.5% và 3.2%. Ngưỡng: chờ ±0.25 điểm, cổ phiếu ±1 điểm quanh mức đòi, vàng 3%, USD 2% hoặc còn dưới 1% tới trần. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var N = window.FER_NUM, P = window.FER_PCT;
  window.FER_LAB(Kit, 'viz-sig', {
    inputs: [['dep', 'Tiết kiệm 12 tháng (%)', 6.5, .1], ['inf', 'Lạm phát năm tới (%)', 4.44, .01, true], ['pe', 'P/E của VN-Index', 10.3, .1], ['ask', 'Phần bù bạn đòi (%)', 6, .5], ['hold', 'Giữ bao lâu (năm)', 3, 1], ['fee', 'Phí quỹ mỗi năm (%)', 0.8, .05, true],
      ['rent', 'Lợi suất cho thuê (%)', 3.4, .1], ['mort', 'Lãi vay mua nhà (%)', 11, .1], ['sjc', 'SJC bán (triệu)', 135.5, .1], ['world', 'Thế giới quy đổi (triệu)', 114.8, .1], ['bank', 'USD ngân hàng bán (đ)', 26150, 1], ['free', 'USD tự do bán (đ)', 26290, 1], ['mid', 'Tỷ giá trung tâm (đ)', 25701, 1]],
    draw: function (k) {
      var v = k.v, h = k.h, real = v.dep - v.inf, erp = 100 / v.pe - real, net = erp - .4 / v.hold - v.fee, gap = net - v.ask, house = v.mort - v.rent + 2.5 / v.hold, gold = (v.sjc / v.world - 1) * 100, fg = (v.free / v.bank - 1) * 100, room = (v.mid * 1.05 / v.bank - 1) * 100;
      var tight = room < 1 || fg > 2;
      var rows = [['wait', P(real, 1), real > .25 ? 'wait-paid' : real < -.25 ? 'wait-lose' : 'wait-flat'], ['stock', P(net, 1), gap > 1 ? 'stock-cheap' : gap < -1 ? 'stock-dear' : 'stock-fair', k.T('gross').replace('{x}', P(erp, 1))],
        ['house', N(house, 1) + '%/năm', house > 0 ? 'house-need' : 'house-free'], ['gold', P(gold, 1), gold > 3 ? 'gold-dear' : 'gold-near'], ['usd', P(fg, 1), tight ? 'usd-tight' : 'usd-calm', k.T('room').replace('{x}', N(room, 1) + '%')]];
      k.box.appendChild(h('table', { class: 'k-viz-table', style: '--k-name: 74%; --k-row: 48px', 'aria-label': k.T('label') }, [
        h('thead', null, h('tr', null, ['h-name', 'h-num'].map(function (t) { return h('th', { scope: 'col' }, k.T(t)); }))),
        h('tbody', { 'aria-live': 'polite' }, rows.map(function (r) {
          return h('tr', null, [h('th', { scope: 'row' }, [k.T(r[0]), h('br'), h('span', { class: 'k-muted' }, k.T(r[2]) + (r[3] ? r[3] : ''))]), h('td', { 'data-sig': r[0] }, r[1])]);
        }))]));
    }
  });
});
