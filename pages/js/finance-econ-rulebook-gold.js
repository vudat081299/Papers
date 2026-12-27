/* viz-gold — giá thế giới quy đổi = XAU × 1.20565 × tỷ giá / 1,000,000 (triệu đồng một lượng). Sáng 25/12/2026: 3,641 × 1.20565 × 26,150 = 114.8; SJC 135.5 (+20.7), nhẫn PNJ 130.5 (+15.7). Vượt quá 3% thì coi là chênh, thấp hơn quá 3% thì nhắc kiểm số. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var N = window.FER_NUM, P = window.FER_PCT;
  function gap(x) { return (x < 0 ? '−' : '+') + N(Math.abs(x), 1); }
  window.FER_LAB(Kit, 'viz-gold', {
    inputs: [['xau', 'Vàng thế giới (USD/ounce)', 3641, 1], ['fx', 'Tỷ giá bán ra (đ/USD)', 26150, 1], ['sjc', 'Vàng miếng SJC bán (triệu)', 135.5, .1], ['ring', 'Vàng nhẫn bán (triệu)', 130.5, .1]],
    reads: [['w', 'Thế giới quy đổi', '1,114.8 triệu'], ['s', 'SJC trả thêm', '+20.7 triệu (+18.0%)'], ['r', 'Nhẫn trả thêm', '+20.7 triệu (+18.0%)']],
    legend: [{ label: 'giá thế giới', kind: 'square', color: 'c1' }, { label: 'phần trả thêm', kind: 'square', color: 'c2' }],
    notes: ['both', 'sjc', 'ring', 'low', 'none'],
    draw: function (k, w) {
      var v = k.v, world = v.xau * 1.20565 * v.fx / 1e6, max = Math.max(world, v.sjc, v.ring), a = v.sjc - world, b = v.ring - world, A = v.sjc / world > 1.03, B = v.ring / world > 1.03;
      function row(name, x) { return { name: name, val: N(x, 1) + ' triệu', parts: [[Math.min(x, world), 'c1'], [Math.max(0, x - world), 'c2']] }; }
      window.FER_ROWS(k, w, [row('Thế giới quy đổi', world), row('Vàng nhẫn', v.ring), row('Vàng miếng SJC', v.sjc)], max);
      k.out('w', N(world, 1) + ' triệu'); k.out('s', gap(a) + ' triệu (' + P(a / world * 100, 1) + ')'); k.out('r', gap(b) + ' triệu (' + P(b / world * 100, 1) + ')');
      k.say(Math.min(v.sjc, v.ring) / world < .97 ? 'low' : A && B ? 'both' : A ? 'sjc' : B ? 'ring' : 'none');
    }
  });
});
