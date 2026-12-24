/* fields/languages/js/parse.js — phần đọc cú pháp và tính toán, không đụng DOM: Kit.langParse. Lỗi dữ liệu: ném {bad: 'câu báo'} (data-figure hiện ngay trong hình).
   ruby('{你|nǐ}好')            → [{t, r}]                  chữ và cách đọc phía trên
   plain('{你|nǐ}[好](1)')      → '你好'                     bỏ mọi dấu cú pháp
   marks('a [b](1) c')          → ['a ', {t: 'b', i: 0}, ' c']   chỗ gắn với mục thứ i
   form('d*ue*rm|o')            → [{t, end, odd}]          | trước đuôi, *…* chỗ bất quy tắc
   align(morphemes, gloss)      → [[{sep, m, g}]]          ghép từng từ, từng hình vị theo quy tắc Leipzig
   abbr('1PL.POSS')             → ['ngôi một', …]          nghĩa các ký hiệu ngữ pháp trong một gloss
   tree('[S [NP Mary] …]')      → {label, sub, kids | word, wordSub, roof, words: [đầu, cuối]}
   place(tree, đo, gap)         → bề rộng; đặt node.x, node.depth
   feet('Shall *I | com-*pare') → [[{t, on, glue}]]        chân thơ, âm tiết nhấn
   foot([false, true])          → 'iamb'; metre(lines) → {foot, counts, name}
   tone('người')                → {name: 'huyền', flat: true}   thanh và bằng / trắc
   couplets(lines)              → {rule, rhymes, odd}      luật lục bát
   contour('3ˀ5')               → {levels, breaks, stop}   chữ số Chao */
Kit.define('lang-parse', function () {
  'use strict';
  function bad(msg) { throw { bad: msg }; }
  var P = {};

  P.ruby = function (s) {
    var out = [], re = /\{([^{}|]+)\|([^{}|]+)\}|[^{]+|\{/g, m;
    while ((m = re.exec(String(s)))) out.push(m[1] ? { t: m[1], r: m[2] } : { t: m[0] });
    return out;
  };
  P.marks = function (s) {
    var out = [], at = 0;
    String(s).replace(/\[([^\[\]]+)\]\((\d+)\)/g, function (all, t, n, i) {
      if (i > at) out.push(s.slice(at, i));
      out.push({ t: t, i: n - 1 }); at = i + all.length;
    });
    if (at < s.length) out.push(s.slice(at));
    out.forEach(function (x) { if (typeof x === 'string' && /\]\(\d*\)/.test(x)) bad('"' + s + '": chỗ đánh dấu viết [chữ](số), không lồng nhau, không để trống.'); });
    return out;
  };
  P.plain = function (s) { return String(s).replace(/\{([^{}|]+)\|[^{}|]+\}/g, '$1').replace(/\[([^\[\]]+)\]\(\d+\)/g, '$1').replace(/\*\*/g, ''); };

  P.form = function (s) {
    var out = [], end = false, odd = false, t = '';
    function put() { if (t) out.push({ t: t, end: end, odd: odd }); t = ''; }
    String(s).split('').forEach(function (c) {
      if (c === '|') { put(); end = true; } else if (c === '*') { put(); odd = !odd; } else t += c;
    });
    put();
    if (odd) bad('"' + s + '": thiếu một dấu * đóng.');
    return out;
  };

  /* ---- Gloss ---- */
  function morphs(w) { var out = [{ sep: '', t: '' }]; w.split('').forEach(function (c) { if (/[-=~]/.test(c)) out.push({ sep: c, t: '' }); else out[out.length - 1].t += c; }); return out; }
  P.align = function (m, g) {
    var a = String(m).trim().split(/\s+/), b = String(g).trim().split(/\s+/);
    if (a.length !== b.length) bad('Dòng hình vị có ' + a.length + ' từ, dòng gloss có ' + b.length + ' từ: hai dòng phải khớp từng từ.');
    return a.map(function (w, i) {
      var x = morphs(w), y = morphs(b[i]);
      if (x.length !== y.length || x.some(function (s, k) { return s.sep !== y[k].sep; })) bad('Từ ' + (i + 1) + ': "' + w + '" và "' + b[i] + '" phải có cùng số dấu - = ~, cùng thứ tự.');
      return x.map(function (s, k) { return { sep: s.sep, m: s.t, g: y[k].t }; });
    });
  };
  var ABBR = {};
  ('1 ngôi một|2 ngôi hai|3 ngôi ba|SG số ít|DU số đôi|PL số nhiều|M giống đực|F giống cái|N giống trung|A chủ thể của động từ ngoại động|S chủ thể của động từ nội động|P bị thể của động từ ngoại động|' +
    'ABL ly cách|ABS tuyệt đối cách|ACC đối cách|ADJ tính từ|ADV trạng từ|AGR hoà hợp|ALL hướng cách|ANTIP phản bị động|APPL thể ứng dụng (applicative)|ART mạo từ|AUX trợ động từ|BEN lợi cách|CAUS gây khiến|CLF loại từ|COM liên đới cách|' +
    'COMP từ dẫn mệnh đề phụ|COMPL hoàn tất|COND điều kiện|COP hệ từ|CVB phó động từ (converb)|DAT tặng cách|DECL trần thuật|DEF xác định|DEM chỉ định|DET định từ|DIST xa|DISTR phân phối|DUR kéo dài|ERG khiển cách|EXCL loại trừ người nghe|' +
    'FOC tiêu điểm|FUT tương lai|GEN sở hữu cách|IMP mệnh lệnh|INCL gồm cả người nghe|IND trực thuyết|INDF không xác định|INF nguyên thể|INS công cụ cách|INTR nội động|IPFV chưa hoàn thành|IRR phi hiện thực|LOC vị trí cách|' +
    'NEG phủ định|NMLZ danh hoá|NOM chủ cách|OBJ tân ngữ|OBL gián cách|PASS bị động|PFV hoàn thành|POSS sở hữu|PRED vị ngữ|PRF dĩ thành|PROG tiếp diễn|PROH cấm đoán|PROX gần|PRS hiện tại|PST quá khứ|PTCP phân từ|PURP mục đích|' +
    'Q nghi vấn|QUOT trích dẫn|RECP tương hỗ|REFL phản thân|REL quan hệ|RES kết quả|SBJ chủ ngữ|SBJV giả định|TOP đề ngữ|TR ngoại động|VOC hô cách')
    .split('|').forEach(function (s) { var i = s.indexOf(' '); ABBR[s.slice(0, i)] = s.slice(i + 1); });
  /** Ký hiệu ngữ pháp trong một gloss; own: bảng thêm của người dùng {"HON": "kính ngữ"}. Phần chữ thường (nghĩa từ vựng) bỏ qua. */
  P.abbr = function (g, own) {
    var out = [];
    String(g).split(/[.<>:\\\/]/).forEach(function (p) {
      var m;
      if (own && own[p]) out.push(own[p]);
      else if (ABBR[p]) out.push(ABBR[p]);
      else if ((m = /^([123])([A-Z]+)$/.exec(p))) { out.push(ABBR[m[1]]); if (own && own[m[2]] || ABBR[m[2]]) out.push(own && own[m[2]] || ABBR[m[2]]); }
    });
    return out;
  };

  /* ---- Cây cú pháp ---- */
  function sub(s) { var m = /^(.+)_([A-Za-z0-9]+)$/.exec(s); return m ? [m[1], m[2]] : [s, '']; }
  P.tree = function (src) {
    var tok = String(src).match(/\[|\]|[^\s\[\]]+/g) || [], i = 0, n = 0;
    function word(list) {
      var one = list.length === 1 ? sub(list[0]) : [list.join(' '), ''], a = n;
      n += list.length;
      return { word: one[0], wordSub: one[1], words: [a, n - 1], many: list.length > 1, kids: [] };
    }
    function node() {
      i++;                                          // qua dấu [
      if (tok[i] == null || tok[i] === '[' || tok[i] === ']') bad('Sau mỗi dấu [ cần tên nút, ví dụ [NP …].');
      var name = tok[i++], roof = /.\^$/.test(name), l = sub(name.replace(/(.)\^$/, '$1')), me = { label: l[0], sub: l[1], kids: [] }, run = [];
      function flush() { if (run.length) me.kids.push(word(run)); run = []; }
      while (i < tok.length && tok[i] !== ']') { if (tok[i] === '[') { flush(); me.kids.push(node()); } else run.push(tok[i++]); }
      if (tok[i] !== ']') bad('Cây thiếu dấu ] đóng cho nút ' + me.label + '.');
      i++; flush();
      if (!me.kids.length) bad('Nút ' + me.label + ' chưa có từ hay nút con nào.');
      var only = me.kids.length === 1 && me.kids[0];
      me.roof = !!(only && only.word != null && (roof || (only.many && /(P|')$/.test(me.label))));    // cụm viết gọn: vẽ mái tam giác
      me.words = [me.kids[0].words[0], me.kids[me.kids.length - 1].words[1]];
      return me;
    }
    if (tok[0] !== '[') bad('Cây phải bắt đầu bằng dấu [.');
    var root = node();
    if (i < tok.length) bad(tok[i] === ']' ? 'Cây thừa dấu ].' : 'Mọi nút phải nằm trong một gốc duy nhất.');
    return root;
  };
  P.leaves = function (n) { return n.word != null ? [n] : [].concat.apply([], n.kids.map(P.leaves)); };
  P.text = function (n) { return P.leaves(n).map(function (l) { return l.word; }).join(' '); };
  /** Đặt chỗ: lá xếp từ trái sang, nút cha ở giữa con đầu và con cuối. size(node) → bề rộng chữ. Trả {w, depth}. */
  P.place = function (root, size, gap) {
    var deep = 0;
    function shift(n, d) { n.x += d; n.kids.forEach(function (k) { shift(k, d); }); }
    function go(n, x, d) {      // đặt cây con bắt đầu từ x, trả bề rộng
      n.depth = d; deep = Math.max(deep, d);
      var own = size(n), w = 0;
      n.kids.forEach(function (k, i) { w += (i ? gap : 0) + go(k, x + w + (i ? gap : 0), d + 1); });
      if (!n.kids.length) { n.x = x + own / 2; return own; }
      n.x = (n.kids[0].x + n.kids[n.kids.length - 1].x) / 2;
      var left = x - (n.x - own / 2), right;
      if (left > 0) { shift(n, left); w += left; }
      right = n.x + own / 2 - (x + w);
      return right > 0 ? w + right : w;
    }
    return { w: go(root, 0, 0), depth: deep };
  };

  /* ---- Thơ ---- */
  P.feet = function (s) {
    var feet = [[]], join = false, last = null;
    (String(s).replace(/(^|\s)-+(?=\s|$)/g, '$1–').match(/\||\s+|-|\*?[^\s|*-]+/g) || []).forEach(function (t) {
      var f = feet[feet.length - 1];
      if (t === '|') { if (f.length) feet.push([]); } else if (t === '-') join = true; else if (last && !/[\p{L}\p{N}]/u.test(t)) { if (t.trim()) last.t += ' ' + t; }      // gạch ngang, dấu câu đứng riêng: không phải một tiếng
      else if (/\S/.test(t)) { f.push(last = { t: t.replace('*', ''), on: t[0] === '*', glue: join }); join = false; }
    });
    return feet.filter(function (f) { return f.length; });
  };
  var FEET = { '01': ['iamb', 'iambic'], '10': ['trochee', 'trochaic'], '11': ['spondee', 'spondaic'], '00': ['pyrrhic', 'pyrrhic'], '001': ['anapest', 'anapestic'], '100': ['dactyl', 'dactylic'], '010': ['amphibrach', 'amphibrachic'] };
  var LEN = ['', 'monometer', 'dimeter', 'trimeter', 'tetrameter', 'pentameter', 'hexameter', 'heptameter', 'octameter'];
  function key(f) { return f.map(function (s) { return (s.on === undefined ? s : s.on) ? 1 : 0; }).join(''); }
  P.foot = function (f) { var x = FEET[key(f)]; return x ? x[0] : ''; };
  P.metre = function (lines) {
    var n = {}, len = {}, best = '';
    lines.forEach(function (l) { len[l.length] = (len[l.length] || 0) + 1; l.forEach(function (f) { var k = key(f); if (FEET[k]) { n[k] = (n[k] || 0) + 1; if (!best || n[k] > n[best]) best = k; } }); });
    var often = Object.keys(len).map(Number).filter(function (c) { return len[c] * 4 >= lines.length && LEN[c]; }).sort(function (a, b) { return len[b] - len[a] || b - a; });     // khổ thơ dài ngắn xen kẽ: nêu mọi cỡ dòng
    return { foot: best ? FEET[best][0] : '', counts: often, name: best && often.length ? FEET[best][1] + ' ' + often.map(function (c) { return LEN[c]; }).join(' and ') : '' };
  };
  var TONES = { '\u0300': 'huyền', '\u0301': 'sắc', '\u0309': 'hỏi', '\u0303': 'ngã', '\u0323': 'nặng' };
  P.tone = function (w) {
    var m = /[\u0300\u0301\u0309\u0303\u0323]/.exec(String(w).normalize('NFD')), name = m ? TONES[m[0]] : 'ngang';
    return { name: name, flat: name === 'ngang' || name === 'huyền' };
  };
  /** Lục bát: tiếng 2, 4, 6 (và 8) phải bằng, trắc, bằng (bằng); tiếng 6 câu lục vần với tiếng 6 câu bát, tiếng 8 câu bát vần với tiếng 6 câu lục sau. lines: [[tiếng]]. */
  P.couplets = function (lines) {
    var rhymes = [], odd = [];
    lines.forEach(function (l, i) {
      var want = i % 2 ? 8 : 6;
      if (l.length !== want) bad('Lục bát: dòng ' + (i + 1) + ' có ' + l.length + ' tiếng, cần ' + want + '.');
      [[2, true], [4, false], [6, true], [8, true]].forEach(function (r) { if (r[0] <= want && P.tone(l[r[0] - 1]).flat !== r[1]) odd.push([i, r[0] - 1]); });
      if (i % 2) { rhymes[rhymes.length - 1].push([i, 5]); rhymes.push([[i, 7]]); }
      else if (i) rhymes[rhymes.length - 1].push([i, 5]); else rhymes.push([[0, 5]]);
    });
    return { rhymes: rhymes.filter(function (g) { return g.length > 1; }), odd: odd };
  };

  /* ---- Thanh điệu ---- */
  P.contour = function (s) {
    var levels = [], breaks = [], stop = false;
    String(s).split('').forEach(function (c) {
      if (/[1-5]/.test(c)) levels.push(+c);
      else if (c === 'ˀ' || c === '?' || c === 'ʔ') breaks.push(levels.length - 1);
      else if (/\S/.test(c)) bad('"' + s + '": đường thanh điệu ghi bằng chữ số 1 đến 5 (5 cao nhất), ˀ là chỗ thanh hầu tắc lại.');
    });
    if (!levels.length) bad('Thanh điệu cần "contour", ví dụ "35".');
    if (breaks[breaks.length - 1] === levels.length - 1) { breaks.pop(); stop = true; }
    if (levels.length === 1) levels.push(levels[0]);
    return { levels: levels, breaks: breaks, stop: stop };
  };
  return P;
});
