/* Galef — bài tập hiệu chỉnh. Mười câu đúng/sai; mỗi câu chọn đáp án và mức chắc 55…95%. Mỗi mức chắc một điểm, cao bằng tỉ lệ câu đúng ở mức ấy.
   Câu hỏi và lời đáp ở texts (q0…q9, e0…e9); ANSWER là đáp án. Không lưu gì. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, B = window.BRIEF(Kit, 'galef-lab');
  if (!B) return;
  var ANSWER = [true, false, false, true, true, false, false, true, false, true], N = ANSWER.length, LV = [55, 65, 75, 85, 95];
  V.ui(B.fig, {
    quiz: [Kit.h('div', { class: 'k-viz__body' }, [Kit.h('p', { class: 'k-muted', 'data-k': 'no', style: 'margin-bottom: var(--s1)' }), Kit.h('p', { class: 'k-lead', 'data-k': 'q', style: 'margin: 0' })]),
      V.ui.btns([{ label: 'Đúng', act: 'true', pressed: false }, { label: 'Sai', act: 'false', pressed: false }]),
      V.ui.controls([V.ui.range({ label: 'Mức chắc', min: 55, max: 95, step: 10, value: 75, attrs: { 'data-conf': '' } })]),
      V.ui.btns([{ label: 'Chốt câu này', act: 'go' }]),
      Kit.h('div', { class: 'k-viz__body' }, Kit.h('p', { 'data-k': 'fb', 'aria-live': 'polite' }))],
    ui: B.result({ cap: 'cap1', out: 'Bảng điểm theo từng mức chắc' })
  });
  var bT = B.find('[data-act=true]'), bF = B.find('[data-act=false]'), go = B.find('[data-act=go]'), input = B.find('[data-conf]');
  var idx = 0, pick = null, locked = false, log = [], rows = [];
  var redraw = B.chart(function (W, box) {
    var svg = V.svg(box, { w: W, h: 270, label: B.fig.querySelector('.k-viz__title').lastChild.textContent, minFont: true });
    var f = V.frame(svg, { m: { l: 46, r: 26, t: 26, b: 42 } }), x = V.linear([50, 100], [f.x0, f.x1]), y = V.linear([0, 100], [f.y0, f.y1]);
    V.axes(svg, { x: x, y: y, frame: f, xTicks: LV, yTicks: [0, 25, 50, 75, 100], fmtX: function (v) { return v + '%'; }, fmtY: function (v) { return v + '%'; }, xLabel: 'mức chắc bạn chọn' });
    V.text(svg, 0, 13, 'tỉ lệ đúng thật', { class: 'k-t-muted' });
    V.line(svg, [[50, 50], [100, 100]], { x: x, y: y, color: 'viz-ink', dash: '4 3', width: 1.5 });
    var pts = rows.filter(function (r) { return r.n; }).map(function (r) { return { x: x(r.c), y: y(100 * r.k / r.n), r: 4 + 1.6 * Math.sqrt(r.n), text: r.k + '/' + r.n }; });
    pts.forEach(function (p) { V.marker(svg, 'dot', p.x, p.y, { r: p.r, color: 'c2', halo: true }); });
    if (!pts.length) { V.marker(svg, 'ring', x(85), y(60), { r: 6, color: 'c2' }); V.text(svg, x(85) + 4, y(60) + 23, B.say('eg'), { class: 'k-t-muted', 'text-anchor': 'middle' }); }
    /* Tên hai vùng chỉ hiện khi không đụng điểm nào. */
    [[pts.length ? 90 : 85, pts.length ? 45 : 30, 'tự tin quá mức', '(dưới đường chéo)'], [61, 90, 'tự ti', '(trên đường chéo)']].forEach(function (q) {
      var cx = x(q[0]), cy = y(q[1]);
      if (pts.some(function (p) { return Math.abs(p.x - cx) < 85 && Math.abs(p.y - cy) < 34; })) return;
      V.text(svg, cx, cy, q[2], { class: 'k-t-strong', 'text-anchor': 'middle' }); V.text(svg, cx, cy + 15, q[3], { class: 'k-t-muted', 'text-anchor': 'middle' });
    });
    V.labels(svg, pts.map(function (p, i) { return { key: i, x: p.x, y: p.y, r: p.r, text: p.text, prefer: ['e', 'w'] }; }), { box: { x0: f.x0, x1: W, y0: 2, y1: f.y0 } });
    V.legend(box, [{ label: 'khớp hoàn toàn', kind: 'dash', color: 'viz-ink' }]);
  });
  function setPick(v) {
    pick = v;
    bT.setAttribute('aria-pressed', String(v === true)); bF.setAttribute('aria-pressed', String(v === false));
    if (!locked) go.disabled = v === null;
  }
  function render() {
    var n = log.length, sum = 0, ok = 0;
    rows = LV.map(function (c) { return { c: c, n: 0, k: 0 }; });
    log.forEach(function (e) { var r = rows[LV.indexOf(e.c)]; r.n++; sum += e.c; if (e.ok) { r.k++; ok++; } });
    if (!n) { B.put('big', 'Chưa chốt câu nào'); B.put('sub', B.say('none')); B.put('out', B.say('out')); }
    else {
      var avg = Math.round(sum / n), pct = Math.round(100 * ok / n), gap = avg - pct;
      B.put('big', avg + '% chắc · ' + pct + '% đúng');
      B.put('sub', B.say(n < 4 ? 'few' : gap >= 10 ? 'over' : gap <= -10 ? 'under' : 'fit', { n: n, g: Math.abs(gap) }) + (n === N ? ' ' + B.say('small') : ''));
      B.put('out', rows.map(function (r) { return 'Nói ' + r.c + '%: ' + (r.n ? 'đúng ' + r.k + '/' + r.n + ' câu (' + Math.round(100 * r.k / r.n) + '%)' : 'chưa có câu nào'); }).join('\n'));
    }
    redraw();
  }
  function lockAll(v) { locked = v; [bT, bF, input].forEach(function (e) { e.disabled = v; }); }
  function ask() {
    lockAll(false);
    B.put('no', 'Câu ' + (idx + 1) + ' / ' + N); B.put('q', B.say('q' + idx)); B.put('fb', B.say('start'));
    conf.set(75); setPick(null);
    go.textContent = 'Chốt câu này';
    render();
  }
  function answer(i, right) {
    return (right ? 'Bạn đúng.' : 'Chưa đúng.') + ' Đáp án: ' + (ANSWER[i] ? 'Đúng' : 'Sai') + '. ' + B.say('e' + i) + (i === N - 1 ? ' ' + B.say('again') : '');
  }
  function lock() {
    var right = pick === ANSWER[idx];
    log.push({ c: conf.get(), ok: right });
    lockAll(true);
    go.textContent = idx < N - 1 ? 'Câu tiếp theo' : 'Làm lại từ đầu';
    B.put('fb', answer(idx, right));
    render();
  }
  B.hold('q', V.range(N).map(function (i) { return B.say('q' + i); }));
  B.hold('fb', V.range(N).map(function (i) { return answer(i, false); }));
  B.hold('sub', [B.say('over', { n: 10, g: 50 }) + ' ' + B.say('small'), B.say('under', { n: 10, g: 50 }) + ' ' + B.say('small')]);
  B.hold('out', [LV.map(function (c) { return 'Nói ' + c + '%: chưa có câu nào'; }).join('\n')]);
  var conf = B.slide('[data-conf]', function () {}, function (v) { return v + '%'; });
  bT.addEventListener('click', function () { if (!locked) setPick(true); });
  bF.addEventListener('click', function () { if (!locked) setPick(false); });
  go.addEventListener('click', function () {
    if (!locked) { if (pick !== null) lock(); return; }
    if (idx < N - 1) idx++; else { idx = 0; log = []; }
    ask();
  });
  ask();
});
