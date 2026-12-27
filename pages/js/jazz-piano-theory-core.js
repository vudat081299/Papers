/* Lõi dùng chung của trang Jazz Piano Theory: âm thanh, bộ phát, ký hiệu hợp âm, bàn phím, dải nốt, khuông nhạc.
   Mọi hình gọi qua window.JAZZ. Âm thanh chỉ có sau khi người đọc bấm; cả trang chỉ một thứ phát cùng lúc.
     J.play(events, opts)  events: [{t (giây), f(at): phát tiếng, u(): đổi giao diện}], opts: {end, loop, loopFrom, onStop}
     J.score(ev, spb, {sw, mute})  đổi [phách, độ dài, nốt | [nốt], lực, loại] thành events
     J.keys(box, opts), J.roll(box, opts), J.staff(svg, notes): hình vẽ.
     J.data(tên): Promise đọc pages/data/jazz-piano-theory-<tên>.json. */
(function () {
  'use strict';
  var J = window.JAZZ = {}, BASE = new URL('../data/jazz-piano-theory-', document.currentScript.src).href, files = {};
  J.data = function (name) {
    return files[name] = files[name] || fetch(BASE + name + '.json').then(function (r) { if (!r.ok) throw new Error(name + ' ' + r.status); return r.json(); });
  };

  /* ---- Âm thanh ---- */
  var AC = null, master, bus, noiseBuf;
  function audio() {
    if (!AC) {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = .85;
      var c = AC.createDynamicsCompressor(); c.threshold.value = -18; c.ratio.value = 4; c.attack.value = .003; c.release.value = .25;
      master.connect(c); c.connect(AC.destination);
    }
    if (AC.state === 'suspended') AC.resume();
    return AC;
  }
  J.audio = audio;
  J.now = function () { return audio().currentTime; };
  J.latency = function () { return AC ? (AC.outputLatency || AC.baseLatency || 0) : 0; };
  var hz = J.hz = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
  function out() { return bus || master; }
  function osc(type, f, dest, t, end, gain) {
    var o = AC.createOscillator(), g; o.type = type; o.frequency.value = f;
    if (gain != null) { g = AC.createGain(); g.gain.value = gain; o.connect(g); g.connect(dest); } else o.connect(dest);
    o.start(t); o.stop(end); return o;
  }
  function env(t, pts, dest) {                        // pts: [[giây sau t, độ lớn], …]
    var g = AC.createGain(); g.gain.setValueAtTime(Math.max(1e-4, pts[0][1]), t + pts[0][0]);
    pts.slice(1).forEach(function (p) { g.gain.exponentialRampToValueAtTime(Math.max(1e-4, p[1]), t + p[0]); });
    g.connect(dest || out()); return g;
  }
  function filter(type, f, dest, q) { var n = AC.createBiquadFilter(); n.type = type; n.frequency.value = f; if (q) n.Q.value = q; n.connect(dest); return n; }
  J.piano = function (m, t, d, v) {
    audio(); var f = hz(m), p = .2 * (v == null ? .7 : v), g = env(t, [[0, 0], [.006, p], [Math.min(.28, Math.max(.02, d * .7)), p * .3], [Math.max(.05, d), 0]]), lp = filter('lowpass', Math.min(11000, f * 7), g), end = t + d + .08;
    lp.frequency.setValueAtTime(Math.min(11000, f * 7), t); lp.frequency.exponentialRampToValueAtTime(Math.min(9000, f * 3 + 400), t + d);
    osc('triangle', f, lp, t, end); osc('sine', f * 2, lp, t, end, .32); osc('sine', f / 2, lp, t, end, .18);
  };
  J.sing = function (m, t, d, v) {                    // giọng hát: vào chậm, rung nhẹ
    audio(); var f = hz(m), p = .17 * (v || .8), rel = Math.min(.14, d * .3), end = t + d + .1;
    var g = env(t, [[0, 0], [.07, p], [Math.max(.08, d - rel), p * .92], [d + .04, 0]]), lp = filter('lowpass', Math.min(4200, f * 5), g);
    var a = osc('sine', f, lp, t, end), b = osc('triangle', f, lp, t, end, .35), l = AC.createOscillator(), lg = AC.createGain();
    l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .006, t + Math.min(.35, d * .6));
    l.connect(lg); lg.connect(a.frequency); lg.connect(b.frequency); l.start(t); l.stop(end);
  };
  J.tone = function (f, t, d, v, partials) {          // tiếng có nhiều bồi âm, giữ đều: nghe được nhịp đập
    audio(); var p = .15 * v, g = env(t, [[0, 0], [.03, p], [d - .35, p], [d, 0]]);
    for (var k = 1; k <= partials; k++) osc('sine', f * k, g, t, t + d + .06, .9 / (k * k * .6 + 1));
  };
  function noise(t, d, v, type, f, q) {
    if (!noiseBuf) { noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); var x = noiseBuf.getChannelData(0); for (var i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
    var s = AC.createBufferSource(); s.buffer = noiseBuf; s.connect(filter(type, f, env(t, [[0, v], [d, .001]]), q)); s.start(t); s.stop(t + d + .02);
  }
  var DRUM = J.drum = {
    h: function (t, v) { audio(); noise(t, .045, .24 * v, 'highpass', 7000); },
    c: function (t, v) { audio(); noise(t, .15, .5 * v, 'bandpass', 1600, 1.2); },
    s: function (t, v) { audio(); noise(t, .18, .45 * v, 'highpass', 1400); osc('triangle', 190, env(t, [[0, .22 * v], [.12, .001]]), t, t + .13); },
    k: function (t, v) { audio(); var o = osc('sine', 135, env(t, [[0, .9 * v], [.26, .001]]), t, t + .28); o.frequency.setValueAtTime(135, t); o.frequency.exponentialRampToValueAtTime(45, t + .11); },
    t: function (t, v) { audio(); osc('sine', v > .4 ? 1500 : 1000, env(t, [[0, 0], [.001, v], [.05, 0]]), t, t + .06); }
  };

  /* ---- Bộ phát: lập lịch trước 0.16 giây, dừng được ngay ---- */
  var cur = null;
  J.stop = function () {
    if (!cur) return; var p = cur; cur = null; bus = null;
    clearInterval(p.timer); p.ui.forEach(clearTimeout);
    p.bus.gain.setTargetAtTime(0, AC.currentTime, .015); setTimeout(function () { p.bus.disconnect(); }, 200);
    if (p.o.onStop) p.o.onStop();
  };
  J.play = function (list, o) {
    J.stop(); audio();
    var evs = list.slice().sort(function (a, b) { return a.t - b.t; }), i = 0, body = 0, p = { ui: new Set(), o: o, t0: AC.currentTime + .08, bus: AC.createGain() };
    while (body < evs.length && evs[body].t < (o.loopFrom || 0) - 1e-6) body++;
    p.bus.connect(master); cur = p; bus = p.bus;
    function pump() {
      var ahead = AC.currentTime + (document.hidden ? 1.2 : .16);
      for (;;) {
        if (i >= evs.length) {
          if (o.loop) { i = body; p.t0 += o.loop; if (body >= evs.length) return; continue; }
          if (AC.currentTime > p.t0 + o.end) J.stop();
          return;
        }
        var e = evs[i], at = p.t0 + e.t; if (at > ahead) return;
        if (e.f) e.f(Math.max(at, AC.currentTime));
        if (e.u) later(e.u, (at - AC.currentTime) * 1000);
        i++;
      }
    }
    function later(fn, ms) { var id = setTimeout(function () { p.ui.delete(id); fn(); }, Math.max(0, ms)); p.ui.add(id); }
    p.timer = setInterval(pump, 25); pump();
    return { at: function () { return AC.currentTime - p.t0; }, live: function () { return cur === p; } };
  };
  /* Nút Play / Stop của một hình: start() trả về [events, opts]. */
  J.button = function (Kit, start, label) {
    var h = null, name = label || 'Play', b = Kit.h('button', { class: 'k-btn k-btn--sm k-btn--primary', type: 'button', style: 'min-width: 76px' }, name);
    function reset() { h = null; b.textContent = name; if (b.done) b.done(); }
    b.go = function () { var s = start(); if (!s) return; if (b.offsetWidth) b.style.minWidth = b.offsetWidth + 'px'; var o = Object.assign({}, s[1]), was = o.onStop; o.onStop = function () { reset(); if (was) was(); }; h = J.play(s[0], o); b.textContent = 'Stop'; if (b.begin) b.begin(h); };
    b.on = function () { return !!(h && h.live()); };
    b.addEventListener('click', function () { if (b.on()) J.stop(); else b.go(); });
    return b;
  };

  /* ---- Nhịp ---- */
  J.swing = function (b, on) { if (!on) return b; var k = Math.floor(b + 1e-9), f = b - k; return f < .5 ? k + f * 4 / 3 : k + 2 / 3 + (f - .5) * 2 / 3; };   // móc đơn 2 : 1
  J.score = function (ev, spb, o) {
    o = o || {};
    var T = function (b) { return ((o.from || 0) + J.swing(b, o.sw)) * spb; };
    return ev.filter(function (e) { return !(o.mute && o.mute === e[4]); }).map(function (e) {
      var kind = e[4] || 'p', d = Math.max(.05, T(e[0] + e[1]) - T(e[0])), v = e[3] == null ? .5 : e[3];
      return { t: T(e[0]), f: function (at) {
        if (DRUM[kind]) return DRUM[kind](at, v);
        [].concat(e[2]).forEach(function (n) { (kind === 'v' ? J.sing : J.piano)(n, at, d * (kind === 'v' ? 1 : .96), v); });
      } };
    });
  };

  /* ---- Tên nốt, ký hiệu hợp âm ---- */
  var LET = J.LET = 'CDEFGAB', NAT = J.NAT = [0, 2, 4, 5, 7, 9, 11];
  var SH = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], FL = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  J.SOL = ['Đô', 'Rê', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
  var pc = J.pc = function (n) { return ((n % 12) + 12) % 12; };
  J.name = function (n, flat) { return (flat ? FL : SH)[pc(n)]; };
  J.flatKey = function (tonic, minor) { var m = pc(minor ? tonic + 3 : tonic); return [5, 10, 3, 8, 1].indexOf(m) >= 0 || (!!minor && m === 6); };
  function acc(a) { return a === '♯' || a === '#' ? 1 : a === '♭' || a === 'b' ? -1 : 0; }
  /* loại hợp âm → [nốt tính từ gốc, họ, nhãn bậc riêng] */
  var Q = {
    '': [[0, 4, 7], 'maj', { 2: '2', 5: '4', 9: '6' }], 'm': [[0, 3, 7], 'min', { 2: '2', 5: '4', 8: '♭6', 9: '6' }], '°': [[0, 3, 6], 'dim'], '+': [[0, 4, 8], 'maj', { 8: '♯5' }],
    'sus2': [[0, 2, 7], 'maj', { 2: '2' }], 'sus4': [[0, 5, 7], 'maj', { 2: '2', 5: '4' }], '6': [[0, 4, 7, 9], 'maj', { 9: '6' }], 'm6': [[0, 3, 7, 9], 'min', { 9: '6' }],
    'add9': [[0, 4, 7, 2], 'maj', { 5: '4' }], '69': [[0, 4, 7, 9, 2], 'maj', { 9: '6' }], 'maj7': [[0, 4, 7, 11], 'maj'], 'maj9': [[0, 4, 7, 11, 2], 'maj'],
    'm7': [[0, 3, 7, 10], 'min'], 'm(maj7)': [[0, 3, 7, 11], 'min'], 'm7♭5': [[0, 3, 6, 10], 'hdim'], '°7': [[0, 3, 6, 9], 'dim', { 9: '♭♭7' }],
    '7': [[0, 4, 7, 10], 'dom'], '7♭9': [[0, 4, 7, 10, 1], 'dom'], '7sus4': [[0, 5, 7, 10], 'dom', { 5: '4' }], '9': [[0, 4, 7, 10, 2], 'dom'], '13': [[0, 4, 7, 10, 2, 9], 'dom'],
    '7♯5': [[0, 4, 8, 10], 'dom', { 8: '♯5' }], '7♯9': [[0, 4, 7, 10, 3], 'dom'], '7♯11': [[0, 4, 7, 10, 6], 'dom'], '7♭13': [[0, 4, 7, 10, 8], 'dom'], '7alt': [[0, 4, 10, 1, 3, 6, 8], 'dom']
  };
  var ALIAS = { '6/9': '69', 'ø7': 'm7♭5', 'ø': 'm7♭5', 'm7b5': 'm7♭5', 'dim7': '°7', 'o7': '°7', 'dim': '°', 'min': 'm', '-': 'm', 'M7': 'maj7', '△': 'maj7', 'mMaj7': 'm(maj7)', '7b9': '7♭9', 'aug': '+' };
  var RE = /^([A-G])([♯#♭b]?)(.*?)(?:\/([A-G])([♯#♭b]?))?$/;
  J.chord = function (sym) {
    var m = RE.exec(String(sym).trim()); if (!m) return null;
    var q = ALIAS[m[3]] || m[3], d = Q[q]; if (!d) return null;
    var c = { sym: sym, letter: LET.indexOf(m[1]), pc: pc(NAT[LET.indexOf(m[1])] + acc(m[2])), q: q, k: d[1], lb: d[2] || {}, ct: d[0] };
    c.bass = m[4] ? pc(NAT[LET.indexOf(m[4])] + acc(m[5])) : c.pc;
    return c;
  };
  /* Dời k nửa cung và ls bậc chữ cái (mặc định: từ C tới giọng k), nên A♭ từ C sang D là B♭, G/B sang F♯ là C♯/E♯. Ra dấu hoá kép thì lấy tên thường. */
  J.transpose = function (sym, k, flat, ls) {
    var m = RE.exec(String(sym)); if (!m) return sym; if (ls == null) ls = LET.indexOf(J.name(k, flat)[0]);
    function to(l, a) { var L = LET.indexOf(l), n = NAT[L] + acc(a) + k, N = (L + ls + 7) % 7, x = { 0: '', 1: '♯', 11: '♭' }[pc(n - NAT[N])]; return x == null ? J.name(n, flat) : LET[N] + x; }
    var s = to(m[1], m[2]) + m[3].replace(/b(?=\d)/g, '♭').replace(/#(?=\d)/g, '♯');
    return m[4] ? s + '/' + to(m[4], m[5]) : s;
  };
  var DL = ['1', '♭9', '9', '♯9', '3', '11', '♯11', '5', '♭13', '13', '♭7', '7'];
  J.degree = function (c, n) { var i = pc(n - c.pc), low = c.k === 'min' || c.k === 'hdim' || c.k === 'dim'; return c.lb[i] || (low && i === 3 ? '♭3' : (c.k === 'hdim' || c.k === 'dim') && i === 6 ? '♭5' : DL[i]); };
  /* Tên nốt theo chữ cái của gốc + bậc: ♭7 của C7 là B♭, không phải A♯. */
  J.spell = function (c, n, deg, flat) {
    var st = { 1: 0, 2: 1, 9: 1, 3: 2, 4: 3, 11: 3, 5: 4, 6: 5, 13: 5, 7: 6 }[String(deg).replace(/[♭♯]/g, '')];
    if (st == null) return J.name(n, flat);
    var L = (c.letter + st) % 7, d = pc(n - NAT[L]), a = { 0: '', 1: '♯', 11: '♭' }[d];
    return a == null ? J.name(n, flat) : LET[L] + a;
  };
  J.isGuide = function (c, n) { var i = pc(n - c.pc); return c.ct.indexOf(i) >= 0 && ([3, 4, 10, 11].indexOf(i) >= 0 || (i === 9 && c.ct.indexOf(10) < 0 && c.ct.indexOf(11) < 0)); };
  var KSC = { maj: [0, 2, 4, 5, 7, 9, 11], min: [0, 2, 3, 5, 7, 9, 10], hdim: [0, 1, 2, 3, 5, 6, 8, 10], dim: [0, 2, 3, 5, 6, 8, 9, 11], dom: [0, 2, 4, 5, 7, 9, 10] };
  var QSC = { 'm6': [0, 2, 3, 5, 7, 9, 11], 'm(maj7)': [0, 2, 3, 5, 7, 9, 11], '7♭9': [0, 1, 3, 4, 5, 6, 7, 8, 9, 10] };
  J.role = function (c, n) { var i = pc(n - c.pc); return c.ct.indexOf(i) >= 0 ? 'ct' : (QSC[c.q] || KSC[c.k]).indexOf(i) >= 0 ? 'tn' : 'ap'; };

  /* ---- Nhạc nền: voicing không gốc, walking bass, trống ---- */
  var RL = {
    'maj7': [[4, 7, 11, 14], [11, 14, 16, 19]], '6': [[4, 7, 9, 14], [9, 14, 16, 19]], 'add9': [[4, 7, 14], [7, 14, 16]], 'm7': [[3, 7, 10, 14], [10, 14, 15, 19]], 'm6': [[3, 7, 9, 14], [9, 14, 15, 19]],
    'm(maj7)': [[3, 7, 11, 14], [11, 14, 15, 19]], 'm7♭5': [[3, 6, 10, 12], [10, 12, 15, 18]], '7': [[4, 7, 10, 14], [10, 14, 16, 19]], '7♭9': [[4, 7, 10, 13], [10, 13, 16, 19]],
    '°7': [[0, 3, 6, 9], [3, 6, 9, 12]], '': [[0, 4, 7], [4, 7, 12], [7, 12, 16]], 'm': [[0, 3, 7], [3, 7, 12], [7, 12, 15]]
  };
  function near(p, ref, lo, hi) { var b = null; for (var n = lo; n <= hi; n++) if (pc(n) === p && (b == null || Math.abs(n - ref) < Math.abs(b - ref))) b = n; return b; }
  J.near = near;
  function voicing(c, prev, lo, hi) {
    var best = null, cost = 1e9;
    (RL[c.q] || RL[c.k === 'min' ? 'm7' : '7']).forEach(function (f) {
      for (var r = lo - 24; r <= hi; r++) {
        if (pc(r) !== c.pc) continue;
        var v = f.map(function (x) { return r + x; }); if (v[0] < lo || v[v.length - 1] > hi) continue;
        var s = prev ? v.reduce(function (a, n, i) { return a + (prev[i] == null ? 3 : Math.abs(n - prev[i])); }, 0) : Math.abs((v[0] + v[v.length - 1]) / 2 - (lo + hi) / 2);
        if (s < cost) { cost = s; best = v; }
      }
    });
    return best || c.ct.map(function (x) { return 60 + pc(c.pc + x); });
  }
  function tone(c, want) { var l = want === 3 ? [4, 3, 5, 2] : [7, 6, 8]; for (var i = 0; i < l.length; i++) if (c.ct.indexOf(l[i]) >= 0) return l[i]; return 7; }
  /* segs: [{c, t, len}] → [phách, độ dài, nốt, lực, loại]. Swing: phách 1 gốc · 2–3 nốt hợp âm · 4 cách gốc ô sau nửa cung. */
  J.backing = function (segs, sw, comp) {
    var ev = [], last = 43, prev = null, bar = 0, HIT = [[[0, .6], [1.5, .7]], [[1, .5], [3, .5]], [[0, .6], [1.5, .7]], [[2.5, 1]]], total = 0;
    segs.forEach(function (s, i) {
      var c = s.c, nx = segs[(i + 1) % segs.length].c, r = near(c.bass, last, 36, 52), b; total = s.t + s.len;
      if (comp !== false) {
        prev = voicing(c, prev, sw ? 50 : 55, 72);
        for (b = 0; b < s.len; b += 4) {
          var n = Math.min(4, s.len - b), hits = sw ? (n < 4 ? [[0, .8]] : HIT[bar % 4]) : n < 4 ? [[0, 1.9]] : [[0, 1.9], [2, 1.9]];
          hits.forEach(function (h) { ev.push([s.t + b + h[0], h[1], prev, sw ? .3 : .24, 'p']); }); bar++;
        }
      }
      if (!sw) {
        var f = r + tone(c, 5); ev.push([s.t, 1.4, r, .55, 'b'], [s.t + 1.5, .45, r, .5, 'b']);
        if (s.len >= 4) ev.push([s.t + 2, 1.4, f > 55 ? f - 12 : f, .55, 'b'], [s.t + 3.5, .45, r, .5, 'b']);
        last = r; return;
      }
      for (b = 0; b < s.len; b += 4) {
        var m = Math.min(4, s.len - b), w = [r];
        if (m >= 4) { if ((b / 4 + i) % 2 === 0) w.push(r + tone(c, 3), r + tone(c, 5)); else w.push(r + tone(c, 5), r + 12 <= 55 ? r + 12 : r - 5); }
        if (m >= 2) { var p = w[w.length - 1], g = near(b + 4 >= s.len ? nx.bass : c.bass, p, 36, 52), a = g > p ? g - 1 : g + 1; if (a === p) a = g > p ? g + 1 : g - 1; w.push(a); }
        w.forEach(function (x, j) { ev.push([s.t + b + j, .92, x, .55, 'b']); }); last = w[w.length - 1];
      }
    });
    for (var k = 0; k < total; k++) {
      ev.push([k, .1, 0, sw ? (k % 2 ? .38 : .26) : .16, 'h']);
      if (!sw) { ev.push([k + .5, .1, 0, .11, 'h'], [k, .1, 0, k % 2 ? .32 : .45, k % 2 ? 's' : 'k']); } else if (k % 2) ev.push([k + .5, .1, 0, .16, 'h']);
    }
    return ev;
  };
  J.segs = function (list, k, flat) { var t = 0; return list.map(function (x) { var sym = J.transpose(x[0], k || 0, flat), o = { sym: sym, c: J.chord(sym), t: t, len: x[1] || 4 }; t += o.len; return o; }); };
  J.countIn = function (n) { var r = []; for (var i = 0; i < n; i++) r.push([i, .1, 0, i ? .28 : .5, 't']); return r; };

  /* ---- Nhóm nút chọn một ---- */
  J.group = function (Kit, label, list, on, pick) {
    var g = Kit.h('div', { class: 'k-btn-group k-btn-group--wrap', role: 'group', 'aria-label': label });
    g.set = function (k) { Array.prototype.forEach.call(g.children, function (b) { b.setAttribute('aria-pressed', String(b.dataset.key === String(k))); }); };
    g.fill = function (l, k) {
      g.replaceChildren.apply(g, l.map(function (x) { var b = Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button', 'data-key': x[0], 'aria-pressed': 'false' }, x[1]); b.addEventListener('click', function () { g.set(x[0]); pick(x[0]); }); return b; }));
      g.set(k);
    };
    g.fill(list, on); return g;
  };
  J.labelled = function (Kit, label, el) { return Kit.h('div', { class: 'k-control' }, [Kit.h('span', { class: 'k-control__label' }, label), el]); };
  /* Đặt điều khiển vào hình: mỗi thứ vào khối có lề của kit (k-controls, k-btns, k-readouts, k-viz__body). */
  J.ui = function (Kit, fig, list) {
    var out = [], box = null;
    [].concat(list).forEach(function (n) {
      if (/\bk-(btns|controls|readouts)\b/.test(n.className)) { box = null; out.push(n); return; }
      if (!n.classList.contains('k-control')) { box = null; out.push(Kit.h('div', { class: 'k-viz__body' }, n)); return; }
      if (!box || n.querySelector('.k-btn-group') || box.querySelector('.k-btn-group')) out.push(box = Kit.h('div', { class: 'k-controls' }));
      box.appendChild(n);
    });
    out.forEach(function (n) {
      Kit.$$('.k-range', n).forEach(function (r) {
        r.fill = function () { r.style.setProperty('--k-fill', 100 * (r.value - r.min) / (r.max - r.min) + '%'); };
        r.addEventListener('input', r.fill); r.fill();
      });
    });
    fig.setAttribute('data-k-dock', 'off');   // hình thấp, nhóm nút dài: dính đáy sẽ che bàn phím
    return Kit.viz.ui(fig, { ui: out });
  };
  /* Xếp mọi lời vào một ô lưới: khung cao bằng lời dài nhất, đổi lời không đẩy trang. */
  J.stack = function (Kit, nodes, tag) {
    var box = Kit.h(tag || 'div', { style: 'display: grid; min-width: 0' }, nodes);
    nodes.forEach(function (n) { n.style.gridArea = '1 / 1'; n.style.minWidth = 0; });
    box.show = function (i) { nodes.forEach(function (n, j) { n.style.visibility = i === j ? '' : 'hidden'; if (i === j) n.removeAttribute('aria-hidden'); else n.setAttribute('aria-hidden', 'true'); }); };
    return box;
  };

  /* ---- Bàn phím ----  o: {lo, hi, label, h, names} → {paint(map: midi → 'ct' | 'gt' | 'sc'), down(midi, ms)} */
  J.keys = function (Kit, box, o) {
    var V = Kit.viz, wrap = Kit.h('div'), map = {}, K = {}, held = {};
    var isB = function (m) { return [1, 3, 6, 8, 10].indexOf(pc(m)) >= 0; }, lo = o.lo, hi = o.hi; while (isB(lo)) lo--; while (isB(hi)) hi++;
    box.appendChild(wrap);
    function color(m) {
      var r = held[m] ? 'on' : map[m];
      return r === 'on' ? 'var(--c2)' : r === 'gt' ? 'var(--viz-4)' : r === 'ct' ? 'var(--viz-3)' : r === 'sc' ? 'var(--viz-1)' : isB(m) ? 'var(--viz-ink)' : 'var(--viz-card)';
    }
    function tint(m) { var e = K[m]; if (!e) return; e.style.fill = color(m); }
    function draw() {
      var W = V.innerW(wrap, 240), n = 0, m, x = 0, H = o.h || 104; for (m = lo; m <= hi; m++) if (!isB(m)) n++;
      var w = (W - 2) / n, bw = Math.min(w * .62, 22), svg; wrap.replaceChildren(); K = {};
      svg = V.svg(wrap, { w: W, h: H + 18, label: o.label });
      [false, true].forEach(function (black) {
        x = 1;
        for (m = lo; m <= hi; m++) {
          if (black && isB(m)) K[m] = V.el('rect', { x: x - bw / 2, y: 1, width: bw, height: H * .62, rx: 3, stroke: 'var(--viz-ink)', 'stroke-width': 1 }, svg);
          if (!isB(m)) {
            if (!black) { K[m] = V.el('rect', { x: x, y: 1, width: w, height: H, rx: 4, stroke: 'var(--viz-axis)', 'stroke-width': 1 }, svg); if (pc(m) === 0 || o.names) V.text(svg, x + w / 2, H + 14, pc(m) === 0 ? 'C' + (m / 12 - 1) : J.name(m), { 'text-anchor': 'middle', class: 'k-t-muted' }); }
            x += w;
          }
          if (K[m]) { K[m].dataset.midi = m; K[m].style.cursor = 'pointer'; K[m].style.transition = 'fill var(--dur)'; tint(m); }
        }
      });
    }
    wrap.addEventListener('pointerdown', function (e) { var m = e.target.dataset && e.target.dataset.midi; if (m == null) return; api.press(+m); });
    var api = {
      paint: function (next) { map = next; Object.keys(K).forEach(tint); },
      down: function (m, ms) { clearTimeout(held[m]); held[m] = setTimeout(function () { delete held[m]; tint(m); }, ms); tint(m); },
      press: function (m) { audio(); var b = bus; bus = null; J.piano(m, AC.currentTime + .005, 1.5, .85); bus = b; api.down(m, 220); if (o.onPress) o.onPress(m); }
    };
    V.onResize(wrap, draw, { measure: false }); draw();
    return api;
  };

  /* ---- Dải nốt (thời gian × cao độ) ----  o: {lo, hi, label, minBeat}
     draw({ev, ch: [[phách, tên, đổi?]], total, bar, sw, lines, marks: [[phách, chữ]], color(e, i)}) · head(phách | null) · mark(i) */
  J.KIND = { b: 'var(--viz-axis)', p: 'var(--viz-3)', m: 'var(--c1)', v: 'var(--c3)', x: 'var(--c2)' };
  J.roll = function (Kit, box, o) {
    var V = Kit.viz, wrap = Kit.h('div', { style: 'overflow-x: auto; overflow-y: hidden' }), D = null, X = null, line = null, rects = [], lane = o.lane;
    var rows = o.hi - o.lo + 3, rh = lane ? 34 : Math.max(4, Math.min(o.rh || 9, 230 / rows)), top = o.noChords ? 10 : 40, H = top + (lane ? 44 : o.fixed || rows * rh) + 20;
    box.appendChild(wrap);
    function draw() {
      if (!D) return;
      var lo = D.lo == null ? o.lo : D.lo, hi = D.hi == null ? o.hi : D.hi; if (o.fixed) rh = o.fixed / (hi - lo + 3); var W0 = V.innerW(wrap, 240), L = lane ? 8 : 30, bx = Math.max(o.minBeat || 11, (W0 - L - 8) / D.total), W = L + 8 + bx * D.total, bar = D.bar || 4, svg, ends = [-99, -99];
      var g = Math.floor(L); X = function (b) { return g + b * bx; }; var S = function (b) { return X(J.swing(b, D.sw)); }, Y = function (n) { return top + (hi + 1 - n) * rh; };
      wrap.replaceChildren(); svg = V.svg(wrap, { w: W, h: H + (o.labels ? 64 : 0), label: o.label }); svg.style.width = W + 'px'; svg.style.maxWidth = 'none';
      if (!lane) for (var n = lo; n <= hi; n++) if (pc(n) === 0) { V.el('line', { x1: g, x2: W - 8, y1: Y(n) + rh, y2: Y(n) + rh, stroke: 'var(--viz-axis)', 'stroke-width': .7, 'stroke-dasharray': '2 3' }, svg); V.text(svg, 2, Y(n) + rh + 4, 'C' + (n / 12 - 1), { class: 'k-t-muted' }); }
      var off = D.off || 0; for (var b = 0; b <= D.total + .01; b++) {
        V.el('line', { x1: X(b), x2: X(b), y1: top - 4, y2: H - 18, stroke: (b + off) % bar ? 'var(--viz-grid)' : 'var(--viz-axis)', 'stroke-width': 1 }, svg);
        if (b < D.total && (D.count ? bx > 14 : b % bar === 0 && !D.plain)) V.text(svg, D.count ? X(b) + (lane ? 0 : 3) : X(b) + 3, H - 5, D.count ? String((b + off) % bar + 1) : String(b / bar + 1), { class: 'k-t-muted', 'text-anchor': D.count && lane ? (b ? 'middle' : 'start') : 'start' });
      }
      (D.ch || []).forEach(function (c) {
        var w = c[1].length * 7.6 + 6, x = X(c[0]) + 2, r = x >= ends[0] ? 0 : x >= ends[1] ? 1 : -1; if (r < 0) return; ends[r] = x + w;
        var t = V.text(svg, x, top - 10 - r * 14, c[1], { class: 'k-t-strong' + (c[2] ? ' k-t-c' : '') }); if (c[2]) t.style.setProperty('--c', 'var(--c2)');
      });
      (D.marks || []).forEach(function (m) { V.text(svg, X(m[0]) + 2, 11, m[1], { class: 'k-t-muted' }); });
      if (D.lines) {
        var ps = D.ev.filter(function (e) { return (e[4] || 'p') === 'p' || e[4] === 'x'; });
        ps.slice(1).forEach(function (e, i) {
          var a = ps[i], A = [].concat(a[2]), B = [].concat(e[2]); if (A.length !== B.length || e[0] - a[0] - a[1] > .3) return;
          A.forEach(function (m, k) { V.el('line', { x1: S(a[0] + a[1]) - 2, x2: S(e[0]) + 1, y1: Y(m) + rh / 2, y2: Y(B[k]) + rh / 2, stroke: 'var(--viz-ink)', 'stroke-width': 1.3 }, svg); });
        });
      }
      if (D.labels) { var lx = [-99, -99]; D.labels.forEach(function (l) { var x = S(l[0]) + 1, r = x - lx[0] > 23 ? 0 : x - lx[1] > 23 ? 1 : 0; lx[r] = x; V.text(svg, x, H + 8 + r * 34, l[1], { class: 'k-t-strong' }); V.text(svg, x, H + 22 + r * 34, l[2], { class: 'k-t-muted' }); }); }
      rects = [];
      D.ev.forEach(function (e, i) {
        if (DRUM[e[4]]) return;
        var x = S(e[0]) + 1, w = Math.max(2.5, S(e[0] + e[1]) - x - 1.5), v = e[3] == null ? .5 : e[3];
        rects[i] = [].concat(e[2]).map(function (m) {
          var c = D.color && D.color(e, i, m), f = c && c.fill ? c.fill : J.KIND[e[4] || 'p'];
          var r = V.el('rect', { x: x, y: lane ? top + 6 : Y(m) + .5, width: w, height: lane ? 32 : Math.max(3, rh - 1), rx: lane ? 4 : 2, fill: f, stroke: c && c.stroke || 'none', 'stroke-width': c && c.stroke ? 1.4 : 0, 'stroke-dasharray': c && c.dash || 'none' }, svg);
          if (D.loud) r.style.opacity = .35 + .65 * Math.min(1, v / .85); return r;
        });
      });
      (D.rests || []).forEach(function (r) { V.el('rect', { x: S(r[0]) + 2, y: top + 7, width: S(r[0] + r[1]) - S(r[0]) - 4, height: 30, rx: 4, fill: 'none', stroke: 'var(--viz-axis)', 'stroke-dasharray': '3 3' }, svg); });
      line = V.el('line', { y1: top - 6, y2: H - 18, stroke: 'var(--c2)', 'stroke-width': 2 }, svg); line.style.visibility = 'hidden';
    }
    V.onResize(wrap, draw, { measure: false });
    return {
      draw: function (d) { D = d; draw(); wrap.scrollLeft = 0; },
      head: function (b) {
        if (!line) return; if (b == null || b < 0 || b > D.total) { line.style.visibility = 'hidden'; return; }
        var x = X(b); line.setAttribute('x1', x); line.setAttribute('x2', x); line.style.visibility = '';
        if (wrap.scrollWidth > wrap.clientWidth + 2 && (x < wrap.scrollLeft || x > wrap.scrollLeft + wrap.clientWidth * .85)) wrap.scrollLeft = x - 40;
      }
    };
  };
  /* Vạch đang phát chạy theo đồng hồ âm thanh. beat(giây) → phách */
  J.follow = function (roll, h, beat) { (function step() { if (!h.live()) { roll.head(null); return; } roll.head(beat(h.at() - J.latency())); requestAnimationFrame(step); })(); };

  /* ---- Khuông kép ----  d: chỉ số bậc, C4 = 28; mỗi bậc nửa khoảng dòng. notes: [{d, x, label, on, sharp}] */
  J.staff = function (Kit, svg, notes, o) {
    var V = Kit.viz, W = o.w, x0 = 12, x1 = W - 8, y = function (d) { return 100 - (d - 28) * 5; }; V.clear(svg);
    function ln(a, b, yy, c) { V.el('line', { x1: a, x2: b, y1: yy, y2: yy, stroke: c || 'var(--viz-axis)', 'stroke-width': 1 }, svg); }
    [50, 60, 70, 80, 90, 110, 120, 130, 140, 150].forEach(function (yy) { ln(x0, x1, yy); });
    V.el('path', { d: 'M' + x0 + ' 50V150M' + x1 + ' 50V150', stroke: 'var(--viz-axis)', fill: 'none' }, svg);
    /* khoá Sol cuộn quanh dòng 80 (G4), khoá Fa có hai chấm kẹp dòng 120 (F3) */
    V.el('path', { d: 'M31 80a5 5 0 1 0 5 -5a9 9 0 1 0 1 14a10 10 0 0 0 -3 -18c-9 5 -14 12 -11 20M34 71c-5 -10 -4 -24 3 -30c5 5 2 16 -5 22M29 44l8 56a5 5 0 1 1 -8 -2', transform: 'translate(-2 0)', fill: 'none', stroke: 'var(--viz-ink)', 'stroke-width': 2, 'stroke-linecap': 'round' }, svg);
    V.el('path', { d: 'M24 120a4 4 0 1 1 4 -4M24 120c-3 -8 4 -10 8 -9c10 2 9 20 -10 32', fill: 'none', stroke: 'var(--viz-ink)', 'stroke-width': 2.2, 'stroke-linecap': 'round' }, svg);
    [115, 125].forEach(function (cy) { V.el('circle', { cx: 45, cy: cy, r: 2, fill: 'var(--viz-ink)' }, svg); });
    notes.forEach(function (n) {
      var yy = y(n.d), L, c = n.on ? 'var(--c2)' : 'var(--c1)';
      for (L = 40; L >= yy; L -= 10) ln(n.x - 12, n.x + 12, L); for (L = 160; L <= yy; L += 10) ln(n.x - 12, n.x + 12, L); if (n.d === 28) ln(n.x - 12, n.x + 12, 100);
      V.el('ellipse', { cx: n.x, cy: yy, rx: 6.6, ry: 4.8, fill: c, transform: 'rotate(-18 ' + n.x + ' ' + yy + ')' }, svg);
      if (n.sharp) V.text(svg, n.x - 22, yy + 5, '♯', { class: 'k-t-strong' });
      if (n.label) V.text(svg, n.x, 196, n.label, { 'text-anchor': 'middle', class: 'k-t-strong' });
    });
  };
  /* Gõ phím máy tính khi bàn phím đang hiện trên màn hình: A = C4, W = C♯4, S = D4… */
  var MAP = { a: 60, w: 61, s: 62, e: 63, d: 64, f: 65, t: 66, g: 67, y: 68, h: 69, u: 70, j: 71, k: 72, o: 73, l: 74, p: 75 };
  J.typing = function (el, keys) {
    var seen = false; new IntersectionObserver(function (e) { seen = e[0].isIntersecting; }).observe(el);
    document.addEventListener('keydown', function (e) {
      var t = document.activeElement; if (!seen || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName) && t.type !== 'range') || document.querySelector('dialog[open]')) return;
      var m = MAP[e.key.toLowerCase()]; if (m != null) { e.preventDefault(); e.stopPropagation(); keys.press(m); }
    }, true);
  };
  J.stepMidi = function (d) { return 12 * (Math.floor(d / 7) + 1) + NAT[d % 7]; };
  J.stepName = function (d) { return LET[d % 7] + Math.floor(d / 7); };
  J.err = function (stage, e) { stage.textContent = 'Could not load the data for this figure. Reload the page to try again.'; console.error(e); };
})();
