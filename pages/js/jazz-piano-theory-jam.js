/* Phần chơi được của jazz, trang Jazz Piano Theory: kho lick (viz-licks), hai form nền (viz-forms), phòng tập (viz-jam).
   Dữ liệu: data/jazz-piano-theory-licks.json, data/jazz-piano-theory-jam.json. Nhạc nền do JAZZ.backing dựng. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var J = window.JAZZ, V = Kit.viz, h = Kit.h;
  function ctl(l, e) { return h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, l), e]); }
  function select(list, v) { var s = h('select', { class: 'k-select' }, list.map(function (o) { return h('option', { value: o[0], 'data-hint': o[2] || null }, o[1]); })); s.value = v; return s; }
  function tempo(v, fn) { var c = V.ui.range({ label: 'Tempo', output: v + ' BPM', min: 50, max: 200, step: 2, value: v }), i = c.querySelector('input'), o = c.querySelector('output'); i.addEventListener('input', function () { o.textContent = i.value + ' BPM'; fn(+i.value); }); c.set = function (x) { i.value = x; if (i.fill) i.fill(); o.textContent = x + ' BPM'; }; return c; }
  function keyList(minor) { var l = [], k; for (k = 0; k < 12; k++) l.push([k, J.name(k, J.flatKey(k, minor)) + (minor ? ' minor' : ' major')]); return l; }

  J.data('licks').then(function (D) {
    var fig = document.getElementById('viz-licks'); if (!fig) return;
    var stage = fig.querySelector('[data-stage]'), cur = D.licks[0], key = 0, bpm = cur.bpm, loop = false, B, mode = 'both', roll = J.roll(Kit, stage, { fixed: 170, lo: 60, hi: 80, labels: true, minBeat: 44, label: 'Lick as notes over time' });
    var sel = select(D.licks.map(function (l) { return [l.id, l.name, D.groups[l.g]]; }), cur.id), keys = select(keyList(false), 0), T = tempo(bpm, function (v) { bpm = v; if (active()) active().go(); });
    var says = J.stack(Kit, D.licks.map(function (l) { return h('div', null, [h('p', null, V.ui.text(fig, 'd-' + l.id)), h('p', null, [h('b', null, 'Practise. '), V.ui.text(fig, 't-' + l.id)])]); }));
    var P = [['both', 'Line + backing'], ['line', 'Line only'], ['back', 'Backing only']].map(function (m, i) { var b = J.button(Kit, function () { return build(m[0]); }, m[1]); if (i) b.classList.remove('k-btn--primary'); b.begin = function (H) { var spb = 60 / bpm, ci = m[0] === 'back' ? 4 : 0; J.follow(roll, H, function (s) { var x = s / spb - ci; return loop && x > B.total ? x % B.total : x; }); }; return b; });
    var lp = h('button', { class: 'k-btn k-btn--sm', type: 'button', 'aria-pressed': 'false' }, 'Loop'); lp.addEventListener('click', function () { loop = !loop; lp.setAttribute('aria-pressed', String(loop)); if (active()) active().go(); });
    function active() { return P.filter(function (b) { return b.on(); })[0]; }
    function isMin() { return D.minorGroups.indexOf(cur.g) >= 0; }
    function make() {
      var flat = J.flatKey(key, isMin()), ns = cur.n.filter(function (x) { return x[0] != null; }).map(function (x) { return x[0]; }), mx = Math.max.apply(null, ns), mn = Math.min.apply(null, ns), sh = key > 6 || mx + key > 88 ? key - 12 : key, u = 0; if (mn + sh < 45) sh += 12;
      var segs = J.segs(cur.ch, key, flat), last = segs[segs.length - 1]; B = { segs: segs, total: last.t + last.len, ev: [], cls: [], labels: [] };
      cur.n.forEach(function (x) {
        var on = u; u += x[1]; if (x[0] == null) return; var m = x[0] + sh, c = segs.filter(function (s) { return on >= s.t; }).pop().c, deg = x[2] || J.degree(c, m), cl = x[3] || J.role(c, m);
        B.ev.push([on, x[1], m, .8, 'm']); B.cls.push(cl === 'ct' && J.isGuide(c, m) ? 'gt' : cl); B.labels.push([on, J.spell(c, m, deg, flat), deg]);
      });
      B.lo = mn + sh - 1; B.hi = mx + sh + 1;
    }
    function draw() {
      make(); roll.draw({ ev: B.ev, ch: B.segs.map(function (s) { return [s.t, s.sym]; }), total: B.total, sw: cur.sw, lo: B.lo, hi: B.hi, labels: B.labels, plain: true, color: function (e, i) { var c = B.cls[i]; return c === 'gt' ? { fill: 'var(--c2)' } : c === 'ct' ? { fill: 'var(--viz-4)' } : c === 'tn' ? { fill: 'var(--viz-2)' } : { fill: 'var(--viz-card)', stroke: 'var(--viz-ink)', dash: '3 2' }; } });
      says.show(D.licks.indexOf(cur));
    }
    function build(m) {
      var spb = 60 / bpm, ci = m === 'back' ? 4 : 0, ev = ci ? J.score(J.countIn(4), spb) : [];
      if (m !== 'line') ev = ev.concat(J.score(J.backing(B.segs, cur.sw), spb, { sw: cur.sw, from: ci })); if (m !== 'back') ev = ev.concat(J.score(B.ev, spb, { sw: cur.sw }));
      return [ev, { loop: loop ? B.total * spb : 0, loopFrom: ci * spb, end: (ci + B.total) * spb + .3 }];
    }
    sel.addEventListener('change', function () {
      var was = isMin(); J.stop(); cur = D.licks.filter(function (l) { return l.id === sel.value; })[0]; bpm = cur.bpm; T.set(bpm);
      if (was !== isMin()) { Array.prototype.forEach.call(keys.options, function (o, i) { o.textContent = keyList(isMin())[i][1]; }); keys.dispatchEvent(new Event('change', { bubbles: true })); } draw();
    });
    keys.addEventListener('change', function () { var a = active(); key = +keys.value; draw(); if (a) a.go(); });
    J.ui(Kit, fig, [h('div', { class: 'k-controls' }, [ctl('Lick', sel), ctl('Key', keys), T]), h('div', { class: 'k-btns' }, P.concat(lp)), says]);
    V.legend(stage, [{ label: '3rd or 7th', color: 'c2' }, { label: 'Other chord tone', color: 'viz-4' }, { label: 'Colour note', color: 'viz-2' }, { label: 'Approach', kind: 'box', color: 'viz-ink' }]);
    draw();
  }).catch(function (e) { console.error(e); });

  J.data('jam').then(function (D) {
    room('viz-forms', D.forms, false); room('viz-jam', D.rooms, true);
    function room(id, R, full) {
      var fig = document.getElementById(id); if (!fig) return;
      var stage = fig.querySelector('[data-stage]'), cur = R[0], key = 0, bpm = cur.bpm, comp = true, show = 'ct', at = -1, S = [], kb = null, cells = [];
      var chart = h('div', { style: 'display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); grid-auto-rows: ' + (V.innerW(stage, 240) < 480 ? 62 : 46) + 'px; gap: var(--s1)' }), now = h('p', { class: 'k-mono', style: 'height: 1.6em; white-space: nowrap' }), play = J.button(Kit, start, 'Start'), T = tempo(bpm, function (v) { bpm = v; if (play.on()) play.go(); });
      var maxBars = Math.max.apply(null, R.map(bars)); function bars(r) { return Math.ceil(r.ch.reduce(function (a, c) { return a + (c[1] || 4); }, 0) / 4); }
      function flat() { return J.flatKey(key, cur.minor); }
      function draw() {
        S = J.segs(cur.ch, key, flat()); cells = []; chart.replaceChildren(); var n = bars(cur);
        for (var b = 0; b < maxBars; b++) { var c = h('div', { style: 'border: 1px solid var(--viz-grid); border-radius: var(--r-sm); padding: var(--s1); display: flex; flex-wrap: wrap; gap: 0 var(--s2); justify-content: center; text-align: center; font-size: ' + (V.innerW(stage, 240) < 480 ? '13px' : '1em') + '; align-content: center; line-height: 1.3; overflow-wrap: anywhere' + (b < n ? '' : '; visibility: hidden') }); S.forEach(function (s) { if (s.t >= b * 4 && s.t < b * 4 + 4) { c.appendChild(h('b', null, s.sym)); } }); chart.appendChild(c); cells.push(c); }
        paint(-1);
      }
      function paint(i) {
        at = i; var s = S[Math.max(0, i)], bar = i < 0 ? -1 : Math.floor(s.t / 4);
        cells.forEach(function (c, j) { c.style.background = j === bar ? 'var(--viz-2)' : ''; c.style.borderColor = j === bar ? 'var(--c2)' : 'var(--viz-grid)'; });
        now.textContent = s.sym + ': ' + s.c.ct.map(function (x) { return J.spell(s.c, s.c.pc + x, J.degree(s.c, s.c.pc + x), flat()); }).join(' ');
        if (!kb) return; var m = {}, sc = show === 'one' && cur.one ? cur.one.map(function (x) { return J.pc(x + key); }) : show === 'sc' ? D.scales[cur.ch[Math.max(0, i)][2]].map(function (x) { return J.pc(s.c.pc + x); }) : [];
        for (var n = 48; n <= 84; n++) { var p = J.pc(n), ct = s.c.ct.indexOf(J.pc(n - s.c.pc)) >= 0; if (show === 'one' && cur.one) { if (sc.indexOf(p) >= 0) m[n] = 'ct'; } else if (ct) m[n] = J.isGuide(s.c, n) ? 'gt' : 'ct'; else if (sc.indexOf(p) >= 0) m[n] = 'sc'; }
        kb.paint(m);
      }
      function start() {
        var spb = 60 / bpm, last = S[S.length - 1], total = last.t + last.len, ev = J.score(J.countIn(4), spb).concat(J.score(J.backing(S, cur.sw, comp), spb, { sw: cur.sw, from: 4 }));
        S.forEach(function (s, i) { ev.push({ t: (4 + s.t) * spb, u: paint.bind(null, i) }); });
        return [ev, { loop: full ? total * spb : 0, loopFrom: 4 * spb, end: (4 + total) * spb + .3 }];
      }
      play.done = function () { paint(-1); };
      var says = J.stack(Kit, R.map(function (r) { return h('p', null, V.ui.text(fig, r.id)); })), again = function () { var on = play.on(); if (on) J.stop(); draw(); if (on) play.go(); };
      stage.append(h('div', { style: 'display: grid; gap: var(--s3)' }, full ? [now] : [chart, now]));
      var kbBox = h('div'); if (full) { stage.lastChild.appendChild(kbBox); kb = J.keys(Kit, kbBox, { lo: V.innerW(stage, 240) < 480 ? 60 : 48, hi: V.innerW(stage, 240) < 480 ? 76 : 83, h: 112, label: 'Playable keyboard with safe notes lit' }); J.typing(kbBox, kb); stage.lastChild.appendChild(chart); }
      function tonics() { return keyList(cur.minor).map(function (k) { return [k[0], k[1].split(' ')[0]]; }); }
      var ks, one, ui = [J.labelled(Kit, 'Progression', J.group(Kit, 'Progression', R.map(function (r) { return [r.id, r.name]; }), cur.id, function (k) { var on = play.on(); J.stop(); cur = R.filter(function (r) { return r.id === k; })[0]; bpm = cur.bpm; T.set(bpm); says.show(R.indexOf(cur)); if (ks) tonics().forEach(function (o, i) { ks.options[i].textContent = o[1]; }); if (one) { one.disabled = !cur.one; if (!cur.one && show === 'one') { show = 'ct'; views.set('ct'); } } draw(); if (on) play.go(); }))], views;
      if (full) {
        ks = select(tonics(), 0); ks.addEventListener('change', function () { key = +ks.value; again(); });
        views = J.group(Kit, 'Lit notes', [['ct', 'Chord tones'], ['sc', '+ Chord scale'], ['one', 'One scale']], 'ct', function (k) { show = k; paint(at); }); one = views.lastChild;
        ui.push(h('div', { class: 'k-controls' }, [ctl('Tonic', ks), T]), J.labelled(Kit, 'Lit notes', views), h('div', { class: 'k-btns' }, [play, J.group(Kit, 'Chords', [['1', 'Machine comps'], ['0', 'I comp']], '1', function (k) { comp = k === '1'; if (play.on()) play.go(); })]));
      } else ui.push(h('div', { class: 'k-btns' }, play), T);
      ui.push(says); J.ui(Kit, fig, ui); says.show(0); draw();
    }
  }).catch(function (e) { console.error(e); });
});
