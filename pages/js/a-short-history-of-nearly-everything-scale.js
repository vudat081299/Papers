/* Hình "thu nhỏ Hệ Mặt Trời": kéo cỡ Trái Đất, mọi khoảng cách co theo cùng một tỉ lệ, đặt trên thước luỹ thừa của mười. Lời: khối lab-scale trong JSON. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('lab-scale');
  if (!fig) return;
  var EARTH = 12742e3, SUN_D = 1392700e3, PLUTO_D = 2376.6e3, LY = 9460730472580.8e3;   // mét
  var BODIES = [
    { n: 'Mặt Trăng', m: 384400e3 }, { n: 'Mặt Trời', m: 149597871e3 }, { n: 'Sao Mộc', m: 778479000e3 },
    { n: 'Diêm Vương', m: 5906380000e3, on: true }, { n: 'Proxima', m: 4.2465 * LY }
  ];
  var REFS = [
    { n: 'Hà Nội → TP.HCM', s: 'HN → TP.HCM', m: 1.14e6 },
    { n: 'một vòng xích đạo', s: 'vòng xích đạo', m: 4.0075e7 },
    { n: 'Trái Đất → Mặt Trăng thật', s: 'Mặt Trăng thật', m: 3.844e8 }
  ];
  var DECADE = { '-3': '1 mm', '-2': '1 cm', '-1': '10 cm', 0: '1 m', 1: '10 m', 2: '100 m', 3: '1 km', 4: '10 km', 5: '100 km', 6: '1,000 km', 7: '10,000 km',
    8: '100,000 km', 9: '1 triệu km', 10: '10 triệu km', 11: '100 triệu km' };
  function len(m) {
    if (m < 1e-4) return V.fmt(m * 1e6, m * 1e6 < 10 ? 1 : 0) + ' µm';
    if (m < 1e-2) return V.fmt(m * 1e3, m * 1e3 < 1 ? 2 : 1) + ' mm';
    if (m < 1) return V.fmt(m * 100, m * 100 < 10 ? 1 : 0) + ' cm';
    if (m < 1000) return V.fmt(m, m < 10 ? 1 : 0) + ' m';
    var km = m / 1000;
    return V.fmt(km, km < 10 ? 2 : km < 100 ? 1 : 0) + ' km';
  }
  V.ui(fig, { ui: [
    V.ui.controls([
      V.ui.range({ label: 'Trái Đất to bằng', min: 0, max: 300, step: 1, value: 70, attrs: { 'data-d': '' } }),
      ['div.k-control', ['span.k-control__label', 'Chọn nhanh'], V.ui.btns([['Hạt đậu · 5 mm', 70], ['Viên bi · 1.6 cm', 120], ['Bóng đá · 22 cm', 234]].map(function (b) {
        return { label: b[0], pressed: b[1] === 70, attrs: { 'data-pick': b[1] } };
      }))]
    ]),
    V.ui.readouts([['sun', 'Mặt Trời'], ['jup', 'Sao Mộc'], ['plu', 'Diêm Vương'], ['prx', 'Sao gần nhất']])
  ] });
  var stage = fig.querySelector('[data-stage]'), alt = fig.querySelector('.k-details__body').textContent.trim(), box = stage.appendChild(Kit.h('div')), now = 70;
  function say(k) { return V.ui.text(fig, k).textContent; }
  V.legend(stage, [{ label: say('dot'), kind: 'dot', color: 'viz-4' }, { label: say('ref'), kind: 'dash', color: 'viz-axis' }, { label: say('tick'), kind: 'tick', color: 'viz-axis' }]);
  function out(k, s) { fig.querySelector('[data-k=' + k + ']').textContent = s; }
  function reads(v) {
    var dm = Math.pow(10, -3 + v / 100), k = dm / EARTH, prx = BODIES[4].m * k, cmp;
    if (prx < REFS[1].m) cmp = 'bằng ' + V.fmt(prx / REFS[1].m * 100, 0) + '% một vòng xích đạo';
    else if (prx < REFS[2].m) cmp = 'bằng ' + V.fmt(prx / REFS[1].m, 1) + ' vòng xích đạo';
    else cmp = 'gấp ' + V.fmt(prx / REFS[2].m, 1) + ' lần Trái Đất → Mặt Trăng thật';
    return { d: len(dm), k: k, sun: len(BODIES[1].m * k) + ' · quả cầu rộng ' + len(SUN_D * k) + ', cách Trái Đất', jup: len(BODIES[2].m * k) + ' · cách Mặt Trời',
      plu: len(BODIES[3].m * k) + ' · cách Mặt Trời · rộng ' + len(PLUTO_D * k), prx: len(prx) + ' · Proxima Centauri · ' + cmp };
  }
  /* Xếp nhãn vào hàng: nhãn chạm nhãn đã đặt thì sang hàng kế. */
  function rows(items, W, n) {
    var used = [];
    items.sort(function (a, b) { return a.x - b.x; }).forEach(function (it) {
      var w = it.t.getComputedTextLength(), l = Kit.clamp(it.x - w / 2, 2, W - 2 - w), r = 0;
      while (r < n - 1 && (used[r] || []).some(function (s) { return l < s[1] + 10 && l + w > s[0] - 10; })) r++;
      (used[r] = used[r] || []).push([l, l + w]);
      it.t.setAttribute('x', l); it.row = r;
    });
    return items;
  }
  function draw() {
    V.clear(box);
    var k = reads(now).k, W = V.innerW(stage, 260, 760), wide = W >= 520, AX = 108, H = 200, svg = V.svg(box, { w: W, h: H, label: alt });
    var all = BODIES.map(function (b) { return b.m * k; }).concat(REFS.map(function (r) { return r.m; })), X0 = 12, X1 = W - 12;
    var lo = Math.floor(Math.log10(Math.min.apply(null, all))), hi = Math.ceil(Math.log10(Math.max.apply(null, all)));
    var x = V.log([Math.pow(10, lo), Math.pow(10, hi)], [X0, X1]), per = (X1 - X0) / (hi - lo), every = per < 30 ? 3 : per < 52 ? 2 : 1, last = -99;
    var lead = V.el('g', null, svg), ax = V.el('g', { class: 'k-axis' }, svg), dots = V.el('g', null, svg);
    V.el('line', { x1: X0, x2: X1, y1: AX, y2: AX }, ax);
    for (var e = lo; e <= hi; e++) {
      var px = x(Math.pow(10, e));
      V.el('line', { x1: px, x2: px, y1: AX - 4, y2: AX + 4 }, ax);
      if ((e - lo) % every) continue;
      var t = V.text(ax, 0, AX + 19, DECADE[e] || '10^' + e + ' m', { class: 'k-t-halo' }), w = t.getComputedTextLength(), l = Kit.clamp(px - w / 2, 2, W - 2 - w);
      if (l < last + 8) { t.remove(); continue; }
      t.setAttribute('x', l); t.setAttribute('text-anchor', 'start'); last = l + w;
    }
    rows(BODIES.map(function (b) {
      return { x: x(b.m * k), b: b, t: V.text(svg, 0, 0, wide ? b.n + ' · ' + len(b.m * k) : b.n, { class: 'k-t-strong k-t-halo', style: b.on ? { fill: V.textColor('c2') } : null }) };
    }), W, 4).forEach(function (it) {
      var y = AX - 20 - it.row * 21;
      it.t.setAttribute('y', y);
      V.el('line', { x1: it.x, x2: it.x, y1: y + 5, y2: AX, stroke: V.css(it.b.on ? 'c2' : 'viz-3'), 'stroke-width': 1.25 }, lead);
      V.marker(dots, 'dot', it.x, AX, { r: it.b.on ? 6 : 5, color: it.b.on ? 'c2' : 'viz-4', halo: it.b.on });
    });
    rows(REFS.map(function (r) { return { x: x(r.m), t: V.text(svg, 0, 0, wide ? r.n : r.s, { class: 'k-t-muted k-t-halo' }) }; }), W, 3).forEach(function (it) {
      var y = AX + 46 + it.row * 20;
      it.t.setAttribute('y', y);
      V.el('line', { class: 'k-leader', x1: it.x, x2: it.x, y1: AX, y2: y - 12 }, lead);
    });
  }
  var ctl = V.bind(fig.querySelector('[data-d]'), function (v) {
    now = v;
    var r = reads(v);
    ['sun', 'jup', 'plu', 'prx'].forEach(function (q) { out(q, r[q]); });
    fig.querySelectorAll('[data-pick]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-pick') === v)); });
    draw();
  }, { fmt: function (v) { return reads(v).d; } });
  fig.querySelectorAll('[data-pick]').forEach(function (b) { b.addEventListener('click', function () { ctl.set(+b.getAttribute('data-pick')); }); });
  V.onResize(stage, draw);
  var worst = {};   // chữ dài nhất của từng readout trên cả thanh trượt
  for (var v = 0; v <= 300; v += 2) { var r = reads(v); ['sun', 'jup', 'plu', 'prx'].forEach(function (q) { if (!worst[q] || r[q].length > worst[q].length) worst[q] = r[q]; }); }
  V.hold(fig.querySelector('.k-readouts'), worst);
});
