/* Hình "thu nhỏ Hệ Mặt Trời": kéo cỡ Trái Đất, mọi khoảng cách co theo cùng một tỉ lệ, đặt trên thước thẳng từ Mặt Trời tới Diêm Vương. Lời: khối lab-scale trong JSON. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('lab-scale');
  if (!fig) return;
  var EARTH = 12742e3, SUN_D = 1392700e3, PLUTO_D = 2376.6e3, LY = 9460730472580.8e3;   // mét
  var AT = [{ n: 'Mặt Trời', m: 0 }, { n: 'Trái Đất', m: 149597871e3 }, { n: 'Sao Mộc', m: 778479000e3 }, { n: 'Diêm Vương', m: 5906380000e3, on: true }];   // khoảng cách tới Mặt Trời
  var PROXIMA = 4.2465 * LY, EQUATOR = 4.0075e7, MOON = 3.844e8;   // sao gần nhất; một vòng xích đạo; Trái Đất → Mặt Trăng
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
    V.ui.readouts([['sun', 'Mặt Trời'], ['plu', 'Diêm Vương'], ['prx', 'Sao gần nhất']])
  ] });
  var stage = fig.querySelector('[data-stage]'), alt = fig.querySelector('.k-details__body').textContent.trim(), box = stage.appendChild(Kit.h('div')), now = 70;
  function say(k) { return V.ui.text(fig, k).textContent; }
  function out(k, s) { fig.querySelector('[data-k=' + k + ']').textContent = s; }
  function reads(v) {
    var dm = Math.pow(10, -3 + v / 100), k = dm / EARTH, prx = PROXIMA * k, cmp;
    if (prx < EQUATOR) cmp = 'bằng ' + V.fmt(prx / EQUATOR * 100, 0) + '% một vòng xích đạo';
    else if (prx < MOON) cmp = 'bằng ' + V.fmt(prx / EQUATOR, 1) + ' vòng xích đạo';
    else cmp = 'gấp ' + V.fmt(prx / MOON, 1) + ' lần Trái Đất → Mặt Trăng thật';
    return { d: len(dm), k: k, sun: 'quả cầu rộng ' + len(SUN_D * k) + ', cách ' + len(AT[1].m * k), plu: 'rộng ' + len(PLUTO_D * k) + ', cách ' + len(AT[3].m * k), prx: len(prx) + ', ' + cmp };
  }
  function draw() {
    V.clear(box);
    var k = reads(now).k, W = V.innerW(stage, 260, 760), up = W < 340 ? 1 : 0, AX = 88 + 22 * up, svg = V.svg(box, { w: W, h: AX + 44, label: alt }), X0 = 10, X1 = W - 12, small = W < 480;
    var x = V.linear([0, AT[3].m], [X0, X1]), lead = V.el('g', null, svg), dots = V.el('g', null, svg), a = x(AT[2].m) + 12, b = X1 - 14;
    V.el('line', { x1: X0, x2: X1, y1: AX, y2: AX, stroke: V.css('viz-axis'), 'stroke-width': 1.25 }, lead);
    /* Màn rất hẹp: ba nhãn bên trái lên một bậc (up) để nhường chỗ cho Diêm Vương. Nhãn đứng bên phải cọc của nó, cọc bên trái cao hơn: không cọc nào cắt qua chữ. */
    AT.forEach(function (o, i) {
      var px = x(o.m), y = AX - 18 - (o.on ? 0 : 2 - i + up) * 22;
      V.el('line', { x1: px, x2: px, y1: y - 9, y2: AX, stroke: V.css(o.on ? 'c2' : 'viz-3'), 'stroke-width': 1.25 }, lead);
      V.text(svg, px + (o.on ? -6 : 5), y, o.n + (o.m ? ' · ' + len(o.m * k) : ''), { class: 'k-t-strong', 'text-anchor': o.on ? 'end' : 'start', style: o.on ? { fill: V.textColor('c2') } : null });
      V.marker(dots, 'dot', px, AX, { r: o.on ? 6 : small ? 3 : 5, color: o.on ? 'c2' : 'viz-4', halo: o.on });
    });
    V.el('path', { d: 'M' + a + ' ' + (AX + 12) + 'v8H' + b + 'v-8', fill: 'none', stroke: V.css('viz-axis'), 'stroke-width': 1.25 }, svg);
    V.text(svg, (a + b) / 2, AX + 38, say('gap'), { class: 'k-t-muted', 'text-anchor': 'middle' });
  }
  var ctl = V.bind(fig.querySelector('[data-d]'), function (v) {
    now = v;
    var r = reads(v);
    ['sun', 'plu', 'prx'].forEach(function (q) { out(q, r[q]); });
    fig.querySelectorAll('[data-pick]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-pick') === v)); });
    draw();
  }, { fmt: function (v) { return reads(v).d; } });
  fig.querySelectorAll('[data-pick]').forEach(function (b) { b.addEventListener('click', function () { ctl.set(+b.getAttribute('data-pick')); }); });
  V.onResize(stage, draw);
  var worst = {};   // chữ dài nhất của từng readout trên cả thanh trượt
  for (var v = 0; v <= 300; v += 2) { var r = reads(v); ['sun', 'plu', 'prx'].forEach(function (q) { if (!worst[q] || r[q].length > worst[q].length) worst[q] = r[q]; }); }
  V.hold(fig.querySelector('.k-readouts'), worst);
});
