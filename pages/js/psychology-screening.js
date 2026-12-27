/* Hình lab-base — 1,000 người làm một bài sàng lọc, mỗi ô một người. PPV = dương tính đúng / mọi dương tính. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var N = 1000;
  function pc(v) { return v + '%'; }
  window.PSY_LAB(Kit, 'lab-base', {
    ranges: [['p', 'Tỉ lệ mắc', 1, 30, 1, 3, pc], ['se', 'Độ nhạy', 50, 99, 1, 90, pc], ['sp', 'Độ đặc hiệu', 50, 99, 1, 85, pc]],
    reads: [['pos', 'Dương tính', '000 người'], ['tp', 'Trong đó mắc thật', '000 người'], ['ppv', 'Dương tính thì mắc', '00.0%'], ['npv', 'Âm tính thì không mắc', '100.0%']],
    notes: ['few', 'most'],
    legend: [{ label: 'dương tính đúng', color: 'c1' }, { label: 'dương tính giả', color: 'c2' }, { label: 'bỏ sót', color: 'c3' }, { label: 'âm tính đúng', color: 'viz-1' }],
    draw: function (k, w) {
      var V = k.V, sick = Math.round(N * k.v.p / 100), tp = Math.round(sick * k.v.se / 100), fn = sick - tp, fp = Math.round((N - sick) * (100 - k.v.sp) / 100), pos = tp + fp;
      var cols = w < 460 ? 40 : 50, rows = N / cols, step = w / cols, s = k.svg(w, Math.ceil(rows * step)), gap = Math.min(3, step * 0.25);
      var runs = [[tp, 'c1'], [fp, 'c2'], [fn, 'c3'], [N - pos - fn, 'viz-1']], i = 0;
      runs.forEach(function (r) {
        for (var j = 0; j < r[0]; j++, i++) V.el('rect', { x: (i % cols) * step + gap / 2, y: Math.floor(i / cols) * step + gap / 2, width: step - gap, height: step - gap, rx: 1.5, fill: V.css(r[1]) }, s);
      });
      var ppv = pos ? tp / pos : 0, tn = N - pos - fn;
      k.out('pos', pos + ' người'); k.out('tp', tp + ' người'); k.out('ppv', (ppv * 100).toFixed(1) + '%'); k.out('npv', (tn / (tn + fn) * 100).toFixed(1) + '%');
      k.say(ppv < 0.5 ? 'few' : 'most');
    }
  });
});
