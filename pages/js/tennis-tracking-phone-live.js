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
  function shell(kids, words) { return [h('div', { class: 'tt-live', 'data-home': '', tabindex: '-1' }, [h('div', { class: 'tt-side tt-live__top' }, [btn('tt-glass', D.icon('close', 19, 2.6), close, 'back', { 'aria-label': 'Đóng' }), words])].concat(kids))]; }
  function heading(small, big) { return h('div', { class: 'tt-live__say' }, [h('p', { class: 'tt-small' }, small), h('h4', null, big)]); }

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
    var signal = h('span', { class: 'tt-live__signal tt-num' }), clock = h('span', { class: 'tt-num tt-live__clock' }), big = h('div', { class: 'tt-live__stroke', 'aria-live': 'off' }), box = h('div', { class: 'tt-live__curve' }), count = h('strong'), heart = h('strong');
    var svg = V.svg(box, { w: 330, h: 150, label: 'Wrist speed over the last six seconds' }), last;
    function put() {
      var t = st.liveT, seen = hits(t), now = seen[seen.length - 1], state = missing(t) ? 'lost' : t >= LOST[1] && t < LOST[1] + 8 ? 'back' : 'good';
      if (state === 'lost' || state !== signal.getAttribute('data-now')) { signal.setAttribute('data-now', state); signal.textContent = state === 'good' ? 'Trực tiếp' : P.say('live-' + state, state === 'lost' ? Math.floor(t - LOST[0]) : LOST[1] - LOST[0]); P.note(state === 'good' ? 'live-play' : 'live-gap'); }
      clock.textContent = D.clock(t); count.textContent = seen.length; if (!missing(t)) heart.textContent = P.bpm(40 + t);
      if (now !== last && (!last || now.t !== last.t)) {
        last = now;
        big.replaceChildren.apply(big, now ? [h('b', null, [D.mark(now.s.kind, 26), P.KIND[now.s.kind]]), h('p', { class: 'tt-num' }, [h('strong', null, D.count(now.s.dps)), ' °/s']), P.small('Tốc độ vung')] : [h('b', null, 'Đánh một cú')]);
      }
      curve(svg, t);
    }
    P.play = function (dt) { st.liveT += dt; put(); };
    put(); P.loop.start();
    return shell([big, box, h('div', { class: 'tt-live__facts tt-num' }, [h('span', null, [count, ' cú']), h('span', null, [D.icon('heart', 19), heart, ' nhịp/phút'])]),
      btn('tt-btn tt-btn--stop', [h('i', { 'aria-hidden': 'true' }), 'Stop'], function () { st.liveHits = hits(st.liveT).length; go('stopping'); }, 'stop')], [signal, clock]);
  }
  P.SCREEN.live = function () {
    var stage = st.stage;
    if (stage === 'playing') return playing();
    if (stage === 'opening') { after(900, 'playing'); st.liveT = 0; return shell([heading('Xem trực tiếp', 'Đang mở app trên Watch…')]); }
    if (stage === 'stopping' || stage === 'done') {
      var done = stage === 'done';
      if (!done) after(FILES * 1000, 'done');
      return shell([heading(P.say(done ? 'live-all' : 'live-files'), done ? 'Đã nhận đủ buổi này' : 'Đang nhận nốt từ Watch'), D.bar(done ? 1 : 0.6), h('p', { class: 'tt-live__words' }, P.say('live-count', st.liveHits)), done && btn('tt-btn tt-btn--white', 'Đóng', close, 'main')]);
    }
    return shell([heading('Xem trực tiếp', 'Cổ tay hiện ngay trên iPhone'), h('p', { class: 'tt-live__words' }, P.say('live-start')), btn('tt-btn tt-btn--white', [h('i', { 'aria-hidden': 'true' }), 'Start'], function () { go('opening'); }, 'main')]);
  };
});
