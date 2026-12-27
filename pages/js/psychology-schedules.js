/* Hình lab-sched — đồ thị tích luỹ của bốn lịch củng cố. Mô phỏng dạy học: nhịp phản ứng của từng lịch đặt tay theo mô tả kinh điển (Ferster & Skinner), không phải số đo.
   Ngưng thưởng: nhịp giảm theo hàm mũ, lịch biến đổi giảm chậm hơn lịch cố định. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var STEPS = 600, RATIO = 10, GAP = 30, NAMES = [['FR', 'Fixed ratio'], ['VR', 'Variable ratio'], ['FI', 'Fixed interval'], ['VI', 'Variable interval']];
  function simulate(kind, ext) {
    var rand = Kit.viz.rng(99), total = 0, since = 0, count = 0, next = 0, rewards = [], line = [], stop = ext ? STEPS / 2 : Infinity, tau = kind[0] === 'V' ? 260 : 55;
    function wait() { return -Math.log(1 - rand()) * GAP; }
    if (kind === 'VI') next = wait();
    for (var i = 0; i < STEPS; i++) {
      var rate = kind === 'FR' ? (since < 6 ? 0.05 : 0.86) : kind === 'VR' ? 0.86 : kind === 'FI' ? 0.06 + 0.8 * Math.pow(Math.min(1, since / GAP), 3) : 0.36;
      if (i > stop) rate *= Math.exp(-(i - stop) / tau);
      since++;
      if (rand() < rate) {
        total++; count++;
        var got = i <= stop && (kind === 'FR' ? count >= RATIO : kind === 'VR' ? rand() < 1 / RATIO : kind === 'FI' ? since >= GAP : since >= next);
        if (got) { rewards.push([i, total]); count = since = 0; if (kind === 'VI') next = wait(); }
      }
      line.push([i, total]);
    }
    return { line: line, rewards: rewards, total: total, after: ext ? total - line[STEPS / 2][1] : null };
  }
  var pick = Kit.h('select', { class: 'k-select' }, NAMES.map(function (n) { return Kit.h('option', { value: n[0], selected: n[0] === 'VR' }, n[1]); }));
  var ext = Kit.h('input', { type: 'checkbox', role: 'switch' });
  var lab = window.PSY_LAB(Kit, 'lab-sched', {
    controls: [Kit.h('label', { class: 'k-control' }, [Kit.h('span', { class: 'k-control__label' }, 'Schedule'), pick]),
      Kit.h('label', { class: 'k-choice' }, [ext, Kit.h('span', null, 'Ngưng thưởng ở nửa sau')])],
    reads: [['n', 'Tổng phản ứng', '000'], ['r', 'Lần được thưởng', '00'], ['a', 'Phản ứng sau khi ngưng', '000']],
    notes: ['FR', 'VR', 'FI', 'VI', 'FR-stop', 'VR-stop', 'FI-stop', 'VI-stop'],
    legend: [{ label: 'lịch đang chọn', kind: 'line', color: 'c1' }, { label: 'ba lịch còn lại', kind: 'line', color: 'viz-2' }, { label: 'lần được thưởng', kind: 'tick', color: 'c2' }],
    draw: function (k, w) {
      var V = k.V, all = {}, cur = pick.value, s = k.svg(w, 300), f = V.frame(s, { m: { l: 50, r: 14, t: 16, b: 42 } });
      NAMES.forEach(function (n) { all[n[0]] = simulate(n[0], ext.checked); });
      var x = V.linear([0, STEPS], [f.x0, f.x1]), y = V.linear([0, 550], [f.y0, f.y1]), S = all[cur];
      V.axes(s, { x: x, y: y, frame: f, xLabel: k.T('x'), yLabel: k.T('y') });
      if (ext.checked) V.region(s, [STEPS / 2, STEPS], { x: x, frame: f, color: 'viz-axis', opacity: 0.1 });
      NAMES.forEach(function (n) { if (n[0] !== cur) V.line(s, all[n[0]].line, { x: x, y: y, color: 'viz-2', width: 1.75 }); });
      V.line(s, S.line, { x: x, y: y, color: 'c1', width: 2.5 });
      S.rewards.forEach(function (r) { V.el('line', { x1: x(r[0]), x2: x(r[0]), y1: y(r[1]) + 4, y2: y(r[1]) + 13, stroke: V.css('c2'), 'stroke-width': 1.75 }, s); });
      k.out('n', S.total); k.out('r', S.rewards.length); k.out('a', S.after == null ? '—' : S.after);
      k.say(cur + (ext.checked ? '-stop' : ''));
    }
  });
  if (!lab) return;
  pick.addEventListener('change', lab.redraw);
  ext.addEventListener('change', lab.redraw);
});
