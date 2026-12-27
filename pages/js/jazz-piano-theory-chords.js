/* Hai hình có ô nhập của phần đệm hát (trang Jazz Piano Theory): dịch giọng (viz-transpose), tự đặt hợp âm (viz-harmonize).
   Giai điệu và hợp âm của hình sau: data/jazz-piano-theory-harmonize.json. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var J = window.JAZZ, V = Kit.viz, h = Kit.h;
  function select(list, v) { var s = h('select', { class: 'k-select' }, list.map(function (o) { return h('option', { value: o[0] }, o[1]); })); s.value = v; return s; }
  function ctl(l, e) { return h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, l), e]); }

  (function () {
    var fig = document.getElementById('viz-transpose'); if (!fig) return;
    var stage = fig.querySelector('[data-stage]'), T = function (k) { return V.ui.text(fig, k).textContent; }, K = [], k;
    for (k = 0; k < 12; k++) { var f = J.flatKey(k); K.push([k, J.name(k, f) + ' / ' + J.name(k + 9, f) + 'm']); }
    var inp = h('textarea', { class: 'k-input', rows: 2, spellcheck: 'false', autocapitalize: 'off' }), from = select(K, 0), to = select(K, 10), out = h('p', { class: 'k-mono', 'aria-live': 'polite' }), say = h('p', { class: 'k-muted' });
    inp.value = 'C G/B Am Em/G | F C/E Dm7 G7sus4 G7 | C';
    function shift() { return J.pc(+to.value - +from.value); }
    function letter(s) { return J.LET.indexOf(J.name(+s.value, J.flatKey(+s.value))[0]); }
    function toks() { return inp.value.trim().split(/\s+/).filter(Boolean); }
    function run() {
      var n = shift(), flat = J.flatKey(+to.value), ls = letter(to) - letter(from), bad = [];
      out.replaceChildren.apply(out, [].concat.apply([], toks().map(function (t) { if (/^\|+$/.test(t)) return [h('span', { class: 'k-muted' }, t), ' ']; if (!J.chord(t)) { bad.push(t); return [h('s', null, t), ' ']; } return [h('b', null, J.transpose(t, n, flat, ls)), ' ']; })));
      var up = n <= 6 ? n : n - 12; say.textContent = (up ? (up > 0 ? 'Up ' : 'Down ') + Math.abs(up) + ' semitone' + (Math.abs(up) > 1 ? 's' : '') : 'Same key') + (bad.length ? '. ' + T('bad') + ' ' + bad.join(', ') : '');
    }
    function player(n) {
      return function () {
        var list = toks().filter(J.chord).slice(0, 32), spb = 60 / 92, ev = []; if (!list.length) return null;
        list.forEach(function (t, i) {
          var c = J.chord(J.transpose(t, n(), false)), b = J.near(c.bass, 45, 40, 52), up = [], pcs = c.ct.map(function (x) { return J.pc(c.pc + x); });
          for (var m = 55 + Math.max(-5, Math.min(5, (n() + 5) % 12 - 5)); m <= 76 && up.length < 4; m++) if (pcs.indexOf(J.pc(m)) >= 0 && (!up.length || m - up[up.length - 1] >= 3)) up.push(m);
          ev.push([i * 2, 1.95, b, .5, 'b'], [i * 2, 1.9, up, .45, 'p']);
        });
        return [J.score(ev, spb), { end: list.length * 2 * spb + .3 }];
      };
    }
    [inp, from, to].forEach(function (e) { e.addEventListener('input', run); e.addEventListener('change', run); });
    stage.appendChild(h('div', { style: 'display: grid; gap: var(--s3)' }, [ctl('Chords', inp), h('div', { class: 'k-controls k-controls--bare' }, [ctl('Original key', from), ctl('New key', to)]), h('div', { class: 'k-viz__panels' }, h('div', { class: 'k-viz__panel' }, [h('p', { class: 'k-label' }, 'In the new key'), out, say]))]));
    var a = J.button(Kit, player(function () { return 0; }), 'Play original'), b = J.button(Kit, player(shift), 'Play new key'); a.classList.remove('k-btn--primary');
    J.ui(Kit, fig, h('div', { class: 'k-btns' }, [b, a])); run(); V.hold(out, 'C♯ G♯/B♯ A♯m E♯m/G♯ | F♯ C♯/E♯ D♯m7 G♯7sus4 G♯7 | C♯ C♯ C♯');
  })();

  J.data('harmonize').then(function (D) {
    var fig = document.getElementById('viz-harmonize'); if (!fig) return;
    var stage = fig.querySelector('[data-stage]'), spb = 60 / 88, opt = {}, slots = [], say = h('p', { 'aria-live': 'polite' }), grid = h('div', { style: 'display: grid; grid-template-columns: repeat(auto-fit, minmax(132px, 1fr)); gap: var(--s3)' });
    D.opts.forEach(function (o) { opt[o[0]] = o; });
    function has(sym, m) { var c = J.chord(sym); return c.ct.some(function (x) { return J.pc(c.pc + x) === J.pc(m); }); }
    for (var i = 0; i < 8; i++) (function (i) {
      var ns = D.mel.filter(function (m) { return m[1] >= i * 2 && m[1] < i * 2 + 2; }), s = select(D.opts.map(function (o) { return [o[0], o[0]]; }), 'C'), mark = h('span', { class: 'k-muted' }, 'not checked');
      var box = h('div', { class: 'k-viz__panel' }, [h('p', { class: 'k-label' }, 'Bar ' + (Math.floor(i / 2) + 1) + (i % 2 ? ', beat 3' : ', beat 1')), h('p', { class: 'k-mono' }, ns.map(function (m, j) { return j ? ' ' + J.name(m[0]) : h('b', null, J.name(m[0])); })), h('label', null, [h('span', { class: 'k-sr' }, 'Chord for slot ' + (i + 1)), s]), mark]);
      s.addEventListener('change', function () { mark.textContent = 'not checked'; }); grid.appendChild(box); slots.push({ s: s, mark: mark, box: box, strong: ns[0][0] });
    })(i);
    function check() { var ok = 0; slots.forEach(function (x) { var g = has(x.s.value, x.strong); ok += g; x.mark.textContent = g ? '✓ fits' : '✗ no ' + J.name(x.strong) + ' in ' + x.s.value; }); return ok; }
    function lit(j) { slots.forEach(function (x, i) { x.box.style.outline = i === j ? '2px solid var(--c2)' : ''; }); }
    var play = J.button(Kit, function () {
      var ev = [], ui = []; slots.forEach(function (x, i) { var o = opt[x.s.value]; ev.push([i * 2, 1.95, o[1], .46, 'b'], [i * 2, 1.9, o[2], .36, 'p']); ui.push({ t: i * 2 * spb, u: lit.bind(null, i) }); });
      D.mel.forEach(function (m) { ev.push([m[1], m[2] * .95, m[0], .78, 'v']); }); return [J.score(ev, spb).concat(ui), { end: 16 * spb + .2 }];
    }, 'Play with my chords'); play.done = function () { lit(-1); };
    function btn(l, f) { var b = h('button', { class: 'k-btn k-btn--sm', type: 'button' }, l); b.addEventListener('click', f); return b; }
    stage.appendChild(grid);
    J.ui(Kit, fig, [h('div', { class: 'k-btns' }, [play, btn('Check', function () { var n = check(); say.replaceChildren(h('b', null, n + ' of 8 slots fit. '), V.ui.text(fig, n === 8 ? 'ok' : 'fix')); }), btn('Show a common answer', function () { D.common.forEach(function (c, i) { slots[i].s.value = c; slots[i].s.dispatchEvent(new Event('change', { bubbles: true })); }); check(); say.replaceChildren(V.ui.text(fig, 'common')); })]), say]);
    say.appendChild(V.ui.text(fig, 'start')); V.hold(say, [V.ui.text(fig, 'common').textContent + ' ', V.ui.text(fig, 'fix').textContent + ' 0 of 8 slots fit. ', V.ui.text(fig, 'ok').textContent + ' 0 of 8 slots fit. ']);
  }).catch(function (e) { console.error(e); });
});
