/* Hai bài luyện tai của trang Jazz Piano Theory: viz-ear (nốt, quãng, trưởng / thứ, loại hợp âm), viz-ear-progressions (vòng hoà thanh).
   Các vòng: data/jazz-piano-theory-ear.json. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var J = window.JAZZ, V = Kit.viz, h = Kit.h;
  function pick(a, not) { var x; do x = a[Math.floor(Math.random() * a.length)]; while (a.length > 1 && x === not); return x; }
  function two(a, b) { return [[0, .9, a, .7], [1, 1.6, b, .85]]; }

  function trainer(fig, modes) {
    var stage = fig.querySelector('[data-stage]'), M = modes[0], cur = null, open = false, ok = 0, n = 0, streak = 0, R = V.ui.readouts([['s', 'Score', '0 / 0'], ['r', 'Streak', '0']]);
    var ask = J.stack(Kit, modes.map(function (m) { return h('p', null, V.ui.text(fig, 'q-' + m.key)); })), sets = J.stack(Kit, modes.map(function (m) { return h('div', { class: 'k-btns' }, m.items.map(function (it) { var b = h('button', { class: 'k-btn k-btn--sm', type: 'button', disabled: true }, it.name); b.addEventListener('click', function () { answer(it, b); }); return b; })); }));
    var say = h('p', { 'aria-live': 'polite', style: 'min-height: 3.2em' });
    var next = h('button', { class: 'k-btn k-btn--sm k-btn--primary', type: 'button' }, 'New question'), again = h('button', { class: 'k-btn k-btn--sm', type: 'button', disabled: true }, 'Hear it again');
    function play() { if (cur) J.play(J.score(cur.q.ev, .6), { end: cur.q.len || 2.2 }); }
    function btns() { return Array.prototype.slice.call(sets.children[modes.indexOf(M)].children); }
    function clear() { btns().forEach(function (b) { b.disabled = !open; b.style.outline = ''; b.removeAttribute('aria-pressed'); }); }
    next.addEventListener('click', function () { var it = pick(M.items); cur = { it: it, q: M.make(it) }; open = true; clear(); again.disabled = false; say.textContent = ''; play(); });
    again.addEventListener('click', play);
    function answer(it, b) {
      if (!open) return; open = false; n++; var good = it === cur.it; if (good) { ok++; streak++; } else streak = 0;
      clear(); b.setAttribute('aria-pressed', 'true'); btns()[M.items.indexOf(cur.it)].style.outline = '3px solid var(--c1)'; if (!good) b.style.outline = '3px dashed var(--c2)';
      say.replaceChildren(h('b', null, (good ? '✓ Correct: ' : '✗ It was ') + cur.it.name + '. '), cur.q.why); if (M.text) say.append(' ', V.ui.text(fig, M.text + cur.it.key));
      R.querySelector('[data-k="s"]').textContent = ok + ' / ' + n; R.querySelector('[data-k="r"]').textContent = String(streak);
    }
    function mode(k) { M = modes.filter(function (m) { return m.key === k; })[0]; var i = modes.indexOf(M); cur = null; open = false; again.disabled = true; ask.show(i); sets.show(i); say.textContent = ''; clear(); }
    stage.append(h('div', { style: 'display: grid; gap: var(--s4)' }, [modes.length > 1 ? J.labelled(Kit, 'Practice', J.group(Kit, 'Practice', modes.map(function (m) { return [m.key, m.name]; }), M.key, mode)) : null, ask, h('div', { class: 'k-btns' }, [next, again]), sets, say].filter(Boolean)));
    J.ui(Kit, fig, R); mode(M.key);
  }

  (function () {
    var fig = document.getElementById('viz-ear'); if (!fig) return;
    var C = J.chord('C'), notes = J.LET.split('').map(function (l, i) { return { name: l + ' · ' + J.SOL[i], s: J.NAT[i], g: i + 1 }; });
    var ints = [['Major 2nd', 2], ['Minor 3rd', 3], ['Major 3rd', 4], ['Perfect 4th', 5], ['Tritone', 6], ['Perfect 5th', 7], ['Octave', 12]].map(function (x) { return { name: x[0], s: x[1] }; });
    var ch = [['Major', '', [1, 3, 5]], ['Minor', 'm', [1, 3, 5]], ['Dominant 7', '7', [1, 3, 5, 7]], ['Major 7', 'maj7', [1, 3, 5, 7]], ['Minor 7', 'm7', [1, 3, 5, 7]], ['Diminished', '°', [1, 3, 5]]].map(function (x) { return { name: x[0], q: x[1], g: x[2] }; });
    function chord(it) { var r = pick([0, 2, 5, 7]), c = J.chord('CDEFGAB'[[0, 1, 3, 4][[0, 2, 5, 7].indexOf(r)]] + it.q); return { ev: [[0, 2.6, c.ct.map(function (x) { return 60 + r + x; }), .7]], why: c.ct.map(function (x, i) { return J.spell(c, c.pc + x, it.g[i]); }).join(' ') + '.' }; }
    trainer(fig, [
      { key: 'note', name: 'Notes', items: notes, make: function (it) { return { ev: two(60, 60 + it.s), why: it.s + ' semitones above C, degree ' + it.g + '.' }; } },
      { key: 'interval', name: 'Intervals', items: ints, make: function (it) { var r = pick([57, 59, 60, 62, 64, 65]), dn = Math.random() < .4; return { ev: dn ? two(r + it.s, r) : two(r, r + it.s), why: it.s + ' semitones, ' + (dn ? 'going down.' : 'going up.') }; } },
      { key: 'quality', name: 'Major or minor', items: ch.slice(0, 2), make: chord },
      { key: 'chord', name: 'Chord types', items: ch, make: chord }]);
  })();

  J.data('ear').then(function (D) {
    var fig = document.getElementById('viz-ear-progressions'); if (!fig) return;
    trainer(fig, [{ key: 'prog', name: 'Progressions', text: 'w-', items: D.progressions, make: function (it) {
      var ev = []; it.ch.forEach(function (n, i) { var c = D.chords[n]; ev.push([i * 1.5, 1.4, c.b, .5, 'b'], [i * 1.5, 1.35, c.t, .5]); });
      return { ev: ev, len: it.ch.length * .9 + .4, why: it.ch.join(' – ') + '.' };
    } }]);
  }).catch(function (e) { console.error(e); });
});
