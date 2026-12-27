/* rubik-playground-experiment.js — chạy thí nghiệm: từng bước, lịch sử, Undo / Redo, thống kê, dò vòng lặp, và một lần chạy của batch.
   Xuất: RubikLab.Experiment (thí nghiệm thủ công), RubikLab.batch (nhiều lần chạy, không giữ lịch sử).

   Mỗi mục lịch sử giữ đủ trạng thái của thí nghiệm sau bước ấy (khối, điểm, thống kê cộng dồn, rng), nên Undo, Redo chỉ là dời con trỏ. */
(function (root) {
  'use strict';
  var Lab = root.RubikLab, E = Lab.engine, D = Lab.decision;

  /** Lý do dừng ở một trạng thái, hoặc null. Khối giải xong thì điều kiện nào cũng dừng. */
  function stopReason(state, score, rules, scorer) {
    if (E.isSolved(state)) return 'solved';
    if (rules.stop === 'any-face' && E.solvedFaces(state) > 0) return 'any-face';
    if (rules.stop === 'max-score' && score === scorer.max) return 'max-score';
    return null;
  }
  function shuffled(seed, steps) { var moves = E.shuffle(steps, Lab.random.seed(seed + '|shuffle')).moves; return { moves: moves, state: E.applyAll(E.solved(), moves) }; }
  function tieRng(seed, run) { return Lab.random.seed(seed + '|ties|' + run); }

  function Experiment(rules) {
    this.rules = Object.assign({}, D.DEFAULT_RULES, rules);
    this.last = null;                                        // lần xáo gần nhất: { seed, steps, moves, state }
    this.tieRun = 0;
    this.reset();
  }
  Experiment.prototype = {
    /* ---- Khởi tạo ---- */
    begin: function (state, rng) {
      this.scorer = Lab.scoring.create(this.rules);
      var score = this.scorer.total(state), key = E.key(state);
      this.entries = [{ step: 0, move: null, state: state, key: key, score: score, delta: 0, best: score, solvedFaces: E.solvedFaces(state), rng: rng, unique: 1, repeated: 0, up: 0, same: 0, down: 0, isRepeat: false, ties: 0 }];
      this.visits = new Map([[key, [0]]]);                   // state key → các step đã gặp
      this.cursor = 0; this.memo = null;
    },
    reset: function () { this.origin = 'solved'; this.begin(E.solved(), tieRng('solved', 0)); },
    shuffle: function (seed, steps) {
      this.last = Object.assign({ seed: String(seed), steps: steps }, shuffled(seed, steps));
      this.tieRun = 0; this.restart();
    },
    /** Về đúng trạng thái sau lần xáo gần nhất. newTies: rút dãy phá hoà khác trên cùng khối. */
    restart: function (newTies) {
      if (!this.last) return this.reset();
      if (newTies) this.tieRun++;
      this.origin = 'shuffle'; this.begin(this.last.state, tieRng(this.last.seed, this.tieRun));
    },
    /** Đổi luật. Luật chọn nước đi đổi thì chạy lại từ đầu trên cùng khối: một lần chạy chỉ có một thuật toán. Điều kiện dừng đổi thì giữ nguyên lịch sử. */
    setRules: function (rules) {
      var old = this.rules, now = this.rules = Object.assign({}, old, rules);
      var changed = Object.keys(now).some(function (k) { return k !== 'stop' && now[k] !== old[k]; });
      if (changed) { if (this.origin === 'shuffle') this.restart(); else this.reset(); }
      return changed;
    },

    /* ---- Đọc ---- */
    current: function () { return this.entries[this.cursor]; },
    stop: function () { var e = this.current(); return stopReason(e.state, e.score, this.rules, this.scorer); },
    /** Quyết định tại một mục lịch sử (mặc định: hiện tại). Tính lại từ dữ liệu của mục ấy nên luôn đúng với lúc nó xảy ra. */
    decisionAt: function (i) {
      if (i == null) i = this.cursor;
      if (this.memo && this.memo.i === i) return this.memo.d;
      var e = this.entries[i], visits = this.visits;
      var d = D.decide(e.state, { rules: this.rules, scorer: this.scorer, rng: e.rng, lastMove: e.move, seen: function (key) { var v = visits.get(key); return !!v && v[0] <= i; } });
      if (i === this.cursor) this.memo = { i: i, d: d };
      return d;
    },
    /** Nước sẽ đi khi gọi step(): giao diện hiện đúng thứ này. null khi đã dừng hoặc không còn nước hợp lệ. */
    next: function () { return this.stop() ? null : this.decisionAt().chosen; },
    canUndo: function () { return this.cursor > 0; },
    canRedo: function () { return this.cursor < this.entries.length - 1; },

    /* ---- Đi ---- */
    /** Đúng một bước. false khi không đi được nữa. */
    step: function () {
      var c = this.next();
      if (!c) return false;
      if (this.canRedo()) return this.redo();                // đã Undo: quyết định chỉ phụ thuộc trạng thái đã khôi phục, nên bước tới chính là bước cũ
      var d = this.decisionAt(), p = this.current(), key = E.key(c.state), seen = this.visits.get(key), i = this.cursor + 1;
      this.entries.push({
        step: i, move: c.move, state: c.state, key: key, score: c.score, delta: c.delta, best: Math.max(p.best, c.score), solvedFaces: E.solvedFaces(c.state), rng: d.rng,
        unique: p.unique + (seen ? 0 : 1), repeated: p.repeated + (seen ? 1 : 0), up: p.up + (c.delta > 0 ? 1 : 0), same: p.same + (c.delta === 0 ? 1 : 0), down: p.down + (c.delta < 0 ? 1 : 0),
        isRepeat: !!seen, ties: d.best.length
      });
      if (seen) seen.push(i); else this.visits.set(key, [i]);
      this.cursor = i; this.memo = null;
      return true;
    },
    undo: function () { if (!this.canUndo()) return false; this.cursor--; this.memo = null; return true; },
    redo: function () { if (!this.canRedo()) return false; this.cursor++; this.memo = null; return true; },

    /* ---- Dò vòng lặp, cực đại địa phương (chỉ báo, không đổi cách chọn) ---- */
    diagnose: function (i) {
      if (i == null) i = this.cursor;
      var es = this.entries, e = es[i], rules = this.rules, done = E.isSolved(e.state), out = { terrain: done ? null : D.terrain(this.decisionAt(i)), repeat: null, cycle: null };
      var visits = this.visits.get(e.key).filter(function (s) { return s <= i; });
      if (visits.length < 2) return out;
      function between(a) { return es.slice(a + 1, i + 1).map(function (x) { return x.move; }); }
      var prev = visits[visits.length - 2];
      out.repeat = { step: prev, first: visits[0], gap: i - prev, count: visits.length, moves: between(prev) };
      if (stopReason(e.state, e.score, rules, this.scorer) || !rules.allowRepeat) return out;
      /* Chắc chắn lặp mãi khi mọi thứ quyết định bước sau đều lặp lại: khối (và nước vừa đi, nếu nước ngược bị cấm),
         và không bước nào trong vòng phải rút ngẫu nhiên (luật xác định, hoặc mỗi bước chỉ có một phương án tốt nhất). */
      for (var k = visits.length - 2; k >= 0 && !out.cycle; k--) {
        var a = visits[k], forced = rules.tie === 'first' || es.slice(a + 1, i + 1).every(function (x) { return x.ties === 1; });
        if (!forced) break;
        if (rules.allowReverse || es[a].move === e.move) out.cycle = { from: a, period: i - a, moves: between(a) };
      }
      return out;
    }
  };

  /* ---- BATCH ---- Lần thử thứ i dùng seed "<seed>#<i>"; nhập đúng seed ấy và cùng số bước xáo ở thí nghiệm thủ công thì xem lại được từng bước. */
  function runTrial(cfg, i) {
    var seed = cfg.seed + '#' + i, rules = cfg.rules, scorer = Lab.scoring.create(rules), state = shuffled(seed, cfg.shuffleSteps).state;
    var ctx = { rules: rules, scorer: scorer, rng: tieRng(seed, 0), lastMove: null, seen: function (k) { return seen.has(k); } };
    var seen = new Set([E.key(state)]), score = scorer.total(state), scores = [score];
    var t = { trial: i, seed: seed, initial: score, final: score, best: score, steps: 0, solved: false, reachedMax: score === scorer.max, localMax: false, repeated: false, stop: null, scores: scores };
    for (;;) {
      t.stop = stopReason(state, score, rules, scorer);
      t.solved = E.isSolved(state);
      if (t.solved) break;
      var d = D.decide(state, ctx);
      if (D.terrain(d) === 'peak') t.localMax = true;
      if (t.stop) break;
      if (t.steps >= cfg.maxSteps) { t.stop = 'max-steps'; break; }
      if (!d.chosen) { t.stop = 'no-move'; break; }
      state = d.chosen.state; score = d.chosen.score; ctx.rng = d.rng; ctx.lastMove = d.chosen.move;
      var key = E.key(state);
      if (seen.has(key)) t.repeated = true; else seen.add(key);
      t.steps++; scores.push(score);
      if (score > t.best) t.best = score;
      if (score === scorer.max) t.reachedMax = true;
    }
    t.final = score;
    return t;
  }
  /** Cộng dồn từng lần thử. add(trial), result(). Lần dừng sớm giữ điểm cuối của nó tới hết đường trung bình. */
  function collector(cfg) {
    var max = Lab.scoring.create(cfg.rules).max, hist = new Array(max + 1).fill(0), curve = new Array(cfg.maxSteps + 1).fill(0), rows = [], sum = { solved: 0, max: 0, peak: 0, repeat: 0, initial: 0, final: 0, best: 0, steps: 0 };
    return {
      add: function (t) {
        sum.solved += t.solved; sum.max += t.reachedMax; sum.peak += t.localMax; sum.repeat += t.repeated; sum.initial += t.initial; sum.final += t.final; sum.best += t.best;
        if (t.solved) sum.steps += t.steps;
        hist[t.final]++;
        for (var s = 0; s < curve.length; s++) curve[s] += s < t.scores.length ? t.scores[s] : t.final;
        var row = Object.assign({}, t); delete row.scores; rows.push(row);
      },
      result: function () {
        var n = rows.length || 1;
        return {
          config: cfg, maxScore: max, rows: rows, histogram: hist, meanCurve: curve.map(function (v) { return v / n; }),
          summary: {
            trials: rows.length, solvedRate: sum.solved / n, maxScoreRate: sum.max / n, localMaxRate: sum.peak / n, repeatedRate: sum.repeat / n,
            meanInitial: sum.initial / n, meanFinal: sum.final / n, meanBest: sum.best / n, meanStepsSolved: sum.solved ? sum.steps / sum.solved : null
          }
        };
      }
    };
  }
  var COLUMNS = ['trial', 'seed', 'initial', 'final', 'best', 'steps', 'solved', 'reachedMax', 'localMax', 'repeated', 'stop'];
  function cell(v) { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function toCsv(rows) { return [COLUMNS.join()].concat(rows.map(function (r) { return COLUMNS.map(function (c) { return cell(r[c]); }).join(); })).join('\n') + '\n'; }

  Lab.Experiment = Experiment;
  Lab.batch = { runTrial: runTrial, collector: collector, toCsv: toCsv };
})(typeof self !== 'undefined' ? self : globalThis);
