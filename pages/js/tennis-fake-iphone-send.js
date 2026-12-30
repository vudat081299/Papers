/* pages/js/tennis-fake-iphone-send.js — một phiên giả, gửi lên máy chủ theo đúng nhịp của iPhone (tennis-tracking/docs/SPEC.md, mục 8). Không đụng DOM.
   TD.fake.player(pool, {row(dòng live), sent(ms, mã lỗi)}) → {quit() thôi gửi ngay, hit(các loại cú?) → cú sẽ chạm bóng sau RUN_UP giây, stop() → Promise<buổi đã gửi, hoặc null khi chưa có cú>}.
   TD.fake.store: push(buổi) gửi một buổi đã xong, count() và clear() chỉ thấy buổi do trang này tạo. */
(function () {
  'use strict';
  var TD = window.TD, F = TD.fake, STEP = .04, SHOW = 3, KEEP = 12, TICK = 40, BEAT = 500, WAIT = 3000, ANALYSE = 2500;
  // Giây: vung trước khi chạm, chờ Watch chốt cú rồi chuyển sang iPhone, chờ có tên, cách tối thiểu giữa hai cú
  var RUN_UP = 1, KNOWN = 1.4, NAMED = 2, APART = 2.1;
  function sleep(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function hash(text) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (b) { return Array.from(new Uint8Array(b).slice(0, 8), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); });
  }

  var MINE = 'sessions?data->>phone_model=eq.' + encodeURIComponent(F.MARK) + '&data->>synthetic=eq.true';
  F.store = {
    push: function (s) { return hash(JSON.stringify(s)).then(function (h) { return TD.cloud.put('sessions', 'user_id,session_id', { session_id: s.session_id, started_at: s.started_at, hash: h, data: s }); }); },
    count: function () { return TD.cloud.get(MINE + '&select=session_id').then(function (r) { return r.length; }); },
    clear: function () { return TD.cloud.drop(MINE); }
  };

  F.player = function (pool, o) {
    var id = crypto.randomUUID(), start = Date.now(), zero = performance.now(), speed = F.speed(pool), hits = [], dps = [], n = 0, on = true, busy = null, sentAt = -Infinity, news = false, ended = 0, clock = setInterval(tick, TICK);
    function now() { return (performance.now() - zero) / 1000; }
    function row(state) {
      var t = now(), known = hits.filter(function (s) { return t >= s.t + KNOWN; }), named = known.filter(function (s) { return t >= s.t + NAMED; });
      return { v: 1, session_id: id, started_at: new Date(start).toISOString(), state: state, measures_swing: true, bpm: null, count: named.length, curve: { to_s: +((n - 1) * STEP).toFixed(3), step_s: STEP, dps: dps.slice() },
        strokes: known.slice(-KEEP).map(function (s) { var done = named.indexOf(s) >= 0; return { id: s.id, t_s: +s.t.toFixed(3), at: start / 1000 + s.t, kind: done ? s.row.kind : null, confidence: null, swing_dps: s.row.swing_dps, settled: done }; }) };
    }
    function send(state) {
      var began = performance.now(), r = row(state);
      sentAt = began; news = false; o.row(r);
      busy = TD.cloud.put('live', 'user_id', { session_id: id, data: r }, WAIT).then(function () { o.sent(performance.now() - began, null); return true; }, function (e) { if (!e.code) console.error(e); o.sent(null, e.code || 'other'); return false; }).then(function (ok) { busy = null; return ok; });
      return busy;
    }
    function tick() {
      var t = now();
      if (t - n * STEP > SHOW) { n = Math.floor((t - SHOW) / STEP); dps = []; }               // tab bị ẩn một lúc: chỉ dựng lại phần còn được gửi
      for (; n * STEP <= t; n++) { dps.push(speed.at(n * STEP)); if (dps.length > SHOW / STEP) dps.shift(); }
      hits.forEach(function (s) { [KNOWN, NAMED].forEach(function (d, i) { if (s.told <= i && t >= s.t + d) { s.told = i + 1; news = true; } }); });
      if (!busy && (news || performance.now() - sentAt >= BEAT)) send('playing');
    }
    return {
      hit: function (kinds) {
        var got = pool.pick(kinds), last = hits[hits.length - 1], s = { id: id.slice(0, 8) + '-' + hits.length, row: got.row, from: got.from, t: Math.max(now() + RUN_UP, last ? last.t + APART : 0), told: 0 };
        hits.push(s); speed.add(s.row, s.t); return s;
      },
      quit: function () { on = false; clearInterval(clock); },
      /** Chờ cú đang vung xong hẳn, báo hết phiên, rồi gửi cả buổi sau một lúc như iPhone đang phân tích. Hỏng ở đâu thì gọi lại được. */
      stop: function () {
        var last = hits[hits.length - 1], left = last ? Math.max(0, last.t + NAMED + .1 - now()) * 1000 : 0;
        return sleep(on ? left : 0).then(function () { if (on) { on = false; clearInterval(clock); ended = now(); } return busy; }).then(function () {
          if (!last) return TD.cloud.drop('live?session_id=eq.' + id).then(function () { return null; });
          var s = pool.session({ id: id, start: start, duration: ended, strokes: hits });
          return send('over').then(function () { return sleep(ANALYSE); }).then(function () { return F.store.push(s); }).then(function () { return s; });
        });
      }
    };
  };
})();
