/* cooking/js/recipes-timer.js — hẹn giờ của bốn trang công thức: nhiều đồng hồ cùng lúc, sống qua việc đóng popup và tải lại trang.
   Thanh .ck-dock nằm cuối màn; popup đang mở thì thanh nằm trong popup (ngoài dialog là inert). Hết giờ: kêu, rung, đổi tên tab.
   Xuất: window.Cooking.timer = { start(key, tên, phút), stop(key), has(key), host(node) }. */
(function () {
  'use strict';
  var C = window.Cooking = window.Cooking || {}, KEY = 'cooking-timers', list = [], Kit, dock, body, audio, lock, title = document.title, tick = 0;
  function left(t) { return Math.max(0, t.end ? t.end - Date.now() : t.left); }
  function clock(ms) {
    var s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0');
  }
  function save() { Kit.store.set(KEY, JSON.stringify(list)); }
  function beep() {
    if (!audio) return;
    [0, .22, .44].forEach(function (d) {
      var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + d;
      o.frequency.value = 880; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.3, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .18);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .2);
    });
  }
  function awake() {
    var run = list.some(function (t) { return t.end && !t.done; });
    if (run && !lock && navigator.wakeLock && document.visibilityState === 'visible') {
      lock = true;
      navigator.wakeLock.request('screen').then(function (l) { lock = l; l.addEventListener('release', function () { lock = null; }); if (!list.length) l.release(); }, function () { lock = null; });
    } else if (!run && lock && lock.release) lock.release();
  }
  function btn(icon, label, fn) { return Kit.h('button', { class: 'k-icbtn k-icbtn--ghost', type: 'button', 'aria-label': label, title: label, onclick: fn, html: Kit.icon(icon) }); }
  function row(t) {
    t.out = Kit.h('span', { class: 'ck-dock__time' });
    var more = Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button', onclick: function () {
      if (t.done) { t.done = false; t.end = Date.now() + 60000; } else if (t.end) t.end += 60000; else t.left += 60000;
      render();
    } }, '+1 min');
    return Kit.h('li', { class: 'ck-dock__row', 'data-done': t.done || null }, [
      Kit.h('span', { class: 'ck-dock__name' }, t.name), t.out, more,
      t.done ? null : btn(t.end ? 'pause' : 'play', t.end ? 'Pause' : 'Resume', function () { if (t.end) { t.left = left(t); t.end = 0; } else t.end = Date.now() + t.left; render(); }),
      btn('close', t.done ? 'Dismiss' : 'Stop timer', function () { stop(t.key); })]);
  }
  function plain() { return list.map(function (t) { return { key: t.key, name: t.name, end: t.end, left: t.left, done: t.done }; }); }
  function render() {
    list = plain(); save();
    dock.hidden = !list.length;
    body.replaceChildren.apply(body, list.map(row));
    beat(); awake();
    Kit.emit('cooking-timer', { keys: list.map(function (t) { return t.key; }) });
  }
  function beat() {
    var rang = false, now = Date.now();
    list.forEach(function (t) {
      if (t.end && !t.done && t.end <= now) { t.done = true; t.rung = 0; rang = true; }
      t.out.textContent = t.done ? 'Time\u2019s up' : clock(left(t));
    });
    if (rang) { render(); if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate([300, 120, 300]); }
    var over = list.filter(function (t) { return t.done; });
    if (over.length && tick++ % 6 === 0) beep();          // còn chưa tắt thì 3 giây kêu một lần
    document.title = over.length ? '\u23f0 ' + over[0].name : title;
  }
  function stop(key) { list = list.filter(function (t) { return t.key !== key; }); render(); }
  C.timer = {
    init: function (K) {
      Kit = K; title = document.title;
      body = Kit.h('ul', { class: 'ck-dock__list' });
      dock = Kit.h('section', { class: 'ck-dock', 'aria-label': 'Timers', hidden: true }, body);
      document.body.appendChild(dock);
      try { list = JSON.parse(Kit.store.get(KEY) || '[]').filter(function (t) { return t.key && (!t.end || t.end > Date.now() - 36e5); }); } catch (e) { list = []; }
      render();
      setInterval(function () { if (list.length) beat(); }, 500);
      document.addEventListener('visibilitychange', awake);
    },
    start: function (key, name, min) {
      try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) { /* máy không có loa */ }
      list = list.filter(function (t) { return t.key !== key; });
      list.push({ key: key, name: name, end: Date.now() + min * 60000, left: 0, done: false });
      tick = 0; render();
    },
    stop: function (key) { if (this.has(key)) stop(key); },
    has: function (key) { return list.some(function (t) { return t.key === key; }); },
    host: function (node, before) { (node || document.body).insertBefore(dock, node && before || null); }
  };
})();
