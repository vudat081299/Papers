/* pages/js/tennis-fake-iphone-main.js — giao diện của Fake iPhone: đăng nhập, Start, nút từng loại cú, tự đánh, Stop, gửi buổi cũ, xoá buổi giả. Lời: texts trong pages/data/tennis-fake-iphone.json; lời của phần tài khoản dùng chung với Tennis Dashboard.
   Số liệu: tennis-fake-iphone-data.js. Gửi: tennis-fake-iphone-send.js. */
(function () {
  'use strict';
  var TD = window.TD, HERE = document.currentScript.src, PAST = 12, LOG = 8, AUTO = [3000, 7000];
  var STROKES = [['Any stroke', null], ['Forehand', ['forehand']], ['Backhand', ['backhand']], ['Volley', ['forehand_volley', 'backhand_volley']], ['Serve, smash', ['overhead']]];
  function json(name) { return fetch(new URL('../data/' + name + '.json', HERE).href).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }

  (window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
    var host = document.getElementById('fw');
    Promise.all([json('tennis-fake-iphone'), json('tennis-dashboard'), json('tennis-dashboard-real'), TD.cloud.ready(), Kit.use('viz'), Kit.use('modal')]).then(function (a) {
      var T = a[0].texts;
      TD.ui.init(Kit, Object.assign({}, T, { account: Object.assign({}, a[1].texts.account, T.account) }));
      start(host, TD.fake.pool(a[2]), a[3]);
    }).catch(function (e) { host.textContent = 'Page data not loaded: ' + e.message; console.error(e); });
  });

  function start(host, pool, open) {
    var U = TD.ui, h = U.h, T = U.T, player = null, phase = 'idle', timer = 0, made = null, trips = [];
    var account = TD.account({ pick: function () {}, said: function (kind, text) { say(text, kind !== 'ok'); } }), curve = U.liveCurve();
    var status = h('p', { class: 'fw-say', role: 'status' }), sent = h('p', { class: 'fw-sent' }), log = h('ol', { class: 'fw-log', lang: 'en' }), mine = h('p', { class: 'fw-say' });
    var go = U.btn('Start', begin, { cls: 'k-btn--primary' }), stop = U.btn('Stop', end), auto = U.btn('Play by itself', function () { setAuto(!timer); }, { attrs: { 'aria-pressed': 'false' } });
    var hits = STROKES.map(function (s) { return U.btn(s[0], function () { hit(s[1]); }); });
    var past = U.btn('Send ' + PAST + ' past sessions', sendPast), clear = U.btn('Delete fake sessions', askClear), sure = U.btn('Yes, delete', wipe, { cls: 'k-btn--danger' }), keep = U.btn('Keep', function () { ask(false); });
    host.replaceChildren(account.el, h('div', { class: 'fw-panel' }, [
      h('section', { class: 'fw-card', 'aria-label': 'Live session' }, [
        h('h2', { lang: 'en' }, 'Live session'), status, h('div', { class: 'k-btns' }, [go, stop]),
        h('div', null, [h('p', { class: 'fw-name', lang: 'en' }, 'Hit a stroke'), h('div', { class: 'k-btns' }, hits.concat(auto))]),
        h('div', null, [h('p', { class: 'fw-name', lang: 'en' }, 'Wrist speed sent, last 8 seconds'), curve.el]), sent,
        h('div', null, [h('p', { class: 'fw-name', lang: 'en' }, 'Latest strokes'), log])]),
      h('section', { class: 'fw-card', 'aria-label': 'Past sessions' }, [h('h2', { lang: 'en' }, 'Past sessions'), h('p', { class: 'fw-say' }, T.past), mine, h('div', { class: 'k-btns' }, [past, clear, sure, keep])])]));
    TD.cloud.on(changed); ask(false); changed();

    function why(e) { if (!e.code) console.error(e); return T.account.errors[e.code] || T.account.errors.other; }
    function say(text, bad) { status.textContent = text; status.classList.toggle('is-bad', !!bad); }
    function draw() {
      var user = TD.cloud.user(), live = phase === 'playing';
      go.disabled = !user || phase !== 'idle'; stop.disabled = !(live || phase === 'stuck');
      hits.concat(auto).forEach(function (b) { b.disabled = !live; });
      past.disabled = !user || phase !== 'idle'; clear.disabled = !user || !made || phase !== 'idle';
      mine.textContent = made == null ? '' : made ? U.say(T.made, { n: made }) : T.madeNone;
    }
    function changed() {
      if (player && !TD.cloud.user()) { setAuto(false); player.quit(); player = null; phase = 'idle'; curve.stop(); }
      account.show({ open: open, sync: { left: 0, error: null, at: 1, unread: 0, box: { sessions: new Map() } }, files: 0, source: 'account', fresh: '' });
      made = null; say(TD.cloud.user() ? T.ready : open ? T.signIn : T.closed); draw(); count();
    }
    function count() { return TD.cloud.user() ? TD.fake.store.count().then(function (n) { made = n; draw(); }, function (e) { mine.textContent = why(e); }) : Promise.resolve(); }

    /* ---------- phiên trực tiếp ---------- */
    function begin() {
      phase = 'playing'; trips = []; log.replaceChildren(); sent.textContent = '';
      player = TD.fake.player(pool, { row: function (r) { curve.feed(TD.liveRow(r), performance.now()); }, sent: told });
      say(T.playing); draw();
    }
    function told(ms, code) {
      sent.classList.toggle('is-bad', !!code);
      if (code) { sent.textContent = why({ code: code }); return; }
      trips = trips.slice(-19).concat(ms);
      sent.textContent = U.say(T.sent, { ms: Math.round(ms), mid: Math.round(trips.slice().sort(function (a, b) { return a - b; })[trips.length >> 1]) });
    }
    function hit(kinds) {
      var s = player.hit(kinds);
      log.prepend(h('li', null, [h('span', null, U.clock(s.t)), h('b', null, U.KIND[s.row.kind].label), h('span', null, U.int(s.row.swing_dps) + ' °/s'), h('span', null, 'Session ' + s.from.session + ', stroke ' + s.from.stroke)]));
      while (log.children.length > LOG) log.lastChild.remove();
    }
    function setAuto(on) {
      clearTimeout(timer); timer = 0; auto.setAttribute('aria-pressed', String(on));
      if (on) (function next() { hit(null); timer = setTimeout(next, AUTO[0] + Math.random() * (AUTO[1] - AUTO[0])); })();
    }
    function end() {
      setAuto(false); phase = 'ending'; say(T.ending); draw();
      var mineNow = player;
      player.stop().then(function (s) { if (player !== mineNow) return; phase = 'idle'; player = null; curve.stop(); say(s ? U.say(T.done, { n: s.strokes.length }) : T.empty); draw(); return count(); },
        function (e) { if (player !== mineNow) return; phase = 'stuck'; say(why(e) + ' ' + T.again, true); draw(); });
    }

    /* ---------- buổi cũ ---------- */
    function sendPast() {
      var all = pool.past(PAST, Date.now()), i = 0;
      phase = 'past'; draw();
      (function next() {
        if (i === all.length) return Promise.resolve();
        mine.textContent = U.say(T.sending, { n: i + 1, all: all.length });
        return TD.fake.store.push(all[i++]).then(next);
      })().then(function () { phase = 'idle'; draw(); return count(); }, function (e) { phase = 'idle'; return count().then(function () { mine.textContent = why(e); }); });
    }
    function ask(on) { clear.hidden = on; sure.hidden = keep.hidden = !on; }
    function askClear() { ask(true); mine.textContent = U.say(T.sure, { n: made }); sure.focus(); }
    function wipe() { ask(false); phase = 'past'; draw(); TD.fake.store.clear().then(function () { phase = 'idle'; return count(); }, function (e) { phase = 'idle'; draw(); mine.textContent = why(e); }); }
    addEventListener('beforeunload', function (e) { if (phase === 'playing' || phase === 'ending') e.preventDefault(); });
  }
})();
