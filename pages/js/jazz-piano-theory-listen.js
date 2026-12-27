/* Hình kiểu "chọn một mục, nghe, nhìn" của trang Jazz Piano Theory. Nốt: data/jazz-piano-theory-demos.json; lời: texts của khối viz.
   Mỗi hình: {view: keys | roll | lane, lo, hi, pick, modes?, bpm?: [min, max, đầu], loud?, lines?, voice? (có nút tắt giọng hát), o: [mục]}.
   Mục: {k, label, n: [nốt], seq?, drone?, names} hoặc {k, label, bpm, ev, ch?, total, bar?, sw?, marks?, count?, rests?, bk?: [[hợp âm, số phách]] nhạc nền}. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var J = window.JAZZ, V = Kit.viz, h = Kit.h;
  J.data('demos').then(function (all) { Object.keys(all).forEach(function (id) { var f = document.getElementById(id); if (f) try { build(f, all[id]); } catch (e) { J.err(f.querySelector('[data-stage]'), e); } }); })
    .catch(function (e) { console.error(e); });

  function build(fig, F) {
    var stage = fig.querySelector('[data-stage]'), O = F.o, cur = O[0], mode = F.modes && F.modes[0][0], bpm = F.bpm && F.bpm[2], view, title = fig.querySelector('.k-viz__title'), label = title ? title.textContent : 'Demo';
    var play = J.button(Kit, start), pick = J.group(Kit, F.pick || 'Options', O.map(function (o) { return [o.k, o.label]; }), cur.k, function (k) { show(k); play.go(); });
    var says = J.stack(Kit, O.map(function (o) { return h('div', null, [o.names ? h('p', { class: 'k-mono' }, o.names) : null, h('p', null, V.ui.text(fig, o.k))]); }));
    says.setAttribute('aria-live', 'polite');
    var side = [play];
    if (F.modes) side.push(J.group(Kit, 'Playback', F.modes, mode, function (m) { mode = m; play.go(); }));
    var ui = [J.labelled(Kit, F.pick || 'Options', pick), h('div', { class: 'k-btns' }, side)];
    if (F.voice) { var vox = 'all'; side.push(J.group(Kit, 'Singer', [['all', 'With voice'], ['v', 'Piano only']], vox, function (m) { vox = m; play.go(); })); }
    if (F.bpm) { var c = V.ui.range({ label: 'Tempo', output: bpm + ' BPM', min: F.bpm[0], max: F.bpm[1], step: 2, value: bpm }), inp = c.querySelector('input'); inp.addEventListener('input', function () { bpm = +inp.value; c.querySelector('output').textContent = bpm + ' BPM'; if (play.on()) play.go(); }); ui.push(c); }
    ui.push(says);
    J.ui(Kit, fig, ui);
    if (F.view === 'keys') view = J.keys(Kit, stage, { lo: F.lo, hi: F.hi, label: label + ': keyboard' });
    else view = J.roll(Kit, stage, { lo: F.lo, hi: F.hi, label: label + ': notes over time', lane: F.view === 'lane', rh: F.rh, noChords: !O.some(function (o) { return o.ch || o.marks; }) });
    play.begin = function (H) { if (F.view !== 'keys') { var spb = 60 / (bpm || cur.bpm); J.follow(view, H, function (s) { return s / spb - (cur.pre || 0); }); } };

    function show(k) {
      cur = O.filter(function (o) { return o.k === k; })[0]; says.show(O.indexOf(cur)); pick.set(k);
      if (F.view === 'keys') { var m = {}; (cur.drone || []).forEach(function (n) { m[n] = 'sc'; }); cur.n.forEach(function (n) { m[n] = (cur.hot || []).indexOf(n) >= 0 ? 'gt' : 'ct'; }); view.paint(m); }
      else view.draw({ ev: cur.ev, ch: cur.ch, total: cur.total, bar: cur.bar, sw: cur.sw, lines: F.lines, marks: cur.marks, loud: F.loud, count: F.count || cur.count, plain: F.plain, rests: cur.rests, off: cur.off });
    }
    function start() {
      if (F.view === 'keys') {
        var gap = cur.gap || .26, arp = cur.seq || mode === 'arp' || mode === 'mel', ev = [], end = arp ? .1 + gap * cur.n.length + 1 : 1.9;
        if (cur.drone) ev.push({ t: 0, f: function (at) { cur.drone.forEach(function (n) { J.piano(n, at, end - .2, .34); }); } });
        cur.n.forEach(function (n, i) { var t = arp ? (cur.drone ? .3 : 0) + i * gap : 0, d = cur.seq ? gap * (i === cur.n.length - 1 ? 3 : .95) : arp ? 1.2 : 1.8; ev.push({ t: t, f: function (at) { J.piano(n, at, d, arp ? .78 : .62); }, u: function () { view.down(n, (cur.seq ? gap : d * .8) * 1000); } }); });
        return [ev, { end: end }];
      }
      var spb = 60 / (bpm || cur.bpm), pre = cur.pre || 0;
      return [(cur.bk ? J.score(J.backing(J.segs(cur.bk), cur.sw), spb, { sw: cur.sw, from: pre }) : []).concat(J.score(cur.ev, spb, { sw: cur.sw, from: pre, mute: vox }), pre ? J.score(J.countIn(pre), spb) : [], cur.click ? J.score(J.countIn(cur.total).map(function (e) { e[3] = (e[0] + (cur.off || 0)) % (cur.bar || 4) ? .28 : .5; return e; }), spb, { from: pre }) : []), { end: (pre + cur.total) * spb + .25 }];
    }
    show(cur.k);
  }
});
