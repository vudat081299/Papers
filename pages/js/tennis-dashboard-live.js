/* pages/js/tennis-dashboard-live.js — hỏi dòng `live` của tài khoản (tennis-tracking/docs/SPEC.md, mục 8): 0.5 giây một lần khi đang đánh, 2 giây một lần khi chờ, dừng khi tab ẩn, mỗi lúc một lượt hỏi. Không đụng DOM.
   TD.liveFeed({changed(me)}) → me: {state, now, restart()}. state: none, playing, lost (quá 15 giây không có tin), over. now: dòng mới nhất đã đọc bằng TD.liveRow, hoặc null.
   TD.liveRow(data) → {session, start, over, swing, bpm, count, every, curve: {to, step, v}, strokes: [{id, t, at, kind, swing, settled}]} hoặc null. kind null: tên còn đang tới; đã chốt mà vẫn không có tên thì là unknown. every: Watch gửi mỗi mấy giây; dòng cũ không ghi thì là 0.2. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {}, FAST = 500, SLOW = 2000, LOST = 15e3, WAIT = 4000;
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }

  TD.liveRow = function (d) {
    if (!d || typeof d !== 'object' || d.v !== 1 || !d.session_id) return null;
    var c = d.curve, swing = d.measures_swing !== false;
    return { session: d.session_id, start: Date.parse(d.started_at) || null, over: d.state === 'over', swing: swing, bpm: num(d.bpm), count: num(d.count), every: num(d.every_s) > 0 ? d.every_s : .2,
      curve: swing && c && Array.isArray(c.dps) && num(c.to_s) != null && num(c.step_s) > 0 ? { to: c.to_s, step: c.step_s, v: c.dps.map(num) } : null,
      strokes: (Array.isArray(d.strokes) ? d.strokes : []).filter(function (s) { return s && s.id != null && s.kind !== 'none'; }).map(function (s) {
        return { id: String(s.id), t: num(s.t_s), at: num(s.at), kind: s.kind == null ? (s.settled === false ? null : 'unknown') : TD.KINDS.indexOf(s.kind) < 0 ? 'unknown' : s.kind, swing: swing ? num(s.swing_dps) : null, settled: s.settled !== false };
      }) };
  };

  TD.liveFeed = function (o) {
    var me = { state: 'none', now: null, restart: restart }, user = null, turn = 0, busy = false, timer = 0, stamp = null, heard = 0, seen = false, asked = 0;
    function set(state) { if (me.state !== state) { me.state = state; return true; } return false; }
    function restart() { user = TD.cloud.user(); turn++; busy = false; clearTimeout(timer); me.state = 'none'; me.now = null; stamp = null; seen = false; o.changed(me); tick(); }
    function tick() {
      clearTimeout(timer);
      if (!user || busy || document.hidden) return;
      var mine = turn, began = performance.now();
      busy = true;
      TD.cloud.get('live?select=updated_at,data', WAIT).then(function (rows) { if (mine === turn) take(rows[0]); }, function (e) { if (mine === turn && !e.code) console.error(e); }).then(function () {
        if (mine !== turn) return;
        busy = false;
        if (me.state === 'playing' && performance.now() - heard > LOST && set('lost')) o.changed(me);
        timer = setTimeout(tick, Math.max(30, (me.state === 'playing' ? FAST : SLOW) - (performance.now() - began)));
      });
    }
    /** Đồng hồ của máy chủ và máy này có thể lệch, nên dấu hiệu đang đánh là updated_at có đổi giữa hai lần hỏi; giờ tuyệt đối chỉ dùng ở lần hỏi đầu và khi đã lâu không hỏi (tab bị ẩn, mất mạng). */
    function take(row) {
      var known = seen, first = !known || performance.now() - asked > LOST, fresh = row && row.updated_at !== stamp, now = row ? TD.liveRow(row.data) : null;
      seen = true; asked = performance.now();
      if (!now) { stamp = null; me.now = null; if (set('none')) o.changed(me); return; }
      if (!fresh) return;
      stamp = row.updated_at;
      if (first && !(known && now.over) && Math.abs(Date.now() - Date.parse(stamp)) > LOST) { me.now = now; return; }  // dòng cũ còn nằm lại; buổi vừa xem mà đã xong thì vẫn báo
      heard = performance.now(); me.now = now; me.state = now.over ? 'over' : 'playing';
      o.changed(me);
    }
    document.addEventListener('visibilitychange', tick);
    addEventListener('online', tick);
    return me;
  };
  if (typeof module !== 'undefined') module.exports = TD;
})(typeof window === 'undefined' ? globalThis : window);
