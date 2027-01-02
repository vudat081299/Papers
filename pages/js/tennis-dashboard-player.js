/* pages/js/tennis-dashboard-player.js — thanh phát: Play, Pause, thanh kéo, giờ đang xem. Không bao giờ tự chạy; bật "giảm chuyển động" thì vẫn kéo tay được.
   U.player({label, step, rate, fmt(giây), ticks: [[giây, chữ]], onTime(giây), extra: [phần tử]}) → {el, at, range(từ, tới, giây), set(giây), stop(), rate(lần)} */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui;
  U.player = function (o) {
    var h = U.h, V = U.V, from = 0, to = 1, at = 0, rate = o.rate || 1, bound = null;
    var out = h('output', { class: 'td-player__at' }), input = h('input', { class: 'k-range', type: 'range', min: 0, max: 1, step: o.step, value: 0, 'aria-label': o.label }), ticks = h('div', { class: 'td-player__ticks', 'aria-hidden': 'true' });
    var play = h('button', { class: 'k-icbtn td-player__play', type: 'button', onclick: function () { if (loop.running) { stop(); return; } if (at > to - o.step) put(from); icon(true); loop.start(); } });
    var el = h('div', { class: 'td-player', lang: 'en' }, [play, h('div', { class: 'td-player__line' }, [input, ticks]), out].concat(o.extra || []));
    var loop = V.loop(function (dt) { var next = Math.min(to, at + dt * rate); put(next); if (next >= to) { icon(false); return false; } }, el);
    function icon(on) { play.innerHTML = U.Kit.icon(on ? 'pause' : 'play'); play.setAttribute('aria-label', on ? 'Pause' : 'Play'); }
    function stop() { loop.stop(); icon(false); }
    function show() { bound = bound || V.bind(input, function () {}, { output: out, fmt: function () { return o.fmt(at); } }); bound.set(at); }
    /** Lúc phát: giây lẻ, không theo bước của thanh kéo. */
    function put(t) { at = t; show(); o.onTime(at); }
    input.addEventListener('input', function () { if (loop.running) stop(); put(parseFloat(input.value)); });
    icon(false);
    return {
      el: el, stop: stop, set: function (t) { stop(); put(U.Kit.clamp(t, from, to)); }, rate: function (r) { rate = r; }, get at() { return at; },
      range: function (a, b, t) {
        from = a; to = b; input.min = a; input.max = b;
        ticks.replaceChildren.apply(ticks, (o.ticks || []).map(function (k) { return h('span', { style: '--p: ' + (k[0] - a) / (b - a) }, k[1]); }));
        this.set(t);
      }
    };
  };
})();
