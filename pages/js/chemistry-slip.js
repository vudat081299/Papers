/* Hình viz-slip: trượt lớp trên của mạng kim loại và mạng ion đi một ô. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var C = window.CHEM(Kit, 'viz-slip');
  if (!C) return;
  var V = C.V, s = C.s;
  C.mount({ choices: [{ key: 'kind', label: 'Crystal', value: 'metal', options: [['metal', 'Metal'], ['ionic', 'Ionic']] }],
    sliders: [{ key: 'x', label: 'Slide the top layer', min: 0, max: 1, step: .02, value: 0, fmt: function (v) { return V.fmt(v * 100, 0) + '% of a cell'; } }], note: true });
  C.run(function () {
    var ion = s.kind === 'ionic', H = 250, svg = C.svg(H), n = 7, a = Math.min(58, svg.W / (n + 1)), x0 = (svg.W - a * n) / 2 + a / 2 - 4, r = a * .37;
    // hai lớp chỉ tách ra khi ion cùng dấu tiến lại gần nhau
    var gap = ion ? 30 * Math.max(0, s.x - .5) * 2 : 0, base = H / 2 - 4;
    for (var row = 0; row < 4; row++) for (var c = 0; c < n; c++) {
      var top = row < 2, cx = x0 + c * a + (top ? s.x * a - a / 4 : -a / 4) , cy = base + (row - 1.5) * a * .86 + (top ? -gap : gap), plus = !ion || (row + c) % 2 === 0, col = plus ? 'c2' : 'c1';
      V.el('circle', { cx: cx, cy: cy, r: r, fill: V.tint(col, 30), stroke: V.css(col), 'stroke-width': 1.5 }, svg);
      V.text(svg, cx, cy + 5, plus ? '+' : '−', { 'text-anchor': 'middle', class: 'k-t-strong' });
    }
    if (!ion) for (var e = 0; e < 26; e++) V.marker(svg, 'dot', x0 - a * .7 + ((e * 61) % 100) / 100 * a * (n - .1), base - 1.75 * a + ((e * 37) % 100) / 100 * 3.5 * a, { r: 2.5, color: 'c3' });
    C.note(C.say(!ion ? 'metal' : s.x < .1 ? 'ionic0' : s.x < .7 ? 'ionic1' : 'ionic2'));
  }, null, ['metal', 'ionic0', 'ionic1', 'ionic2'].map(C.say));
});
