/* Ba hình phần nền của trang Jazz Piano Theory: đàn + khuông (viz-piano), vòng bậc 5 (viz-fifths), bồi âm và điều hoà đều (viz-tuning). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var J = window.JAZZ, V = Kit.viz, h = Kit.h;
  function rd(R, k, t) { R.querySelector('[data-k="' + k + '"]').textContent = t; }

  (function () {
    var fig = document.getElementById('viz-piano'); if (!fig) return;
    var stage = fig.querySelector('[data-stage]'), kb = h('div'), st = h('div'), now = null, R = V.ui.readouts([['n', 'Note'], ['s', 'Solfège'], ['f', 'Frequency'], ['m', 'MIDI number']]);
    stage.append(st, kb); J.ui(Kit, fig, R);
    function staff() { var W = V.innerW(st, 200, 420); st.replaceChildren(); var svg = V.svg(st, { w: W, h: 206, label: 'Grand staff showing the pressed key' }); svg.style.maxWidth = W + 'px'; svg.style.margin = '0 auto'; svg.style.display = 'block'; var pcs = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6], b = now == null ? null : J.name(now).length > 1; J.staff(Kit, svg, now == null ? [] : [{ d: 7 * (Math.floor(now / 12) - 1) + pcs[now % 12], x: W / 2 + 16, sharp: b, on: true, label: J.name(now) + (Math.floor(now / 12) - 1) }], { w: W }); }
    var keys = J.keys(Kit, kb, { lo: 60, hi: V.innerW(stage, 240) < 480 ? 76 : 83, names: true, h: 130, label: 'Playable keyboard from C4', onPress: function (m) {
      now = m; staff(); var p = m % 12, b = J.name(m).length > 1; rd(R, 'n', J.name(m) + (Math.floor(m / 12) - 1)); rd(R, 's', J.SOL[J.LET.indexOf(J.name(m)[0])] + (b ? '♯' : '')); rd(R, 'f', J.hz(m).toFixed(2) + ' Hz'); rd(R, 'm', String(m)); return p;
    } });
    J.typing(kb, keys);
    V.onResize(st, staff, { measure: false }); staff();
  })();

  (function () {
    var fig = document.getElementById('viz-fifths'); if (!fig) return;
    var N = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'], M = ['A', 'E', 'B', 'F♯', 'C♯', 'G♯', 'D♯', 'B♭', 'F', 'C', 'G', 'D'], ACC = [0, 1, 2, 3, 4, 5, 6, -5, -4, -3, -2, -1], STEP = [0, 2, 4, 5, 7, 9, 11, 12];
    var stage = fig.querySelector('[data-stage]'), box = h('div'), at = 0, R = V.ui.readouts([['k', 'Key'], ['a', 'Signature'], ['r', 'Relative minor'], ['s', 'Scale']]);
    var scale = J.button(Kit, function () { var r = root(); return [J.score(STEP.map(function (s, i) { return [i * .5, i === 7 ? 1 : .48, r + s, .75]; }), .5), { end: 2.6 }]; }, 'Play scale'), chord = h('button', { class: 'k-btn k-btn--sm', type: 'button' }, 'Play tonic chord');
    chord.addEventListener('click', function () { var r = root(); J.play([{ t: 0, f: function (t) { [0, 4, 7].forEach(function (x) { J.piano(r + x, t, 1.6, .65); }); } }], { end: 1.8 }); });
    function step(l, d) { var b = h('button', { class: 'k-btn k-btn--sm', type: 'button' }, l); b.addEventListener('click', function () { at = (at + d + 12) % 12; draw(); scale.go(); }); return b; }
    function root() { return 60 + J.chord(N[at]).pc; }
    stage.appendChild(box); J.ui(Kit, fig, [h('div', { class: 'k-btns' }, [scale, chord, step('Down a fifth', -1), step('Up a fifth', 1)]), R]);
    function draw() {
      var W = Math.min(V.innerW(box, 240), 380), c = W / 2, r1 = c - 4, r2 = c * .68, r3 = c * .42, svg; box.replaceChildren(); svg = V.svg(box, { w: W, h: W, label: 'Circle of fifths, ' + N[at] + ' major selected' }); svg.style.maxWidth = W + 'px'; svg.style.display = 'block'; svg.style.margin = '0 auto';
      function arc(a, b, i, fill, name, cls) {
        var a0 = (i - .5) * Math.PI / 6 - Math.PI / 2, a1 = a0 + Math.PI / 6, P = function (r, t) { return (c + r * Math.cos(t)).toFixed(1) + ' ' + (c + r * Math.sin(t)).toFixed(1); };
        var p = V.el('path', { d: 'M' + P(b, a0) + 'L' + P(a, a0) + 'A' + a + ' ' + a + ' 0 0 1 ' + P(a, a1) + 'L' + P(b, a1) + 'A' + b + ' ' + b + ' 0 0 0 ' + P(b, a0) + 'Z', fill: fill, stroke: 'var(--viz-axis)' }, svg);
        var m = (a0 + a1) / 2, t = V.text(svg, c + (a + b) / 2 * Math.cos(m), c + (a + b) / 2 * Math.sin(m) + 5, name, { 'text-anchor': 'middle', class: cls }); t.style.pointerEvents = 'none';
        p.style.cursor = 'pointer'; p.addEventListener('click', function () { at = i; draw(); scale.go(); });
      }
      N.forEach(function (n, i) { var d = Math.min((i - at + 12) % 12, (at - i + 12) % 12), f = d === 0 ? 'var(--viz-2)' : d === 1 ? 'var(--viz-1)' : 'var(--viz-card)'; arc(r1, r2, i, f, n, 'k-t-strong'); arc(r2, r3, i, f, M[i] + 'm', 'k-t-muted'); });
      V.text(svg, c, c - 2, N[at] + ' major', { 'text-anchor': 'middle', class: 'k-t-strong' }); V.text(svg, c, c + 16, sig(ACC[at], true), { 'text-anchor': 'middle', class: 'k-t-muted' });
      var ch = J.chord(N[at]); rd(R, 'k', N[at] + ' major'); rd(R, 'a', sig(ACC[at])); rd(R, 'r', M[at] + ' minor'); rd(R, 's', [1, 2, 3, 4, 5, 6, 7].map(function (g, i) { return J.spell(ch, ch.pc + STEP[i], g); }).join(' '));
    }
    function sig(a, short) { if (!a) return 'no ♯ or ♭'; var s = (a > 0 ? 'FCGDAEB' : 'BEADGCF').slice(0, Math.abs(a)).split('').map(function (x) { return x + (a > 0 ? '♯' : '♭'); }); return Math.abs(a) + (a > 0 ? ' ♯' : ' ♭') + (short ? '' : ' (' + s.join(' ') + ')'); }
    V.onResize(box, draw, { measure: false }); draw(); V.hold(R, { k: 'D♭ major', a: '6 ♯ (F♯ C♯ G♯ D♯ A♯ E♯)', r: 'D♯ minor', s: 'F♯ G♯ A♯ B C♯ D♯ E♯' });
  })();

  (function () {
    var fig = document.getElementById('viz-tuning'); if (!fig) return;
    var C = J.hz(60), O = [['series', 'Harmonic series'], ['p5', 'Fifth 3 : 2', 1.5, 3, 2], ['t5', 'Fifth on a piano', Math.pow(2, 7 / 12), 3, 2], ['p3', 'Major third 5 : 4', 1.25, 5, 4], ['t3', 'Major third on a piano', Math.pow(2, 4 / 12), 5, 4]], cur = O[0];
    var stage = fig.querySelector('[data-stage]'), box = h('div'), R = V.ui.readouts([['a', 'Lower note'], ['b', 'Upper note'], ['c', 'Partials compared'], ['d', 'Beats per second']]);
    var says = J.stack(Kit, O.map(function (o) { return h('p', null, V.ui.text(fig, o[0])); })), play = J.button(Kit, function () {
      if (!cur[2]) { var ev = [], k; for (k = 1; k <= 6; k++) (function (k) { ev.push({ t: (k - 1) * .6, f: function (t) { J.tone(C / 2 * k, t, .58, .85, 1); } }, { t: 3.9, f: function (t) { J.tone(C / 2 * k, t, 2.4, .5 / Math.sqrt(k), 1); } }); })(k); return [ev, { end: 6.4 }]; }
      return [[{ t: 0, f: function (t) { J.tone(C, t, 4, .8, 6); J.tone(C * cur[2], t, 4, .8, 6); } }], { end: 4.1 }];
    });
    stage.appendChild(box); J.ui(Kit, fig, [J.labelled(Kit, 'Sound', J.group(Kit, 'Sound', O, 'series', function (k) { cur = O.filter(function (o) { return o[0] === k; })[0]; draw(); play.go(); })), h('div', { class: 'k-btns' }, play), R, says]);
    function draw() {
      var W = V.innerW(box, 240), H = 190, two = !!cur[2], lo = two ? C : C / 2, max = two ? 1750 : 850, x = function (f) { return 12 + f * (W - 34) / max; }, i, k; box.replaceChildren(); var svg = V.svg(box, { w: W, h: H, label: cur[1] + ': partials on a frequency axis' });
      V.el('line', { x1: 12, x2: W - 10, y1: 160, y2: 160, stroke: 'var(--viz-axis)' }, svg);
      for (i = 0; i <= max; i += two ? 500 : 200) { V.el('line', { x1: x(i), x2: x(i), y1: 160, y2: 165, stroke: 'var(--viz-axis)' }, svg); V.text(svg, x(i), 180, i + (i ? '' : ' Hz'), { 'text-anchor': i ? 'middle' : 'start', class: 'k-t-muted' }); }
      function row(f, y, up, name, hot) { V.text(svg, 12, up ? 14 : 154, name, { class: 'k-t-strong' }); for (k = 1; k <= 6 && f * k <= max; k++) { var len = 52 / Math.sqrt(k), on = k === hot; V.el('line', { x1: x(f * k), x2: x(f * k), y1: y, y2: up ? y - len : y + len, stroke: on ? 'var(--c2)' : 'var(--viz-3)', 'stroke-width': 4 }, svg); V.text(svg, x(f * k) + 5, up ? y - len + 2 : y + len + 4, String(k), { class: 'k-t-muted' }); } }
      row(lo, two ? 82 : 110, true, two ? 'C4' : 'C3', cur[3]); if (two) row(C * cur[2], 86, false, cur[4] === 2 ? 'G4' : 'E4', cur[4]);
      rd(R, 'a', lo.toFixed(2) + ' Hz'); rd(R, 'b', two ? (C * cur[2]).toFixed(2) + ' Hz' : '—'); rd(R, 'c', two ? (C * cur[3]).toFixed(1) + ' and ' + (C * cur[2] * cur[4]).toFixed(1) + ' Hz' : '—'); rd(R, 'd', two ? Math.abs(C * cur[3] - C * cur[2] * cur[4]).toFixed(1) : '—'); says.show(O.indexOf(cur));
    }
    V.onResize(box, draw, { measure: false }); draw(); V.hold(R, { a: '261.63 Hz', b: '392.44 Hz', c: '1308.1 and 1318.5 Hz', d: '10.4' });
  })();
});
