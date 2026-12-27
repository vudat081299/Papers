/* Đọc bản nhạc, trang Jazz Piano Theory: nốt mốc (viz-landmarks), luyện đọc (viz-reading), bản đồ đường đi (viz-roadmap).
   Dữ liệu: data/jazz-piano-theory-notation.json. Bậc trên khuông: C4 = 28, mỗi bậc là một dòng hoặc một khe. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var J = window.JAZZ, V = Kit.viz, h = Kit.h;
  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function figure(id, fn) { var f = document.getElementById(id); if (f) fn(f, f.querySelector('[data-stage]')); }
  function staff(box, label, notes) { function draw() { var W = V.innerW(box, 260, 460); box.replaceChildren(); var s = V.svg(box, { w: W, h: 206, label: label }); s.style.maxWidth = W + 'px'; s.style.display = 'block'; s.style.margin = '0 auto'; J.staff(Kit, s, notes(W), { w: W }); } V.onResize(box, draw, { measure: false }); draw(); return draw; }
  J.data('notation').then(function (D) {
    var L = D.landmarks;
    figure('viz-landmarks', function (fig, stage) {
      var at = -1, box = h('div'); stage.appendChild(box);
      var draw = staff(box, 'Seven landmark notes on the grand staff', function (W) { return L.map(function (l, i) { return { d: l[1], x: 74 + i * (W - 104) / 6, label: l[0], on: i === at }; }); });
      J.ui(Kit, fig, J.labelled(Kit, 'Hear a landmark', J.group(Kit, 'Hear a landmark', L.map(function (l, i) { return [i, l[0]]; }), null, function (i) { at = +i; draw(); var m = J.stepMidi(L[at][1]); J.play([{ t: 0, f: function (t) { J.piano(m, t, 1.4, .8); } }], { end: 1.5 }); })));
    });

    figure('viz-reading', function (fig, stage) {
      var MODES = [['lm', 'Landmarks'], ['tr', 'Treble'], ['ba', 'Bass'], ['all', 'Both'], ['iv', 'Interval shapes']], mode = 'lm', cur = null, open = false, t0 = 0, ok = 0, n = 0, streak = 0, times = [], box = h('div');
      var R = V.ui.readouts([['s', 'Score', '0 / 0'], ['t', 'Average time'], ['r', 'Streak', '0']]), say = h('p', { 'aria-live': 'polite', style: 'min-height: 3.2em' });
      function set(list) { return h('div', { class: 'k-btns' }, list.map(function (x, i) { var b = h('button', { class: 'k-btn k-btn--sm', type: 'button', disabled: true }, x); b.addEventListener('click', function () { answer(i); }); return b; })); }
      var sets = J.stack(Kit, [set(J.LET.split('')), set(['2nd', '3rd', '4th', '5th', '6th', '7th', '8th'])]), next = h('button', { class: 'k-btn k-btn--sm k-btn--primary', type: 'button' }, 'New note');
      stage.appendChild(box); var draw = staff(box, 'Note to read', function (W) { return !cur ? [] : cur.k ? [{ d: cur.d, x: W / 2 }, { d: cur.e, x: W / 2 + 56, on: true }] : [{ d: cur.d, x: W / 2 + 20, on: true }]; });
      function btns() { return Array.prototype.slice.call(sets.children[mode === 'iv' ? 1 : 0].children); }
      function clear() { btns().forEach(function (b) { b.disabled = !open; b.style.outline = ''; }); }
      function sound() { var a = [[0, 1.2, J.stepMidi(cur.d), .8]]; if (cur.k) a.push([1, 1.4, J.stepMidi(cur.e), .8]); J.play(J.score(a, .6), { end: 1.8 }); }
      function ask() {
        var d, old = cur && cur.d;
        if (mode === 'iv') { var k = rnd(2, 8); d = rnd(14 + 7, 42 - 7); cur = { d: d, k: k, e: Math.random() < .5 ? d + k - 1 : d - k + 1 }; }
        else { do d = mode === 'lm' ? L[rnd(0, 6)][1] : mode === 'tr' ? rnd(28, 42) : mode === 'ba' ? rnd(14, 28) : rnd(14, 42); while (d === old); cur = { d: d }; }
        open = true; clear(); say.replaceChildren(V.ui.text(fig, mode === 'iv' ? 'ask-iv' : 'ask')); draw(); t0 = performance.now();
      }
      function answer(i) {
        if (!open) return; open = false; clear(); n++; var right = cur.k ? cur.k - 2 : cur.d % 7, good = i === right, s = (performance.now() - t0) / 1000, B = btns();
        if (good) { ok++; streak++; times.push(s); if (times.length > 10) times.shift(); } else { streak = 0; B[i].style.outline = '3px dashed var(--c2)'; } B[right].style.outline = '3px solid var(--c1)';
        var why;
        if (cur.k) why = (cur.k % 2 ? 'odd interval: line to line or space to space.' : 'even interval: line to space.');
        else { var b = L[0]; L.forEach(function (l) { if (Math.abs(l[1] - cur.d) < Math.abs(b[1] - cur.d)) b = l; }); var st = cur.d - b[1]; why = st ? 'from landmark ' + b[0] + ', ' + Math.abs(st) + (Math.abs(st) > 1 ? ' steps ' : ' step ') + (st > 0 ? 'up.' : 'down.') : 'a landmark note.'; }
        say.replaceChildren(h('b', null, (good ? '✓ Correct: ' : '✗ It is ') + (cur.k ? J.stepName(Math.min(cur.d, cur.e)) + ' to ' + J.stepName(Math.max(cur.d, cur.e)) : J.stepName(cur.d))), ', ' + why);
        R.querySelector('[data-k="s"]').textContent = ok + ' / ' + n; R.querySelector('[data-k="r"]').textContent = String(streak); if (times.length) R.querySelector('[data-k="t"]').textContent = (times.reduce(function (a, b) { return a + b; }, 0) / times.length).toFixed(1) + ' s'; sound();
      }
      next.addEventListener('click', ask);
      var seen = false; new IntersectionObserver(function (e) { seen = e[0].isIntersecting; }).observe(box);
      document.addEventListener('keydown', function (e) { if (!seen || !open || mode === 'iv' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1 || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.querySelector('dialog[open]')) return; var i = J.LET.indexOf(e.key.toUpperCase()); if (i >= 0) { e.preventDefault(); e.stopPropagation(); answer(i); } }, true);
      J.ui(Kit, fig, [J.labelled(Kit, 'Practice', J.group(Kit, 'Practice', MODES, mode, function (m) { mode = m; cur = null; open = false; sets.show(m === 'iv' ? 1 : 0); clear(); draw(); say.replaceChildren(V.ui.text(fig, 'start')); })), h('div', { class: 'k-btns' }, next), sets, say, R]);
      sets.show(0); say.appendChild(V.ui.text(fig, 'start'));
    });

    figure('viz-roadmap', function (fig, stage) {
      var M = D.roadmap, box = h('div'), at = -1, out = h('p', { class: 'k-mono', 'aria-live': 'off' }), TAG = { segno: 'Segno', repStart: '‖: repeat', repEnd: 'back :‖', volta1: 'Ending 1', volta2: 'Ending 2', toCoda: 'To Coda', dsAlCoda: 'D.S. al Coda', coda: 'Coda', end: 'End' };
      function draw() {
        var W = V.innerW(box, 240), cols = W < 480 ? 5 : 10, w = (W - 2) / cols, H = 74, svg; box.replaceChildren(); svg = V.svg(box, { w: W, h: Math.ceil(10 / cols) * H, label: 'Ten bars with repeat signs and jumps' });
        M.bars.forEach(function (b, i) {
          var x = 1 + (i % cols) * w, y = Math.floor(i / cols) * H, on = at >= 0 && M.order[at] === b.n;
          V.el('rect', { x: x, y: y + 34, width: w, height: 34, fill: on ? 'var(--viz-2)' : 'var(--viz-card)', stroke: on ? 'var(--c2)' : 'var(--viz-axis)', 'stroke-width': on ? 2.5 : 1 }, svg); V.text(svg, x + w / 2, y + 56, String(b.n), { 'text-anchor': 'middle', class: 'k-t-strong' });
          b.tags.forEach(function (t, j) { V.text(svg, x + 2, y + 28 - (b.tags.length - 1 - j) * 13, W < 480 && t === 'dsAlCoda' ? 'D.S. Coda' : TAG[t], { class: 'k-t-muted' }); });
        });
      }
      function step(i) { at = i; draw(); out.textContent = M.order.slice(0, i + 1).join(' → '); }
      var play = J.button(Kit, function () { return [M.order.map(function (n, i) { return { t: i * .55, f: function (t) { J.drum.t(t, .5); }, u: step.bind(null, i) }; }), { end: M.order.length * .55 }]; }, 'Walk the route');
      play.done = function () { at = -1; draw(); };
      var all = h('button', { class: 'k-btn k-btn--sm', type: 'button' }, 'Show the whole order'); all.addEventListener('click', function () { J.stop(); step(M.order.length - 1); at = -1; draw(); });
      stage.appendChild(box); J.ui(Kit, fig, [h('div', { class: 'k-btns' }, [play, all]), out]); V.onResize(box, draw, { measure: false }); draw(); V.hold(out, M.order.join(' → '));
    });
  }).catch(function (e) { console.error(e); });
});
