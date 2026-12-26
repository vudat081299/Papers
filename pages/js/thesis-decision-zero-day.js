/* sMAPE của một tuần bán hàng, hai cách tính ngày "bán 0, đoán 0" (0/0): tính là 0%, hoặc bỏ ngày ấy khỏi trung bình.
   Sai số một ngày = 200% × |bán − đoán| / (bán + đoán). Đoán lặp (a) lấy đúng số tuần trước, Đoán 1 (b) ngày nào cũng đoán 1.
   SELL, LAST: thứ tự các ngày có khách của tuần này, tuần trước; thanh trượt chỉ đổi số ngày bán 0. Số minh hoạ.
   Mặc định 5 ngày bán 0: Đoán lặp 114.3% rồi 200%, Đoán 1 157.1% ở cả hai cách. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById('viz-zero-day');
  if (!fig) return;
  var A = 'Đoán lặp', B = 'Đoán 1';
  var DAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'], SELL = [2, 5, 0, 4, 6, 1, 3], LAST = [1, 6, 3, 0, 2, 5, 4], Q = [2, 1, 3, 1, 2, 1, 2], P = [1, 2, 1, 3, 1, 2, 1];
  var zero = 5, skip = false;
  V.ui(fig, {
    head: V.ui.btns([{ label: '0/0 tính là 0%', act: 'count', pressed: true }, { label: 'Bỏ ngày 0/0', act: 'skip', pressed: false }]),
    ui: [V.ui.controls([V.ui.range({ label: 'Số ngày bán 0 trong tuần', output: '5/7', min: 0, max: 6, step: 1, value: 5, attrs: { 'data-zero': '' } })]),
      V.ui.readouts([['a', 'sMAPE của ' + A], ['b', 'sMAPE của ' + B], ['w', 'Thắng']])]
  });
  var stage = fig.querySelector('[data-stage]'), box = stage.appendChild(h('div')), out = stage.appendChild(h('p', { class: 'k-mb-0', 'aria-live': 'polite' }));
  function week(order, q) { var w = [0, 0, 0, 0, 0, 0, 0]; order.slice(0, 7 - zero).forEach(function (d) { w[d] = q[d]; }); return w; }
  function err(y, f) { return y + f === 0 ? null : 200 * Math.abs(y - f) / (y + f); }
  function mean(list, drop) {
    var use = drop ? list.filter(function (e) { return e !== null; }) : list;
    return use.reduce(function (s, e) { return s + (e || 0); }, 0) / use.length;
  }
  function calc() {
    var y = week(SELL, Q), a = week(LAST, P), ea = y.map(function (v, i) { return err(v, a[i]); }), eb = y.map(function (v) { return err(v, 1); });
    function win(drop) { var p = mean(ea, drop), q = mean(eb, drop); return p < q ? A : p > q ? B : 'Hoà'; }
    return { y: y, a: a, ea: ea, eb: eb, A: mean(ea, skip), B: mean(eb, skip), win: win(skip), flip: win(false) !== win(true) };
  }
  function pct(v) { return V.fmt(v, 1) + '%'; }
  function draw() {
    var r = calc(), w = V.innerW(box, 256, 620), left = w < 420 ? 62 : 96, step = (w - left) / 7, tw = Math.min(40, step - 4);
    V.clear(box);
    var s = V.svg(box, { w: w, h: 226, minFont: true, label: V.ui.text(fig, 'label').textContent + ' sMAPE của ' + A + ': ' + pct(r.A) + ', của ' + B + ': ' + pct(r.B) + '.' });
    function cx(i) { return left + (i + .5) * step; }
    function row(name, y, strong) { V.text(s, 0, y + 5, name, { class: strong ? 'k-t-strong' : 'k-t-muted' }); }
    function rule(y) { V.el('line', { x1: 0, x2: w, y1: y, y2: y, stroke: V.css('viz-axis'), 'stroke-width': 1 }, s); }
    function tile(i, y, v, hot) {
      V.el('rect', { x: cx(i) - tw / 2, y: y - 14, width: tw, height: 28, rx: 6, fill: hot ? V.tint('c2', 20) : V.css('viz-card'), stroke: V.css(hot ? 'c2' : 'viz-edge'), 'stroke-width': hot ? 1.75 : 1 }, s);
      V.text(s, cx(i), y + 4.5, String(v), { class: 'k-t-strong', 'text-anchor': 'middle' });
    }
    function errs(list, y) {
      list.forEach(function (e, i) {
        var hot = e === null, t = hot ? (skip ? 'bỏ' : '0%') : Math.round(e) + '%';
        V.text(s, cx(i), y + 4.5, t, { class: hot ? 'k-t-strong' : 'k-t-muted', 'text-anchor': 'middle', style: hot ? 'fill: ' + V.textColor('c2') : null });
      });
    }
    DAYS.forEach(function (d, i) { V.text(s, cx(i), 14, d, { class: 'k-t-muted', 'text-anchor': 'middle' }); });
    row('Bán', 40, true); rule(66); row(A, 92, true); row('Sai số', 122); rule(144); row(B, 170, true); row('Sai số', 200);
    r.y.forEach(function (v, i) { tile(i, 40, v, r.ea[i] === null); tile(i, 92, r.a[i], r.ea[i] === null); tile(i, 170, 1, false); });
    errs(r.ea, 122); errs(r.eb, 200);
  }
  function put(k, t) { fig.querySelector('[data-k=' + k + ']').textContent = t; }
  function say() {
    var r = calc();
    put('a', pct(r.A)); put('b', pct(r.B)); put('w', r.win);
    V.clear(out).append(V.ui.text(fig, r.flip ? 'flip' : 'same'));
  }
  function paint() { say(); draw(); }
  function choose(drop) {
    skip = drop;
    fig.querySelector('[data-act=count]').setAttribute('aria-pressed', String(!drop));
    fig.querySelector('[data-act=skip]').setAttribute('aria-pressed', String(drop));
    paint();
  }
  fig.querySelector('[data-act=count]').addEventListener('click', function () { choose(false); });
  fig.querySelector('[data-act=skip]').addEventListener('click', function () { choose(true); });
  V.bind(fig.querySelector('[data-zero]'), function (v) { zero = +v; paint(); }, { fmt: function (v) { return v + '/7'; } });
  V.onResize(box, draw);
  V.hold(out, function (snap) { ['flip', 'same'].forEach(function (k) { V.clear(out).append(V.ui.text(fig, k)); snap(); }); say(); });
});
