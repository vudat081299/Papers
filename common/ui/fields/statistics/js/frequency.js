/* fields/statistics/js/frequency.js — Natural frequencies: 1,000 (hoặc 100) người vẽ thành chấm, bảng 2 × 2, P(có | dương tính) đếm được bằng mắt. figure.k-viz.k-stat-frequency.
   JSON: { "prevalence": 0.01, "sensitivity": 0.9, "specificity": 0.91 } hoặc { "counts": [[a, b], [c, d]] } (hàng: có, không; cột: dương tính, âm tính)
         "labels"?: {"yes", "no", "positive", "negative"}, "people"?: "women", "of"?: 1000 | 100, "sort"?: "truth" | "result" */
Kit.define('stat-frequency', function (Kit) {
  'use strict';
  var V = Kit.viz, S = Kit.stat;
  /** Chia N theo 4 phần thực thành số nguyên, tổng giữ đúng N (phần dư lớn nhất nhận trước). */
  function share(parts, N) {
    var fl = parts.map(function (p) { return Math.floor(p * N + 1e-9); }), left = N - V.sum(fl);
    parts.map(function (p, i) { return [p * N - fl[i], i]; }).sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; }).slice(0, left).forEach(function (q) { fl[q[1]]++; });
    return fl;
  }

  return Kit.dataFigure.module('k-stat-frequency', function (f) {
    var d = f.data, L = Object.assign({ yes: 'Disease', no: 'Healthy', positive: 'Positive', negative: 'Negative' }, d.labels), who = d.people || 'people', N = d.of == null ? 1000 : d.of, sort = d.sort || 'truth', real = d.counts || null, p, se, sp;
    f.need(N === 100 || N === 1000, '"of" cần là 100 hoặc 1000.');
    if (real) {
      f.need(Array.isArray(real) && real.length === 2 && real.every(function (r) { return Array.isArray(r) && r.length === 2 && r.every(function (v) { return S.isNum(v) && v >= 0; }); }), '"counts" cần bảng 2 × 2 số không âm: [[có và dương tính, có và âm tính], [không và dương tính, không và âm tính]].');
      var a = real[0][0] + real[0][1], b = real[1][0] + real[1][1]; f.need(a > 0 && b > 0, '"counts": mỗi hàng cần ít nhất một người.');
      p = a / (a + b); se = real[0][0] / a; sp = real[1][1] / b;
    } else {
      p = d.prevalence; se = d.sensitivity; sp = d.specificity;
      [['prevalence', p], ['sensitivity', se], ['specificity', sp]].forEach(function (q) { f.need(S.isNum(q[1]) && q[1] >= 0 && q[1] <= 1, '"' + q[0] + '" cần là số từ 0 tới 1, ví dụ 0.09 cho 9%.'); });
    }
    var box = S.split(f.stage, 312), tab = S.table(['', { num: L.positive }, { num: L.negative }, { num: 'All' }], 'Counts in ' + N + ' ' + who), line = S.line(box.pic), leg = V.legend(null, []);
    box.side.appendChild(tab.el);
    var facts = S.facts(box.side);
    function sl(label, v, step, on) { return S.slider({ label: label, min: 0, max: 100, step: step, value: +(v * 100).toFixed(4), fmt: function (x) { return (x < .1 ? S.num(x) : S.num(x, 2)) + '%'; }, on: function (x) { on(x / 100); real = null; board.paint(); } }); }
    f.need(String(L.yes).length < 40 && String(L.no).length < 40, '"labels": nhãn tối đa 39 ký tự.');
    V.ui(f.fig, { head: f.choice({ label: 'Group dots', value: sort, options: [['truth', 'By truth'], ['result', 'By result']], onChange: function (k) { sort = k; board.paint(); } }),
      ui: [V.ui.controls([sl('Prevalence', p, p > 0 && p < .001 ? Math.pow(10, Math.floor(Math.log10(p)) + 1) : .1, function (v) { p = v; }).el, sl('Sensitivity', se, .5, function (v) { se = v; }).el, sl('Specificity', sp, .5, function (v) { sp = v; }).el])] });

    var dots = [], board = S.board(f, box.pic, { h: function (w) { return N === 100 ? Kit.px(Math.min(w, 300) / 10) * 11 + 20 : Kit.px(w / 40) * 26 + 18; }, label: 'Natural frequencies', paint: paint, keep: true });
    box.pic.appendChild(leg.el);
    function paint(svg, w, h) {
      var parts = [p * se, p * (1 - se), (1 - p) * (1 - sp), (1 - p) * sp], k = share(parts, N), cols = N === 100 ? 10 : 40, rows = N / cols + 1, gap = 10, dx, x0;
      /* Hai khối: theo sự thật (có | không) hoặc theo kết quả (dương | âm); khối đầu xếp trước, cách khối sau một khe */
      var order = sort === 'truth' ? [[0, 1], [2, 3]] : [[0, 2], [1, 3]];
      dx = Kit.px(Math.min(w / cols, (h - gap - 6) / rows)); x0 = S.left(svg, (w - dx * cols) / 2);
      var dpr = window.devicePixelRatio || 1, r = Math.round(dx * .37 * dpr * 2) / dpr / 2, kinds = ['c2', 'c2', 'c1', 'c1'], top = 3, first = [0, k[0], k[0] + k[1], k[0] + k[1] + k[2]];
      while (dots.length < N) dots.push(V.el('circle', { class: 'k-stat-dot' }, svg));
      order.forEach(function (o, b) {      // khối sau bắt đầu ở hàng mới; mỗi người giữ một chấm nên đổi cách gom thì chấm trượt sang chỗ mới
        var i = 0;
        o.forEach(function (t) {
          var pos = t === 0 || t === 2;
          for (var j = 0; j < k[t]; j++, i++) {
            var c = dots[first[t] + j];
            c.setAttribute('r', pos ? r : r * .82);
            c.setAttribute('class', 'k-stat-dot ' + (pos ? 'is-pos' : 'is-neg'));
            c.style.cssText = '--c: ' + V.css(kinds[t]) + '; transform: translate(' + (x0 + dx * (i % cols + .5)) + 'px, ' + (top + dx * (Math.floor(i / cols) + .5)) + 'px)';
          }
        });
        if (!b) top += Math.ceil(i / cols) * dx + (i ? gap : 0);
      });
      var P1 = parts[0] + parts[2], N1 = parts[1] + parts[3], c1 = k[0] + k[2];
      function n(v) { return S.num(v, 0); }
      function cell(i, j) { var many = k[i] + (j == null ? 0 : k[j]), some = parts[i] + (j == null ? 0 : parts[j]); return { num: some > 0 && !many ? '< 1' : n(many) }; }   // bệnh rất hiếm: có người, nhưng chưa đủ một chấm
      tab.fill([{ cells: [L.yes, cell(0), cell(1), cell(0, 1)] }, { cells: [L.no, cell(2), cell(3), cell(2, 3)] }, { cells: ['All', cell(0, 2), cell(1, 3), { num: n(N) }]}]);
      line.say(parts[0] > 0 && !k[0] ? [L.yes + ', ' + L.positive + ': ', Kit.h('b', null, 'fewer than 1 in ' + n(N))] : c1 ? [L.yes + ': ', Kit.h('b', null, n(k[0]) + ' of ' + n(c1)), ' ' + L.positive] : L.positive + ': 0');
      facts.fill([['P(' + L.yes + ' | ' + L.positive + ')', P1 > 0 ? S.pct(parts[0] / P1) : '—'], ['P(' + L.no + ' | ' + L.negative + ')', N1 > 0 ? S.pct(parts[3] / N1, 2) : '—']]);
      leg.update([{ label: L.yes + ' · ' + L.positive, kind: 'dot', color: 'c2' }, { label: L.yes + ' · ' + L.negative, kind: 'ring', color: 'c2' }, { label: L.no + ' · ' + L.positive, kind: 'dot', color: 'c1' }, { label: L.no + ' · ' + L.negative, kind: 'ring', color: 'c1' }]);
      svg.setAttribute('aria-label', N + ' ' + who + ': ' + k[0] + ' ' + L.yes + ' and ' + L.positive + ', ' + k[1] + ' ' + L.yes + ' and ' + L.negative + ', ' + k[2] + ' ' + L.no + ' and ' + L.positive + ', ' + k[3] + ' ' + L.no + ' and ' + L.negative);
    }
  });
});
