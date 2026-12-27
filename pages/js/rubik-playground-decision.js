/* rubik-playground-decision.js — CHỌN NƯỚC ĐI. Muốn thử chiến lược khác: sửa decide (cách lập danh sách được chọn) hoặc selectCandidate (cách phá hoà).
   Nhìn trước đúng một bước: xoay thử cả 18 hành động trên bản sao, chấm điểm, lấy điểm cao nhất, kể cả khi thấp hơn điểm hiện tại.
   Hàm thuần: cùng trạng thái, cùng luật, cùng rng thì cùng kết quả; không sửa state.
   Xuất: RubikLab.decision.decide, DEFAULT_RULES. */
(function (root) {
  'use strict';
  var Lab = root.RubikLab, E = Lab.engine;

  /* Luật của một lần chạy. Ba allow… tắt đi là thêm ràng buộc; mặc định bật hết = thuật toán gốc. */
  var DEFAULT_RULES = { center: false, diagonal: false, allowReverse: true, allowRepeat: true, allowDecrease: true, tie: 'random', stop: 'solved' };

  /** Phá hoà giữa các phương án cùng điểm cao nhất. 'first': theo thứ tự cố định của MOVES. 'random': rút một số từ rng, chỉ khi có từ hai phương án. */
  function selectCandidate(best, rules, rng) {
    if (!best.length) return { chosen: null, rng: rng };
    if (rules.tie === 'first' || best.length === 1) return { chosen: best[0], rng: rng };
    var d = Lab.random.below(rng, best.length);
    return { chosen: best[d.value], rng: d.rng };
  }

  /** ctx: { rules, scorer, rng, lastMove: tên nước vừa đi hoặc null, seen(key) → trạng thái đã gặp chưa }.
      Trả { score, candidates (đủ 18), topScore, best, chosen, rng }. blocked: 'reverse' | 'repeat' | 'decrease' khi một ràng buộc loại phương án ấy. */
  function decide(state, ctx) {
    var rules = ctx.rules, score = ctx.scorer.total(state), back = ctx.lastMove ? E.move(ctx.lastMove).inverse : null;
    var candidates = E.MOVES.map(function (m) {
      var next = E.applyMove(state, m), s = ctx.scorer.total(next);
      var blocked = !rules.allowReverse && m.name === back ? 'reverse' : !rules.allowDecrease && s < score ? 'decrease' : !rules.allowRepeat && ctx.seen(E.key(next)) ? 'repeat' : null;
      return { move: m.name, state: next, score: s, delta: s - score, blocked: blocked };
    });
    var open = candidates.filter(function (c) { return !c.blocked; });
    var topScore = Math.max.apply(null, open.map(function (c) { return c.score; }));
    var best = open.filter(function (c) { return c.score === topScore; });
    var pick = selectCandidate(best, rules, ctx.rng);
    return { score: score, candidates: candidates, topScore: topScore, best: best, chosen: pick.chosen, rng: pick.rng };
  }

  /** Địa hình quanh một trạng thái, xét cả 18 phương án: 'peak' (mọi phương án đều thấp hơn), 'plateau' (không tăng được, có phương án bằng), hoặc null. */
  function terrain(decision) {
    var top = Math.max.apply(null, decision.candidates.map(function (c) { return c.delta; }));
    return top < 0 ? 'peak' : top === 0 ? 'plateau' : null;
  }

  Lab.decision = { DEFAULT_RULES: DEFAULT_RULES, decide: decide, terrain: terrain };
})(typeof self !== 'undefined' ? self : globalThis);
