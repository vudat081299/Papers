/* rubik-playground-decision.js — CHỌN NƯỚC ĐI. Muốn thử chiến lược khác: sửa decide (cách lập danh sách được chọn), lookAhead (cách nhìn trước)
   hoặc selectCandidate (cách phá hoà).
   Từ khối hiện tại A0, thử mọi đường A0 → A1 → A2 → A3. Điểm của một nước đầu là điểm A3 cao nhất mà nó dẫn tới; hiệu điểm là A3 − A0.
   Chọn nước đầu có hiệu cao nhất. Điểm ở A1, A2 không tính vào. rules.commit = 'first': đi một nước ấy rồi nhìn lại từ đầu; 'path': đi hết đường đã chọn rồi mới nhìn lại.
   Hai điều luôn đúng: không nước nào xoay ngược nước ngay trước nó (cả nước thật lẫn nước đang nhìn trước);
   đường nào tới khối full sớm thì kết thúc ở đó, vì thí nghiệm dừng ở đó.
   Hàm thuần: cùng trạng thái, cùng luật, cùng rng thì cùng kết quả; không sửa state.
   Xuất: RubikLab.decision.decide, terrain, DEFAULT_RULES. */
(function (root) {
  'use strict';
  var Lab = root.RubikLab, E = Lab.engine, MOVES = E.MOVES;

  /* Luật của một lần chạy. depth: số nước nhìn trước, tính cả nước sắp đi. commit: xem trên. Ba allow… tắt đi là thêm ràng buộc. */
  var DEFAULT_RULES = { depth: 3, commit: 'first', diagonal: false, allowSameFace: true, allowRepeat: true, allowDecrease: true, tie: 'random', stop: 'all-faces' };

  /* FOLLOW[1 | 0][nước trước]: các nước được đi tiếp. Luôn bỏ nước ngược; allowSameFace tắt thì bỏ cả ba nước của mặt vừa xoay. */
  var FOLLOW = [false, true].map(function (sameFace) {
    return MOVES.map(function (p) { return MOVES.filter(function (m) { return m.name !== p.inverse && (sameFace || m.face !== p.face); }); });
  });

  /** Điểm cao nhất tới được từ `state` (điểm `score`, vừa đi `last`) sau đúng `left` nước nữa. Trả { reach, path }; bằng điểm nhau thì giữ đường tìm thấy trước,
      riêng đường tới khối full thì giữ đường ngắn nhất. */
  function lookAhead(state, score, last, left, follow, scorer) {
    if (!left || E.isFull(state)) return { reach: score, path: [] };
    var next = follow[last.id], top = null, i, m, s;
    if (left === 1) {
      var best = -1, reach = -1;
      for (i = 0; i < next.length; i++) { s = score + scorer.gain(state, next[i]); if (s > reach) { reach = s; best = i; } }
      return { reach: reach, path: [next[best].name] };
    }
    for (i = 0; i < next.length; i++) {
      m = next[i];
      var r = lookAhead(E.applyMove(state, m), score + scorer.gain(state, m), m, left - 1, follow, scorer);
      if (!top || r.reach > top.reach || (r.reach === top.reach && r.path.length + 1 < top.path.length)) top = { reach: r.reach, path: [m.name].concat(r.path) };
    }
    return top;
  }

  /** Phá hoà giữa các phương án tốt nhất. 'first': theo thứ tự cố định của MOVES. 'random': rút một số từ rng, chỉ khi có từ hai phương án. */
  function selectCandidate(best, rules, rng) {
    if (!best.length) return { chosen: null, rng: rng };
    if (rules.tie === 'first' || best.length === 1) return { chosen: best[0], rng: rng };
    var d = Lab.random.below(rng, best.length);
    return { chosen: best[d.value], rng: d.rng };
  }

  /** ctx: { rules, scorer, rng, lastMove: tên nước vừa đi hoặc null, seen(key) → trạng thái đã gặp chưa, plan: các nước còn lại của đường đang đi dở }.
      Trả { score, candidates (đủ 18), topReach, best, chosen, rng, following: đang đi nốt đường cũ, plan: phần còn lại sau nước này }. Mỗi phương án: { move, state, score, delta: A1; reach, gain, path: cuối đường tốt nhất; blocked }.
      blocked: 'reverse' | 'same face' | 'decrease' | 'repeat' khi một luật loại phương án ấy. */
  function decide(state, ctx) {
    var rules = ctx.rules, scorer = ctx.scorer, score = scorer.total(state), last = ctx.lastMove ? E.move(ctx.lastMove) : null, follow = FOLLOW[rules.allowSameFace ? 1 : 0];
    var candidates = MOVES.map(function (m) {
      var next = E.applyMove(state, m), delta = scorer.gain(state, m), s = score + delta, far = lookAhead(next, s, m, rules.depth - 1, follow, scorer);
      var blocked = last && m.name === last.inverse ? 'reverse' : last && !rules.allowSameFace && m.face === last.face ? 'same face' : !rules.allowDecrease && delta < 0 ? 'decrease' : !rules.allowRepeat && ctx.seen(E.key(next)) ? 'repeat' : null;
      return { move: m.name, state: next, score: s, delta: delta, reach: far.reach, gain: far.reach - score, path: [m.name].concat(far.path), blocked: blocked };
    });
    var open = candidates.filter(function (c) { return !c.blocked; });
    var topReach = Math.max.apply(null, open.map(function (c) { return c.reach; }));
    var best = open.filter(function (c) { return c.reach === topReach; }), short = Math.min.apply(null, best.map(function (c) { return c.path.length; }));
    best = best.filter(function (c) { return c.path.length === short; });          // chỉ khác nhau khi có đường tới khối full: lấy đường ngắn nhất
    var planned = ctx.plan && ctx.plan.length ? open.filter(function (c) { return c.move === ctx.plan[0]; })[0] : null;     // nước đã định mà bị một ràng buộc chặn thì bỏ đường cũ, chọn lại
    if (planned) return { score: score, candidates: candidates, topReach: topReach, best: [planned], chosen: planned, rng: ctx.rng, following: true, plan: ctx.plan.slice(1) };
    var pick = selectCandidate(best, rules, ctx.rng);
    return { score: score, candidates: candidates, topReach: topReach, best: best, chosen: pick.chosen, rng: pick.rng, following: false, plan: pick.chosen && rules.commit === 'path' ? pick.chosen.path.slice(1) : [] };
  }

  /** Địa hình quanh một trạng thái. near: xét 18 khối kế bên, 'peak' (tất cả đều thấp hơn), 'plateau' (không tăng được, có khối bằng), hoặc null.
      noGain: nhìn hết tầm mà không đường nào được phép có điểm cao hơn hiện tại. */
  function terrain(decision) {
    var top = Math.max.apply(null, decision.candidates.map(function (c) { return c.delta; }));
    return { near: top < 0 ? 'peak' : top === 0 ? 'plateau' : null, noGain: !(decision.topReach > decision.score) };
  }

  Lab.decision = { DEFAULT_RULES: DEFAULT_RULES, decide: decide, terrain: terrain };
})(typeof self !== 'undefined' ? self : globalThis);
