/* pages/js/tennis-tracking-phone-plays.js — viz-phone-app: đoạn có bóng và nhịp tim cả buổi.
   Vẽ theo tennis-tracking/app/Phone/Features/Plays, Review/Session/HeartPart. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, D = window.TENNIS.device, P = window.TENNIS.phone, btn = D.btn;
  if (!P) return;
  var st = P.st, S = P.S, SCREEN = P.SCREEN, W = 330;
  function whole() { return S[S.length - 1].t + 20; }
  function long(s) { s = Math.round(s); return s < 60 ? s + ' giây' : Math.floor(s / 60) + ' phút' + (s % 60 ? ' ' + s % 60 + ' giây' : ''); }
  function total(plays) { return plays.reduce(function (n, p) { return n + p.end - p.start; }, 0); }
  function ends(last) { return h('div', { class: 'tt-side tt-tiny tt-num' }, [h('span', null, 'phút 0'), h('span', null, last)]); }

  /* ---------- Đoạn có bóng ---------- */
  function strip(plays, current, H) {
    var box = h('div', { class: 'tt-line-box', 'aria-hidden': 'true' }), svg = V.svg(box, { w: W, h: H, label: 'Plays' }), x = V.linear([0, whole()], [0, W]);
    function bar(a, b, share, color) { return V.el('rect', { x: x(a), y: H * (1 - share) / 2, width: Math.max(1.5, x(b) - x(a)), height: H * share, rx: 2, fill: 'var(--tt-' + color + ')' }, svg); }
    bar(0, whole(), 0.24, 'muted');
    plays.forEach(function (p) { bar(p.start, p.end, 0.8, current && current !== p.id ? 'jade-soft' : 'jade'); });
    /* Chỗ đang xem: vạch chỉ đúng giờ, núm tròn để biết là kéo được. */
    return { box: box, head: function (t) {
      if (!this.pin) { this.pin = bar(0, 0, 1, 'coral'); this.knob = V.el('circle', { cy: H / 2, r: 9, fill: 'var(--tt-white)' }, svg); }
      this.pin.setAttribute('x', x(t)); this.knob.setAttribute('cx', Math.min(Math.max(x(t), 9), W - 9));
    } };
  }
  P.playsPart = function () {
    var plays = P.plays();
    return P.part([strip(plays, 0, 40).box, ends(D.clock(whole())), btn('tt-btn tt-btn--soft', [D.icon('play', 17), 'Xem liền mạch'], function () { P.go('plays', { play: 1, shot: 0 }); }, 'plays')],
      'Đoạn có bóng', long(total(plays)) + ' có bóng trong ' + long(whole()));
  };
  SCREEN.plays = function () {
    var plays = P.plays(), p = plays[st.play - 1], s = S[p.ids[Math.min(st.shot, p.ids.length - 1)]];
    function open(n) { P.go('plays', { play: n, shot: 0 }); }
    var clip = P.clip(s, { onEnd: function () {
      if (st.shot + 1 < p.ids.length) P.go('plays', { shot: st.shot + 1 }); else if (st.play < plays.length) open(st.play + 1); else open(1);
    } }), line = strip(plays, p.id, 28);
    line.head(s.t);
    /* Thanh tua: nhảy tới cú gần chỗ ngón tay nhất. */
    var seek = h('input', { type: 'range', min: 0, max: Math.round(whole()), step: 1, value: Math.round(s.t), 'aria-label': 'Tua trong buổi', 'data-key': 'seek' });
    seek.addEventListener('input', function () { line.head(+seek.value); });
    seek.addEventListener('change', function () {
      var best = null;
      plays.forEach(function (q) { q.ids.forEach(function (id, i) { var d = Math.abs(S[id].t - seek.value); if (!best || d < best[0]) best = [d, q.id, i]; }); });
      P.go('plays', { play: best[1], shot: best[2] });
    });
    line.box.classList.add('tt-seek'); line.box.removeAttribute('aria-hidden'); line.box.append(seek);
    function jump(icon, label, n) { return btn('tt-jump', D.icon(icon, 22), function () { open(n); }, icon, { 'aria-label': label, disabled: n < 1 || n > plays.length }); }
    return [h('div', { class: 'tt-stage' }, [P.nav('Đoạn có bóng', function () { P.go('session'); }, 'Quay lại'), h('div', { class: 'tt-room' }), clip.picture, clip.controls, line.box]),
      h('div', { class: 'tt-page tt-page--fill' }, h('div', { class: 'tt-p__body', tabindex: '0', role: 'region', 'aria-label': 'Các đoạn có bóng', 'data-home': '' }, [
        h('div', { class: 'tt-side' }, [jump('stepback', 'Đoạn trước', p.id - 1), h('div', { class: 'tt-now tt-num' }, [h('h4', { class: 'tt-h2' }, 'Phút ' + D.clock(s.t)), P.small('đoạn ' + p.id + ' trên ' + plays.length)]), jump('step', 'Đoạn sau', p.id + 1)]),
        P.small(P.say('plays-seek')),
        h('div', { class: 'tt-rows' }, plays.map(function (q) {
          return btn('tt-row' + (q === p ? ' is-now' : ''), [h('span', { class: 'tt-small tt-num' }, String(q.id)), h('span', null, [h('b', { class: 'tt-num' }, 'Phút ' + D.clock(q.start)), h('span', { class: 'tt-small tt-num' }, q.ids.length + ' cú')]), h('span', { class: 'tt-cell__value tt-num' }, long(q.end - q.start))], function () { open(q.id); }, 'play-' + q.id);
        }))
      ]))];
  };

  /* ---------- Nhịp tim ---------- */
  P.heartPart = function (list) {
    var W = Math.max(200, document.querySelector('#viz-phone-app .tt-phone').clientWidth - 46), H = 104, end = whole(), pts = V.range(Math.floor(end / 5) + 1).map(function (i) { return [i * 5, P.bpm(i * 5)]; }), all = pts.map(function (p) { return p[1]; }), high = Math.max.apply(null, all), low = Math.min.apply(null, all), mid = (high + low) / 2, half = Math.max(40, high - low) / 2;
    var box = h('div', { class: 'tt-line-box' }), svg = V.svg(box, { w: W, h: H, label: 'Heart rate over the session, from ' + low + ' to ' + high + ' beats per minute' }), x = V.linear([0, end], [5, W - 40]), y = V.linear([mid - half, mid + half], [H - 6, 6]), misses = list.filter(P.isMiss);
    V.el('path', { d: V.path(pts, x, y), fill: 'none', stroke: 'var(--tt-jade)', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    misses.forEach(function (s) { ['bg', 'coral'].forEach(function (c, i) { V.el('path', { d: 'M' + (x(s.t) - 4) + ' ' + (y(P.bpm(s.t)) - 4) + 'l8 8m0 -8l-8 8', stroke: 'var(--tt-' + c + ')', 'stroke-width': i ? 2 : 5, 'stroke-linecap': 'round' }, svg); }); });
    [high, low].forEach(function (v) { V.text(svg, W, y(v) + 4, String(v), { 'text-anchor': 'end', 'font-size': 12 }); });
    return P.part([box, ends(D.clock(end)), misses.length ? h('p', { class: 'tt-small tt-missed' }, [D.icon('close', 12, 3.4), (st.kind === 'all' ? 'cú' : 'cú ' + P.KIND[st.kind].toLowerCase()) + ' hỏng']) : null],
      'Nhịp tim', 'Cao nhất ' + high + ', trung bình ' + Math.round(all.reduce(function (a, b) { return a + b; }) / all.length) + ' nhịp mỗi phút.');
  };
});
