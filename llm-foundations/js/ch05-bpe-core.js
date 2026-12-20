/* ch05-bpe-core.js — thuật toán BPE dùng chung cho các hình của chương 05 (ch05-bpe-stepper.js, ch05-granularity.js).
   Đúng Algorithm 1 của Sennrich et al. 2016: đếm cặp kề nhau có trọng số = tần suất từ, quét từ trên xuống, trái sang phải;
   cặp nhiều nhất thắng, hoà → cặp được gặp trước (Map giữ thứ tự chèn, giống max() của Python trên dict).
   Không vẽ gì, không phụ thuộc Kit. Xuất window.CH05_BPE = {CORPORA, EOW, learn, segment, pairs}.
   Kiểm (content/verify/bpe-embedding.md): Sennrich toy → es, est, est</w>, lo, low, ne, new, newest</w>, low</w>, wi;
   "lower" sau 10 lần gộp → low · e · r · </w>. Tiếng Việt đồ chơi → nh 12, nha 9, nha</w> 4, nhanh 3, nhanh</w> 3, nhan 2. */
(function () {
  'use strict';
  var EOW = '</w>';
  var CORPORA = {
    sennrich: { name: 'Sennrich toy', words: [['low', 5], ['lower', 2], ['newest', 6], ['widest', 3]] },
    vi: { name: 'Tiếng Việt không dấu (đồ chơi)', words: [['nha', 4], ['nhanh', 3], ['nhan', 2]] }
  };
  function split(w) { return Array.from(w).concat([EOW]); }
  /** Đếm cặp (Map giữ thứ tự gặp). words: [{sym: [...], f}] → [{a, b, n}] theo thứ tự chèn. */
  function pairs(words) {
    var m = new Map();
    words.forEach(function (w) {
      for (var i = 0; i < w.sym.length - 1; i++) {
        var k = w.sym[i] + '\u0001' + w.sym[i + 1];
        var e = m.get(k);
        if (!e) { e = { a: w.sym[i], b: w.sym[i + 1], n: 0, order: m.size }; m.set(k, e); }
        e.n += w.f;
      }
    });
    return Array.from(m.values());
  }
  function best(ps) {
    var b = null;
    ps.forEach(function (p) { if (!b || p.n > b.n) b = p; });
    return b;
  }
  /** Thay mọi cặp kề (a, b) bằng ab, quét trái sang phải, không chồng lấn (như regex của bài báo). */
  function apply(sym, a, b) {
    var out = [];
    for (var i = 0; i < sym.length; i++) {
      if (i < sym.length - 1 && sym[i] === a && sym[i + 1] === b) { out.push(a + b); i++; }
      else out.push(sym[i]);
    }
    return out;
  }
  /** Học tối đa maxMerges luật. Trả {base: [ký hiệu gốc], states: [{words, pairs, merge}]}; states[k] = sau k lần gộp,
      states[k].pairs = bảng đếm để chọn lần gộp thứ k+1, states[k].merge = luật vừa áp ở lần k (k ≥ 1). */
  function learn(corpus, maxMerges) {
    var words = corpus.words.map(function (w) { return { word: w[0], f: w[1], sym: split(w[0]) }; });
    var base = [];
    words.forEach(function (w) { w.sym.forEach(function (s) { if (base.indexOf(s) < 0) base.push(s); }); });
    var states = [], merges = [];
    for (var k = 0; ; k++) {
      var ps = pairs(words);
      states.push({ words: words, pairs: ps, merge: merges[k - 1] || null });
      if (k >= maxMerges || !ps.length) break;
      var bp = best(ps);
      var rule = { a: bp.a, b: bp.b, n: bp.n, out: bp.a + bp.b };
      merges.push(rule);
      words = words.map(function (w) { return { word: w.word, f: w.f, sym: apply(w.sym, rule.a, rule.b) }; });
    }
    return { base: base, merges: merges, states: states };
  }
  /** Cắt một từ mới bằng k luật đầu tiên, áp đúng thứ tự đã học. Ký tự không có trong base → {unk: true}. */
  function segment(word, model, k) {
    var sym = split(word);
    model.merges.slice(0, k).forEach(function (r) { sym = apply(sym, r.a, r.b); });
    return sym.map(function (s) {
      var unk = s.length === 1 && model.base.indexOf(s) < 0;
      return { s: s, unk: unk };
    });
  }
  window.CH05_BPE = { CORPORA: CORPORA, EOW: EOW, learn: learn, segment: segment, pairs: pairs, best: best };
})();
