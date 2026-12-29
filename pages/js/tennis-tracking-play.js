/* pages/js/tennis-tracking-play.js — viz-play: lọc đoạn có bóng ngay lúc quay. Ngưỡng để sẵn là mức của app (HitListener.swift). Buổi dựng sẵn 8 phút, tiếng do hạt giống sinh ra.
   Luật như mục Đoạn có bóng ở tennis-tracking/docs/SPEC.md: giữ ±3 giây quanh tiếng bóng, 60 giây đầu luôn giữ, không có ai trong ±3 giây thì bỏ tiếng ấy. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById('viz-play');
  if (!fig) return;
  var LONG = 480, REACH = 3, FIRST = 60, SPEED = 40, AWAY = [[196, 262], [372, 418]], ZOOM = 16, st = { th: 5, people: false, now: 326 };

  /* ---------- Tiếng của buổi: loud là số lần to hơn nền; play: tiếng đánh bóng của sân mình ---------- */
  var SOUNDS = (function () {
    var r = window.TENNIS.rng(11), out = [], t = 10, i, n, end;
    function away(x) { return AWAY.some(function (a) { return x >= a[0] - 4 && x <= a[1] + 4; }); }
    while (t < LONG - 25) {
      if (!away(t)) for (n = 5 + Math.floor(r() * 9), i = 0; i < n && !away(t) && t < LONG - 6; i++, t += 1.1 + r() * 0.7) out.push({ t: t, loud: i % 2 ? 10 + r() * 6 : 15 + r() * 8, play: true });
      for (end = t + 13 + r() * 18, t += 5; t < end; t += 5 + r() * 9) if (r() < 0.75) out.push({ t: t, loud: away(t) ? 7 + r() * 8 : 3 + r() * 6.5, play: false });
    }
    return out;
  })();
  function empty(t) { return AWAY.some(function (a) { return t - REACH >= a[0] && t + REACH <= a[1]; }); }
  function heard(s) { return s.loud >= st.th && !(st.people && empty(s.t)); }
  /* Các đoạn được giữ, tính bằng những tiếng đã nghe tới lúc now. */
  function saved(now) {
    var a = [[0, Math.min(FIRST, now)]];
    SOUNDS.forEach(function (s) {
      if (s.t > now || !heard(s)) return;
      var last = a[a.length - 1], from = Math.max(0, s.t - REACH), to = Math.min(now, s.t + REACH);
      if (from <= last[1]) last[1] = Math.max(last[1], to); else a.push([from, to]);
    });
    return a;
  }
  function inside(a, t) { return a.some(function (p) { return t >= p[0] && t <= p[1]; }); }
  function clock(s) { s = Math.round(s); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }

  /* ---------- Điều khiển ---------- */
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Play', act: 'play' }, { label: 'Check for people', act: 'people', pressed: false }]),
    ui: [V.ui.controls([V.ui.range({ label: 'Time in the session', output: '', min: 0, max: LONG, step: 1, value: st.now, attrs: { 'data-now': '' } }),
      V.ui.range({ label: 'Loudness threshold', output: '', min: 2, max: 24, step: 1, value: st.th, attrs: { 'data-th': '' } })]),
      V.ui.readouts([['all', 'Filmed so far'], ['kept', 'Kept'], ['lost', 'Ball sounds cut away']])]
  });
  var stage = fig.querySelector('[data-stage]'), box = h('div'), note = h('p', { class: 'k-muted', 'aria-live': 'off', style: 'margin: var(--s2) 0 0' });
  function sw(cls, text) { return h('li', null, [h('span', { class: 'k-swatch', style: '--c: ' + cls }), text]); }
  stage.append(box, h('ul', { class: 'k-legend', style: 'margin-top: var(--s2)' }, [sw('var(--viz-4)', 'Kept'), sw('var(--c2)', 'Waiting in memory'), sw('var(--viz-1)', 'Dropped')]), note);
  function k(name, v) { fig.querySelector('[data-k=' + name + ']').textContent = v; }

  /* ---------- Vẽ ---------- */
  function draw() {
    V.clear(box);
    var w = V.innerW(stage), now = st.now, keep = saved(now), svg = V.svg(box, { w: w, h: 322, label: V.ui.text(fig, 'label').textContent, minFont: true });
    var X0 = 4, X1 = w - 4, x = V.linear([0, LONG], [X0, X1]), y = V.linear([0, 25], [96, 22]);
    function rect(a, b, top, tall, fill, more) { return V.el('rect', Object.assign({ x: a, y: top, width: Math.max(0.5, b - a), height: tall, fill: fill }, more), svg); }
    function words(px, py, s, o) { return V.text(svg, px, py, s, Object.assign({ class: 'k-t-muted' }, o)); }
    words(X0, 12, 'Sound of the whole session');
    SOUNDS.forEach(function (s) {
      var past = s.t <= now, on = heard(s);
      V.el('line', { x1: x(s.t), x2: x(s.t), y1: y(0), y2: y(s.loud), stroke: on ? 'var(--c1)' : 'var(--viz-axis)', 'stroke-width': on ? 2 : 1.25, opacity: past ? 1 : 0.3 }, svg);
    });
    V.el('line', { x1: X0, x2: X1, y1: y(st.th), y2: y(st.th), stroke: 'var(--ink-3)', 'stroke-dasharray': '4 4' }, svg);
    words(X0, 113, w < 420 ? 'In view' : 'Player in view');
    var g0 = 0; AWAY.concat([[LONG, LONG]]).forEach(function (a) { rect(x(g0), x(a[0]), 118, 4, 'var(--viz-3)', { rx: 2 }); g0 = a[1]; });
    words(X0, 141, 'Film');
    rect(X0, x(now), 146, 20, 'var(--viz-1)', { stroke: 'var(--viz-axis)', 'stroke-width': 0.75 });
    rect(x(Math.max(0, now - REACH)), x(now), 146, 20, 'var(--c2)');
    keep.forEach(function (a) { rect(x(a[0]), x(a[1]), 146, 20, 'var(--viz-4)'); });
    V.range(LONG / 60 + 1).filter(function (m) { return w > 420 || m % 2 === 0; }).forEach(function (m) { words(x(m * 60), 182, m + (m ? '' : ' min'), { 'text-anchor': m ? m === LONG / 60 ? 'end' : 'middle' : 'start' }); });
    V.el('line', { x1: x(now), x2: x(now), y1: 20, y2: 168, stroke: 'var(--ink)', 'stroke-width': 1.5 }, svg);

    /* 16 giây gần nhất, mỗi ô một giây */
    var start = Math.max(0, now - ZOOM), bw = (X1 - X0) / ZOOM, base = 262;
    V.el('path', { d: 'M' + x(start) + ' 188L' + X0 + ' 212H' + X1 + 'L' + Math.min(X1, x(start + ZOOM)) + ' 188', fill: 'none', stroke: 'var(--viz-axis)' }, svg);
    words(X0, 230, 'Last 16 seconds, one box each second');
    V.range(ZOOM).forEach(function (i) {
      var t = start + i + 0.5, state = t > now ? 'none' : inside(keep, t) ? 'keep' : t > now - REACH ? 'wait' : 'drop';
      if (state === 'none') return;
      V.el('rect', { x: X0 + i * bw + 1, y: base, width: bw - 2, height: 40, rx: 4, fill: { keep: 'var(--viz-4)', wait: 'var(--c2)', drop: 'var(--viz-1)' }[state], stroke: state === 'drop' ? 'var(--viz-axis)' : 'none' }, svg);
      if (state === 'drop') V.el('path', { d: 'M' + (X0 + (i + 0.5) * bw - 4) + ' ' + (base + 16) + 'l8 8m0 -8l-8 8', stroke: 'var(--ink-3)', 'stroke-width': 1.5 }, svg);
    });
    SOUNDS.forEach(function (s) { if (s.t >= start && s.t <= now) V.circle(svg, X0 + (s.t - start) * bw, 249, { r: heard(s) ? 5 : 3, color: heard(s) ? 'c1' : 'viz-axis' }); });
    words(X0, 318, clock(start)); words(X1, 318, clock(start + ZOOM), { 'text-anchor': 'end' });

    var kept = keep.reduce(function (n, a) { return n + a[1] - a[0]; }, 0), ball = SOUNDS.filter(function (s) { return s.play && s.t <= now - REACH; }), lost = ball.filter(function (s) { return !inside(keep, s.t); }).length;
    k('all', clock(now)); k('kept', clock(kept) + (now ? ' (' + Math.round(kept / now * 100) + '%)' : '')); k('lost', lost + ' of ' + ball.length);
    var key = lost ? 'lost' : now < FIRST ? 'first' : inside(keep, now) ? 'keep' : 'wait';
    if (note.getAttribute('data-key') !== key) { note.setAttribute('data-key', key); note.replaceChildren(V.ui.text(fig, key)); }
  }

  /* ---------- Chạy ---------- */
  var play = fig.querySelector('[data-act=play]'), people = fig.querySelector('[data-act=people]');
  var loop = V.loop(function (dt) { st.now = Math.min(LONG, st.now + dt * SPEED); time.set(Math.round(st.now)); if (st.now >= LONG) stop(); }, fig), moving = false;
  function stop() { moving = false; loop.stop(); play.textContent = 'Play'; }
  var time = V.bind(fig.querySelector('[data-now]'), function (v) { if (!moving) st.now = v; draw(); }, { fmt: clock });
  fig.querySelector('[data-now]').addEventListener('pointerdown', stop);
  fig.querySelector('[data-now]').addEventListener('keydown', stop);
  V.bind(fig.querySelector('[data-th]'), function (v) { st.th = v; draw(); }, { fmt: function (v) { return v + '×'; } });
  play.addEventListener('click', function () {
    if (moving) return stop();
    if (st.now >= LONG) st.now = 0;
    moving = true; play.textContent = 'Pause'; loop.start();
  });
  people.addEventListener('click', function () { st.people = !st.people; people.setAttribute('aria-pressed', String(st.people)); draw(); });
  V.hold(note, ['lost', 'first', 'keep', 'wait'].map(function (key) { return V.ui.text(fig, key).textContent; }));
  V.onResize(stage, draw);
});
