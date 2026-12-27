/* rubik-playground-engine.js — khối Rubik 3×3×3: trạng thái, phép xoay, xáo, kiểm tra mặt full. Không biết gì về điểm số hay giao diện.
   Chạy được ở trang, Web Worker và Node. Xuất: RubikLab.engine, RubikLab.random.

   TRẠNG THÁI: mảng phẳng 54 số. Ô (mặt f, hàng r, cột c) nằm ở f * 9 + r * 3 + c; mặt theo thứ tự U R F D L B, giá trị 1…6.
   Mỗi mặt đọc như khi nhìn thẳng vào nó từ bên ngoài: U có B ở phía trên, D có F ở phía trên, bốn mặt bên có U ở phía trên.

   LIÊN KẾT VẬT LÝ: mỗi sticker có toạ độ 3D của viên chứa nó và một pháp tuyến. Xoay mặt n là quay mọi viên có pos · n = 1 quanh trục n;
   toạ độ và pháp tuyến quay cùng nhau, nên các sticker của một viên không bao giờ rời nhau. Kết quả ghi thành bảng hoán vị 54 số, tính một lần. */
(function (root) {
  'use strict';
  var Lab = root.RubikLab = root.RubikLab || {};

  /* Trục: x sang phải, y lên trên, z về phía người nhìn. n: pháp tuyến; right, down: hướng cột và hàng khi nhìn thẳng vào mặt. */
  var FACES = [
    { id: 'U', name: 'Up', n: [0, 1, 0], right: [1, 0, 0], down: [0, 0, 1] },
    { id: 'R', name: 'Right', n: [1, 0, 0], right: [0, 0, -1], down: [0, -1, 0] },
    { id: 'F', name: 'Front', n: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0] },
    { id: 'D', name: 'Down', n: [0, -1, 0], right: [1, 0, 0], down: [0, 0, -1] },
    { id: 'L', name: 'Left', n: [-1, 0, 0], right: [0, 0, 1], down: [0, -1, 0] },
    { id: 'B', name: 'Back', n: [0, 0, -1], right: [-1, 0, 0], down: [0, -1, 0] }
  ];
  var TURNS = [{ suffix: '', quarter: 1 }, { suffix: "'", quarter: 3 }, { suffix: '2', quarter: 2 }];

  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function add(a, b, k) { return [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]]; }
  /* Quay v quanh n đúng 90° theo chiều kim đồng hồ khi nhìn từ ngoài vào mặt n. */
  function clockwise(v, n) { return add(cross(v, n), n, dot(v, n)); }

  var STICKERS = [];
  FACES.forEach(function (f) {
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) STICKERS.push({ pos: add(add(f.n, f.right, c - 1), f.down, r - 1), n: f.n });
  });
  function place(s) { return s.pos.join() + '|' + s.n.join(); }
  var AT = {};
  STICKERS.forEach(function (s, i) { AT[place(s)] = i; });

  /* source[i]: sau phép xoay, ô i nhận giá trị đang ở ô source[i]. */
  function quarterTurn(n) {
    var source = STICKERS.map(function (s, i) { return i; });
    STICKERS.forEach(function (s, i) {
      if (dot(s.pos, n) === 1) source[AT[place({ pos: clockwise(s.pos, n), n: clockwise(s.n, n) })]] = i;
    });
    return source;
  }
  function permute(values, source) {
    var out = new Uint8Array(54);
    for (var i = 0; i < 54; i++) out[i] = values[source[i]];
    return out;
  }

  /* 18 hành động, theo thứ tự cố định: U U' U2 R R' R2 F F' F2 D D' D2 L L' L2 B B' B2. */
  var MOVES = [], byName = {};
  FACES.forEach(function (f, face) {
    var q = quarterTurn(f.n);
    TURNS.forEach(function (t) {
      var source = q;
      for (var k = 1; k < t.quarter; k++) source = Array.from(permute(source, q));
      var m = { id: MOVES.length, name: f.id + t.suffix, face: face, quarter: t.quarter, source: source };
      MOVES.push(m); byName[m.name] = m;
    });
  });
  MOVES.forEach(function (m) { m.inverse = MOVES.filter(function (o) { return o.face === m.face && o.quarter === 4 - m.quarter; })[0].name; });

  function solved() { return Uint8Array.from({ length: 54 }, function (_, i) { return Math.floor(i / 9) + 1; }); }
  /** Trạng thái mới sau một phép xoay (tên hoặc đối tượng trong MOVES); không sửa state. */
  function applyMove(state, move) { return permute(state, (typeof move === 'string' ? byName[move] : move).source); }
  function applyAll(state, names) { return names.reduce(applyMove, state); }
  function parse(text) {
    return text.trim().split(/\s+/).filter(Boolean).map(function (s) { if (!byName[s]) throw new Error('unknown move ' + s); return s; });
  }
  function inverse(names) { return names.slice().reverse().map(function (s) { return byName[s].inverse; }); }
  function key(state) { return state.join(''); }
  /* ĐỊNH NGHĨA FULL — chỗ duy nhất. Mặt full: 8 ô ngoài cùng một số. Khối full: cả 6 mặt full. Ô giữa (số 4 trong mặt) không bao giờ được đọc. */
  var OUTER = [0, 1, 2, 3, 5, 6, 7, 8];
  function isFaceFull(state, f) {
    for (var i = 1; i < 8; i++) if (state[f * 9 + OUTER[i]] !== state[f * 9]) return false;
    return true;
  }
  function fullFaces(state) {
    var n = 0;
    for (var f = 0; f < 6; f++) if (isFaceFull(state, f)) n++;
    return n;
  }
  function isFull(state) {
    for (var f = 0; f < 6; f++) if (!isFaceFull(state, f)) return false;
    return true;
  }
  /** Chuỗi xoay ngẫu nhiên, không xoay hai lần liền cùng một mặt. Trả { moves, rng }: rng là trạng thái bộ sinh số sau khi xáo. */
  function shuffle(steps, rng) {
    var moves = [], last = -1;
    while (moves.length < steps) {
      var d = random.below(rng, 18); rng = d.rng;
      if (MOVES[d.value].face === last) continue;
      last = MOVES[d.value].face; moves.push(MOVES[d.value].name);
    }
    return { moves: moves, rng: rng };
  }

  /* SỐ NGẪU NHIÊN CÓ SEED — mulberry32 viết thành hàm thuần: trạng thái là một số 32 bit, đưa vào và nhận ra cùng kết quả,
     nên lưu lại, Undo và chạy lại đều chính xác. */
  var random = {
    /** Chữ hoặc số bất kỳ → trạng thái ban đầu (FNV-1a). */
    seed: function (text) {
      var h = 0x811c9dc5;
      String(text).split('').forEach(function (ch) { h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193); });
      return h >>> 0;
    },
    /** Số nguyên trong [0, n). */
    below: function (rng, n) {
      rng = (rng + 0x6D2B79F5) >>> 0;
      var t = rng;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return { value: Math.floor(((t ^ (t >>> 14)) >>> 0) / 4294967296 * n), rng: rng };
    }
  };

  Lab.random = random;
  Lab.engine = {
    FACES: FACES, STICKERS: STICKERS, MOVES: MOVES, move: function (name) { return byName[name]; },
    solved: solved, applyMove: applyMove, applyAll: applyAll, parse: parse, inverse: inverse, key: key,
    isFaceFull: isFaceFull, fullFaces: fullFaces, isFull: isFull, shuffle: shuffle
  };
})(typeof self !== 'undefined' ? self : globalThis);
