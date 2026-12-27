/* pages/js/excel-to-table-export.js — bảng → CSV, TSV, mã HTML. Không đụng DOM.
   Vào: {head: [chữ], rows: [[ô]]}, looks: true lấy chữ như Excel hiện, false lấy giá trị thô.
   Xuất: ET.csv(t, looks), ET.tsv(t, looks), ET.html(t, looks). */
(function (root) {
  'use strict';
  var ET = root.ET = root.ET || {};
  function text(c, looks) { return !c ? '' : looks ? c.w : c.raw; }
  function lines(t, looks, sep, eol, must) {
    function put(s) { return must.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
    return [t.head].concat(t.rows.map(function (r) { return r.map(function (c) { return text(c, looks); }); })).map(function (r) { return r.map(put).join(sep); }).join(eol);
  }
  ET.csv = function (t, looks) { return lines(t, looks, ',', '\r\n', /[",\r\n]|^\s|\s$/) + '\r\n'; };
  ET.tsv = function (t, looks) { return lines(t, looks, '\t', '\n', /["\t\r\n]/); };
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/\r?\n/g, '<br>'); }
  ET.html = function (t, looks) {
    return '<table>\n  <thead>\n    <tr>' + t.head.map(function (s) { return '<th>' + esc(s) + '</th>'; }).join('') + '</tr>\n  </thead>\n  <tbody>\n' +
      t.rows.map(function (r) { return '    <tr>' + r.map(function (c) { return '<td>' + esc(text(c, looks)) + '</td>'; }).join('') + '</tr>\n'; }).join('') + '  </tbody>\n</table>\n';
  };
  if (typeof module === 'object' && module.exports) module.exports = ET;
})(typeof window !== 'undefined' ? window : globalThis);
