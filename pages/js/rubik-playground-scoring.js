/* rubik-playground-scoring.js — HÀM TÍNH ĐIỂM. Muốn thử cách chấm khác: sửa facePairs ở file này; mọi phần còn lại
   (chọn nước đi, biểu đồ, thống kê, batch) chỉ gọi scorer nên tự theo.
   Điểm của một mặt = số cặp ô trong facePairs có cùng giá trị. Mặc định: 8 ô ngoài xếp thành vòng, mỗi cặp kề nhau cùng số được 1 điểm;
   tối đa 8 điểm một mặt, 48 điểm cả khối. rules.diagonal: thêm 4 cặp chéo giữa các ô cạnh. Ô giữa (số 4) không nằm trong cặp nào.
   Xuất: RubikLab.scoring.create(rules) → { pairs, face(state, f), total(state), gain(state, move), maxFace, max }.
   Muốn chấm theo kiểu không phải đếm cặp: viết lại face, total, maxFace, và cho gain trả total(sau khi xoay) − total(state). */
(function (root) {
  'use strict';
  var Lab = root.RubikLab = root.RubikLab || {}, E = Lab.engine;
  /*  Ô trong một mặt:  0 1 2
                        3 4 5
                        6 7 8  */
  function facePairs(rules) {
    var ring = [[0, 1], [1, 2], [2, 5], [5, 8], [8, 7], [7, 6], [6, 3], [3, 0]], diagonal = [[1, 3], [1, 5], [3, 7], [5, 7]];
    return rules.diagonal ? ring.concat(diagonal) : ring;
  }
  function same(state, list) {
    var n = 0;
    for (var i = 0; i < list.length; i += 2) n += ((state[list[i]] ^ state[list[i + 1]]) - 1) >>> 31;   // 1 khi hai ô cùng số, không rẽ nhánh nên nhanh
    return n;
  }
  /* Xoay một mặt chỉ làm đổi vài cặp: phần lớn cặp đi cùng nhau tới chỗ mới. Với mỗi nước, ghi sẵn cặp nào mất, cặp nào có thêm (theo ô của khối TRƯỚC khi xoay),
     nên biết điểm sau khi xoay mà không phải xoay. Nhìn trước ba nước phải chấm khoảng 5,000 khối mỗi bước, chỗ này quyết định tốc độ. */
  function changes(pairs) {
    function id(a, b) { return a < b ? a * 54 + b : b * 54 + a; }
    var before = pairs.map(function (p) { return id(p[0], p[1]); });
    return E.MOVES.map(function (m) {
      var after = pairs.map(function (p) { return id(m.source[p[0]], m.source[p[1]]); });
      function only(a, b) { var out = []; a.forEach(function (k) { if (b.indexOf(k) < 0) out.push(Math.floor(k / 54), k % 54); }); return Uint8Array.from(out); }
      return { gone: only(before, after), made: only(after, before) };
    });
  }
  var made = {};
  Lab.scoring = {
    create: function (rules) {
      var key = rules && rules.diagonal ? 'diagonal' : 'ring';
      if (made[key]) return made[key];
      var face = facePairs(rules || {}), pairs = [], perFace = [];
      for (var f = 0; f < 6; f++) { var list = []; face.forEach(function (p) { pairs.push([f * 9 + p[0], f * 9 + p[1]]); list.push(f * 9 + p[0], f * 9 + p[1]); }); perFace.push(Uint8Array.from(list)); }
      var all = Uint8Array.from([].concat.apply([], pairs)), delta = changes(pairs);
      return made[key] = {
        pairs: pairs, maxFace: face.length, max: pairs.length,
        face: function (state, f) { return same(state, perFace[f]); },
        total: function (state) { return same(state, all); },
        /** Điểm đổi bao nhiêu nếu xoay `move` (đối tượng trong MOVES). Bằng đúng total(sau) − total(trước). */
        gain: function (state, move) { var d = delta[move.id]; return same(state, d.made) - same(state, d.gone); }
      };
    }
  };
})(typeof self !== 'undefined' ? self : globalThis);
