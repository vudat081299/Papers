/* pages/js/tennis-tracking-phone-live.js — màn Xem trực tiếp của viz-phone-app. Các cú và nhịp tim là ví dụ; mất sóng ở giây 15 để thấy app báo gì.
   Vẽ theo tennis-tracking/app/Phone/Features/Live. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, D = window.TENNIS.device, P = window.TENNIS.phone, btn = D.btn;
  if (!P) return;
  var st = P.st, WINDOW = 6, LOW = 1200, LOST = [15, 20], GAP = 4.2, FILES = 1.6, timer = 0;
  function hit(i) { return { t: 2 + i * GAP + Math.sin(i * 2.1) * 0.7, s: P.S[(i * 5 + 1) % P.S.length] }; }
  function missing(t) { return t > LOST[0] && t < LOST[1]; }
  function hits(now) { var a = [], i = 0, q; for (q = hit(0); q.t + 0.5 <= now; q = hit(++i)) if (!missing(q.t)) a.push(q); return a; }      // tên cú tới sau đỉnh nửa giây
  function speed(t) { var i = Math.round((t - 2) / GAP), v = 70 + 45 * Math.sin(t * 5.1); [i - 1, i, i + 1].forEach(function (k) { if (k < 0) return; var q = hit(k), d = t - q.t, edge; edge = Kit.clamp((0.7 - Math.abs(d)) / 0.3, 0, 1); if (edge) v = v * (1 - edge) + P.wrist(q.s, d) * edge; }); return v; }
  function go(stage) { st.stage = stage; P.go('live'); }
  function close() { clearTimeout(timer); P.go('home'); }
  function after(ms, stage) { clearTimeout(timer); timer = setTimeout(function () { if (st.screen === 'live') go(stage); }, V.reduced ? 0 : ms); }
  function shell(kids, words) { return [h('div', { class: 'tt-live', 'data-home': '', tabindex: '-1' }, [h('div', { class: 'tt-side tt-live__top' }, [btn('tt-glass', D.icon('close', 19, 2.6), close, 'back', { 'aria-label': 'Đóng' }), words || h('b', { class: 'tt-live__signal' }, 'Xem trực tiếp')])].concat(kids))]; }
  function said(title, detail) { return h('div', { class: 'tt-live__stroke' }, [h('b', null, title), P.small(detail)]); }
  function fact(value, unit, icon) { return h('span', null, [value, h('small', null, [icon && D.icon(icon, 15), unit])]); }
  /** Bốn thứ ở đúng chỗ của chúng từ trước khi có số: chữ, đường cổ tay, hai số, nút. */
  function court(words, box, caption, count, heart, button, top) {
    return shell([words, h('div', null, [caption, box]), h('div', { class: 'tt-live__facts tt-num' }, [fact(count, 'cú'), fact(heart, 'nhịp/phút', 'heart')]), button], top);
  }
  function wrist() { var box = h('div', { class: 'tt-live__curve' }); return { box: box, svg: V.svg(box, { w: 330, h: 150, label: 'Wrist speed over the last six seconds' }) }; }
  function empty(title, detail, button) {
    var w = wrist(), x = V.linear([0, 1], [0, 330]), y = V.linear([0, 1], [150, 0]);
    V.el('line', { x1: 0, x2: 330, y1: 149, y2: 149, stroke: 'var(--tt-white)', 'stroke-opacity': 0.25 }, w.svg);
    V.el('path', { d: V.path(V.range(81).map(function (i) { var a = i / 80; return [a, 0.62 * Math.exp(-Math.pow((a - 0.66) / 0.05, 2)) + 0.12 * Math.exp(-Math.pow((a - 0.5) / 0.06, 2)) + 0.04]; }), x, y), fill: 'none', stroke: 'var(--tt-white)', 'stroke-opacity': 0.35, 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-dasharray': '1 7' }, w.svg);      // giữ chỗ, không phải số của ai
    return court(said(title, detail), w.box, P.small(P.say('live-axis')), h('strong', { class: 'is-none' }, '–'), h('strong', { class: 'is-none' }, '–'), button);
  }
  function wait() { return h('button', { type: 'button', class: 'tt-btn tt-btn--wait', disabled: true, 'aria-label': 'Đang đợi Watch' }, h('i', { 'aria-hidden': 'true' })); }

  function curve(svg, now) {
    var w = 330, H = 150, right = missing(now) ? LOST[0] : now, x = V.linear([right - WINDOW, right], [0, w]), seen = hits(now), y = V.linear([0, seen.reduce(function (m, q) { return Math.max(m, q.s.dps); }, LOW)], [H - 1, 26]), runs = [[]];
    V.clear(svg);
    V.el('line', { x1: 0, x2: w, y1: H - 1, y2: H - 1, stroke: 'var(--tt-white)', 'stroke-opacity': 0.25 }, svg);
    V.range(Math.round(WINDOW / 0.03) + 1).forEach(function (i) { var t = right - WINDOW + i * 0.03; if (t < 0 || missing(t)) { if (runs[runs.length - 1].length) runs.push([]); } else runs[runs.length - 1].push([t, Math.max(0, speed(t))]); });
    runs.filter(function (r) { return r.length > 1; }).forEach(function (r) {
      var d = V.path(r, x, y);
      V.el('path', { d: d + 'L' + x(r[r.length - 1][0]) + ',' + H + 'L' + x(r[0][0]) + ',' + H + 'Z', fill: 'var(--tt-night-jade)', 'fill-opacity': 0.22 }, svg);
      V.el('path', { d: d, fill: 'none', stroke: 'var(--tt-night-jade)', 'stroke-width': 3, 'stroke-linejoin': 'round' }, svg);
    });
    seen.filter(function (q) { return q.t > right - WINDOW + 0.2; }).forEach(function (q) { var m = D.mark(q.s.kind, 16); m.setAttribute('x', x(q.t + P.peakAt(q.s)) - 8); m.setAttribute('y', Math.max(0, y(q.s.dps) - 22)); svg.appendChild(m); });
  }
  function playing() {
    var signal = h('span', { class: 'tt-live__signal tt-num' }), clock = h('span', { class: 'tt-num tt-live__clock' }), big = h('div', { class: 'tt-live__stroke', 'aria-live': 'off' }), caption = P.small(''), count = h('strong'), heart = h('strong'), w = wrist(), svg = w.svg, last;
    function put() {
      var t = st.liveT, seen = hits(t), now = seen[seen.length - 1], state = missing(t) ? 'lost' : t >= LOST[1] && t < LOST[1] + 8 ? 'back' : 'good';
      if (state === 'lost' || state !== signal.getAttribute('data-now')) { signal.setAttribute('data-now', state); signal.textContent = state === 'good' ? 'Trực tiếp' : P.say('live-' + state, state === 'lost' ? Math.floor(t - LOST[0]) : LOST[1] - LOST[0]); caption.textContent = P.say(state === 'good' ? 'live-axis' : 'live-hole'); P.note(state === 'good' ? 'live-play' : 'live-gap'); }
      clock.textContent = D.clock(t); count.textContent = seen.length; if (!missing(t)) heart.textContent = P.bpm(40 + t);
      if (now !== last && (!last || now.t !== last.t)) {
        last = now;
        big.replaceChildren.apply(big, now ? [h('b', null, [D.mark(now.s.kind, 26), P.KIND[now.s.kind]]), h('p', { class: 'tt-num' }, [h('strong', null, D.count(now.s.dps)), ' °/s']), P.small('Tốc độ vung')] : [h('b', null, 'Đánh một cú')]);
      }
      curve(svg, t);
    }
    P.play = function (dt) { st.liveT += dt; put(); };
    put(); P.loop.start();
    return court(big, w.box, caption, count, heart,
      btn('tt-btn tt-btn--stop', [h('i', { 'aria-hidden': 'true' }), 'Stop'], function () { st.liveHits = hits(st.liveT); go('stopping'); }, 'stop'), [signal, clock]);
  }
  function tally(list) {
    var kinds = D.KINDS.map(function (k) { return { kind: k, n: list.filter(function (q) { return q.s.kind === k; }).length }; }).filter(function (k) { return k.n; });
    return h('div', { class: 'tt-live__tally tt-num' }, list.length ? [h('h4', { class: 'tt-h2' }, list.length + ' cú'),
      h('span', { class: 'tt-live__split', 'aria-hidden': 'true' }, kinds.map(function (k) { return h('i', { style: 'flex: ' + k.n + '; background: var(--tt-' + (k.kind === 'unknown' ? 'muted' : k.kind) + ')' }); })),
      h('ul', null, kinds.map(function (k) { return h('li', null, [D.mark(k.kind, 14), h('span', null, P.KIND[k.kind]), h('b', null, String(k.n))]); })), P.small(P.say('live-count'))] : []);
  }
  P.SCREEN.live = function () {
    var stage = st.stage;
    if (stage === 'playing') return playing();
    if (stage === 'opening') { after(900, 'playing'); st.liveT = 0; return empty('Đang mở app trên Watch…', P.say('live-open'), wait()); }
    if (stage === 'stopping' || stage === 'done') {
      var done = stage === 'done';
      if (!done) after(FILES * 1000, 'done');
      return shell([said(done ? 'Đã nhận đủ buổi này' : 'Đang nhận nốt từ Watch', P.say(done ? 'live-all' : 'live-files')), D.bar(done ? 1 : 0.6), tally(st.liveHits || []), done ? btn('tt-btn tt-btn--white', 'Đóng', close, 'main') : wait()]);
    }
    return empty('Mỗi cú hiện ngay ở đây', P.say('live-start'), btn('tt-btn tt-btn--white', [h('i', { 'aria-hidden': 'true' }), 'Start'], function () { go('opening'); }, 'main'));
  };
});
