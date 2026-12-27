/* english/js/sentences-deck.js — đọc bộ câu của người học và gắn khoá cho từng câu. Dùng: window.SB.deck.
     parseText(chữ, tên) → {name, topics: [{title, pairs: [{vi, en}]}], skipped}: Markdown (## là chủ đề, bảng hai cột), CSV, TSV, "Việt | Anh".
     readFile(file) → Promise của cùng khuôn; thêm .xlsx (giải nén bằng DecompressionStream, không cần thư viện).
     build(id, tên, topics) → {id, name, total, topics: [{num, level, name, pairs: [{n, k, vi, en}]}]}.
   k = băm(vi + U+0001 + en), en ghi các cách nói ngăn bằng " | ". Tiến độ đã lưu tìm câu theo k: đừng đổi hash, clean, ký tự ngăn. */
(function () {
  'use strict';
  var CHUNK = 50;                 // bảng không có tiêu đề chủ đề thì cắt mỗi 50 câu một chủ đề

  function clean(s) {
    return String(s == null ? '' : s)
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/\*\*|__|\x60/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function isSep(cells) { return cells.length && cells.every(function (c) { return /^:?-{2,}:?$/.test(c.trim()); }); }
  function splitRow(line) {
    var s = line.trim().replace(/^\|/, '').replace(/\|$/, '');
    var out = [], buf = '';
    for (var i = 0; i < s.length; i++) {
      if (s[i] === '\\' && s[i + 1] === '|') { buf += '|'; i++; }
      else if (s[i] === '|') { out.push(buf.trim()); buf = ''; }
      else buf += s[i];
    }
    out.push(buf.trim());
    return out;
  }

  var VI_HEAD = /^(tiếng việt|tieng viet|vietnamese|việt|viet|vi|vn|câu|cau)$/i;
  var EN_HEAD = /^(english|tiếng anh|tieng anh|anh|en|eng|answer|đáp án|dap an)$/i;

  /** Chọn cột Việt / Anh: theo tên cột nếu có, không thì hai cột đầu không phải toàn số. */
  function pickCols(rows) {
    var head = rows[0] || [];
    var vi = -1, en = -1;
    head.forEach(function (c, i) {
      var t = clean(c);
      if (vi < 0 && VI_HEAD.test(t)) vi = i;
      else if (en < 0 && EN_HEAD.test(t)) en = i;
    });
    if (vi >= 0 && en >= 0) return { vi: vi, en: en, skipHead: true };
    var width = rows.reduce(function (w, r) { return Math.max(w, r.length); }, 0);
    var cols = [];
    for (var c = 0; c < width && cols.length < 2; c++) {
      var any = false, allNum = true;
      rows.forEach(function (r) {
        var v = clean(r[c]);
        if (v) { any = true; if (!/^[\d.,#\s]+$/.test(v)) allNum = false; }
      });
      if (any && !allNum) cols.push(c);
    }
    return { vi: cols[0], en: cols[1], skipHead: false };
  }

  function rowsToPairs(rows) {
    rows = rows.filter(function (r) { return r && r.some(function (c) { return clean(c); }); });
    if (!rows.length) return { pairs: [], skipped: 0 };
    var cols = pickCols(rows);
    if (cols.vi == null || cols.en == null) return { pairs: [], skipped: rows.length };
    var pairs = [], skipped = 0;
    rows.slice(cols.skipHead ? 1 : 0).forEach(function (r) {
      var vi = clean(r[cols.vi]), en = clean(r[cols.en]);
      if (vi && en) pairs.push({ vi: vi, en: en });
      else skipped++;
    });
    return { pairs: pairs, skipped: skipped };
  }

  /** Markdown: `#` đầu là tên bộ, `##`… là chủ đề, bảng hai cột là câu. */
  function parseMarkdown(text, fallback) {
    var lines = text.split(/\r?\n/);
    var name = null, topics = [], t = null, table = [], skipped = 0;
    function flush() {
      if (!table.length) return;
      var r = rowsToPairs(table);
      skipped += r.skipped;
      if (r.pairs.length) {
        if (!t) { t = { title: fallback, pairs: [] }; topics.push(t); }
        t.pairs = t.pairs.concat(r.pairs);
      }
      table = [];
    }
    for (var i = 0; i < lines.length; i++) {
      var L = lines[i].trim();
      var h = /^(#{1,6})\s+(.+?)\s*#*$/.exec(L);
      if (h) {
        flush();
        if (h[1].length === 1 && name == null && !topics.length) { name = clean(h[2]); continue; }
        t = { title: clean(h[2]), pairs: [] }; topics.push(t);
        continue;
      }
      if (L.charAt(0) === '|') {
        var cells = splitRow(L);
        if (!isSep(cells)) table.push(cells);
      } else if (L) flush();
    }
    flush();
    return { name: name, topics: topics.filter(function (x) { return x.pairs.length; }), skipped: skipped };
  }

  /** CSV / TSV có ngoặc kép. */
  function parseDelimited(text, d) {
    var rows = [], row = [], f = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) {
        if (ch === '"' && text[i + 1] === '"') { f += '"'; i++; }
        else if (ch === '"') q = false;
        else f += ch;
      } else if (ch === '"' && f === '') q = true;
      else if (ch === d) { row.push(f); f = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(f); rows.push(row); row = []; f = '';
      } else f += ch;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }

  function chunk(pairs, label) {
    if (!pairs.length) return [];
    if (pairs.length <= CHUNK * 2) return [{ title: label, pairs: pairs }];
    var out = [];
    for (var i = 0; i < pairs.length; i += CHUNK) {
      out.push({ title: 'Sentences ' + (i + 1) + '–' + Math.min(i + CHUNK, pairs.length), pairs: pairs.slice(i, i + CHUNK) });
    }
    return out;
  }

  /** Chữ bất kỳ (file .md/.csv/.tsv/.txt hoặc chữ dán) → { name, topics, skipped }. */
  function parseText(text, label) {
    text = String(text).replace(/^\uFEFF/, '');
    var lines = text.split(/\r?\n/).filter(function (l) { return l.trim(); });
    if (lines.some(function (l) { return /^\s*(\||#{1,6}\s)/.test(l); })) return parseMarkdown(text, label);
    var r;
    if (/\t/.test(text)) r = rowsToPairs(parseDelimited(text, '\t'));
    else if (lines.some(function (l) { return l.indexOf('|') > 0; })) {
      // "câu Việt | câu Anh | cách nói khác": phần đầu là Việt, phần còn lại là các cách nói tiếng Anh.
      r = { pairs: [], skipped: 0 };
      lines.forEach(function (l) {
        var p = l.split('|');
        var vi = clean(p.shift()), en = clean(p.join('|'));
        if (vi && en) r.pairs.push({ vi: vi, en: en }); else r.skipped++;
      });
    } else {
      var semi = (text.match(/;/g) || []).length, comma = (text.match(/,/g) || []).length;
      r = rowsToPairs(parseDelimited(text, semi > comma ? ';' : ','));
    }
    return { name: null, topics: chunk(r.pairs, label), skipped: r.skipped };
  }

  /* ---------- Excel: .xlsx là zip chứa XML ---------- */
  function unzip(buf) {
    var v = new DataView(buf), end = buf.byteLength - 22, files = {};
    while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error('zip');
    for (var i = 0, p = v.getUint32(end + 16, true), n = v.getUint16(end + 10, true); i < n; i++) {
      var len = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
      files[new TextDecoder().decode(new Uint8Array(buf, p + 46, len))] = {
        packed: v.getUint16(p + 10, true) !== 0,
        data: new Uint8Array(buf, at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), v.getUint32(p + 20, true))
      };
      p += 46 + len + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return function (name) {
      var f = files[name];
      if (!f) return Promise.resolve(null);
      var body = new Blob([f.data]);
      return new Response(f.packed ? body.stream().pipeThrough(new DecompressionStream('deflate-raw')) : body).text()
        .then(function (t) { return new DOMParser().parseFromString(t, 'application/xml'); });
    };
  }
  function tags(node, name) { return node ? Array.prototype.slice.call(node.getElementsByTagNameNS('*', name)) : []; }
  function words(node) { return tags(node, 't').filter(function (t) { return t.parentNode.localName !== 'rPh'; }).map(function (t) { return t.textContent; }).join(''); }
  function column(ref) { return ref.replace(/\d+/g, '').split('').reduce(function (n, c) { return n * 26 + c.charCodeAt(0) - 64; }, 0) - 1; }
  function readXlsx(buf, base) {
    var open = unzip(buf);
    return Promise.all([open('xl/workbook.xml'), open('xl/_rels/workbook.xml.rels'), open('xl/sharedStrings.xml')]).then(function (x) {
      var path = {}, shared = tags(x[2], 'si').map(words);
      tags(x[1], 'Relationship').forEach(function (r) { var t = r.getAttribute('Target'); path[r.getAttribute('Id')] = t.charAt(0) === '/' ? t.slice(1) : 'xl/' + t; });
      return Promise.all(tags(x[0], 'sheet').map(function (s) {
        var id = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
        return open(path[id]).then(function (doc) {
          return { name: s.getAttribute('name'), rows: tags(doc, 'row').map(function (r) {
            var out = [];
            tags(r, 'c').forEach(function (c, i) {
              var t = c.getAttribute('t'), val = tags(c, 'v')[0], ref = c.getAttribute('r');
              out[ref ? column(ref) : i] = t === 'inlineStr' ? words(c) : !val ? '' : t === 's' ? shared[+val.textContent] : val.textContent;
            });
            return Array.from(out, function (c) { return c == null ? '' : c; });
          }) };
        });
      }));
    }).then(function (sheets) {
      var topics = [], skipped = 0;
      sheets.forEach(function (s) {
        var r = rowsToPairs(s.rows);
        skipped += r.skipped;
        // Nhiều sheet: mỗi sheet một chủ đề. Một sheet: cắt theo CHUNK.
        if (r.pairs.length) topics = topics.concat(sheets.length > 1 ? [{ title: s.name, pairs: r.pairs }] : chunk(r.pairs, base));
      });
      return { name: base, topics: topics, skipped: skipped };
    });
  }

  function readFile(file) {
    var base = file.name.replace(/\.[^.]+$/, '');
    if (/\.xlsx$/i.test(file.name)) return file.arrayBuffer().then(function (buf) { return readXlsx(buf, base); });
    if (/\.xls$/i.test(file.name)) return Promise.reject(new Error('xls'));
    return file.text().then(function (t) {
      var d = parseText(t, base);
      if (!d.name) d.name = base;
      return d;
    });
  }

  /* ---------- khoá, số câu ---------- */
  function hash(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }

  var TITLE = /^(\d+)[.)]\s*(?:([ABC][12](?:\s*[-–]\s*[ABC][12])?)\s*[-–:]\s*)?(.*?)(?:\s*\((?:câu|cau)[^)]*\))?$/i;

  /** Gắn số câu, tách số / cấp độ / tên từ tiêu đề chủ đề. */
  function build(id, name, rawTopics) {
    var n = 0;
    var topics = rawTopics.map(function (t, i) {
      var m = TITLE.exec(t.title) || [];
      return {
        title: t.title,
        num: m[1] ? m[1] : String(i + 1).padStart(2, '0'),
        level: m[2] ? m[2].replace(/\s*[-–]\s*/, '–').toUpperCase() : '',
        name: m[3] || t.title,
        pairs: t.pairs.map(function (p) { return { n: ++n, k: hash(p.vi + '\u0001' + p.en), vi: p.vi, en: p.en }; })
      };
    });
    return { id: id, name: name, topics: topics, total: n };
  }

  window.SB = window.SB || {};
  window.SB.deck = { parseText: parseText, parseMarkdown: parseMarkdown, readFile: readFile, hash: hash, build: build };
})();
