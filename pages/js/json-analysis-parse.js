/* pages/js/json-analysis-parse.js — đọc JSON kể cả khi hỏng, viết lại thành chữ, đếm. Không đụng DOM: chạy được trong Node (pages/tools/verify-json-analysis.py).
   Cây nút: {t:'obj', children:[{key, node, dup}]} · {t:'arr', children:[node]} · {t:'str', v} · {t:'num', raw} · {t:'bool', v} · {t:'null'} · {t:'lit', raw} (NaN, undefined…).
   Số giữ nguyên chữ số trong raw, nên số lớn hơn 2^53 không bị làm tròn.
   Chỗ đã sửa: {start, end, cls, key, args, insert}. cls: ins (chữ thêm vào) · removed (bỏ qua) · changed (viết lại cho đúng) · info (ghi chú, không có vị trí). key: tên câu trong texts.repairs.
   Xuất: JA.parse(src) → {node, notes, capped, strict, empty, tooDeep}, JA.stringify(node, pretty), JA.stats(node), JA.numKey(raw), JA.scalar(node). */
(function (root) {
  'use strict';
  var CAP = 800, MAX_DEPTH = 800;
  var JSON_NUM = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
  var CLOSERS = { '"': '"', "'": "'", '`': '`', '“': '“”"', '”': '“”"', '„': '“”"', '‘': '‘’\'', '’': '‘’\'' };
  var ESC = { b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
  var CLOCK = /^(?:\d{4}-\d\d-\d\d[T ])?\d{1,2}:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:?\d\d)?(?![\w:])/;
  var LITS = { undefined: 1, nan: 1, none: 1, infinity: 1, '+infinity': 1, '-infinity': 1 };

  function isWs(c) { return c === ' ' || c === '\n' || c === '\r' || c === '\t' || c === '\f' || c === '\v' || c === '\u00a0' || c === '\ufeff' || c === '\u200b' || c === '\u2028' || c === '\u2029'; }
  function isDelim(c) { return c === '{' || c === '}' || c === '[' || c === ']' || c === ':' || c === ',' || c === '='; }

  /** Số dạng thập phân → khoá so sánh chính xác: 1.0 = 1, 1e2 = 100, 9007199254740993 ≠ 9007199254740992. */
  function numKey(raw) {
    var m = /^(-?)(\d+)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(raw);
    if (!m) return raw;
    var digits = (m[2] + (m[3] || '')).replace(/^0+/, ''), exp = Number(m[4] || 0) - (m[3] || '').length, cut = digits.replace(/0+$/, '');
    if (!cut) return '0';
    return m[1] + cut + 'e' + (exp + digits.length - cut.length);
  }

  function loose(src) {
    var i = 0, n = src.length, notes = [], capped = false, depth = 0, inArr = 0, big = [];

    function push(a) { if (notes.length >= CAP) capped = true; else notes.push(a); }
    function span(key, a, b, cls, args) { push({ start: a, end: Math.min(n, Math.max(b, a + 1)), cls: cls || 'changed', key: key, args: args || {} }); }
    function ins(key, at, text, args) { push({ start: at, end: at, insert: text, cls: 'ins', key: key, args: args || {} }); }
    function info(key, args) { push({ start: null, end: null, cls: 'info', key: key, args: args || {} }); }
    function cut(s) { return s.length > 40 ? s.slice(0, 40) + '…' : s; }
    function comment(at) { return src[at] === '/' && (src[at + 1] === '/' || src[at + 1] === '*'); }
    function wordEnd(c, at) { return isDelim(c) || isWs(c) || CLOSERS[c] || comment(at); }

    function skipWs() {
      while (i < n) {
        if (isWs(src[i])) { i++; continue; }
        if (!comment(i)) break;
        var from = i, line = src[i + 1] === '/', stop = src.indexOf(line ? '\n' : '*/', i + 2);
        i = stop < 0 ? n : line ? stop : stop + 2;
        span('comment', from, i, 'removed');
      }
    }

    /* Xuống dòng giữa chuỗi: chuỗi còn tiếp ở dòng sau, hay thiếu dấu đóng? Còn tiếp khi dấu đóng gần nhất đứng trước , } ] : hoặc hết bài.
       word, ends: chỗ đã dò của chuỗi đang đọc (chữ kế tiếp, dấu đóng), để chuỗi nghìn dòng không phải dò lại từ mỗi dòng. */
    function goesOn(at, close, seen) {
      var j = Math.max(at, seen.word);
      while (j < n && isWs(src[j])) j++;
      seen.word = j;
      if (j >= n || CLOSERS[src[j]] || src[j] === '}' || src[j] === ']') return false;
      if (j < seen.ends) return true;
      while (j < n && close.indexOf(src[j]) < 0) j += src[j] === '\\' ? 2 : 1;
      if (j >= n) return false;
      seen.ends = j;
      for (j++; j < n && isWs(src[j]); j++) { /* bỏ khoảng trắng */ }
      return j >= n || src[j] === ',' || src[j] === '}' || src[j] === ']' || src[j] === ':';
    }
    function string() {
      var open = src[i], close = CLOSERS[open], from = i, out = '', closed = false, raw = 0, wrong = 0, run, seen = { word: 0, ends: 0 };
      i++;
      while (i < n) {
        run = i;
        while (i < n && src[i] !== '\\' && close.indexOf(src[i]) < 0 && src.charCodeAt(i) > 31) i++;
        if (i > run) out += src.slice(run, i);
        if (i >= n) break;
        var c = src[i], e;
        if (c === '\\') {
          e = src[i + 1];
          if (e == null) { i++; break; }
          if (e === 'u') {
            if (/^[0-9a-fA-F]{4}$/.test(src.substr(i + 2, 4))) { out += String.fromCharCode(parseInt(src.substr(i + 2, 4), 16)); i += 6; } else { out += '\\u'; i += 2; wrong++; }
          } else {
            if (!(e in ESC) && e !== '"' && e !== '\\' && e !== '/') { wrong++; if (/[A-Za-z0-9]/.test(e)) out += '\\'; }      // "\d+", "C:\Program": người viết muốn có dấu \
            out += e in ESC ? ESC[e] : e; i += 2;
          }
        } else if (close.indexOf(c) >= 0) { i++; closed = true; break; } else if ((c === '\n' || c === '\r') && !goesOn(i, close, seen)) break;
        else { out += c; i++; raw++; }                               // ký tự điều khiển viết thẳng: giữ, viết lại thành \n, \t…
      }
      if (!closed) ins(i < n ? 'openStringLine' : 'openString', i, '"');
      if (open !== '"') span('quotes', from, i, 'changed', { q: open });
      if (raw) span('control', from, i);
      if (wrong) span('escape', from, i);
      return { t: 'str', v: out };
    }

    /* Một từ không có nháy, từ chỗ đang đứng. Địa chỉ web giữ nguyên cả dấu : và //, giờ giữ nguyên dấu : (2026-01-31T10:20:30Z). */
    function wordAt(at) {
      var j = at, url = /^[a-z][a-z0-9+.-]*:\/\//i.exec(src.slice(at, at + 24)), clock = CLOCK.exec(src.slice(at, at + 40));
      if (clock) return at + clock[0].length;
      if (url) { for (j += url[0].length; j < n && !isWs(src[j]) && ',"\'`{}[]'.indexOf(src[j]) < 0; j++) { /* tiếp */ } return j; }
      while (j < n && !wordEnd(src[j], j)) j++;
      return j;
    }
    function number(inObj) {
      var from = i, end = wordAt(i), raw = src.slice(from, end), s = raw.replace(/_/g, ''), fixed = null, m;
      if (JSON_NUM.test(s)) fixed = s;
      else if ((m = /^([+-]?)0x([0-9a-f]+)$/i.exec(s))) fixed = (m[1] === '-' ? '-' : '') + BigInt('0x' + m[2]).toString();
      else if ((m = /^([+-]?)(\d*)(?:\.(\d*))?([eE][+-]?\d+)?$/.exec(s)) && (m[2] || m[3])) fixed = (m[1] === '-' ? '-' : '') + (m[2].replace(/^0+(?=\d)/, '') || '0') + (m[3] ? '.' + m[3] : '') + (m[4] || '');
      if (fixed == null) return word(inObj);                            // 2026-01-31, 12px, -Infinity: không phải số
      i = end;
      if (fixed !== raw) span('number', from, end, 'changed', { from: cut(raw), to: cut(fixed) });
      if (/^-?\d{16,}$/.test(fixed) && numKey(BigInt(Number(fixed)).toString()) !== numKey(fixed)) big.push(fixed);
      return { t: 'num', raw: fixed };
    }
    function word(inObj) {
      var from = i, w, low;
      i = wordAt(i);
      w = src.slice(from, i); low = w.toLowerCase();
      if (w === '') return { t: 'null' };
      if (low === 'true' || low === 'false' || low === 'null') {
        if (w !== low) span('case', from, i, 'changed', { from: w, to: low });
        return low === 'null' ? { t: 'null' } : { t: 'bool', v: low === 'true' };
      }
      if (LITS[low] === 1) { span('literal', from, i, 'changed', { word: w }); return { t: 'lit', raw: w }; }
      while (inObj) {                                                   // name: Minh Anh, age: 3 → "Minh Anh"
        var j = i, k, z;
        while (src[j] === ' ' || src[j] === '\t') j++;
        k = j > i ? wordAt(j) : j;
        for (z = k; src[z] === ' ' || src[z] === '\t'; z++) { /* bỏ khoảng trắng */ }
        if (k === j || src[z] === ':' || src[z] === '=') break;
        i = k;
      }
      w = src.slice(from, i);
      span('bare', from, i, 'changed', { word: cut(w) });
      return { t: 'str', v: w };
    }
    function key() {
      skipWs();
      if (CLOSERS[src[i]]) return string().v;
      var from = i, k;
      while (i < n && !wordEnd(src[i], i)) i++;
      k = src.slice(from, i);
      if (k) span('bareKey', from, i, 'changed', { word: cut(k) });
      return k;
    }
    function value(inObj) {
      skipWs();
      if (i >= n) return { t: 'null' };
      var c = src[i];
      if (c === '{' || c === '[') {
        if (++depth > MAX_DEPTH) throw new RangeError('depth');
        var r = c === '{' ? object(true) : array();
        depth--;
        return r;
      }
      if (CLOSERS[c]) return string();
      return /[-+.\d]/.test(c) ? number(inObj) : word(inObj);
    }
    function array() {
      var kids = [], before;
      i++; inArr++;
      for (;;) {
        before = i;
        skipWs();
        if (i >= n) { ins('openArray', i, ']'); break; }
        if (src[i] === ']') { i++; break; }
        if (src[i] === ',') { span('extraComma', i, i + 1, 'removed'); i++; continue; }
        if (src[i] === '}') { ins('openArray', i, ']'); break; }
        if (src[i] === ':' || src[i] === '=') { span('stray', i, i + 1, 'removed', { c: src[i] }); i++; continue; }
        kids.push(value(false));
        skipWs();
        if (src[i] === ',') {
          var at = i++;
          skipWs();
          if (src[i] === ']') span('extraComma', at, at + 1, 'removed');
          continue;
        }
        if (i >= n || src[i] === ']' || src[i] === '}') continue;
        ins('missingComma', i, ',');
        if (i === before) i++;                                          // không bao giờ đứng yên
      }
      inArr--;
      return { t: 'arr', children: kids };
    }
    function object(braced) {
      var kids = [], before, from, k, v, at;
      if (braced) i++;
      for (;;) {
        before = i;
        skipWs();
        if (i >= n) { if (braced) ins('openObject', i, '}'); break; }
        if (src[i] === '}') { i++; if (braced) break; span('stray', i - 1, i, 'removed', { c: '}' }); continue; }
        if (src[i] === ']') { if (braced && inArr) { ins('openObject', i, '}'); break; } span('stray', i, i + 1, 'removed', { c: ']' }); i++; continue; }
        if (src[i] === ',') { span('extraComma', i, i + 1, 'removed'); i++; continue; }
        from = i;
        k = src[i] === '{' || src[i] === '[' ? null : key();
        skipWs();
        if (k != null) {
          if (src[i] === ':') i++;
          else if (src[i] === '=') { at = i++; if (src[i] === '>') i++; span('equals', at, i); } else if (i < n && !/[,}\]]/.test(src[i])) ins('missingColon', i, ':');
          skipWs();
        }
        if (i >= n || src[i] === ',' || src[i] === '}' || src[i] === ']') { v = { t: 'null' }; ins('noValue', i, 'null', { word: cut(k || '') }); } else v = value(true);
        if (k == null || (k === '' && !CLOSERS[src[from]])) span('noKey', from, i, 'removed');
        else kids.push({ key: k, node: v });
        skipWs();
        if (src[i] === ',') {
          at = i++;
          skipWs();
          if (src[i] === '}' && braced) span('extraComma', at, at + 1, 'removed');
          continue;
        }
        if (i >= n || src[i] === '}' || src[i] === ']') continue;
        ins('missingComma', i, ',');
        if (i === before) i++;
      }
      var count = new Map();
      kids.forEach(function (c) { count.set(c.key, (count.get(c.key) || 0) + 1); });
      if (count.size < kids.length) {
        kids.forEach(function (c) { if (count.get(c.key) > 1) c.dup = true; });
        count.forEach(function (c, name) { if (c > 1) info('duplicate', { word: cut(name), n: c }); });
      }
      return { t: 'obj', children: kids };
    }

    /* Chữ mở đầu có dạng  tên: …  hoặc  "tên" = …  : object viết thiếu { } ngoài cùng. */
    function bareObject() { return /^(?:"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|[^\s:=,{}[\]"'`'"]+)\s*[:=](?!\/\/)/.test(src.slice(i, i + 2000)); }
    var opens = { '{': -1, '[': -1 };                                   // chỗ đã dò: log vài chục nghìn dòng không dò lại tới cuối bài ở mỗi dòng
    function next(c) { if (opens[c] < i) { opens[c] = src.indexOf(c, i); if (opens[c] < 0) opens[c] = Infinity; } return opens[c]; }
    function nextOpen() { var a = Math.min(next('{'), next('[')); return a === Infinity ? -1 : a; }

    var node, m, to;
    skipWs();
    if (i >= n) return { node: null, notes: notes, capped: capped };
    /* Nháy lạc ở đầu một mảnh bị cắt:  ',email:"x",vip:true}  */
    if (CLOSERS[src[i]] && !/^(["'`])(?:(?!\1)[^\\\n]|\\.)*\1/.test(src.slice(i, i + 5000)) && /^[\s,]*(?:"[^"\n]*"|'[^'\n]*'|[^\s:,{}[\]]+)\s*[:=]/.test(src.slice(i + 1, i + 2000))) { span('strayQuote', i, i + 1, 'removed'); i++; skipWs(); }
    while (src[i] === ',') { span('extraComma', i, i + 1, 'removed'); i++; skipWs(); }
    /* const x = {…}   export default {…}   callback({…}) */
    if ((m = /^(?:export\s+default|(?:const|let|var)\s+[\w$]+\s*=|(?:module\.)?exports\s*=|window\.[\w$.]+\s*=|[\w$.]+\s*\()\s*(?=[{[])/.exec(src.slice(i, i + 400)))) { span('junk', i, i + m[0].length, 'removed'); i += m[0].length; }
    if (src[i] !== '{' && src[i] !== '[' && !CLOSERS[src[i]] && !bareObject() && (to = nextOpen()) > i) { span('junk', i, to, 'removed'); i = to; }

    if (src[i] === '{' || src[i] === '[') node = value(false);
    else if (bareObject()) { ins('outerOpen', i, '{'); node = object(false); ins('outerClose', n, '}'); } else {
      var bare = !CLOSERS[src[i]];
      node = value(false);
      if (bare && node.t === 'str') return { node: null, notes: [], capped: false };      // chữ thường, không có JSON
    }

    /* Phần còn lại sau giá trị đầu: thêm giá trị nữa thì gom vào một mảng; chữ thường thì bỏ. */
    var all = [node], seen = -1;
    for (skipWs(); i < n; skipWs()) {
      if (i === seen) { i++; continue; }
      seen = i;
      if (src[i] === '{' || src[i] === '[' || CLOSERS[src[i]] || /^(?:-?\d|true\b|false\b|null\b)/.test(src.slice(i, i + 6))) { all.push(value(false)); continue; }
      if (src[i] === ',' && all.length) { var c0 = i++; skipWs(); if (i >= n) span('extraComma', c0, c0 + 1, 'removed'); continue; }
      to = nextOpen(); if (to < 0) to = n;
      span('junkAfter', i, to, 'removed'); i = to;
    }
    if (all.length > 1) { info('merged', { n: all.length }); node = { t: 'arr', children: all }; }
    if (big.length) info('bigNumber', { n: big.length, from: cut(big[0]), to: BigInt(Number(big[0])).toString() });
    return { node: node, notes: notes, capped: capped };
  }

  function parse(src) {
    var strict = true, r;
    if (!src.trim()) return { node: null, notes: [], empty: true, strict: false };
    try { JSON.parse(src.trim()); } catch (e) { strict = false; }
    try { r = loose(src); } catch (e) { if (!(e instanceof RangeError)) throw e; return { node: null, notes: [], strict: strict, tooDeep: true }; }
    r.strict = strict;
    if (!strict && r.node && !r.notes.some(function (a) { return a.cls !== 'info' || a.key === 'merged'; }) && !r.capped) r.notes.push({ start: null, end: null, cls: 'info', key: 'other', args: {} });
    return r;
  }

  function stringify(node, pretty) {
    var nl = pretty ? '\n' : '', sp = pretty ? ' ' : '', out = [];
    (function put(x, pad) {
      if (!x || x.t === 'null' || x.t === 'lit') { out.push('null'); return; }
      if (x.t === 'bool') { out.push(String(x.v)); return; }
      if (x.t === 'num') { out.push(x.raw); return; }
      if (x.t === 'str') { out.push(JSON.stringify(x.v)); return; }
      var o = x.t === 'obj', inner = pretty ? pad + '  ' : '';
      if (!x.children.length) { out.push(o ? '{}' : '[]'); return; }
      out.push(o ? '{' : '[', nl);
      x.children.forEach(function (c, k) {
        out.push(k ? ',' + nl : '', inner);
        if (o) out.push(JSON.stringify(c.key), ':', sp);
        put(o ? c.node : c, inner);
      });
      out.push(nl, pad, o ? '}' : ']');
    })(node, '');
    return out.join('');
  }

  function stats(node) {
    var s = { nodes: 0, obj: 0, arr: 0, depth: 0 };
    (function walk(x, d) {
      s.nodes++;
      if (d > s.depth) s.depth = d;
      if (x.t in s) s[x.t]++;
      if (x.children) x.children.forEach(function (c) { walk(c.node || c, d + 1); });
    })(node, 1);
    return s;
  }
  /** Chữ của một giá trị đơn, không có nháy. */
  function scalar(x) { return x.t === 'str' ? x.v : x.t === 'num' || x.t === 'lit' ? x.raw : x.t === 'bool' ? String(x.v) : 'null'; }

  var JA = root.JA = root.JA || {};
  JA.parse = parse; JA.stringify = stringify; JA.stats = stats; JA.numKey = numKey; JA.scalar = scalar;
  if (typeof module === 'object' && module.exports) module.exports = JA;
})(typeof window !== 'undefined' ? window : globalThis);
