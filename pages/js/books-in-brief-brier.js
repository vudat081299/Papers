/* Tetlock — điểm Brier của mười lời đoán có/không. Nghiêng đúng k lần, lần nào cũng nói mức chắc c = m/20 cho phía mình nghiêng. Thang 0–2: trúng phạt 2(1 − c)²,
   trượt phạt 2c². Tính bằng số nguyên: N = k(20 − m)² + (10 − k)m², điểm = N/2000 (thang 0–2), N/4000 (thang 0–1). Thấp nhất ở c = k/10, bằng k(10 − k)/50. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, B = window.BRIEF(Kit, 'tetlock-lab');
  if (!B) return;
  var MISS = [3, 7, 9, 1, 5], S = null;   // thứ tự các ô chuyển thành "sai": kéo thanh trượt chỉ một ô đổi
  V.ui(B.fig, { ui: [V.ui.controls([V.ui.range({ label: 'Nghiêng đúng', min: 5, max: 10, step: 1, value: 7, attrs: { 'data-hit': '' } }), V.ui.range({ label: 'Mức chắc nói ra', min: 50, max: 100, step: 5, value: 90, attrs: { 'data-conf': '' } })]),
    V.ui.btns([{ label: 'Nói 50% mọi lần', act: 'p50' }, { label: 'Nói chắc 100%', act: 'p100' }, { label: 'Nói đúng tỉ lệ', act: 'fit' }])].concat(B.result({ out: true })) });
  /* Giá trị dài: trên điện thoại mỗi thanh trượt một hàng. */
  B.fig.querySelectorAll('.k-control').forEach(function (e) { e.style.flexBasis = '200px'; });
  /* n phần 10^d, bỏ số 0 thừa ở đuôi nhưng giữ ít nhất 2 chữ số. */
  function dec(n, d) { return (Math.round(n) / Math.pow(10, d)).toFixed(d).replace(/(\.\d\d\d*?)0+$/, '$1'); }
  function score(k, m) { return k * (20 - m) * (20 - m) + (10 - k) * m * m; }
  function best(k) { return dec(20 * k * (10 - k), 3); }
  function penalties(W, h) {
    var c = S.m / 20, box = Kit.h('div', { class: 'k-viz__panel' }, Kit.h('p', { style: 'margin: 0 0 var(--s2); font-size: var(--fs-sm)' }, 'Điểm phạt từng lời đoán'));
    var svg = V.svg(box, { w: W, h: h, label: S.aria, minFont: true }), f = V.frame(svg, { m: { l: 24, r: 4, t: 12, b: 38 } }), x = V.band(10, [f.x0, f.x1], .4), y = V.linear([0, 2], [f.y0, f.y1]);
    V.axes(svg, { x: x, y: y, frame: f, yTicks: [0, 1, 2] });
    V.range(10).forEach(function (i) {
      var miss = MISS.slice(0, 10 - S.k).indexOf(i) >= 0, pen = miss ? 2 * c * c : 2 * (1 - c) * (1 - c), bh = Math.max(1.5, f.y0 - y(pen));
      V.el('rect', { x: x.x(i), y: f.y0 - bh, width: x.bw, height: bh, rx: 2, fill: miss ? 'var(--c2)' : 'var(--c1)' }, svg);
    });
    V.refLine(svg, S.N / 2000, { y: y, frame: f });
    V.legend(box, [{ label: 'sai', color: 'c2' }, { label: 'đúng', color: 'c1' }, { label: 'trung bình', kind: 'dash', color: 'viz-ink' }]);
    return box;
  }
  function curve(W, h) {
    var box = Kit.h('div', { class: 'k-viz__panel' }, Kit.h('p', { style: 'margin: 0 0 var(--s2); font-size: var(--fs-sm)' }, 'Điểm trung bình theo mức chắc nói ra')), q = S.k / 10, c = S.m / 20;
    var svg = V.svg(box, { w: W, h: h, label: S.aria, minFont: true }), f = V.frame(svg, { m: { l: 30, r: 18, t: 12, b: 38 } }), x = V.linear([50, 100], [f.x0, f.x1]), lo = S.k * (10 - S.k) / 50, now = S.N / 2000, y0 = Kit.clamp(Math.floor(lo * 10 - .6) / 10, 0, .3), y1 = Math.max(.7, Math.ceil(now * 10 + .5) / 10), y = V.linear([y0, y1], [f.y0, f.y1]);
    V.axes(svg, { x: x, y: y, frame: f, xTicks: [50, 60, 70, 80, 90, 100], yTicks: [y0, .5].concat(y1 > .5 ? [y1] : []), fmtY: function (v) { return v.toFixed(1); }, fmtX: function (v) { return v + '%'; }, xLabel: 'mức chắc nói ra' });
    V.refLine(svg, .5, { y: y, frame: f });
    var pts = V.fn(function (v) { var a = v / 100; return 2 * (q * (1 - a) * (1 - a) + (1 - q) * a * a); }, [50, 100], 50);
    var g = V.clip(svg, { x: f.x0, y: 0, width: f.w + 2, height: f.y0 });
    V.line(g, pts, { x: x, y: y, color: 'c1', width: 2.75 });
    V.marker(svg, 'ring', x(10 * S.k), y(lo), { color: 'viz-ink', r: 5.5 });
    var cy = y(now), txt = dec(S.N / 2, 3);
    V.marker(svg, 'dot', x(100 * c), cy, { color: 'c2', halo: true });
    V.labels(svg, [{ key: 'now', x: x(100 * c), y: cy, r: 6, text: txt, class: 'k-t-strong', prefer: ['nw', 'n', 'ne', 'w'] }, { key: 'best', x: x(10 * S.k), y: y(lo), r: 7, text: B.say('bottom', { h: 10 * S.k }), class: 'k-t-plain', prefer: ['s', 'sw', 'se', 'nw', 'ne', 'n'] }], { box: { x0: f.x0, x1: W, y0: 0, y1: f.y0 }, segs: V.segs(pts, x, y, 3) });
    V.legend(box, [{ label: 'nói 50% mọi lần', kind: 'dash', color: 'viz-ink' }, { label: 'mức đang nói', kind: 'dot', color: 'c2' }]);
    return box;
  }
  var redraw = B.chart(function (W, box) {
    if (!S) return;
    var side = W >= 560, w = side ? (W - 24) / 2 : W;
    box.appendChild(Kit.h('div', { style: 'display: grid; gap: var(--s4) 24px; grid-template-columns: ' + (side ? '1fr 1fr' : '1fr') }, [curve(w, side ? 240 : 220), penalties(w, side ? 240 : 150)]));
  });
  function words(k, m) {
    var N = score(k, m), s = [B.say(N < 1000 ? 'better' : N > 1000 ? 'worse' : m === 10 ? 'same50' : 'tie')];
    s.push(m !== 2 * k ? B.say('should', { k: k, c: 10 * k, b: best(k) }) : B.say(k === 10 ? 'perfect' : k === 5 ? 'coin' : 'best', { k: k }));
    return s.join(' ');
  }
  function render() {
    if (!H || !C) return;
    var k = H.get(), m = Math.round(C.get() / 5), N = score(k, m), c = String(m / 20), hit = dec(5 * (20 - m) * (20 - m), 3), miss = dec(5 * m * m, 3);
    S = { k: k, m: m, N: N, aria: B.say('aria', { k: k, m: 10 - k, c: 5 * m, s: dec(N / 2, 3), h: 10 * k, b: best(k) }) };
    B.put('big', dec(N / 2, 3)); B.put('sub', words(k, m));
    B.put('out', ['Mỗi lần đúng: 2 × (1 − ' + c + ')² = ' + hit, 'Mỗi lần sai:  2 × ' + c + '² = ' + miss,
      k + ' × ' + hit + ' + ' + (10 - k) + ' × ' + miss + ' = ' + dec(5 * N, 3), dec(5 * N, 3) + ' ÷ 10 = ' + dec(N / 2, 3) + ' · thang 0–1: ' + dec(5 * N / 2, 4)].join('\n'));
    redraw();
  }
  var all = [];
  [5, 6, 7, 8, 9, 10].forEach(function (k) { for (var m = 10; m <= 20; m++) all.push(words(k, m)); });
  B.hold('sub', all);
  var H = B.slide('[data-hit]', render, function (v) { return v + ' / 10 lần'; }), C = B.slide('[data-conf]', render, function (v) { return v + '%'; });
  render();
  B.click('p50', function () { C.set(50); }); B.click('p100', function () { C.set(100); }); B.click('fit', function () { C.set(10 * H.get()); });
});
