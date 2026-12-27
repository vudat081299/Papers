/* pages/js/excel-to-table-read.js — file → bảng ô. File Excel đọc bằng SheetJS (Kit.lib('xlsx')); CSV, TSV tự đọc, giữ nguyên chữ (007 vẫn là 007).
   Ô: null (trống) hoặc {t: n số | d ngày giờ | s chữ | b đúng sai | e lỗi | f công thức chưa có kết quả, v: giá trị thô để sắp xếp, w: chữ như Excel hiện, raw: chữ không định dạng, f: công thức}.
   Xuất: ET.open(file) → Promise {name, size, sheets: [{name, hidden, table() → {cols, rows: [{n: số hàng trong file, c: [ô]}], first: cột đầu, merges}}]};
         lỗi: Error có .code (tooBig, empty, notExcel, locked, broken, lib) để main chọn câu trong texts.
         ET.parseCsv(chữ) → [[chữ]] (kèm .sep), ET.sheet(tên, chữ) → sheet của một file CSV, ET.book(wb) → sheets (dùng cho bài mẫu và phép kiểm), ET.colName(i) → A, B… */
(function (root) {
  'use strict';
  var ET = root.ET = root.ET || {}, MAX = 60 * 1024 * 1024;

  function fail(code, cause) { var e = new Error(code); e.code = code; e.cause = cause; return e; }
  ET.colName = function (i) { var s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };

  /* ---------- CSV ---------- */
  ET.parseCsv = function (text) {
    var first = /^sep=(.)\r?\n/i.exec(text), sep = first && first[1], rows = [], row = [], cell = '', i, c, q = false, n;
    if (first) text = text.slice(first[0].length);
    if (!sep) {                                                         // dấu nào có số lần đều nhau ở nhiều dòng nhất, không tính phần trong nháy; nhờ vậy 1,5;2,5 tách theo ;
      var head = text.slice(0, 20000).replace(/"[^"]*"/g, '').split(/\r\n?|\n/).slice(0, 10), best = 0;
      [';', '\t', '|', ','].forEach(function (d) {
        var seen = {};
        head.forEach(function (l) { var k = l.split(d).length - 1, s; if (!k) return; seen[k] = (seen[k] || 0) + 1; s = seen[k] * 1e5 + k; if (s > best) { best = s; sep = d; } });
      });
      sep = sep || ',';
    }
    for (i = 0, n = text.length; i < n; i++) {
      c = text[i];
      if (q) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else if (c === '"' && cell === '') q = true;
      else if (c === sep) { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    rows.sep = sep;
    return rows;
  };
  function decode(bytes) {
    var utf16 = bytes[0] === 255 && bytes[1] === 254 ? 'utf-16le' : bytes[0] === 254 && bytes[1] === 255 ? 'utf-16be' : '';
    if (utf16) return new TextDecoder(utf16).decode(bytes);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e) { return new TextDecoder('windows-1258').decode(bytes).normalize('NFC'); }   // CSV cũ của Excel tiếng Việt
  }
  function textSheet(name, text) {
    return { name: name, hidden: false, table: function () {
      var rows = ET.parseCsv(text), comma = rows.sep === ';' && rows.some(function (r) { return r.some(function (s) { return /^\s*-?[\d.]*\d,(?:\d\d?|\d{4,})\s*$/.test(s); }); });   // file kiểu Việt, Âu: 1.234,5
      return shape(rows.map(function (r) { return r.map(function (s) { return s.trim() === '' ? null : plain(s, comma); }); }), 0);
    } };
  }
  ET.sheet = textSheet;
  function plain(s, comma) {
    if (comma && /^\s*-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?\s*$/.test(s) && !/^\s*-?0\d/.test(s)) return { t: 'n', v: Number(s.replace(/\./g, '').replace(',', '.')), w: s, raw: s };
    var n = /^\s*-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?(?:[eE][+-]?\d+)?\s*$/.test(s) && !/^\s*-?0\d/.test(s) ? Number(s.replace(/,/g, '')) : NaN; return isNaN(n) ? { t: 's', v: s, w: s, raw: s } : { t: 'n', v: n, w: s, raw: s };
  }

  /* ---------- Excel ---------- */
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function iso(v, d1904) {
    var d = root.XLSX.SSF.parse_date_code(v, { date1904: d1904 });
    if (!d) return String(v);
    var day = d.y + '-' + two(d.m) + '-' + two(d.d), time = two(d.H) + ':' + two(d.M) + ':' + two(Math.floor(d.S));
    return v < 1 && v >= 0 ? time : v % 1 ? day + ' ' + time : day;
  }
  /* Định dạng [h]:mm là khoảng thời gian: 1.5 là 36:00:00, không phải 1900-01-01 12:00:00. */
  function span(v) { var s = Math.round(Math.abs(v) * 86400); return (v < 0 ? '-' : '') + two(Math.floor(s / 3600)) + ':' + two(Math.floor(s / 60) % 60) + ':' + two(s % 60); }
  function cellOf(x, d1904) {
    if (!x) return null;
    var f = x.f ? '=' + x.f : undefined, w = x.w, date;
    if (x.v == null || x.t === 'z') return f ? { t: 'f', v: '', w: '', raw: '', f: f } : null;
    if (x.t === 'n') {
      date = !!x.z && root.XLSX.SSF.is_date(String(x.z));
      if (date) { date = /\[(?:h+|m+|s+)\]/i.test(x.z) ? span(x.v) : iso(x.v, d1904); return { t: 'd', v: x.v, w: w == null ? date : w, raw: date, f: f }; }
      if (w == null || ((!x.z || x.z === 'General') && Number.isInteger(x.v))) w = String(x.v);       // General của Excel đổi số từ 12 chữ số sang 1.23E+11
      return { t: 'n', v: x.v, w: w, raw: String(x.v), f: f };
    }
    if (x.t === 'b') { w = x.v ? 'TRUE' : 'FALSE'; return { t: 'b', v: w, w: w, raw: w, f: f }; }
    if (x.t === 'e') { w = w || '#ERROR'; return { t: 'e', v: w, w: w, raw: w, f: f }; }
    w = String(x.v);
    return w === '' && !f ? null : { t: 's', v: w, w: w, raw: w, f: f };
  }
  /* Bỏ hàng trống; cắt cột trống hai đầu. Theo ô thật có dữ liệu, không theo vùng file khai (nhiều file khai tới hàng 1,048,576). */
  function shape(grid, merges) {
    var lo = Infinity, hi = -1, rows = [];
    grid.forEach(function (r, i) {
      var any = false;
      (r || []).forEach(function (c, j) { if (c) { any = true; if (j < lo) lo = j; if (j > hi) hi = j; } });
      if (any) rows.push({ n: i + 1, c: r });
    });
    var cols = Math.max(0, hi - lo + 1);
    rows.forEach(function (r) { var c = r.c; r.c = Array.from({ length: cols }, function (_, k) { return c[lo + k] || null; }); });
    return { cols: cols, first: cols ? lo : 0, rows: rows, merges: merges };
  }
  ET.book = function (wb) {
    var meta = (wb.Workbook && wb.Workbook.Sheets) || [], d1904 = !!(wb.Workbook && wb.Workbook.WBProps && wb.Workbook.WBProps.date1904);
    return wb.SheetNames.map(function (name, i) {
      return { name: name, hidden: !!(meta[i] && meta[i].Hidden), table: function () {
        var ws = wb.Sheets[name] || {}, data = ws['!data'] || [];
        return shape(Array.from(data, function (r) { return r ? Array.from(r, function (x) { return cellOf(x, d1904); }) : null; }), (ws['!merges'] || []).length);
      } };
    });
  };
  ET.OPTIONS = { type: 'array', dense: true, cellNF: true, cellFormula: true, sheetStubs: true, cellHTML: false, dateNF: 'yyyy-mm-dd' };

  ET.open = function (file) {
    var ext = (/\.([a-z0-9]+)$/i.exec(file.name) || [])[1] || '', done;
    ext = ext.toLowerCase();
    if (file.size > MAX) return Promise.reject(fail('tooBig'));
    if (!file.size) return Promise.reject(fail('empty'));
    done = function (sheets) { return { name: file.name, size: file.size, sheets: sheets }; };
    return file.arrayBuffer().then(function (buf) {
      var b = new Uint8Array(buf), zip = b[0] === 0x50 && b[1] === 0x4b, ole = b[0] === 0xd0 && b[1] === 0xcf, biff = b[0] === 9 && b[1] <= 8, base = file.name.replace(/\.[^.]+$/, '');
      if (!zip && !ole && !biff) {
        if (/^(csv|tsv|txt|tab)$/.test(ext)) return done([textSheet(base, decode(b).replace(/^\ufeff/, ''))]);
        if (ext !== 'xls') throw fail('notExcel');
        var head = decode(b.slice(0, 4096)).trimStart();               // nhiều phần mềm xuất HTML, XML hay CSV rồi đặt đuôi .xls
        if (/[\u0000-\u0008]/.test(head)) throw fail('notExcel');
        if (head[0] !== '<') return done([textSheet(base, decode(b).replace(/^\ufeff/, ''))]);
        if (!/<table|<workbook|:workbook/i.test(decode(b))) throw fail('notExcel');
      }
      return root.Kit.lib('xlsx', { timeout: 30000 }).catch(function (e) { throw fail('lib', e); }).then(function () {
        return new Promise(function (ok) { setTimeout(ok, 30); });      // cho trang kịp vẽ "đang đọc" trước khi máy bận
      }).then(function () {
        var wb;
        try { wb = root.XLSX.read(b, ET.OPTIONS); } catch (e) { throw fail(/password|encrypt/i.test(e.message) ? 'locked' : zip || ole ? 'broken' : 'notExcel', e); }
        if (!wb.SheetNames.length) throw fail('broken');
        return done(ET.book(wb));
      });
    }, function (e) { throw fail('broken', e); });
  };
  if (typeof module === 'object' && module.exports) module.exports = ET;
})(typeof window !== 'undefined' ? window : globalThis);
