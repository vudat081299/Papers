/* Cialdini — dòng thác thông tin. 100 người lần lượt chọn quán A (ngon hơn thật) hay B; gợi ý riêng đúng với xác suất p, tính là một phiếu cộng với số người
   đang ngồi; hoà thì theo gợi ý riêng (Bikhchandani, Hirshleifer, Welch 1992). Hơn nhau hai người là dòng thác bắt đầu. Hai xác suất tính đúng, không mô phỏng:
   thác sai = (1 − p)² / (p² + (1 − p)²); đa số 100 phiếu độc lập nhầm = P(Bin(100, p) < 50) + ½·P(= 50). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, B = window.BRIEF(Kit, 'cialdini-lab');
  if (!B) return;
  var N = 100, SEED = 86;   // ở 70%: người 1 đúng, người 2–4 sai, nên từ người thứ 5 cả dòng đổ vào quán B
  V.ui(B.fig, { ui: [V.ui.controls([V.ui.range({ label: 'Gợi ý riêng đúng', min: 55, max: 90, step: 5, value: 70, attrs: { 'data-acc': '' } })]),
    V.ui.btns([{ label: 'Cho 100 người khác đi qua', act: 'redraw' }])].concat(B.result({ run: true })) });
  function draw(seed) { var r = window.BRIEF.rng(seed); return V.range(N).map(function () { return r(); }); }
  var u = draw(SEED), S = null;
  /* k: số người đi trước dòng thác. */
  function simulate(p) {
    var a = 0, b = 0, k = -1, ppl = u.map(function (r, i) {
      if (k < 0 && Math.abs(a - b) >= 2) k = i;
      var hint = r < p, v = a - b + (hint ? 1 : -1), pickA = v > 0 || (v === 0 && hint);
      if (pickA) a++; else b++;
      return { a: pickA, h: hint };
    });
    return { ppl: ppl, a: a, b: b, k: k < 0 ? N : k };
  }
  function wrongCascade(p) { var q = 1 - p; return q * q / (p * p + q * q); }
  function wrongVote(p) {
    var s = 0, lc = 0, k, pk;
    for (k = 0; k <= N / 2; k++) {
      if (k) lc += Math.log((N - k + 1) / k);
      pk = Math.exp(lc + k * Math.log(p) + (N - k) * Math.log(1 - p));
      s += 2 * k < N ? pk : pk / 2;
    }
    return s;
  }
  /* Xác suất nhỏ giữ hai chữ số có nghĩa để thấy đúng bậc độ lớn. */
  function small(x) {
    var v = x * 100;
    if (!(x >= 1e-6)) return null;
    if (v >= 10) return Math.round(v) + '%';
    return v.toFixed(Math.max(1, 1 - Math.floor(Math.log(v) / Math.LN10))).replace(/\.0$/, '') + '%';
  }
  var redraw = B.chart(function (W, box) {
    if (!S) return;
    var narrow = W < 560, lw = narrow ? 42 : 80, per = [50, 25, 20].filter(function (n) { return (W - lw) / n >= 9; })[0] || 20;
    var pitch = Math.floor((W - lw) / per * 2) / 2, gp = pitch >= 12 ? 3 : 2, ch = 14, block = 2 * ch + 4, sep = 18, rows = Math.ceil(N / per);
    V.clear(box).appendChild(Kit.h('p', { class: 'k-muted', style: 'margin: 0 0 var(--s2); font-size: var(--fs-sm)' }, B.say('title')));
    var svg = V.svg(box, { w: W, h: rows * (block + sep), label: B.say('aria', S), minFont: true });
    V.range(rows).forEach(function (j) {
      var y = 6 + j * (block + sep), y2 = y + ch + 4, from = j * per, to = Math.min(N, from + per), b = Math.min(to, S.k);
      V.text(svg, 0, y + ch - 3, narrow ? 'gợi ý' : 'gợi ý riêng', { class: 'k-t-muted' });
      V.text(svg, 0, y2 + ch - 3, narrow ? 'chọn' : 'chọn thật', { class: 'k-t-muted' });
      /* Khung nét đứt quanh những người chọn trước dòng thác. */
      if (b > from) V.dashFrame(svg, lw - 2, y - 4, (b - from) * pitch + 3, block + 8, { color: 'viz-ink', r: 4 });
      for (var i = from; i < to; i++) [[y, S.ppl[i].h], [y2, S.ppl[i].a]].forEach(function (c) {
        V.el('rect', { x: lw + (i - from) * pitch + gp / 2, y: c[0], width: pitch - gp, height: ch, rx: 1.5, fill: c[1] ? 'var(--c1)' : 'var(--c2)' }, svg);
      });
    });
    V.legend(box, [{ label: 'quán A, ngon hơn thật', color: 'c1' }, { label: 'quán B', color: 'c2' }, { label: 'chọn theo gợi ý riêng', kind: 'masked', color: 'viz-ink' }]);
  });
  function runText(s) {
    if (s.k >= N) return B.say('all');
    var lead = s.ppl[s.k].a, ign = s.ppl.slice(s.k).filter(function (q) { return q.a !== q.h; }).length;
    return B.say(ign ? 'runIgn' : 'run', { k: s.k, k1: s.k + 1, m: N - s.k, a: lead ? 'A' : 'B', b: lead ? 'B' : 'A', i: ign }) + (lead ? '' : ' ' + B.say('bad'));
  }
  function voteText(p) { var v = small(wrongVote(p)); return v ? B.say('vote', { p: v }) : B.say('voteTiny'); }
  function render(pct) {
    var p = pct / 100;
    S = simulate(p);
    B.put('big', Math.round(wrongCascade(p) * 100) + '% số lần'); B.put('sub', voteText(p)); B.put('run', runText(S));
    redraw();
  }
  B.hold('sub', [voteText(.7), voteText(.9)]);
  B.hold('run', [runText(simulate(.7))]);
  var acc = B.slide('[data-acc]', render, function (v) { return v + '%'; });
  B.click('redraw', function () { u = draw(window.BRIEF.newSeed()); render(acc.get()); });
});
