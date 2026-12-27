/* pages/js/tennis-tracking-screens.js — hai bản bấm thử: viz-watch-app (Ready → Recording → Sync), viz-phone-app (danh sách, một cú, tổng kết, trả lời).
   Chữ trong màn hình giống app thật (tennis-tracking/app). Cú, kết quả là ví dụ; chỗ đứng lấy từ TENNIS_MEASURED.court. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, T = window.TENNIS, M = window.TENNIS_MEASURED;
  function btn(label, fn, o) { o = o || {}; var b = h('button', Object.assign({ type: 'button', class: 'k-btn k-btn--sm' + (o.cls ? ' ' + o.cls : ''), style: o.style || '' }, o.attrs || {}), label); b.addEventListener('click', fn); return b; }
  function muted(s) { return h('span', { class: 'k-muted', style: 'font-size: var(--fs-sm)' }, s); }
  function row(a, b) { return h('div', { style: 'display: flex; justify-content: space-between; align-items: baseline; gap: var(--s2)' }, [a, b]); }
  function device(w, min) { return h('div', { class: 'k-viz__card', style: 'box-sizing: border-box; width: 100%; max-width: ' + w + 'px; min-height: ' + min + 'px; margin: 0 auto; padding: var(--s4); display: flex; flex-direction: column; gap: var(--s3)' }); }

  /* ---------- Watch ---------- */
  (function (fig) {
    if (!fig) return;
    var stage = fig.querySelector('[data-stage]'), dev = device(230, 300), note = h('p', { class: 'k-muted', 'aria-live': 'polite', style: 'margin: var(--s3) 0 0; text-align: center' });
    stage.appendChild(dev); stage.appendChild(note);
    var st = { screen: 'ready', t: 0, marks: 0, sent: 0 }, clock, chunks = 1;
    var loop = V.loop(function (dt) {
      if (st.screen === 'recording') { st.t += dt * 60; clock.textContent = time(); fig.querySelector('[data-n]').textContent = Math.round(st.t * 100).toLocaleString('en-US'); }
      else if (st.screen === 'sync') { st.sent = Math.min(chunks, st.sent + dt * Math.max(1, chunks / 3)); sync(); if (st.sent >= chunks) return false; }
      else return false;
    }, dev);
    function time() { var s = Math.floor(st.t); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
    function big(s) { return h('div', { style: 'font: 650 var(--fs-h2)/1.1 var(--mono); text-align: center' }, s); }
    var bar, done, say;
    function sync() { var ok = st.sent >= chunks; bar.style.width = st.sent / chunks * 100 + '%'; say.textContent = ok ? 'iPhone đã nhận đủ' : 'Đang gửi ' + Math.floor(st.sent) + ' / ' + chunks + ' đoạn'; done.disabled = !ok; if (ok) text('acked'); }
    function text(k) { if (note.getAttribute('data-now') === k) return; note.setAttribute('data-now', k); note.replaceChildren(V.ui.text(fig, k)); }
    function show(s) {
      st.screen = s; dev.textContent = ''; text(s);
      if (s === 'ready') {
        dev.append(h('b', null, 'Sẵn sàng'), row(muted('Người đeo'), h('b', null, 'Player 1')), row(muted('Tay cầm vợt'), h('b', null, 'Phải')), row(muted('Pin'), h('b', null, '86%')), row(muted('Còn trống'), h('b', null, '5.2 GB')),
          btn('Start', function () { st.t = 0; st.marks = 0; show('recording'); loop.start(); }, { cls: 'k-btn--primary', style: 'margin-top: auto; justify-content: center' }));
      } else if (s === 'recording') {
        clock = big(time()); var mk = h('b', null, String(st.marks));
        dev.append(row(h('b', null, 'Đang ghi'), muted('100 mẫu/giây')), clock, row(muted('Số mẫu'), h('b', { 'data-n': '' }, '0')), row(muted('Khoảng trống'), h('b', null, '0')), row(muted('Đã đánh dấu'), mk),
          h('div', { style: 'display: grid; grid-template-columns: 1fr 1fr; gap: var(--s2); margin-top: auto' }, [btn('Mark', function () { st.marks++; mk.textContent = String(st.marks); }, { style: 'justify-content: center' }), btn('Stop', function () { chunks = Math.max(1, Math.ceil(st.t / 60)); st.sent = 0; show('sync'); loop.start(); }, { cls: 'k-btn--primary', style: 'justify-content: center' })]));
      } else {
        bar = h('div', { style: 'height: 100%; width: 0; border-radius: inherit; background: var(--c1)' }); say = muted('');
        done = btn('Xoá khỏi Watch', function () { show('ready'); }, { style: 'margin-top: auto; justify-content: center' });
        dev.append(h('b', null, 'Gửi sang iPhone'), row(muted('Dài'), h('b', null, time())), row(muted('Số mẫu'), h('b', null, Math.round(st.t * 100).toLocaleString('en-US'))), h('div', { style: 'height: 8px; border-radius: 4px; background: var(--viz-1)' }, [bar]), say, done);
        sync();
      }
    }
    show('ready');
    V.hold(note, ['ready', 'recording', 'sync', 'acked'].map(function (k) { return V.ui.text(fig, k).textContent; }));
  })(document.getElementById('viz-watch-app'));

  /* ---------- iPhone ---------- */
  (function (fig) {
    if (!fig) return;
    var KIND = { forehand: 'Thuận tay', backhand: 'Trái tay', overhead: 'Giao bóng', unknown: 'Chưa rõ' }, CURVE = { forehand: 'Forehand', backhand: 'Backhand', overhead: 'Serve', unknown: 'Backhand volley' };
    var OUT = [['in', 'Vào'], ['net', 'Lưới'], ['out', 'Ngoài'], ['unsure', 'Không rõ']];
    var r = T.rng(8), P = M.court.rows.filter(function (q) { return q.length > 1; }), S = [], sec = 40;
    for (var i = 0; i < 24; i++) {
      var q = P[Math.floor((i + 0.3 + r() * 0.4) * P.length / 24)], u = r(), kind = u < 0.5 ? 'forehand' : u < 0.78 ? 'backhand' : u < 0.93 ? 'overhead' : 'unknown', run = kind === 'overhead' ? r() * 0.6 : r() * 3.4;
      sec += 6 + Math.round(r() * 14);
      S.push({ id: i, t: sec, kind: kind, conf: kind === 'unknown' ? 0.48 : 0.8 + r() * 0.19, x: q[1], y: q[2], run: run, dps: Math.round((kind === 'overhead' ? 1500 : 1150) + r() * 600), out: i < 14 && i % 7 !== 5 ? (r() < (run >= 2 ? 0.45 : 0.2) ? (r() < 0.5 ? 'net' : 'out') : 'in') : null });
    }
    var st = { tab: 'list', kind: 'all', id: 0 }, stage = fig.querySelector('[data-stage]'), dev = device(360, 540), note = h('p', { class: 'k-muted', style: 'margin: var(--s3) 0 0; text-align: center' });
    stage.appendChild(dev); stage.appendChild(note);
    var play = null, loop = V.loop(function (dt) { return play ? play(dt) : false; }, dev);
    function mmss(s) { return Math.floor(s / 60) + ':' + ('0' + Math.floor(s % 60)).slice(-2); }
    function pool() { return S.filter(function (s) { return st.kind === 'all' || s.kind === st.kind; }); }
    function outName(o) { return o ? OUT.filter(function (x) { return x[0] === o; })[0][1] : '—'; }
    function go(tab, o) { Object.assign(st, { tab: tab }, o); show(); }
    function court(svg, w, h, list, on) {
      var s = Math.min(w / 14, h / 17), ox = (w - T.W * s) / 2, X = function (y) { return ox + y * s; }, Y = function (x) { return 6 + (x - T.L / 2) * s; };
      T.LINES.forEach(function (l) { if (l[1][0] < T.L / 2) return; V.el('line', { x1: X(l[0][1]), y1: Y(Math.max(l[0][0], T.L / 2)), x2: X(l[1][1]), y2: Y(l[1][0]), stroke: 'var(--ink-4)' }, svg); });
      V.el('line', { x1: X(-0.6), x2: X(T.W + 0.6), y1: 6, y2: 6, stroke: 'var(--ink-2)', 'stroke-width': 2 }, svg);
      list.forEach(function (p) { var miss = p.out === 'net' || p.out === 'out'; V.marker(svg, miss ? 'dot' : 'ring', X(p.y), Y(p.x), { r: p === on ? 6 : 4.5, color: miss || p === on ? 'c2' : 'viz-4', halo: p === on }); });
    }
    var SCREEN = {
      list: function () {
        dev.append(h('div', { class: 'k-btns', role: 'group', 'aria-label': 'Lọc theo loại cú' }, [['all', 'Tất cả'], ['forehand', KIND.forehand], ['backhand', KIND.backhand], ['overhead', 'Giao'], ['unknown', '?']].map(function (k) { return btn(k[1], function () { go('list', { kind: k[0] }); }, { attrs: { 'aria-pressed': String(st.kind === k[0]) } }); })));
        dev.append(h('div', { style: 'display: grid; gap: var(--s1); max-height: 340px; overflow-y: auto', tabindex: '0', role: 'group', 'aria-label': 'Danh sách cú' }, pool().map(function (s) {
          return btn([h('span', { style: 'flex: 1; text-align: left' }, KIND[s.kind]), muted(mmss(s.t)), h('b', { style: 'min-width: 62px; text-align: right' }, outName(s.out))], function () { go('stroke', { id: s.id }); }, { style: 'width: 100%; gap: var(--s3)' });
        })));
      },
      stroke: function () {
        var s = S[st.id], list = pool(), at = list.indexOf(s), t = -0.7, top = h('div'), bot = h('div'), c = M.strokes.cls[CURVE[s.kind]].med, pk = Math.max.apply(null, c), playing = !V.reduced;
        dev.append(row(h('b', null, KIND[s.kind] + ' · ' + mmss(s.t)), muted((at + 1) + ' / ' + list.length)), top, bot, row(muted('Vung ' + s.dps.toLocaleString('en-US') + ' °/s'), muted('Chạy ' + s.run.toFixed(1) + ' m/s')));
        var a = V.svg(top, { w: 320, h: 178, label: 'Player position on court for this stroke' }); court(a, 320, 172, [s], s);
        var b = V.svg(bot, { w: 320, h: 92, label: 'Wrist rotation during this stroke' }), x = V.linear([-0.733, 0.733], [8, 312]), y = V.linear([0, 2000], [84, 8]);
        V.line(b, c.map(function (v, i) { return [M.strokes.t[i], v / pk * s.dps]; }), { x: x, y: y, color: 'c1', width: 2, area: true, y0: 0 });
        var head = V.el('line', { x1: 0, x2: 0, y1: 4, y2: 88, stroke: 'var(--c2)', 'stroke-width': 2 }, b);
        function put() { head.setAttribute('x1', x(t)); head.setAttribute('x2', x(t)); }
        put(); play = function (dt) { if (st.tab !== 'stroke') return false; t += dt * 0.6; if (t > 0.73) t = -0.73; put(); }; if (playing) loop.start();
        dev.append(h('div', { style: 'display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--s1); margin-top: auto', role: 'group', 'aria-label': 'Kết quả cú' }, OUT.map(function (o) {
          return btn(o[1], function () { s.out = o[0]; if (at + 1 < list.length) go('stroke', { id: list[at + 1].id }); else go('answer'); }, { attrs: { 'aria-pressed': String(s.out === o[0]) }, style: 'justify-content: center; padding-inline: var(--s1)' });
        })));
        dev.append(h('div', { class: 'k-btns', role: 'group', 'aria-label': 'Sửa loại cú' }, ['forehand', 'backhand', 'overhead'].map(function (k) { return btn(KIND[k], function () { s.kind = k; st.kind = 'all'; show(); }, { attrs: { 'aria-pressed': String(s.kind === k) } }); })));
      },
      summary: function () {
        dev.append(row(h('b', null, 'Tổng kết buổi'), muted(S.length + ' cú')));
        Object.keys(KIND).forEach(function (k) { var n = S.filter(function (s) { return s.kind === k; }).length; dev.append(btn([h('span', { style: 'flex: 1; text-align: left' }, KIND[k]), h('b', null, String(n))], function () { go('list', { kind: k }); }, { style: 'width: 100%' })); });
        var m = h('div'); dev.append(m); court(V.svg(m, { w: 320, h: 206, label: 'Where the player stood for every stroke' }), 320, 200, S);
        dev.append(muted('Chấm đặc: cú hỏng'));
      },
      answer: function () {
        var F = S.filter(function (s) { return s.kind === 'forehand' && s.out && s.out !== 'unsure' && (s.run < 1 || s.run >= 2); }), g = [F.filter(function (s) { return s.run >= 2; }), F.filter(function (s) { return s.run < 1; })];
        dev.append(h('b', null, 'Tôi hỏng thuận tay khi nào?'));
        [['Đang chạy', g[0]], ['Đã đứng lại', g[1]]].forEach(function (q) { dev.append(row(h('span', null, q[0]), h('b', null, q[1].filter(function (s) { return s.out !== 'in'; }).length + ' hỏng / ' + q[1].length + ' cú'))); });
        dev.append(h('div', { style: 'height: 8px; border-radius: 4px; background: var(--viz-1)' }, [h('div', { style: 'height: 100%; border-radius: inherit; background: var(--c1); width: ' + Math.max(2, F.length / 240 * 100) + '%' })]), muted('Đã có ' + F.length + ' / 240 cú cần thiết'),
          h('p', { style: 'margin: 0' }, [h('b', null, 'Chưa rõ. '), 'Cần thêm ' + (240 - F.length) + ' cú thuận tay có kết quả.']));
        var left = S.filter(function (s) { return !s.out; });
        if (left.length) dev.append(btn('Ghi kết quả ' + left.length + ' cú còn lại', function () { go('stroke', { kind: 'all', id: left[0].id }); }, { cls: 'k-btn--primary', style: 'justify-content: center; margin-top: auto' }));
      }
    };
    function show() {
      play = null; dev.textContent = ''; SCREEN[st.tab]();
      dev.append(h('div', { style: 'display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--s1); padding-top: var(--s2); border-top: 1px solid var(--line-2);' + (st.tab === 'stroke' || st.tab === 'answer' ? '' : ' margin-top: auto'), role: 'group', 'aria-label': 'Màn hình' }, [['list', 'Các cú'], ['summary', 'Tổng kết'], ['answer', 'Trả lời']].map(function (t) {
        return btn(t[1], function () { go(t[0], t[0] === 'list' ? { kind: 'all' } : {}); }, { cls: 'k-btn--ghost', attrs: { 'aria-pressed': String(st.tab === t[0] || t[0] === 'list' && st.tab === 'stroke') }, style: 'justify-content: center' });
      })));
      note.replaceChildren(V.ui.text(fig, st.tab));
    }
    show();
    V.hold(dev, function (snap) { var keep = Object.assign({}, st); ['list', 'stroke', 'summary', 'answer'].forEach(function (t) { st.tab = t; show(); snap(); }); Object.assign(st, keep); show(); });
    V.hold(note, ['list', 'stroke', 'summary', 'answer'].map(function (k) { return V.ui.text(fig, k).textContent; }));
  })(document.getElementById('viz-phone-app'));

  /* ---------- EDA: di chuyển trong 45 giây ---------- */
  (function (fig) {
    if (!fig) return;
    var stage = fig.querySelector('[data-stage]'), R = M.court.rows, sp = [];
    /* tốc độ chuẩn trong 0.6 giây (3 khoảng 0.2 giây), chỉ khi đủ vị trí ở hai đầu */
    for (var i = 3; i < R.length; i++) if (R[i].length > 1 && R[i - 3].length > 1) sp.push(Math.hypot(R[i][1] - R[i - 3][1], R[i][2] - R[i - 3][2]) / 0.6);
    window.TENNIS.moveSpeeds = sp;
    V.ui(fig, { ui: V.ui.readouts([['n', 'Measurements'], ['s', 'Standing, under 1 m/s'], ['b', 'Between'], ['r', 'Running, 2 m/s or more'], ['max', 'Fastest']]) });
    function k(n, v) { fig.querySelector('[data-k=' + n + ']').textContent = v; }
    function pc(f) { return Math.round(sp.filter(f).length / sp.length * 100) + '%'; }
    k('n', String(sp.length)); k('s', pc(function (v) { return v < 1; })); k('b', pc(function (v) { return v >= 1 && v < 2; })); k('r', pc(function (v) { return v >= 2; })); k('max', Math.max.apply(null, sp).toFixed(1) + ' m/s');
    var W = 0.25, bins = []; while (bins.length * W <= Math.max.apply(null, sp)) bins.push(0); sp.forEach(function (v) { bins[Math.floor(v / W)]++; });
    var a = h('div'), b = h('div'), panels = h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' }, [h('div', { class: 'k-viz__panel' }, [h('p', { class: 'k-label' }, 'Speed'), a]), h('div', { class: 'k-viz__panel' }, [h('p', { class: 'k-label' }, 'Position'), b])]);
    stage.appendChild(panels);
    function draw() {
      var w = Math.max(240, Math.round(a.clientWidth)), H = 250; V.clear(a); V.clear(b);
      var svg = V.svg(a, { w: w, h: H, label: V.ui.text(fig, 'speed').textContent }), f = V.frame(svg, { m: { t: 12, r: 10, b: 42, l: 34 } }), top = Math.ceil(Math.max.apply(null, bins) / 10) * 10;
      var x = V.linear([0, bins.length * W], [f.x0, f.x1]), y = V.linear([0, top], [f.y0, f.y1]);
      V.axes(svg, { x: x, y: y, frame: f, xTicks: [0, 1, 2, 3, 4].filter(function (v) { return v <= bins.length * W; }), xLabel: 'Running speed (m/s)' });
      for (var i = 0; i < bins.length; i++) if (bins[i]) V.el('rect', { x: x(i * W) + 1, y: y(bins[i]), width: x(W) - x(0) - 2, height: f.y0 - y(bins[i]), rx: 1.5, fill: i * W >= 2 ? 'var(--c2)' : i * W >= 1 ? 'var(--viz-2)' : 'var(--viz-4)' }, svg);
      var g = V.svg(b, { w: w, h: H, label: V.ui.text(fig, 'place').textContent }), s = Math.min(w / 15, (H - 8) / 18), ox = (w - T.W * s) / 2 + 0.6 * s, X = function (v) { return ox + v * s; }, Y = function (v) { return 8 + (v - T.L / 2) * s; }, cells = {}, m = 0;
      R.forEach(function (r) { if (r.length > 1) { var c = Math.floor(r[1]) + '|' + Math.floor(r[2]); cells[c] = (cells[c] || 0) + 1; m = Math.max(m, cells[c]); } });
      Object.keys(cells).forEach(function (c) { var p = c.split('|'); V.el('rect', { x: X(+p[1]) + 0.5, y: Y(+p[0]) + 0.5, width: s - 1, height: s - 1, fill: 'var(--c2)', 'fill-opacity': (0.15 + 0.85 * Math.sqrt(cells[c] / m)).toFixed(2) }, g); });
      T.LINES.forEach(function (l) { if (l[1][0] < T.L / 2) return; V.el('line', { x1: X(l[0][1]), y1: Y(Math.max(l[0][0], T.L / 2)), x2: X(l[1][1]), y2: Y(l[1][0]), stroke: 'var(--ink-3)' }, g); });
      V.el('line', { x1: X(-0.8), x2: X(T.W + 0.8), y1: 8, y2: 8, stroke: 'var(--ink-2)', 'stroke-width': 2.5 }, g);
      V.text(g, X(0) - 6, 20, 'Net', { class: 'k-t-muted', 'text-anchor': 'end' });
    }
    V.onResize(a, draw);
  })(document.getElementById('viz-movement'));
});
