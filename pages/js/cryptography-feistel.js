/* Hình viz-feistel: một vòng Feistel mã hoá (trái) rồi giải mã (phải), số 8 bit thật. F(k, R) = ⌊(R ⊕ k)² / 16⌋ mod 256, không đảo được. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-feistel');
  if (!fig) return;
  var s = { L: 0x43, R: 0x48, k: 0x2b }, H = 262, stage = fig.querySelector('[data-stage]');
  function hex(v) { return (v < 16 ? '0' : '') + v.toString(16); }
  function F(k, r) { var x = r ^ k; return (x * x >> 4) & 255; }
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: V.ui.controls(['L', 'R', 'k'].map(function (n) { return V.ui.range({ label: n === 'k' ? 'Round key k' : 'Half ' + n, min: 0, max: 255, step: 1, value: s[n], attrs: { 'data-in': n } }); }))
  });
  /* right: nửa đi vào F nằm bên phải (mã hoá); ngược lại là giải mã, hình lật gương. */
  function panel(svg, x0, y0, w, title, top, bottom, f, right) {
    var g = V.el('g', { transform: 'translate(' + x0 + ',' + y0 + ')' }, svg), bw = 92, bh = 40, pad = Math.max(0, (w - 300) / 2);
    var xa = pad + bw / 2, xb = w - pad - bw / 2, src = right ? xb : xa, dst = right ? xa : xb, mid = w / 2, yT = 66, yF = 122, yB = 218, tip = V.arrow(svg), hot = V.arrow(svg, { color: 'c2' });
    function wire(d, on) { V.el('path', { d: d, fill: 'none', stroke: V.css(on ? 'c2' : 'viz-axis'), 'stroke-width': on ? 2 : 1.5, 'marker-end': on ? hot : tip }, g); }
    function box(x, y, name, v, on) {
      V.el('rect', { x: x - bw / 2, y: y - bh / 2, width: bw, height: bh, rx: 8, fill: on ? V.tint('c2', 14) : V.css('viz-card'), stroke: V.css(on ? 'c2' : 'viz-edge') }, g);
      V.text(g, x, y + 4.5, name + ' = ' + hex(v), { class: 'k-t-strong', 'text-anchor': 'middle' });
    }
    V.text(g, mid, 14, title, { class: 'k-t-muted', 'text-anchor': 'middle' });
    var dir = src > mid ? 1 : -1, cross = yF + 34;
    wire('M' + src + ',' + (yT - 10 + bh / 2) + 'V' + cross + 'L' + dst + ',' + (yB - bh / 2 - 12) + 'V' + (yB - bh / 2));
    wire('M' + dst + ',' + (yT - 10 + bh / 2) + 'V' + (yF - 12));
    wire('M' + dst + ',' + (yF + 11) + 'V' + cross + 'L' + src + ',' + (yB - bh / 2 - 12) + 'V' + (yB - bh / 2));
    wire('M' + src + ',' + yF + 'H' + (mid + dir * 45), true);
    wire('M' + (mid - dir * 45) + ',' + yF + 'H' + (dst + dir * 12), true);
    V.marker(g, 'dot', src, yF, { r: 3.5, color: 'viz-axis' });
    V.el('rect', { x: mid - 44, y: yF - 17, width: 88, height: 34, rx: 8, fill: V.tint('c2', 14), stroke: V.css('c2') }, g);
    V.text(g, mid, yF + 4.5, 'F = ' + hex(f), { class: 'k-t-strong', 'text-anchor': 'middle' });
    V.el('path', { d: 'M' + (dst - 11) + ',' + yF + 'a11,11 0 1,0 22,0a11,11 0 1,0 -22,0M' + (dst - 11) + ',' + yF + 'h22M' + dst + ',' + (yF - 11) + 'v22', fill: 'none', stroke: V.css('viz-axis'), 'stroke-width': 1.5 }, g);
    [xa, xb].forEach(function (x, i) { box(x, yT - 10, top[i][0], top[i][1]); box(x, yB, bottom[i][0], bottom[i][1], bottom[i][2]); });
  }
  function draw() {
    V.clear(stage);
    var W = V.innerW(stage), narrow = W < 620, w = narrow ? W : (W - 40) / 2, f = F(s.k, s.R), L1 = s.R, R1 = s.L ^ f, back = F(s.k, L1);
    var svg = V.svg(stage, { w: W, h: narrow ? 2 * H : H, label: fig.querySelector('.k-viz__title').lastChild.textContent, minFont: true });
    panel(svg, 0, 0, w, 'Encrypt', [['L', s.L], ['R', s.R]], [['L′', L1], ['R′', R1]], f, true);
    panel(svg, narrow ? 0 : w + 40, narrow ? H : 0, w, 'Decrypt, F still runs forward', [['L′', L1], ['R′', R1]], [['L', R1 ^ back, true], ['R', L1, true]], back, false);
  }
  var bound = {};
  Kit.$$('[data-in]', fig).forEach(function (el) {
    var n = el.getAttribute('data-in');
    bound[n] = V.bind(el, function (v) { s[n] = v; draw(); }, { fmt: hex });
  });
  V.onResize(stage, draw);
  fig.querySelector('[data-act=reset]').addEventListener('click', function () { bound.L.set(0x43); bound.R.set(0x48); bound.k.set(0x2b); });
});
