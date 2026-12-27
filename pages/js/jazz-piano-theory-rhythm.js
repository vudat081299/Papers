/* Các hình về nhịp của trang Jazz Piano Theory: lưới nhịp (viz-meter, viz-clap, viz-styles), gõ theo máy (viz-tap), máy đếm bậc thang (viz-ladder).
   Mẫu nhịp: data/jazz-piano-theory-grooves.json. Mỗi mục: {k, label, bpm, per: ô mỗi phách, steps, sw?, rows: [[tên, loại, [ô], lực]], bass?, ch?}. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var J = window.JAZZ, V = Kit.viz, h = Kit.h;
  J.data('grooves').then(function (all) { Object.keys(all).forEach(function (id) { var f = document.getElementById(id); if (f) grid(f, all[id]); }); }).catch(function (e) { console.error(e); });
  function range(label, min, max, step, val, unit, fn) {
    var c = V.ui.range({ label: label, output: val + unit, min: min, max: max, step: step, value: val }), i = c.querySelector('input'), o = c.querySelector('output');
    i.addEventListener('input', function () { o.textContent = i.value + unit; fn(+i.value); });
    c.set = function (v) { i.value = v; o.textContent = v + unit; i.dispatchEvent(new Event('k:sync')); }; return c;
  }

  function grid(fig, F) {
    var stage = fig.querySelector('[data-stage]'), O = F.o, cur = O[0], bpm = cur.bpm, box = h('div'), head = null, X = null, last = -1, rowsMax = Math.max.apply(null, O.map(function (o) { return o.rows.length; }));
    var play = J.button(Kit, start), pick = J.group(Kit, F.pick, O.map(function (o) { return [o.k, o.label]; }), cur.k, function (k) { show(k); play.go(); });
    var says = J.stack(Kit, O.map(function (o) { return h('p', null, V.ui.text(fig, o.k)); })); says.setAttribute('aria-live', 'polite');
    var tempo = range('Tempo', F.bpm[0], F.bpm[1], 2, bpm, ' BPM', function (v) { bpm = v; if (play.on()) play.go(); });
    stage.appendChild(box); J.ui(Kit, fig, [J.labelled(Kit, F.pick, pick), h('div', { class: 'k-btns' }, play), tempo, says]);
    play.done = function () { mark(-1); };
    function mark(s) { last = s; if (!head) return; head.style.visibility = s < 0 ? 'hidden' : ''; if (s >= 0) head.setAttribute('x', X(s) - 1); }
    function draw() {
      var W = V.innerW(box, 240), L = 62, N = cur.steps, w = (W - L - 4) / N, rh = 26, H = 22 + rowsMax * rh + 4, svg; box.replaceChildren(); svg = V.svg(box, { w: W, h: H, label: cur.label + ': ' + cur.rows.map(function (r) { return r[0]; }).join(', ') });
      X = function (s) { return L + s * w; };
      for (var s = 0; s < N; s++) if (s % cur.per === 0) V.text(svg, X(s) + w / 2, 14, String(s / cur.per + 1), { 'text-anchor': 'middle', class: 'k-t-strong' });
      cur.rows.forEach(function (r, j) {
        V.text(svg, 0, 22 + j * rh + 17, r[0], { class: 'k-t-muted' });
        for (var s = 0; s < N; s++) { var on = r[2].indexOf(s) >= 0; V.el('rect', { x: X(s) + 1, y: 22 + j * rh + 2, width: Math.max(3, w - 2), height: rh - 5, rx: 3, fill: on ? (r[4] ? 'var(--c2)' : 'var(--c1)') : s % cur.per ? 'var(--viz-card)' : 'var(--viz-1)', stroke: on ? 'none' : 'var(--viz-grid)' }, svg); }
      });
      head = V.el('rect', { x: 0, y: 20, width: w + 2, height: cur.rows.length * rh + 1, rx: 4, fill: 'none', stroke: 'var(--viz-ink)', 'stroke-width': 2 }, svg); mark(last);
    }
    function start() {
      var spb = 60 / bpm, bars = cur.ch ? cur.ch.length : 1, beats = cur.steps / cur.per, ev = [];
      for (var b = 0; b < bars; b++) {
        var B = b * beats;
        cur.rows.forEach(function (r) {
          r[2].forEach(function (s, i) {
            var t = (B + J.swing(s / cur.per, cur.sw)) * spb, v = r[3] || .8, k = r[1];
            if (k === 'bass') ev.push({ t: t, f: (function (n) { return function (at) { J.piano(n, at, spb * .9, .6); }; })(cur.bass[b][i]) });
            else if (k === 'hit') ev.push({ t: t, f: (function (c) { return function (at) { c.forEach(function (n) { J.piano(n, at, spb * .7, .45); }); }; })(cur.ch[b]) });
            else if (k === 'arp') ev.push({ t: t, f: (function (n) { return function (at) { J.piano(n, at, spb * 1.5, .5); }; })(cur.ch[b][[0, 1, 2, 1][i % 4]]) });
            else ev.push({ t: t, f: (function (vv) { return function (at) { J.drum[k](at, vv); }; })(k === 't' ? (r[4] ? .55 : .3) : v) });
          });
        });
        for (var s = 0; s < cur.steps; s++) ev.push({ t: (B + J.swing(s / cur.per, cur.sw)) * spb, u: mark.bind(null, s) });
      }
      return [ev, { loop: bars * beats * spb }];
    }
    function show(k) { cur = O.filter(function (o) { return o.k === k; })[0]; bpm = cur.bpm; tempo.set(bpm); says.show(O.indexOf(cur)); last = -1; draw(); }
    V.onResize(box, draw, { measure: false }); show(cur.k);
  }

  /* ---- Gõ theo máy ---- */
  (function () {
    var fig = document.getElementById('viz-tap'); if (!fig) return;
    var stage = fig.querySelector('[data-stage]'), box = h('div'), bpm = 80, H = null, hits = [], R = V.ui.readouts([['last', 'Last tap'], ['avg', 'Average'], ['spread', 'Spread']]), svg;
    var play = J.button(Kit, function () { hits = []; draw(); var s = 60 / bpm; return [J.score(J.countIn(4), s), { loop: 4 * s }]; }, 'Start clicks');
    play.begin = function (x) { H = x; }; play.done = function () { H = null; };
    var pad = h('button', { class: 'k-btn', type: 'button', style: 'width: 100%; touch-action: manipulation' }, 'Tap here, or press Space');
    stage.appendChild(box);
    J.ui(Kit, fig, [pad, h('div', { class: 'k-btns' }, play), range('Tempo', 50, 140, 2, bpm, ' BPM', function (v) { bpm = v; if (play.on()) play.go(); }), R, h('p', null, V.ui.text(fig, 'read'))]);
    function draw() {
      var W = V.innerW(box, 240), x = function (ms) { return W / 2 + Kit.clamp(ms, -200, 200) * (W / 2 - 24) / 200; }; box.replaceChildren(); svg = V.svg(box, { w: W, h: 104, label: 'Timing error of recent taps, in milliseconds' });
      V.el('rect', { x: x(-45), y: 24, width: x(45) - x(-45), height: 44, rx: 4, fill: 'var(--viz-1)' }, svg);
      V.el('line', { x1: x(-200), x2: x(200), y1: 68, y2: 68, stroke: 'var(--viz-axis)' }, svg);
      [-200, -100, 0, 100, 200].forEach(function (m) { V.el('line', { x1: x(m), x2: x(m), y1: 64, y2: 72, stroke: 'var(--viz-axis)' }, svg); V.text(svg, x(m), 86, m === 0 ? '0 ms' : m > 0 ? '+' + m : '−' + -m, { 'text-anchor': 'middle', class: 'k-t-muted' }); });
      V.text(svg, x(-200) - 18, 14, 'Early', { class: 'k-t-strong' }); V.text(svg, x(200) + 18, 14, 'Late', { 'text-anchor': 'end', class: 'k-t-strong' }); V.text(svg, x(0), 14, 'Within 45 ms', { 'text-anchor': 'middle', class: 'k-t-muted' });
      hits.forEach(function (m, i) { var lastOne = i === hits.length - 1; V.el('circle', { cx: x(m), cy: 46, r: lastOne ? 8 : 5, fill: lastOne ? 'var(--c2)' : 'var(--c1)', 'fill-opacity': lastOne ? 1 : .5 }, svg); });
      var sg = function (v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(Math.round(v)) + ' ms'; }, set = function (k, t) { R.querySelector('[data-k="' + k + '"]').textContent = t; }, n = hits.length, a = hits.reduce(function (p, q) { return p + q; }, 0) / (n || 1);
      set('last', n ? sg(hits[n - 1]) : '—'); set('avg', n ? sg(a) : '—'); set('spread', n > 1 ? Math.round(Math.sqrt(hits.reduce(function (p, q) { return p + (q - a) * (q - a); }, 0) / n)) + ' ms' : '—');
    }
    function tap() { if (!H || !H.live()) { play.go(); return; } var s = 60 / bpm, t = H.at() - J.latency(), e = ((t % s) + s) % s; if (e > s / 2) e -= s; hits.push(e * 1000); if (hits.length > 16) hits.shift(); draw(); }
    pad.addEventListener('pointerdown', function (e) { e.preventDefault(); tap(); });
    pad.addEventListener('click', function (e) { if (e.detail === 0 && !(H && H.live())) tap(); });
    document.addEventListener('keydown', function (e) { if (e.code !== 'Space' || e.repeat || !H || !H.live()) return; if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && document.activeElement.type !== 'range') return; e.preventDefault(); tap(); });
    V.onResize(box, draw, { measure: false }); draw();
  })();

  /* ---- Máy đếm bậc thang: xong một lượt sạch thì tăng, vấp thì giảm ---- */
  (function () {
    var fig = document.getElementById('viz-ladder'); if (!fig) return;
    var stage = fig.querySelector('[data-stage]'), box = h('div'), target = 100, step = 4, bpm = 60, log = [60], clean = 0, R = V.ui.readouts([['now', 'Tempo now'], ['clean', 'Clean in a row'], ['left', 'Steps to target']]);
    var play = J.button(Kit, function () { var s = 60 / bpm; return [J.score(J.countIn(4), s), { loop: 4 * s }]; }, 'Start clicks');
    var ok = h('button', { class: 'k-btn k-btn--sm', type: 'button' }, 'Clean take'), no = h('button', { class: 'k-btn k-btn--sm', type: 'button' }, 'I slipped'), again = h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button' }, 'Start over');
    function go(v) { bpm = Kit.clamp(v, 40, 200); log.push(bpm); if (log.length > 24) log.shift(); draw(); if (play.on()) play.go(); }
    ok.addEventListener('click', function () { if (++clean >= 3) { clean = 0; go(Math.min(target, bpm + step)); } else draw(); });
    no.addEventListener('click', function () { clean = 0; go(bpm - 2 * step); });
    again.addEventListener('click', function () { clean = 0; bpm = Math.round(target * .6 / 2) * 2; log = [bpm]; draw(); if (play.on()) play.go(); });
    stage.appendChild(box);
    J.ui(Kit, fig, [h('div', { class: 'k-btns' }, [play, ok, no, again]), h('div', { class: 'k-controls' }, [range('Target', 60, 180, 2, target, ' BPM', function (v) { target = v; if (bpm > v) { bpm = v; log = [v]; } draw(); }), range('Step', 2, 8, 2, step, ' BPM', function (v) { step = v; draw(); })]), R]);
    function draw() {
      var W = V.innerW(box, 240), H = 150, lo = 36, hi = Math.max(target, 100) + 10, x = function (i) { return 40 + i * (W - 56) / 23; }, y = function (v) { return 124 - (v - lo) * 108 / (hi - lo); }; box.replaceChildren();
      var svg = V.svg(box, { w: W, h: H, label: 'Practice tempo after each decision' });
      [40, 80, 120, 160].forEach(function (v) { if (v < hi) { V.el('line', { x1: 36, x2: W - 8, y1: y(v), y2: y(v), stroke: 'var(--viz-grid)' }, svg); V.text(svg, 30, y(v) + 4, String(v), { 'text-anchor': 'end', class: 'k-t-muted' }); } });
      V.el('line', { x1: 36, x2: W - 8, y1: y(target), y2: y(target), stroke: 'var(--c2)', 'stroke-width': 2, 'stroke-dasharray': '6 4' }, svg); V.text(svg, W - 10, y(target) - 6, 'Target', { 'text-anchor': 'end', class: 'k-t-strong k-t-halo' });
      V.el('path', { d: log.map(function (v, i) { return (i ? 'L' : 'M') + x(i) + ' ' + y(v); }).join(''), fill: 'none', stroke: 'var(--c1)', 'stroke-width': 2 }, svg);
      log.forEach(function (v, i) { V.el('circle', { cx: x(i), cy: y(v), r: i === log.length - 1 ? 6 : 3.5, fill: 'var(--c1)' }, svg); });
      V.text(svg, 40, H - 4, 'Tempo changes', { class: 'k-t-muted' });
      var set = function (k, t) { R.querySelector('[data-k="' + k + '"]').textContent = t; }; set('now', bpm + ' BPM'); set('clean', clean + ' of 3'); set('left', String(Math.max(0, Math.ceil((target - bpm) / step))));
    }
    V.onResize(box, draw, { measure: false }); draw();
  })();
});
