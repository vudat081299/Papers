/* pages/js/tennis-dashboard-health.js — phép tính của trang Health, không đụng DOM, chạy được bằng Node. Luật: tennis-tracking/docs/SPEC.md, mục Thể lực; đáp án chung với app: tennis-tracking/fixtures/health.json.
   Một “số”: {played, kcal, mean, max, zones: [6 số giây, từ dưới vùng 1 tới vùng 5], watch, video (mét), seen: số giây đã cộng vào video}. Không đo được thì null, không bao giờ là 0.
   TD.health: session(buổi, nhịp tim tối đa) → số; total(các buổi, nhịp tim tối đa) → số, thêm n: mấy buổi góp vào từng số; zone(nhịp tim, tối đa) → 0…5; floors(tối đa) → nhịp thấp nhất của vùng 1…5; recent(các buổi, bây giờ, mấy ngày). */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {}, S = TD.stats, REACH = 15, DAY = 864e5, SUMS = ['played', 'kcal', 'watch', 'video'];   // REACH: heart_reach_s
  function zone(bpm, max) { return Math.min(5, Math.max(0, Math.floor(10 * bpm / max) - 4)); }
  function none() { return { played: null, kcal: null, mean: null, max: null, zones: null, watch: null, video: null, seen: null }; }
  function sum(v) { return v.reduce(function (a, x) { return a + x; }, 0); }
  function most(v) { return v.reduce(function (a, x) { return Math.max(a, x); }, -Infinity); }

  function session(s, max) {
    var r = none(), beat = s.heart, run = s.track && S.speed(s.track, s.recorded);
    if (s.recorded != null) r.played = Math.max(0, s.recorded - s.gap);
    else if (s.film != null) r.played = s.film - (s.paused || 0);
    if (s.kcal != null) r.kcal = s.kcal;
    if (s.metres != null) r.watch = s.metres;
    if (beat) {
      r.mean = sum(beat.bpm) / beat.bpm.length; r.max = most(beat.bpm);
      if (max) {
        r.zones = [0, 0, 0, 0, 0, 0];
        beat.t.forEach(function (t, i) { if (i + 1 < beat.t.length) r.zones[zone(beat.bpm[i], max)] += Math.min(REACH, beat.t[i + 1] - t); });
      }
    }
    if (run && run.moved) { r.video = run.metres; r.seen = run.moved; }                       // chỉ có những điểm lẻ thì chưa đo được quãng nào
    return r;
  }
  /** Nhịp tim trung bình lấy trên mọi số đo, không phải trung bình của các buổi. */
  function total(sessions, max) {
    var all = sessions.map(function (s) { return session(s, max); }), r = none(), n = {}, beats = sessions.filter(function (s) { return s.heart; });
    function has(k) { return all.filter(function (x) { return x[k] != null; }); }
    SUMS.forEach(function (k) { var got = has(k); n[k] = got.length; if (got.length) r[k] = sum(got.map(function (x) { return x[k]; })); });
    if (n.video) r.seen = sum(has('video').map(function (x) { return x.seen; }));
    n.heart = beats.length; n.zones = has('zones').length;
    if (beats.length) {
      r.mean = sum(beats.map(function (s) { return sum(s.heart.bpm); })) / sum(beats.map(function (s) { return s.heart.bpm.length; }));
      r.max = most(has('max').map(function (x) { return x.max; }));
    }
    if (n.zones) r.zones = [0, 1, 2, 3, 4, 5].map(function (z) { return sum(has('zones').map(function (x) { return x.zones[z]; })); });
    r.n = n;
    return r;
  }
  TD.health = {
    session: session, total: total, zone: zone,
    floors: function (max) { return [5, 6, 7, 8, 9].map(function (k) { return Math.ceil(k * max / 10); }); },
    recent: function (sessions, now, days) { return sessions.filter(function (s) { return s.start >= now - days * DAY; }); }
  };
  if (typeof module !== 'undefined') module.exports = TD;
})(typeof window === 'undefined' ? globalThis : window);
