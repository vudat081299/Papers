/* rubik-playground-scoring.js — HÀM TÍNH ĐIỂM. Muốn thử cách chấm khác: sửa calculateFaceScore và maxFaceScore ở file này; mọi phần còn lại
   (chọn nước đi, biểu đồ, thống kê, batch) chỉ gọi scorer nên tự theo.
   Mặc định: 8 ô ngoài tâm xếp thành vòng, mỗi cặp kề nhau cùng giá trị được 1 điểm; tối đa 8 điểm một mặt, 48 điểm cả khối. Ô tâm không được đọc.
   rules.center: thêm 4 cặp tâm – cạnh. rules.diagonal: thêm 4 cặp chéo giữa các ô cạnh (kèm 4 cặp tâm – góc khi bật cả center).
   Xuất: RubikLab.scoring.create(rules) → { face(state, f), total(state), maxFace, max }. */
(function (root) {
  'use strict';
  var Lab = root.RubikLab = root.RubikLab || {};
  /*  Ô trong một mặt:  0 1 2
                        3 4 5
                        6 7 8  */
  var ring = [0, 1, 2, 5, 8, 7, 6, 3];
  var CENTER_EDGE = [[4, 1], [4, 3], [4, 5], [4, 7]], EDGE_EDGE = [[1, 3], [1, 5], [3, 7], [5, 7]], CENTER_CORNER = [[4, 0], [4, 2], [4, 6], [4, 8]];

  function extraPairs(rules) {
    return [].concat(rules.center ? CENTER_EDGE : [], rules.diagonal ? EDGE_EDGE : [], rules.center && rules.diagonal ? CENTER_CORNER : []);
  }
  /** Điểm của mặt bắt đầu ở ô `at` trong mảng 54 số. */
  function calculateFaceScore(state, at, extra) {
    var score = 0;
    for (var i = 0; i < 8; i++) if (state[at + ring[i]] === state[at + ring[(i + 1) % 8]]) score++;
    for (var k = 0; k < extra.length; k++) if (state[at + extra[k][0]] === state[at + extra[k][1]]) score++;
    return score;
  }
  function maxFaceScore(extra) { return ring.length + extra.length; }

  Lab.scoring = {
    create: function (rules) {
      var extra = extraPairs(rules || {}), maxFace = maxFaceScore(extra);
      return {
        maxFace: maxFace, max: 6 * maxFace,
        face: function (state, f) { return calculateFaceScore(state, f * 9, extra); },
        total: function (state) {
          var sum = 0;
          for (var f = 0; f < 6; f++) sum += calculateFaceScore(state, f * 9, extra);
          return sum;
        }
      };
    }
  };
})(typeof self !== 'undefined' ? self : globalThis);
