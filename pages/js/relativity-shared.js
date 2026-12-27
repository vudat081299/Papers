/* pages/js/relativity-shared.js — khung chung cho chín hình của pages/relativity.html.
   REL.gamma(b): hệ số Lorentz ở tốc độ b (phần của c).
   REL.lab(Kit, id, o) → k. Dựng điều khiển, readout, nút Play / Reset; vẽ lại theo bề rộng thật.
     o.ranges: [[khoá, nhãn, min, max, step, mặc định, fmt]] · o.choice: [khoá, nhãn, [[giá trị, chữ]], mặc định] · o.reads: [[khoá, nhãn]] · o.worst: chữ dài nhất của readout
     o.still: giây của khung hình tĩnh lúc mở (hình có o.move mới có Play) · o.fresh: khung tĩnh là lúc đã xong, Play chạy lại từ đầu · o.end(k): giây của một lượt chạy, hết thì chạy lại
     o.paint(k, w): phần tĩnh, trả về nhóm <g> cho phần động · o.move(k, g, t): vẽ phần động ở giây t
     k: {V, fig, box, v, t, svg(w, h), say(khoá trong texts), out(khoá, chữ), redraw()} */
window.REL = {
  gamma: function (b) { 'use strict'; return 1 / Math.sqrt(1 - b * b); },
  lab: function (Kit, id, o) {
    'use strict';
    var V = Kit.viz, h = Kit.h, fig = document.getElementById(id);
    if (!fig) return null;
    var k = { V: V, fig: fig, v: {}, t: o.still || 0 }, ready = false, layer = null, controls = [];
    (o.ranges || []).forEach(function (r) { controls.push(V.ui.range({ label: r[1], min: r[2], max: r[3], step: r[4], value: r[5], attrs: { 'data-in': r[0] } })); });
    if (o.choice) {
      k.v[o.choice[0]] = o.choice[3];
      controls.unshift(['div.k-control', ['span.k-control__label', o.choice[1]], V.ui.btns(o.choice[2].map(function (c) { return { label: c[1], pressed: c[0] === o.choice[3], attrs: { 'data-pick': c[0] } }; }))]);
    }
    V.ui(fig, {
      head: o.move ? [V.ui.btns([{ label: 'Play', act: 'play', pressed: false }, { label: 'Reset', act: 'reset', ghost: true }])] : [],
      ui: [V.ui.controls(controls), V.ui.readouts(o.reads)]
    });
    k.box = fig.querySelector('[data-stage]').appendChild(h('div'));
    k.say = function (key) { return V.ui.text(fig, key).textContent; };
    k.out = function (key, s) { fig.querySelector('[data-k="' + key + '"]').textContent = V.minus(s); };
    k.svg = function (w, hh) { return V.svg(k.box, { w: w, h: hh, minFont: true, label: k.say('label') }); };
    function move() { if (o.move) { V.clear(layer); o.move(k, layer, k.t); } }
    k.redraw = function () { if (ready) { V.clear(k.box); layer = o.paint(k, V.innerW(k.box, 256, 760)); move(); } };
    if (o.move) {
      var play = fig.querySelector('[data-act=play]'), loop = V.loop(function (dt) {
        k.t += dt;
        if (k.t > o.end(k)) k.t = 0;
        move();
      }, fig);
      var label = function () { play.textContent = loop.running ? 'Pause' : 'Play'; play.setAttribute('aria-pressed', String(loop.running)); };
      play.style.minWidth = '4.5em';
      play.addEventListener('click', function () { if (o.fresh && !loop.running && k.t === o.still) k.t = 0; loop.toggle(); label(); });
      fig.querySelector('[data-act=reset]').addEventListener('click', function () { loop.stop(); label(); k.t = o.still || 0; move(); });
      document.addEventListener('visibilitychange', label);
      new IntersectionObserver(function (e) { if (!e[e.length - 1].isIntersecting && loop.running) { loop.stop(); label(); } }).observe(fig);
    }
    (o.ranges || []).forEach(function (r) { V.bind(fig.querySelector('[data-in="' + r[0] + '"]'), function (x) { k.v[r[0]] = x; k.redraw(); }, { fmt: r[6] }); });
    if (o.choice) fig.querySelectorAll('[data-pick]').forEach(function (b) {
      b.addEventListener('click', function () {
        k.v[o.choice[0]] = b.getAttribute('data-pick');
        fig.querySelectorAll('[data-pick]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        k.redraw();
      });
    });
    ready = true;
    V.onResize(k.box, k.redraw);
    k.redraw();
    if (o.worst) V.hold(fig.querySelector('.k-readouts'), o.worst);
    return k;
  },
  /** Tên lửa nằm ngang: đuôi ở x, dài len, cao hh, mũi bên phải. */
  rocket: function (x, y, len, hh) {
    'use strict';
    var a = x + len * 0.68, t = y - hh / 2, b = y + hh / 2;
    return 'M' + x + ' ' + t + 'H' + a + 'Q' + (x + len * 0.92) + ' ' + t + ' ' + (x + len) + ' ' + y + 'Q' + (x + len * 0.92) + ' ' + b + ' ' + a + ' ' + b + 'H' + x + 'Z';
  }
};
