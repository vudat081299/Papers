/* So bản mới với bản đang dùng của một file (tab Compare, MDAN-099), thuần: chỗ đổi, chữ đổi trong từng chỗ, ghép bản kết
   quả theo lựa chọn, và doc sau khi lưu (dấu đã đọc, nhận xét).
   compareTexts(a, b, md) = { a, b, segs, changes, alike }: a / b là mảng dòng (chữ nối lại bằng '\n' đúng bằng văn bản);
     segs phủ hết hai bản theo thứ tự: { same: true, rows: [[i, j]] } (dòng giống nhau; -1: chỉ dòng trống lệch bên kia)
     hoặc một chỗ đổi { id, kind: 'edit' | 'add' | 'del', a: [i0, i1), b: [j0, j1), key }. changes: các chỗ đổi. alike:
     phần dòng có chữ của bản mới (0–1) khớp bản cũ. Dòng đếm từ 0.
   Lựa chọn (picks): { key: 'old' | 'new' }; không có là chưa quyết, bản kết quả lấy bản mới. key theo chữ hai bên, nên
   sửa bản đang dùng ở chỗ khác thì lựa chọn không mất; các chỗ đổi giống hệt nhau thì đổi số lượng là bỏ lựa chọn của chúng.
   Khác nhau chỉ ở khoảng trắng cuối dòng, dòng trống, hay số thứ tự của mục danh sách (md, ngoài khối rào) không là chỗ đổi; bản kết quả lấy
   chữ của bản mới.
   Xuất: afterSave, commentsOn, compareTexts, goneComments, mergeTexts, undoSave, wordDiff.
   Dùng: core/anchor.js, core/comments.js, core/review.js, core/text.js. */
import { locate, quoteFrom } from './anchor.js';
import { addComment, partsOf } from './comments.js';
import { hashStr, makeMark, unitsIn } from './review.js';
import { lineOf, lineStarts, oneLine } from './text.js';

/* Nhận xét tự thêm khi giữ bản cũ: agent đang cầm bản mới nên phải được báo. Tiếng Việt như mọi chữ của prompt (MDAN-007). */
var NOTE_MAX = 200;
function clip(s) { s = oneLine(s); return s.length > NOTE_MAX ? s.slice(0, NOTE_MAX) + '…' : s; }
var NOTES = {
  edit: function (now) { return 'Giữ đoạn này như bản cũ. Bản bạn sửa đang là: "' + clip(now) + '"'; },
  del: function () { return 'Thêm lại đoạn này như bản cũ, bản bạn sửa đã xoá nó.'; },
  addAfter: function (now) { return 'Bỏ đoạn bạn đã thêm ngay sau chỗ này: "' + clip(now) + '"'; },
  addBefore: function (now) { return 'Bỏ đoạn bạn đã thêm ngay trước chỗ này: "' + clip(now) + '"'; }
};

/* ── ghép dòng hai bản ── */

function blank(s) { return !/\S/.test(s); }
/* Chữ để so từng dòng: bỏ khoảng trắng cuối; markdown thì số thứ tự của mục danh sách không tính, trừ trong khối rào và khối code
   thụt lề (thụt ≥ 4 cột mà không ở trong danh sách). Rào đóng: cùng ký tự, không ngắn hơn, không có chữ phía sau. */
function lineKeys(lines, md) {
  var fence = '', list = false;
  return lines.map(function (s) {
    s = s.replace(/\s+$/, '');
    if (!md) return s;
    var f = /^\s*(`{3,}|~{3,})(.*)$/.exec(s);
    if (fence) { if (f && !f[2] && f[1][0] === fence[0] && f[1].length >= fence.length) fence = ''; return s; }
    if (/^ {0,3}(?:[-*+]|\d{1,9}[.)])(?:\s|$)/.test(s)) list = true; else if (/^\S/.test(s)) list = false;
    if (!list && /^(?: {4}| {0,3}\t)/.test(s)) return s;
    if (f && !(f[1][0] === '`' && f[2].indexOf('`') >= 0)) { fence = f[1]; return s; }
    return s.replace(/^(\s*)\d{1,9}([.)])(?=\s)/, '$1#$2');
  });
}
function words(s) { return s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []; }
/* Độ giống của hai dòng: tỉ lệ từ chung trên mọi từ (Jaccard). */
function similar(A, B) {
  if (!A.size || !B.size) return 0;
  var n = 0;
  A.forEach(function (w) { if (B.has(w)) n++; });
  return n / (A.size + B.size - n);
}
var SIM_MIN = 0.4, SIM_CELLS = 250000, MAX_CELLS = 4000000;
var EXACT = 300, SIM = 200, BLANK = 20;
/* Mốc của một khoảng: dòng có chữ chỉ có đúng một lần ở mỗi bản, dãy tăng dài nhất (patience). Trả [[i, j]] tăng dần. */
function anchorsIn(ka, kb, a0, a1, b0, b1) {
  var seen = new Map(), out = [];
  for (var i = a0; i < a1; i++) if (ka[i]) { var e = seen.get(ka[i]); if (e) e.na++; else seen.set(ka[i], { na: 1, nb: 0, i: i, j: -1 }); }
  for (var j = b0; j < b1; j++) { var f = kb[j] && seen.get(kb[j]); if (f) { f.nb++; f.j = j; } }
  seen.forEach(function (x) { if (x.na === 1 && x.nb === 1) out.push([x.i, x.j]); });   // Map giữ thứ tự i tăng dần
  var tails = [], prev = [];
  out.forEach(function (p, k) {
    var lo = 0, hi = tails.length;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (out[tails[mid]][1] < p[1]) lo = mid + 1; else hi = mid; }
    prev[k] = lo ? tails[lo - 1] : -1; tails[lo] = k;
  });
  var res = [];
  for (var t = tails.length ? tails[tails.length - 1] : -1; t >= 0; t = prev[t]) res.push(out[t]);
  return res.reverse();
}
/* Khoảng nhỏ không còn mốc: quy hoạch động, cặp giống hệt > cặp gần giống (câu được sửa) > cặp dòng trống. */
function alignGap(ka, kb, a0, a1, b0, b1, put) {
  var n = a1 - a0, m = b1 - b0;
  if (!n || !m || n * m > MAX_CELLS) { put.gap(a0, a1, b0, b1); return; }
  var fuzzy = n * m <= SIM_CELLS, wa = [], wb = [], W = m + 1, S = new Int32Array((n + 1) * W);
  if (fuzzy) {
    for (var x = a0; x < a1; x++) wa.push(new Set(words(ka[x])));
    for (var y = b0; y < b1; y++) wb.push(new Set(words(kb[y])));
  }
  function score(i, j) {
    var s = ka[a0 + i], t = kb[b0 + j];
    if (s === t) return s ? EXACT : BLANK;
    if (!fuzzy || !s || !t) return 0;
    var r = similar(wa[i], wb[j]);
    return r >= SIM_MIN ? Math.round(SIM * r) : 0;
  }
  var pair = new Int32Array(n * m);
  for (var i = n - 1; i >= 0; i--) for (var j = m - 1; j >= 0; j--) {
    var p = pair[i * m + j] = score(i, j), best = Math.max(S[(i + 1) * W + j], S[i * W + j + 1]);
    S[i * W + j] = p && p + S[(i + 1) * W + j + 1] > best ? p + S[(i + 1) * W + j + 1] : best;
  }
  /* Dò lại từ đầu, hoà điểm thì ghép sớm: đoạn thêm ở giữa là [đoạn, dòng trống], không phải [dòng trống, đoạn]. */
  var u = 0, v = 0;
  while (u < n || v < m) {
    var here = S[u * W + v], q = u < n && v < m ? pair[u * m + v] : 0;
    if (q && q + S[(u + 1) * W + v + 1] === here) { put.pair(a0 + u, b0 + v, q === EXACT || q === BLANK); u++; v++; }
    else if (u < n && S[(u + 1) * W + v] === here) { put.gap(a0 + u, a0 + u + 1, b0 + v, b0 + v); u++; }
    else { put.gap(a0 + u, a0 + u, b0 + v, b0 + v + 1); v++; }
  }
}
function align(ka, kb, a0, a1, b0, b1, put) {
  while (a0 < a1 && b0 < b1 && ka[a0] === kb[b0]) put.pair(a0++, b0++, true);
  var tail = 0;
  while (a1 - tail > a0 && b1 - tail > b0 && ka[a1 - tail - 1] === kb[b1 - tail - 1]) tail++;
  a1 -= tail; b1 -= tail;
  var anc = a0 < a1 && b0 < b1 ? anchorsIn(ka, kb, a0, a1, b0, b1) : [];
  if (!anc.length) alignGap(ka, kb, a0, a1, b0, b1, put);
  else {
    anc.forEach(function (p) {
      align(ka, kb, a0, p[0], b0, p[1], put);
      put.pair(p[0], p[1], true);
      a0 = p[0] + 1; b0 = p[1] + 1;
    });
    align(ka, kb, a0, a1, b0, b1, put);
  }
  for (var k = 0; k < tail; k++) put.pair(a1 + k, b1 + k, true);
}

/* Dòng tự đứng một mình (mục danh sách, tiêu đề, hàng bảng): sửa ba mục liền nhau là ba chỗ đổi, không phải một. Dòng của
   đoạn văn xuống hàng cứng thì đi chung một chỗ. */
var UNIT = /^\s*(?:[-*+]|\d{1,9}[.)])\s|^\s{0,3}#{1,6}\s|^\s*\|/;

var memo = [];   // vài kết quả gần nhất: vẽ lại không so lại
export function compareTexts(ta, tb, md) {
  for (var m = 0; m < memo.length; m++) if (memo[m].ta === ta && memo[m].tb === tb && memo[m].md === !!md) return memo[m].val;
  var a = ta.split('\n'), b = tb.split('\n');
  var ka = lineKeys(a, md), kb = lineKeys(b, md);
  var ops = [];   // { a: [i0, i1), b: [j0, j1), t: 'same' | 'sim' | 'gap' }
  align(ka, kb, 0, a.length, 0, b.length, {
    pair: function (i, j, same) { ops.push({ a: [i, i + 1], b: [j, j + 1], t: same ? 'same' : 'sim' }); },
    gap: function (i0, i1, j0, j1) { if (i1 > i0 || j1 > j0) ops.push({ a: [i0, i1], b: [j0, j1], t: 'gap' }); }
  });
  function every(op, fn) { return a.slice(op.a[0], op.a[1]).every(fn) && b.slice(op.b[0], op.b[1]).every(fn); }
  /* Cắt chỗ đổi giữa hai bước liền nhau: cạnh một cặp dòng đã sửa, và bước sau tự đứng một mình hay có dòng trống ngăn. */
  function cuts(x, y) {
    return (x.t === 'sim' || y.t === 'sim') && (every(y, function (l) { return UNIT.test(l); }) || every(x, blank) || every(y, blank));
  }
  var segs = [], cur = null, last = null, nSame = 0;
  ops.forEach(function (op) {
    if (op.t === 'same') {
      if (!cur || !cur.same) segs.push(cur = { same: true, rows: [] });
      cur.rows.push([op.a[0], op.b[0]]);
      if (!blank(b[op.b[0]])) nSame++;
    } else if (cur && !cur.same && !cuts(last, op)) { cur.a[1] = op.a[1]; cur.b[1] = op.b[1]; }
    else segs.push(cur = { a: op.a.slice(), b: op.b.slice() });
    last = op;
  });
  /* Chỗ chỉ khác dòng trống: không phải chỗ đổi, dồn vào phần giống nhau liền trước. */
  var out = [], changes = [], count = {};
  segs.forEach(function (s) {
    if (!s.same) {
      var A = a.slice(s.a[0], s.a[1]), B = b.slice(s.b[0], s.b[1]), ea = A.every(blank), eb = B.every(blank);
      if (!(ea && eb)) {
        var k = hashStr(A.join('\n') + '\u0000' + B.join('\n'));
        count[k] = (count[k] || 0) + 1;
        s.key = [k, count[k]]; s.kind = ea ? 'add' : eb ? 'del' : 'edit'; s.id = changes.length;
        changes.push(s); out.push(s);
        return;
      }
      var rows = [];
      for (var i = s.a[0]; i < s.a[1]; i++) rows.push([i, -1]);
      for (var j = s.b[0]; j < s.b[1]; j++) rows.push([-1, j]);
      s = { same: true, rows: rows };
    }
    var p = out[out.length - 1];
    if (p && p.same) p.rows = p.rows.concat(s.rows); else out.push(s);
  });
  /* Khoá gồm cả tổng số chỗ giống hệt: bớt đi một chỗ thì không biết lựa chọn là của chỗ nào, coi như chưa quyết. */
  changes.forEach(function (s) { s.key = s.key.join(':') + '/' + count[s.key[0]]; });
  var full = b.filter(function (s) { return !blank(s); }).length;
  var val = { a: a, b: b, segs: out, changes: changes, alike: full ? nSame / full : 1 };
  memo.unshift({ ta: ta, tb: tb, md: !!md, val: val }); if (memo.length > 2) memo.pop();
  return val;
}

/* ── chữ đổi trong một chỗ ── */

/* Từ nào đổi giữa hai đoạn: { a, b }, mỗi bên [{ t, ch }] nối lại đúng bằng đoạn. null khi hai đoạn khác nhau quá nửa (tô từng từ
   chỉ thêm rối) hay quá dài. */
var TOK = /\s+|[\p{L}\p{N}\p{M}_]+|[^\s\p{L}\p{N}\p{M}_]/gu, WORD_CELLS = 2000000;
export function wordDiff(sa, sb) {
  var A = sa.match(TOK) || [], B = sb.match(TOK) || [], n = A.length, m = B.length;
  if (!n || !m || n * m > WORD_CELLS) return null;
  function w(t) { return /\s/.test(t) ? 1 : /[\p{L}\p{N}]/u.test(t) ? 4 : 2; }
  var W = m + 1, S = new Int32Array((n + 1) * W), i, j;
  for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) {
    S[i * W + j] = A[i] === B[j] ? w(A[i]) + S[(i + 1) * W + j + 1] : Math.max(S[(i + 1) * W + j], S[i * W + j + 1]);
  }
  var ra = [], rb = [], hit = 0, all = 0;
  A.concat(B).forEach(function (t) { if (w(t) === 4) all++; });
  for (i = 0, j = 0; i < n || j < m;) {
    if (i < n && j < m && A[i] === B[j]) { if (w(A[i]) === 4) hit += 2; ra.push({ t: A[i++], ch: false }); rb.push({ t: B[j++], ch: false }); }
    else if (i < n && (j >= m || S[(i + 1) * W + j] >= S[i * W + j + 1])) ra.push({ t: A[i++], ch: true });
    else rb.push({ t: B[j++], ch: true });
  }
  if (!all || hit / all < 0.5) return null;
  return { a: joinRuns(ra), b: joinRuns(rb) };
}
/* Dấu cách nằm giữa hai từ đổi cũng là đổi (một dải liền), rồi gộp các mảnh cùng loại. */
function joinRuns(rs) {
  var out = [];
  rs.forEach(function (r, k) {
    var ch = r.ch || (!!rs[k - 1] && rs[k - 1].ch && !!rs[k + 1] && rs[k + 1].ch && /^[^\S\n]+$/.test(r.t));
    var p = out[out.length - 1];
    if (p && p.ch === ch) p.t += r.t; else out.push({ t: r.t, ch: ch });
  });
  return out;
}

/* ── kết quả ── */

/* Bản kết quả: { text, at, to }; at[id] = [r0, r1): dòng của chỗ đổi id trong text (rỗng khi chỗ ấy không còn dòng nào);
   to[i]: dòng i của bản cũ (ngoài chỗ đổi) nằm ở dòng nào của text. */
export function mergeTexts(cmp, picks) {
  var out = [], at = [], to = [];
  cmp.segs.forEach(function (s) {
    if (s.same) { s.rows.forEach(function (r) { if (r[0] >= 0) to[r[0]] = out.length; if (r[1] >= 0) out.push(cmp.b[r[1]]); }); return; }
    var r0 = out.length, old = picks[s.key] === 'old';
    out.push.apply(out, old ? cmp.a.slice(s.a[0], s.a[1]) : cmp.b.slice(s.b[0], s.b[1]));
    at[s.id] = [r0, out.length];
  });
  return { text: out.join('\n'), at: at, to: to };
}

/* Nhận xét của bản đang dùng nằm ở chỗ đổi nào: { id nhận xét: [id chỗ đổi] }; không chạm chỗ nào (hay đã mất neo) thì
   không có mục. Tính theo dòng: agent sửa câu khác trong cùng đoạn cũng là đã động tới đoạn ấy. */
export function commentsOn(cmp, text, comments) {
  var out = {};
  comments.forEach(function (c) {
    var ids = [];
    partsOf(c).forEach(function (p) {
      var pos = locate(p, text, true);
      if (!pos) return;
      var l0 = lineOf(text, pos[0]) - 1, l1 = lineOf(text, Math.max(pos[0], pos[1] - 1)) - 1;
      cmp.changes.forEach(function (s) { if (s.a[0] <= l1 && s.a[1] > l0 && ids.indexOf(s.id) < 0) ids.push(s.id); });
    });
    if (ids.length) out[c.id] = ids.sort(function (x, y) { return x - y; });
  });
  return out;
}

/* Nhận xét sẽ bị bỏ khi lưu: { id: true }. Chạm chỗ đổi (hits: kết quả commentsOn), và nhận xét tự thêm của lần lưu trước mà
   người dùng chưa sửa: agent làm theo thì xong, không làm theo thì chỗ ấy lại là chỗ đổi. */
export function goneComments(comments, hits) {
  var out = {};
  comments.forEach(function (c) { if (hits[c.id] || (c.auto && c.auto === c.comment)) out[c.id] = true; });
  return out;
}
/* Nhận xét được giữ: ngữ cảnh và vị trí theo văn bản mới, để đoạn lặp lại nhiều lần vẫn neo đúng bản của nó. Trích ở
   Preview (origin md) chỉ dời rel: prefix / suffix là chữ đã dựng. */
function movePart(p, text, m) {
  var pos = locate(p, text, true), l = pos ? lineOf(text, pos[0]) - 1 : -1;
  if (!pos || m.to[l] === undefined) return;
  var from = pos[0] - lineStarts(text)[l], s = lineStarts(m.text)[m.to[l]] + from, q = text.slice(pos[0], pos[1]), e = s + q.length;
  p.rel = Math.max(0, Math.min(1, (p.rel || 0) + s / Math.max(1, m.text.length) - pos[0] / Math.max(1, text.length)));
  if (p.origin !== 'src' || m.text.slice(s, e) !== q) return;
  p.prefix = m.text.slice(Math.max(0, s - 48), s); p.suffix = m.text.slice(e, e + 48);
}
function moved(c, text, m) {
  c = Object.assign({}, c);
  if (!c.parts) { movePart(c, text, m); return c; }
  c.parts = c.parts.map(function (p) { p = Object.assign({}, p); movePart(p, text, m); return p; });
  return Object.assign(c, { prefix: c.parts[0].prefix, suffix: c.parts[0].suffix, rel: c.parts[0].rel });
}

/* Doc sau khi lưu bản mới: { text, comments, reviews, left, near, open }; doc không bị sửa. left: số đơn vị còn phải đọc;
   near: số chỗ chưa quyết không có đơn vị của nó; open: { key chỗ đổi: [markKey đơn vị để chưa đọc] } (undoSave dùng).
   units(text): đơn vị đọc của một văn bản (core/review.js reviewUnits), [] khi không có (file không phải markdown, thiếu
   mạng): dấu cũ giữ nguyên, left là số chỗ chưa quyết.
   - Dấu đã đọc: mọi đơn vị đã đọc, trừ đơn vị chạm một chỗ đổi chưa quyết. Chỗ ấy không có đơn vị nào (đoạn bị xoá, định nghĩa
     link, chú thích HTML) thì đơn vị ngay trước, không có thì ngay sau: không chỗ chưa quyết nào bị coi là đã đọc.
   - Nhận xét: bỏ theo goneComments, còn lại giữ; mỗi chỗ lấy lại bản cũ thêm một nhận xét báo agent. */
export function afterSave(doc, cmp, picks, units) {
  var m = mergeTexts(cmp, picks), us = units(m.text), gone = goneComments(doc.comments, commentsOn(cmp, doc.text, doc.comments));
  var next = { comments: doc.comments.filter(function (c) { return !gone[c.id]; }).map(function (c) { return moved(c, doc.text, m); }) };
  var open = {}, left = 0, near = 0, wait = {};
  cmp.changes.forEach(function (s) {
    var r = m.at[s.id];
    if (!picks[s.key]) {
      var is = r[1] > r[0] ? unitsIn(us, r[0], r[1] - 1) : [];
      left++;
      if (!is.length && us.length) { is = [nearUnit(us, r[0])]; near++; }
      is.forEach(function (i) { open[i] = true; });
      wait[s.key] = is.map(function (i) { return markKey(makeMark(us, i)); });
    }
    if (picks[s.key] === 'old') addKeepNote(next, m, cmp, s);
  });
  var reviews = us.length ? us.map(function (u, i) { return i; }).filter(function (i) { return !open[i]; }).map(function (i) { return makeMark(us, i); })
    : doc.reviews;
  return { text: m.text, comments: next.comments, reviews: reviews, left: us.length ? Object.keys(open).length : left, near: near, open: wait };
}
/* Đơn vị ngay trước dòng l; không có thì đơn vị đầu. */
function nearUnit(us, l) {
  var k = 0;
  us.forEach(function (u, i) { if (u.b < l) k = i; });
  return k;
}
function markKey(m) { return [m.h, m.p, m.n].join('|'); }
/* Undo một lần lưu: { text, comments, reviews, next } của doc trước khi lưu, cộng việc người dùng làm sau đó. now: doc lúc bấm
   Undo; before: doc trước khi lưu; saved: kết quả afterSave; units như afterSave.
   - Nhận xét: đã sửa thì lấy chữ mới, đã xoá thì vẫn xoá; nhận xét mới, nhận xét tự thêm đã sửa chữ thì giữ.
   - Dấu: khối vừa đánh dấu mà bản cũ cũng có thì đánh dấu; vừa bỏ dấu thì bỏ. Mọi khối của một chỗ đổi vừa đọc xong thì chỗ
     ấy thành đã nhận bản mới. */
export function undoSave(now, before, saved, units) {
  var cur = {}, was = {}, stay = {};
  now.comments.forEach(function (c) { cur[c.id] = c; });
  before.comments.forEach(function (c) { was[c.id] = true; });
  saved.comments.forEach(function (c) { stay[c.id] = true; });
  var comments = before.comments.filter(function (c) { return !stay[c.id] || cur[c.id]; }).map(function (c) {
    return cur[c.id] ? Object.assign({}, c, { comment: cur[c.id].comment }) : c;
  }).concat(now.comments.filter(function (c) { return !was[c.id] && !(c.auto && c.auto === c.comment); }));
  var nowK = new Set(now.reviews.map(markKey)), savedK = new Set(saved.reviews.map(markKey)), hs = {}, n = {};
  now.reviews.forEach(function (m) { if (!savedK.has(markKey(m))) hs[m.h] = true; });
  var reviews = before.reviews.filter(function (m) { return !savedK.has(markKey(m)) || nowK.has(markKey(m)); });
  var had = new Set(reviews.map(function (m) { return m.h; })), us = Object.keys(hs).length ? units(before.text) : [];
  us.forEach(function (u) { n[u.h] = (n[u.h] || 0) + 1; });
  us.forEach(function (u, i) { if (hs[u.h] && n[u.h] === 1 && !had.has(u.h)) reviews.push(makeMark(us, i)); });   // chữ lặp lại: không đoán
  var picks = Object.assign({}, before.next.picks);
  Object.keys(saved.open).forEach(function (k) {
    var ks = saved.open[k];
    if (ks.length && ks.every(function (x) { return nowK.has(x); })) picks[k] = 'new';
  });
  return { text: before.text, comments: comments, reviews: reviews, next: { text: before.next.text, picks: picks } };
}
/* Nhận xét báo agent ở chỗ s giữ bản cũ. Đoạn cũ còn trong kết quả thì neo vào nó; bỏ đoạn agent thêm thì neo vào dòng có
   chữ ngay trước, không có thì ngay sau. */
function addKeepNote(doc, m, cmp, s) {
  var lines = m.text.split('\n'), r = m.at[s.id], now = cmp.b.slice(s.b[0], s.b[1]).join('\n'), a = r[0], b = r[1], note;
  if (s.kind === 'add') {
    for (a = r[0] - 1; a >= 0 && blank(lines[a]);) a--;
    note = NOTES.addAfter(now);
    if (a < 0) { for (a = r[1]; a < lines.length && blank(lines[a]);) a++; note = NOTES.addBefore(now); }
    if (a >= lines.length) return;   // kết quả không còn chữ nào để neo
    b = a + 1;
  } else note = NOTES[s.kind](now);
  var st = lineStarts(m.text), e = b < st.length ? st[b] - 1 : m.text.length;
  var info = quoteFrom(m.text, st[a], e, 'src', '');
  if (info) { addComment(doc, info, note); doc.comments[doc.comments.length - 1].auto = note; }
}
