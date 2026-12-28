/* pages/js/tennis-tracking-phone.js — viz-phone-app: bản bấm thử của app iPhone. Vẽ theo tennis-tracking/app/Phone/Features.
   Hai tab: Buổi chơi (danh sách, một buổi, một cú) và Trả lời. Chỗ đứng và đoạn chạy trong hình lấy từ TENNIS_MEASURED.court (một iPhone, video thật);
   hình dạng đường tốc độ từ TENNIS_MEASURED.strokes. Loại cú, kết quả, tốc độ chạy, số của các buổi trước là ví dụ. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, T = window.TENNIS, M = window.TENNIS_MEASURED, D = T.device, fig = document.getElementById('viz-phone-app');
  if (!fig) return;
  /* Chữ trên màn hình app: trường texts của khối viz; danh sách ngăn bằng “ | ”. */
  function say(key, n) { return V.ui.text(fig, key).textContent.replace('%n', n); }
  function list(key) { return say(key).split(' | '); }
  var KIND = {}; list('kinds').forEach(function (t, i) { KIND[D.KINDS[i]] = t; });
  var CURVE = { forehand: 'Forehand', backhand: 'Backhand', fvolley: 'Forehand volley', bvolley: 'Backhand volley', overhead: 'Serve', unknown: 'Backhand volley' };
  var OUT = [['in', 'Vào', 'check'], ['net', 'Lưới', 'net'], ['out', 'Ngoài', 'out'], ['unsure', 'Không rõ', 'ask']], NAME = {}, ZONES = list('zones'), DRILL = say('drill'), DAY = say('day');
  OUT.forEach(function (o) { NAME[o[0]] = o; });

  /* ---------- Buổi ví dụ: 24 cú ---------- */
  var r = T.rng(21), R = M.court.rows, CAM = T.CAMERA, S = [], sec = 14;
  function px(x, y) { return T.apply(CAM, [x, y]); }
  function depth(x, y) { return CAM[2][0] * x + CAM[2][1] * y + CAM[2][2]; }
  var seen = R.map(function (q, i) { return i; }).filter(function (i) { var q = R[i], p; if (q.length !== 5 || i < 4 || i > R.length - 5) return false; p = px(q[1], q[2]); return p[0] > 260 && p[0] < 1660; });
  for (var i = 0; i < 24; i++) {
    var at = seen[Math.floor((i + 0.2 + r() * 0.6) * seen.length / 24)], q = R[at], u = r(), deep = q[1] - T.L, kind = deep < -2.4 ? (u < 0.6 ? 'fvolley' : 'bvolley') : i % 9 === 7 ? 'overhead' : i === 13 ? 'unknown' : u < 0.62 ? 'forehand' : 'backhand', run = kind === 'overhead' ? r() * 0.6 : r() * 3.4;
    sec += 6 + Math.round(r() * 14);
    S.push({ id: i, row: at, t: sec, kind: kind, by: kind === 'unknown' ? 'App chưa chắc loại' : 'App đoán loại', x: q[1], y: q[2], deep: deep, run: run, flag: i === 15, dps: Math.round((kind === 'overhead' ? 1550 : /volley/.test(kind) ? 820 : 1180) + r() * 520),
      out: i < 15 && i % 7 !== 5 ? (r() < (run >= 2 ? 0.5 : 0.22) ? (r() < 0.5 ? 'net' : 'out') : 'in') : null });
  }
  var MINUTES = Math.ceil(sec / 60);
  /* Tám buổi trước, chỉ hiện khi chọn Nine sessions: [ngày, số cú từng loại theo D.KINDS]. 480 cú dùng được là ví dụ. */
  var PAST = list('past').map(function (d) { return [d, [130 + r() * 40, 50 + r() * 30, 8 + r() * 12, 5 + r() * 10, 14 + r() * 16, 4 + r() * 6].map(Math.round)]; });
  var LONG = { run: 142, runMiss: 0.38, still: 338, stillMiss: 0.18 };
  function sum(a) { return a.reduce(function (s, v) { return s + v; }, 0); }

  var st = { screen: 'home', kind: 'all', id: 0, many: false, walk: null }, play = null, toggle = null;
  V.ui(fig, { head: V.ui.btns([{ label: 'First session', act: 'one', pressed: true }, { label: 'Nine sessions', act: 'many', pressed: false }]) });
  var stage = fig.querySelector('[data-stage]'), dev = h('div', { class: 'tt-p', role: 'group', 'aria-label': 'iPhone' }), note = h('p', { class: 'tt-note', 'aria-live': 'polite' });
  stage.append(h('div', { class: 'tt tt-phone', 'data-k-device': '' }, dev), note);
  var loop = V.loop(function (dt) { return play ? play(dt) : false; }, dev);

  /* ---------- Mảnh dùng lại ---------- */
  function btn(cls, label, fn, key, more) { return h('button', Object.assign({ type: 'button', class: cls, 'data-key': key, onclick: fn }, more), label); }
  function go(screen, o) { Object.assign(st, { screen: screen }, o); show(); }
  function mmss(s) { return Math.floor(s / 60) + ':' + ('0' + Math.floor(s % 60)).slice(-2); }
  function card(kids, cls) { return h('div', { class: 'tt-card' + (cls ? ' ' + cls : '') }, kids); }
  function head(a, b) { return h('div', { class: 'tt-card__head' }, [a, b && h('span', { class: 'tt-faint tt-num' }, b)]); }
  function count(f) { return S.filter(f).length; }
  function kinds() { return D.KINDS.map(function (k) { return count(function (s) { return s.kind === k; }); }); }
  function open() { return S.filter(function (s) { return s.kind === 'forehand' && !s.out; }); }
  function body(label, kids) { return h('div', { class: 'tt-p__body', tabindex: '0', role: 'region', 'aria-label': label, 'data-home': '' }, kids); }
  function swatch(o) { return h('span', { class: 'tt-sw', style: '--c: var(--tt-' + o[0] + '); --on: var(--tt-' + o[0] + '-on)' }, D.icon(o[2], 12, 3)); }
  function prompt() { var n = open().length; return n ? btn('tt-btn tt-btn--soft', [h('span', null, 'Còn ' + n + ' cú thuận tay chưa ghi'), 'Ghi', D.icon('next', 15, 2.8)], record, 'record') : null; }
  function record() { var list = open(); go('stroke', { walk: list.map(function (s) { return s.id; }), id: list[0].id, from: st.screen }); }
  function outcomes(list) { return OUT.map(function (o) { return [list.filter(function (s) { return s.out === o[0]; }).length, o[0]]; }); }
  function status(line) { return h('div', { class: 'tt-p__status' }, [h('span', { class: 'tt-num' }, '9:41'), h('i', { 'aria-hidden': 'true' })]); }
  function nav(title, back, label) { return h('div', { class: 'tt-p__nav' }, [btn('', D.icon('back', 22, 2.6), back, 'back', { 'aria-label': label }), h('span', { class: 'tt-num' }, title)]); }
  function tabs() {
    return h('div', { class: 'tt-p__tabs', role: 'group', 'aria-label': 'Tab' }, [['home', 'Buổi chơi', 'racket'], ['answer', 'Trả lời', 'bubble']].map(function (t) {
      return btn('', [D.icon(t[2], 23, 2), t[1]], function () { go(t[0]); }, 'tab-' + t[0], { 'aria-pressed': String((st.screen === 'answer') === (t[0] === 'answer')) });
    }));
  }

  /* ---------- Hình của một cú: sân nhìn qua đúng góc máy của bản thử, người chạy đúng đoạn đã đo ---------- */
  function up(x, y, z) { var p = px(x, y); return [p[0], p[1] - 1800 * z / depth(x, y)]; }
  function poly(svg, pts, o) { return V.el('polygon', Object.assign({ points: pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') }, o), svg); }
  function film(box, s) {
    var svg = V.svg(box, { w: 1920, h: 1080, label: 'Player on court, seen from the phone' }), L = T.L, W = T.W, N = L / 2, c, x;
    c = px(s.x, s.y); x = Math.max(0, Math.min(640, c[0] - 520)); svg.setAttribute('viewBox', x + ' ' + Math.max(-40, Math.min(360, c[1] - 560)) + ' 1280 720');      // cắt quanh người cho dễ xem
    V.el('rect', { y: -60, width: 1920, height: 1140, fill: 'var(--tt-ground)' }, svg);
    var f1 = px(-6.4, 0), f2 = px(-6.4, W), slope = (f2[1] - f1[1]) / (f2[0] - f1[0]);      // chân rào sau nửa sân xa
    poly(svg, [[0, f1[1] - f1[0] * slope], [1920, f1[1] + (1920 - f1[0]) * slope], [1920, -60], [0, -60]], { fill: 'var(--tt-fence)' });
    poly(svg, [px(0, 0), px(0, W), px(L, W), px(L, 0)], { fill: 'var(--tt-court-in)' });
    T.LINES.forEach(function (l) {
      var a = l[0], b = l[1], far = px(a[0], a[1]), near = px(b[0], b[1]), wa = 1800 * 0.05 / depth(a[0], a[1]) + 2, wb = 1800 * 0.05 / depth(b[0], b[1]) + 2, d = Math.hypot(near[0] - far[0], near[1] - far[1]), nx = -(near[1] - far[1]) / d / 2, ny = (near[0] - far[0]) / d / 2;
      poly(svg, [[far[0] + nx * wa, far[1] + ny * wa], [near[0] + nx * wb, near[1] + ny * wb], [near[0] - nx * wb, near[1] - ny * wb], [far[0] - nx * wa, far[1] - ny * wa]], { fill: 'var(--tt-white)', 'fill-opacity': 0.92 });
    });
    poly(svg, [px(N, -0.9), px(N, W + 0.9), up(N, W + 0.9, 1), up(N, -0.9, 1)], { fill: 'var(--tt-black)', 'fill-opacity': 0.42 });
    poly(svg, [up(N, -0.9, 0.94), up(N, W + 0.9, 0.94), up(N, W + 0.9, 1.05), up(N, -0.9, 1.05)], { fill: 'var(--tt-white)' });
    var g = V.el('g', null, svg);
    return function (t) {
      var k = s.row + t / 0.2, a = R[Math.floor(k)], b = R[Math.ceil(k)], f = k - Math.floor(k), p = a.length > 2 && b.length > 2 ? [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f] : [s.x, s.y];
      V.clear(g); c = px(p[0], p[1]); x = 1800 * 1.78 / depth(p[0], p[1]); figure(g, c[0], c[1], x, swing(s, t), k * 0.2, s.kind);
    };
  }
  /* Vung tới đâu (0…1): diện tích dưới đường tốc độ xoay tới lúc t. */
  function swing(s, t) { var v = M.strokes.cls[CURVE[s.kind]].med, i, a = 0, all = 0; for (i = 12; i < 36; i++) { all += v[i]; if (M.strokes.t[i] <= t) a += v[i]; } return V.ease.inOut(a / all); }
  function figure(g, x, y, H, w, t, kind) {
    var limb = 'var(--tt-white)', stride = Math.sin(t * 9) * 0.09, hip = [x, y - H * 0.5], neck = [x - H * 0.03, y - H * 0.82], side = kind === 'backhand' || kind === 'bvolley' ? -1 : 1, high = kind === 'overhead';
    var a = high ? 2.7 - w * 3.1 : side > 0 ? 0.35 + w * 2.5 : 2.8 - w * 2.5, lift = high ? 1 : 0.55, sh = [neck[0] + side * H * 0.05, neck[1] + H * 0.05], hand = [sh[0] + Math.cos(a) * H * 0.3, sh[1] + H * 0.14 - Math.sin(a) * H * 0.3 * lift], tip = [hand[0] + Math.cos(a) * H * 0.2, hand[1] - Math.sin(a) * H * 0.2 * lift - H * 0.05];
    function line(pts, width, color) { V.el('polyline', { points: pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '), fill: 'none', stroke: color || limb, 'stroke-width': H * width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g); }
    V.el('ellipse', { cx: x + H * 0.12, cy: y + H * 0.005, rx: H * 0.34, ry: H * 0.045, fill: 'var(--tt-black)', 'fill-opacity': 0.32 }, g);
    line([hip, [x - H * (0.1 + stride), y - H * 0.26], [x - H * (0.15 + stride * 1.5), y - H * 0.02]], 0.075); line([hip, [x + H * (0.11 + stride), y - H * 0.26], [x + H * (0.14 + stride * 1.5), y - H * 0.02]], 0.075);
    line([hip, [x - H * (0.055 + stride / 2), y - H * 0.38]], 0.13, 'var(--tt-case)'); line([hip, [x + H * (0.06 + stride / 2), y - H * 0.38]], 0.13, 'var(--tt-case)');
    line([neck, [neck[0] - side * H * 0.14, neck[1] + H * 0.17], [neck[0] - side * H * 0.06, neck[1] + H * 0.27]], 0.055);
    line([[neck[0], neck[1] + H * 0.06], [hip[0], hip[1] - H * 0.02]], 0.19, 'var(--tt-ball)');
    line([sh, [(sh[0] + hand[0]) / 2, (sh[1] + hand[1]) / 2 + H * 0.05], hand], 0.055);
    line([hand, tip], 0.02);
    V.el('ellipse', { cx: tip[0] + Math.cos(a) * H * 0.08, cy: tip[1] - Math.sin(a) * H * 0.08 * lift - H * 0.01, rx: H * 0.1, ry: H * 0.072, fill: 'var(--tt-white)', 'fill-opacity': 0.2, stroke: limb, 'stroke-width': H * 0.018, transform: 'rotate(' + (-Math.atan2(Math.sin(a) * lift, Math.cos(a)) * 57.3).toFixed(1) + ' ' + (tip[0] + Math.cos(a) * H * 0.08).toFixed(1) + ' ' + (tip[1] - Math.sin(a) * H * 0.08 * lift - H * 0.01).toFixed(1) + ')' }, g);
    V.el('circle', { cx: neck[0], cy: neck[1] - H * 0.09, r: H * 0.07, fill: limb }, g);
  }
  function curve(box, s) {
    var w = Math.max(240, dev.clientWidth), v = M.strokes.cls[CURVE[s.kind]].med, tt = M.strokes.t, pk = Math.max.apply(null, v), at = v.indexOf(pk), x = V.linear([tt[0], tt[tt.length - 1]], [0, w]), y = V.linear([0, 1], [78, 22]);
    var svg = V.svg(box, { w: w, h: 78, label: 'Wrist rotation during this stroke, peak ' + s.dps.toLocaleString('en-US') + ' degrees per second' }), pts = v.map(function (q, i) { return [tt[i], q / pk]; });
    svg.setAttribute('preserveAspectRatio', 'none');
    V.el('path', { d: V.path(pts, x, y) + 'L' + w + ',78L0,78Z', fill: 'var(--tt-accent)', 'fill-opacity': 0.18 }, svg);
    V.el('path', { d: V.path(pts, x, y), fill: 'none', stroke: 'var(--tt-accent)', 'stroke-width': 2.2, 'stroke-linejoin': 'round' }, svg);
    var m = D.mark(s.kind, 13); m.setAttribute('x', x(tt[at]) - 6.5); m.setAttribute('y', 5); svg.appendChild(m);
    V.text(svg, x(tt[at]) + 12, 16, s.dps.toLocaleString('en-US') + ' °/s', { style: '--c: var(--tt-ink)', 'font-size': 12.5, 'font-weight': 650 });
    var pin = V.el('g', null, svg); V.el('line', { y1: 2, y2: 78, stroke: 'var(--tt-ink)', 'stroke-width': 2 }, pin); V.el('circle', { cy: 72, r: 6, fill: 'var(--tt-ink)' }, pin);
    return function (t) { pin.setAttribute('transform', 'translate(' + x(t).toFixed(1) + ' 0)'); };
  }

  /* ---------- Màn hình ---------- */
  function court(w, size, o) { return D.court(S, Object.assign({ w: w, size: size, label: 'Where the player stood for each of the 24 strokes' }, o)); }
  function split(n, thin) { return D.split(n.map(function (v, i) { return [v, D.KINDS[i]]; }), thin); }
  function goal(title, done, all) { return h('div', { class: 'tt-goal tt-num' }, [h('span', null, title), h('span', null, done + '/' + all), h('i', { style: '--c: var(--tt-accent); --w: ' + Math.min(100, done / all * 100) + '%' })]); }
  function rate(title, n, p) { return h('div', { class: 'tt-rate tt-num' }, [h('span', null, [title, h('span', { class: 'tt-faint' }, '  ' + n + ' cú')]), h('strong', null, Math.round(p * 100) + '%'), h('i', { style: '--c: var(--tt-net); --w: ' + p * 100 + '%' })]); }
  function ask(question, answer, icon) { return h('div', null, [h('p', { class: 'tt-faint' }, question), h('h4', null, [icon && D.icon(icon, 20, 2.4), answer])]); }
  /* Cú app dùng được cho câu “hỏng khi nào”: thuận tay, rõ kết quả, rõ là chạy hay đứng. Buổi chưa ghi đủ 80% thì chưa tính (missMinRecorded). */
  function usable() {
    var all = S.filter(function (s) { return s.kind === 'forehand' && (s.run < 1 || s.run >= 2); }), done = all.filter(function (s) { return s.out; }), ok = done.length >= 0.8 * all.length;
    var clear = ok ? done.filter(function (s) { return s.out !== 'unsure'; }) : [];
    return { run: clear.filter(function (s) { return s.run >= 2; }).length, still: clear.filter(function (s) { return s.run < 1; }).length, n: clear.length, sessions: clear.length ? 1 : 0 };
  }
  var SCREEN = {
    home: function () {
      dev.append(status(), body('Buổi chơi', [h('p', { class: 'tt-p__h1' }, 'Buổi chơi'),
        card([btn('tt-latest', [h('span', { class: 'tt-latest__words' }, [h('span', { class: 'tt-faint' }, 'Buổi gần nhất'), h('b', null, DAY), h('span', { class: 'tt-small' }, DRILL + ' · ' + MINUTES + ' phút'), h('span', { class: 'tt-big tt-num' }, [String(S.length), h('small', null, 'cú')])]), court(122, 7)], function () { go('summary'); }, 'latest', { 'aria-label': 'Mở buổi gần nhất, ' + DAY }), split(kinds()), prompt()])
      ].concat(st.many ? [h('p', { class: 'tt-p__h2' }, 'Trước đó')].concat(PAST.map(function (p) { return card([head(p[0], sum(p[1]) + ' cú'), h('span', { class: 'tt-small' }, DRILL), split(p[1], true)], 'tt-card--tight'); })) : [])),
      h('div', { class: 'tt-p__foot' }, btn('tt-btn', [D.icon('video', 20, 2), 'Quay buổi mới'], function () { hint('film'); }, 'film')), tabs());
    },
    parts: function (on) {
      dev.append(status(), nav(DAY, function () { go('home'); }, 'Về Buổi chơi'), h('div', { class: 'tt-seg', role: 'group', 'aria-label': 'Phần của buổi' }, [['summary', 'Tổng kết'], ['strokes', 'Các cú']].map(function (t) { return btn('', t[1], function () { go(t[0], { kind: 'all' }); }, 'seg-' + t[0], { 'aria-pressed': String(t[0] === on) }); })));
    },
    summary: function () {
      var n = kinds(), done = count(function (s) { return s.out; });
      SCREEN.parts('summary');
      dev.append(body('Tổng kết', [prompt(),
        card([h('div', { class: 'tt-card__head' }, [h('span', { class: 'tt-big tt-num' }, [String(S.length), h('small', null, 'cú')]), h('span', { class: 'tt-faint', style: 'text-align: right' }, [DRILL, h('br'), MINUTES + ' phút'])]), split(n),
          h('div', { class: 'tt-grid' }, D.KINDS.filter(function (k, i) { return n[i]; }).map(function (k) { return btn('', [D.mark(k, 14), KIND[k], h('b', { class: 'tt-num' }, String(n[D.KINDS.indexOf(k)]))], function () { go('strokes', { kind: k }); }, 'kind-' + k); }))]),
        card([head('Chỗ đứng'), court(300, 13, { words: 'Lưới', onPick: function (s) { go('stroke', { id: s.id, walk: null, kind: 'all', from: 'summary' }); } }), h('p', { class: 'tt-small' }, S.length + ' cú · mỗi hình một cú')]),
        card([head('Kết quả', done + '/' + S.length + ' đã ghi'), D.split(outcomes(S).concat([[S.length - done, 'sunken']])), h('div', { class: 'tt-grid' }, OUT.map(function (o, i) { return h('div', null, [swatch(o), o[1], h('b', { class: 'tt-num' }, String(outcomes(S)[i][0]))]); }))])
      ]), tabs());
    },
    strokes: function () {
      var n = kinds(), list = pool();
      SCREEN.parts('strokes');
      dev.append(body('Các cú', [
        h('div', { class: 'tt-chips', role: 'group', 'aria-label': 'Lọc theo loại cú' }, [['all', 'Tất cả', S.length]].concat(D.KINDS.map(function (k, i) { return [k, KIND[k], n[i]]; })).filter(function (c) { return c[2]; }).map(function (c) {
          var on = st.kind === c[0]; return btn('', [c[0] !== 'all' && D.mark(c[0], 13), (on || c[0] === 'all') && c[1], h('span', { class: 'tt-num' }, String(c[2]))], function () { go('strokes', { kind: on ? 'all' : c[0] }); }, 'chip-' + c[0], { 'aria-pressed': String(on), 'aria-label': c[1] + ', ' + c[2] + ' cú' });
        })),
        h('div', { class: 'tt-rows' }, list.map(function (s) {
          var o = NAME[s.out];
          return btn('', [D.mark(s.kind, 14), h('span', null, [h('b', null, KIND[s.kind]), h('span', { class: 'tt-faint tt-num' }, mmss(s.t) + ' · ' + zone(s))]), o ? h('span', { class: 'tt-tag', style: '--c: var(--tt-' + o[0] + '-ink)' }, [o[1], D.icon(o[2], 14, 2.8)]) : h('span')], function () { go('stroke', { id: s.id, walk: null, from: 'strokes' }); }, 'row-' + s.id);
        }))]), tabs());
    },
    stroke: function () {
      var s = S[st.id], facts = list('facts'), ids = st.walk || pool().map(function (x) { return x.id; }), at = ids.indexOf(s.id), t = -0.72, box = h('div', { class: 'tt-p__film' }), strip = h('div', { class: 'tt-p__curve' }), on = !V.reduced;
      dev.append(status(), nav('Cú ' + (at + 1) + ' / ' + ids.length, function () { go(st.from || 'strokes'); }, 'Quay lại'), box, strip);
      var pose = film(box, s), pin = curve(strip, s), tool = h('input', { type: 'range', min: -0.72, max: 0.72, step: 0.02, value: t, 'aria-label': 'Tua video', 'data-key': 'scrub' }), b = btn('', '', function () { on = !on; face(); if (on) loop.start(); }, 'play');
      function face() { b.replaceChildren(D.icon(on ? 'pause' : 'play', 20, 2.6)); b.setAttribute('aria-label', on ? 'Dừng' : 'Phát'); }
      function put() { pose(t); pin(t); tool.value = t; }
      tool.addEventListener('input', function () { t = +tool.value; on = false; face(); put(); });
      box.append(b); strip.append(tool); face(); put();
      toggle = function (v) { t = v; on = false; face(); put(); };
      play = function (dt) { if (!on) return false; t += dt * 0.55; if (t > 0.72) t = -0.72; put(); };
      if (on) loop.start();
      var pick = h('select', { 'aria-label': 'Sửa loại cú', 'data-k-dropdown': 'off', 'data-key': 'kind' }, [h('option', { value: '' }, s.kind === 'unknown' ? 'Chọn loại' : 'Sửa loại')].concat(D.KINDS.slice(0, 5).map(function (k) { return h('option', { value: k }, KIND[k]); })));
      pick.addEventListener('change', function () { if (!pick.value) return; s.kind = pick.value; s.by = 'Bạn đã chọn loại'; st.kind = 'all'; show(); });
      dev.append(body('Cú ' + (at + 1), [
        h('div', { class: 'tt-head' }, [D.mark(s.kind, 20), h('span', null, [h('b', null, KIND[s.kind]), h('span', { class: 'tt-faint' }, s.by)]), pick]),
        h('div', { class: 'tt-card tt-facts tt-num' }, [[mmss(s.t), facts[0]], [Math.abs(s.deep).toFixed(1) + ' m', facts[s.deep > 0 ? 1 : 2]], s.out ? [s.run.toFixed(1) + ' m/s', facts[3]] : ['?', facts[4]]].map(function (f) { return h('div', null, [h('b', null, f[0]), h('span', null, f[1])]); })),
        h('div', { class: 'tt-outs', role: 'group', 'aria-label': 'Kết quả cú' }, OUT.map(function (o) {
          return btn('', [D.icon(o[2], 21, 2.6), o[1]], function (e) {
            s.out = o[0]; Kit.$$('.tt-outs button', dev).forEach(function (x) { x.setAttribute('aria-pressed', String(x === e.currentTarget)); });
            var id = s.id; setTimeout(function () { if (st.screen !== 'stroke' || st.id !== id) return; if (at + 1 < ids.length) go('stroke', { id: ids[at + 1] }); else go('answer'); }, V.reduced ? 0 : 260);
          }, 'out-' + o[0], { 'aria-pressed': String(s.out === o[0]), style: '--c: var(--tt-' + o[0] + '); --ink: var(--tt-' + o[0] + '-ink); --on: var(--tt-' + o[0] + '-on)' });
        })),
        h('p', { class: 'tt-small' }, say('rule'))]),
      h('div', { class: 'tt-p__pager' }, [btn('', [D.icon('back', 17, 2.6), 'Cú trước'], function () { go('stroke', { id: ids[at - 1] }); }, 'prev', { disabled: at < 1 }), btn('', ['Cú sau', D.icon('next', 17, 2.6)], function () { go('stroke', { id: ids[at + 1] }); }, 'next', { disabled: at + 1 >= ids.length })]));
    },
    answer: function () {
      var u = usable(), g = list('goals'), left = open().length, F = S.filter(function (s) { return s.kind === 'forehand' && s.out; }), kids = [h('p', { class: 'tt-p__h1' }, 'Trả lời')];
      kids.push(h('p', { class: 'tt-faint tt-num', style: 'margin-top: -10px' }, st.many ? (S.length + sum(PAST.map(function (p) { return sum(p[1]); }))).toLocaleString('en-US') + ' cú, 9 buổi' : S.length + ' cú, 1 buổi'));
      if (st.many) kids.push(
        card([ask(say('q-miss'), say('a-miss')), rate('Đang chạy', LONG.run, LONG.runMiss), rate('Đã đứng lại', LONG.still, LONG.stillMiss), h('p', { class: 'tt-small' }, say('together')), goal('Lần tính tới', LONG.run + LONG.still + u.n, 960)]),
        card([ask(say('q-practice'), say('a-practice')), h('p', { class: 'tt-small' }, say('advice')), btn('tt-btn tt-btn--soft', 'Thử cách này', function () { hint('trial'); }, 'trial')]),
        card([ask(say('q-tired'), say('a-tired')), h('p', { class: 'tt-small' }, say('tired'))]));
      else kids.push(
        card([ask(say('q-miss'), 'Chưa đủ cú', 'wait'), h('p', null, say('need', 240 - u.n)), goal(g[0], u.n, 240), goal(g[1], u.run, 30), goal(g[2], u.still, 30), goal(g[3], u.sessions, 4), left ? btn('tt-btn', 'Ghi ' + left + ' cú thuận tay', record, 'record') : null]),
        card([head('Thuận tay đã ghi', F.length + ' cú'), D.split(outcomes(F)), h('div', { class: 'tt-grid' }, OUT.map(function (o, i) { return h('div', null, [swatch(o), o[1], h('b', { class: 'tt-num' }, String(outcomes(F)[i][0]))]); })), h('p', { class: 'tt-small' }, say('early'))]),
        card([head('Chưa trả lời được'), h('div', null, [h('b', null, say('q-tired')), h('p', { class: 'tt-small' }, say('fatigue'))]), h('div', null, [h('b', null, say('q-practice')), h('p', { class: 'tt-small' }, say('practice'))])]));
      dev.append(status(), body('Trả lời', kids), tabs());
    }
  };
  function pool() { return S.filter(function (s) { return st.kind === 'all' || s.kind === st.kind; }); }
  function zone(s) { return ZONES[s.deep <= -5.485 ? 0 : s.deep <= 0 ? 1 : s.deep <= 1 ? 2 : 3]; }
  function hint(k) { if (note.getAttribute('data-now') === k) return; note.setAttribute('data-now', k); note.replaceChildren(V.ui.text(fig, k)); }
  function show() {
    play = null; toggle = null;
    D.keepFocus(dev, function () { dev.textContent = ''; SCREEN[st.screen](); });
    hint(st.screen === 'answer' && st.many ? 'found' : st.screen);
  }
  function many(on) { st.many = on; ['one', 'many'].forEach(function (a) { fig.querySelector('[data-act=' + a + ']').setAttribute('aria-pressed', String(on === (a === 'many'))); }); go('answer'); }
  fig.querySelector('[data-act=one]').addEventListener('click', function () { many(false); });
  fig.querySelector('[data-act=many]').addEventListener('click', function () { many(true); });
  show();
  V.hold(note, ['home', 'summary', 'strokes', 'stroke', 'answer', 'found', 'film', 'trial'].map(function (k) { return V.ui.text(fig, k).textContent; }));
});
