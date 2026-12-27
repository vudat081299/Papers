/* Hình viz-spectrum: ba vạch hydro ở phòng thí nghiệm và sau dịch chuyển Doppler tương đối tính. Lời: khối viz-spectrum trong JSON. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var LINES = [434.0, 486.1, 656.3], LO = 240, HI = 1150, VIS = [380, 750];     // nm
  function shift(b) { return Math.sqrt((1 + b) / (1 - b)); }
  /** Màu gần đúng của một bước sóng, nội suy tuyến tính giữa các mốc (màu của chính ánh sáng, không phải màu giao diện). */
  function hue(nm) {
    var K = [[380, 0.4, 0, 0.6], [440, 0.1, 0.1, 1], [490, 0, 0.8, 0.95], [510, 0, 0.85, 0.3], [580, 0.95, 0.9, 0], [645, 0.95, 0.15, 0.05], [750, 0.4, 0, 0]], i = 0;
    while (i < K.length - 2 && nm > K[i + 1][0]) i++;
    var u = (nm - K[i][0]) / (K[i + 1][0] - K[i][0]);
    return 'rgb(' + [1, 2, 3].map(function (j) { return Math.round(255 * (K[i][j] + (K[i + 1][j] - K[i][j]) * u)); }).join(' ') + ')';
  }
  window.REL.lab(Kit, 'viz-spectrum', {
    ranges: [['b', 'Ngôi sao', -0.5, 0.5, 0.01, 0.35, function (v) { return v ? (v > 0 ? 'ra xa ' : 'lại gần ') + Math.abs(v).toFixed(2) + ' c' : 'đứng yên'; }]],
    reads: [['z', 'Độ dịch chuyển z'], ['l', 'Vạch 486.1 nm rơi vào'], ['see', 'Ánh sáng']],
    worst: { l: '842 nm · hồng ngoại' },
    paint: function (k, w) {
      var V = k.V, b = k.v.b, f = shift(b), H = 346, svg = k.svg(w, H), x = V.linear([LO, HI], [4, w - 4]), at = 486.1 * f, top = 146, low = 222, BH = 40;
      k.out('z', V.fmt(f - 1, 2)); k.out('l', V.fmt(at, 0) + ' nm' + (at > VIS[1] ? ' · ' + k.say('ir') : at < VIS[0] ? ' · ' + k.say('uv') : ''));
      k.out('see', k.say(b > 0 ? 'red' : b < 0 ? 'blue' : 'none'));
      /* Sóng giữa ngôi sao và ta: bước sóng vẽ theo đúng tỷ số 1 + z. */
      var xs = w - 76, xe = 34, lam = 22 * f, pts = V.range(241).map(function (i) { var q = xe + (xs - xe) * i / 240; return [q, 48 + 13 * Math.sin((xs - q) / lam * 2 * Math.PI)]; });
      V.el('path', { d: 'M' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L'), fill: 'none', stroke: V.css('c1'), 'stroke-width': 2 }, svg);
      V.el('circle', { cx: 16, cy: 48, r: 10, fill: V.css('viz-4') }, svg);
      V.text(svg, 16, 78, k.say('us'), { class: 'k-t-muted', 'text-anchor': 'middle' });
      V.marker(svg, 'star', xs + 14, 48, { r: 12, color: 'c2', halo: true });
      if (b) V.vector(svg, xs + 14 + (b > 0 ? 18 : -18), 82, xs + 14 + (b > 0 ? 18 : -18) + b * 60 + (b > 0 ? 6 : -6), 82, { color: 'c2', from: 0, to: 0 });
      var stops = V.range(38).map(function (i) { return VIS[0] + i * 10; });
      [[top, 'lab', 1], [low, 'seen', f]].forEach(function (r) {
        V.text(svg, 4, r[2] === 1 && r[1] === 'lab' ? r[0] - 12 : r[0] + BH + 19, k.say(r[1]), { class: 'k-t-strong' });
        var g = V.clip(svg, { x: 4, y: r[0], width: w - 8, height: BH }, svg, 6);
        V.el('rect', { x: 4, y: r[0], width: w - 8, height: BH, fill: 'var(--viz-grid)' }, g);
        stops.slice(0, -1).forEach(function (nm) { V.el('rect', { x: x(nm), y: r[0], width: x(nm + 10) - x(nm) + 0.6, height: BH, fill: hue(nm + 5) }, g); });
        LINES.forEach(function (l) { V.el('rect', { x: x(l * r[2]) - 1.75, y: r[0], width: 3.5, height: BH, fill: 'black', stroke: 'white', 'stroke-width': 0.75 }, g); });
      });
      LINES.forEach(function (l, i) { V.el('line', { x1: x(l), y1: top + BH + 3, x2: x(l * f), y2: low - 3, stroke: i === 1 ? V.css('c2') : 'var(--viz-axis)', 'stroke-width': i === 1 ? 2.25 : 1.25 }, svg); });
      [[(LO + VIS[0]) / 2, 'uv'], [(VIS[0] + VIS[1]) / 2, 'vis'], [(VIS[1] + HI) / 2, 'ir']].forEach(function (q) { V.text(svg, x(q[0]), low + BH + 42, k.say(q[1]), { class: 'k-t-muted', 'text-anchor': 'middle' }); });
      (w < 480 ? [400, 700, 1000] : [300, 400, 500, 600, 700, 800, 900, 1000, 1100]).forEach(function (n) { V.text(svg, x(n), low + BH + 60, n + (n === 700 ? ' nm' : ''), { class: 'k-t-muted', 'text-anchor': 'middle' }); });
      return svg;
    }
  });
});
