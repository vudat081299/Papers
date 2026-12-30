/* pages/js/tennis-fake-iphone-data.js — số liệu của Fake iPhone: rút ngẫu nhiên từng cú thật trong tennis-dashboard-real.json (Silent Impact) rồi xếp thành buổi. Không đụng DOM, không gọi mạng, chạy được bằng Node.
   TD.fake.pool(file) → {pick(các loại cú?) → {row, from: {session, stroke}}, session({id, start, duration, strokes}) → buổi theo SPEC mục 7, past(n, bây giờ) → n buổi cũ}. row: đúng một cú của bộ dữ liệu, không sửa số nào.
   TD.fake.speed(pool) → {add(cú, giờ), at(giờ)}: tốc độ cổ tay ở mọi lúc; quanh một cú là đường cong của cú ấy, giữa hai cú là đoạn đầu, còn chậm, của các cú khác.
   TD.fake.MARK: dấu ở phone_model, để tìm và xoá đúng các buổi trang này tạo. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {}, F = TD.fake = { MARK: 'Fake iPhone' }, DAY = 864e5;
  function any(list) { return list[Math.floor(Math.random() * list.length)]; }
  function between(a, b) { return a + Math.random() * (b - a); }
  function ms(t) { return Math.round(t * 1000) / 1000; }

  F.pool = function (file) {
    var like = file.sessions[0], all = [];
    file.sessions.forEach(function (s, n) { s.strokes.forEach(function (row, i) { all.push({ row: row, from: { session: n + 1, stroke: i + 1 } }); }); });
    var me = { count: all.length, sessions: file.sessions.length, step: like.curve_step_s, from: like.curve_from_s };
    me.pick = function (kinds) { return any(kinds ? all.filter(function (a) { return kinds.indexOf(a.row.kind) >= 0; }) : all); };
    /** strokes: [{t, row}]. Chỉ mã và giờ của cú là của trang này. */
    me.session = function (o) {
      var device = Object.assign({}, like.devices[0], { note: 'Fake iPhone: swings drawn at random from several sessions. ' + like.devices[0].note });
      return Object.assign({}, like, {
        session_id: o.id, started_at: new Date(o.start).toISOString().slice(0, 19) + 'Z', drill: F.MARK, phone_model: F.MARK, synthetic: true, duration_s: ms(o.duration), devices: [device],
        strokes: o.strokes.map(function (s, i) { return Object.assign({}, s.row, { id: o.id.slice(0, 8) + '-' + ('000' + i).slice(-4), t: ms(s.t) }); })
      });
    };
    /** Ba ngày một buổi, buổi cuối là hôm qua; mỗi buổi 60–120 cú, đánh từng đợt 3–8 cú. */
    me.past = function (n, now) {
      return Array.from({ length: n }, function (_, i) {
        var strokes = [], t = 20, want = Math.round(between(60, 120));
        while (strokes.length < want) {
          for (var k = Math.round(between(3, 8)); k > 0 && strokes.length < want; k--) { strokes.push({ t: t, row: me.pick().row }); t += between(2.5, 4.5); }
          t += between(12, 30);
        }
        return me.session({ id: crypto.randomUUID(), start: now - (1 + 3 * (n - 1 - i)) * DAY, duration: t, strokes: strokes });
      });
    };
    return me;
  };

  F.speed = function (pool) {
    var hits = [], calm = 0, row = null, since = 0;
    function curve(c, t) { var i = (t - pool.from) / pool.step, a = Math.floor(i); return i < 0 || a >= c.length - 1 ? null : c[a] + (c[a + 1] - c[a]) * (i - a); }
    return {
      add: function (s, t) { hits = hits.slice(-3).concat({ row: s, t: t }); },
      /** Gọi theo giờ tăng dần. */
      at: function (t) {
        for (var i = hits.length - 1; i >= 0; i--) { var v = curve(hits[i].row.curve, t - hits[i].t); if (v != null) { calm = v; return Math.round(v); } }
        if (!row || t - since >= .3) { row = pool.pick().row; since = t; }
        calm += (curve(row.curve, pool.from + t - since) - calm) * .15;
        return Math.round(calm);
      }
    };
  };
  if (typeof module !== 'undefined') module.exports = TD;
})(typeof window === 'undefined' ? globalThis : window);
