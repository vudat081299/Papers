/* components/table-sheet.js — bảng kiểu spreadsheet.
   <table class="k-table" data-k-sort data-k-filter>…</table>: Kit bọc bảng trong .k-sheet (thanh công cụ + khung cuộn, tiêu đề dính).
   data-k-sort: bấm tiêu đề cột để sắp xếp (số tự nhận ra; th[data-sort="text|num|none"] để ép). data-k-filter: ô lọc hàng
   (giá trị thuộc tính = placeholder). Cột số: thêm class "num" vào th/td. Mọi table.k-table: cột mà mọi ô thân là td.num thì th
   của cột cũng được thêm .num (tiêu đề canh phải theo số). Xuất: Kit.tableSheet.enhance(table), alignNum(table). */
Kit.define('table-sheet', function (Kit) {
  'use strict';
  /* Chữ để lọc: bỏ dấu (NFD), đ → d, chữ thường, bỏ dấu phẩy ngăn hàng nghìn (1,400 = 1400),
     mọi chuỗi không phải chữ / số thành một dấu cách; không cắt độ dài.
     Ô lọc rỗng → mọi hàng; ô lọc chỉ có ký hiệu (—, -, …) → so nguyên văn. */
  function fold(s) {
    return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd')
      .toLowerCase().replace(/(\d),(?=\d{3})/g, '$1').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }
  function cellVal(td, mode) {
    var raw = td ? (td.getAttribute('data-value') || td.textContent.trim()) : '';
    if (mode === 'num') { var n = parseFloat(raw.replace(/[ ,_]/g, '').replace(/[^0-9eE.+\-]/g, '')); return isNaN(n) ? -Infinity : n; }
    return raw.toLowerCase();
  }
  function all(root) {
    Kit.$$('table.k-table', root).forEach(alignNum);
    Kit.$$('table[data-k-sort], table[data-k-filter]', root).forEach(enhance);
  }
  /* Tiêu đề cột có công thức, hoặc không có chữ: nút sắp xếp cần tên đọc được (KaTeX giấu bản vẽ khỏi trình đọc). $\sigma^2$ đọc là "sigma^2". */
  function named(btn) {
    var c = btn.cloneNode(true), math = false;
    Kit.$$('.katex', c).forEach(function (k) { var a = Kit.$('annotation', k); k.replaceWith('$' + (a ? a.textContent : '') + '$'); });
    var s = Kit.tex.split(c.textContent).map(function (p) {
      if (p.tex == null) return p.dollar ? '$' : p.text;
      math = true;
      return ' ' + p.tex.replace(/\\(text|mathrm|mathbf|mathbb|mathcal|operatorname|left|right|displaystyle)\b\*?/g, '').replace(/\\[,;:!]/g, ' ').replace(/[\\{}]/g, '') + ' ';
    }).join('').replace(/\s+/g, ' ').trim();
    var img = Kit.$('[aria-label], img[alt]', btn);
    if (!s && img) s = img.getAttribute('aria-label') || img.alt;
    if (s && !math && c.textContent.trim()) return;
    btn.setAttribute('aria-label', Kit.t('Sort by {name}', { name: s || Kit.t('this column') }));
  }
  function enhance(table) {
    if (table.dataset.kSheet) return;
    table.dataset.kSheet = '1';
    var sheet = table.closest('.k-sheet');
    if (!sheet) {
      sheet = Kit.h('div', { class: 'k-sheet' });
      table.parentNode.insertBefore(sheet, table);
      var scroll = Kit.h('div', { class: 'k-sheet__scroll' });
      sheet.appendChild(scroll); scroll.appendChild(table);
    }
    var tbody = table.tBodies[0];
    if (!tbody) return;
    var rows = Array.prototype.slice.call(tbody.rows);
    var count = Kit.h('span', { class: 'k-sheet__count', 'aria-live': 'polite' });
    function setCount(n) { count.textContent = n === rows.length ? Kit.t('{n} rows', { n: n }) : Kit.t('{n} / {total} rows', { n: n, total: rows.length }); }
    if (table.hasAttribute('data-k-filter')) {
      var empty = Kit.h('tr', { class: 'k-sheet__empty', hidden: true }, Kit.h('td', { colspan: String((table.tHead && table.tHead.rows[0].cells.length) || 1) }, Kit.t('No matching rows')));
      tbody.appendChild(empty);
      var input = Kit.h('input', { class: 'k-input k-input--sm', type: 'search', placeholder: table.getAttribute('data-k-filter') || Kit.t('Filter rows…'), 'aria-label': Kit.t('Filter rows') });
      input.addEventListener('input', function () {
        var raw = input.value.trim().toLowerCase(), q = fold(raw), n = 0;
        rows.forEach(function (r) {
          var t = Array.prototype.map.call(r.cells, function (c) { return c.textContent; }).join(' ');   // ô cách nhau một dấu cách
          var ok = !raw || (q ? fold(t).indexOf(q) >= 0 : t.toLowerCase().indexOf(raw) >= 0);
          r.hidden = !ok; if (ok) n++;
        });
        empty.hidden = n > 0; setCount(n);
      });
      sheet.insertBefore(Kit.h('div', { class: 'k-sheet__tools' }, [input, count]), sheet.firstChild);
      setCount(rows.length);
    }
    if (table.hasAttribute('data-k-sort') && table.tHead) {
      var ths = Array.prototype.slice.call(table.tHead.rows[0].cells);
      ths.forEach(function (th, col) {
        if (th.getAttribute('data-sort') === 'none') return;
        var mode = th.getAttribute('data-sort') || (th.classList.contains('num') || rows.every(function (r) { var c = r.cells[col]; return !c || !c.textContent.trim() || !isNaN(parseFloat(c.textContent.replace(/[ ,_%]/g, ''))); }) ? 'num' : 'text');
        var btn = Kit.h('button', { class: 'k-sort', type: 'button' });
        var label = Kit.h('span');                            // một ô flex: tiêu đề có công thức, .k-nb không bị tách rời hay đảo thứ tự
        while (th.firstChild) label.appendChild(th.firstChild);
        btn.appendChild(label);
        named(btn);
        th.appendChild(btn);
        th.setAttribute('aria-sort', 'none');
        btn.addEventListener('click', function () {
          var dir = btn.getAttribute('data-dir') === 'asc' ? 'desc' : 'asc';
          ths.forEach(function (o) { o.setAttribute('aria-sort', 'none'); var b = Kit.$('.k-sort', o); if (b) b.removeAttribute('data-dir'); });
          btn.setAttribute('data-dir', dir);
          th.setAttribute('aria-sort', dir === 'asc' ? 'ascending' : 'descending');
          var sorted = rows.slice().sort(function (a, b) {
            var x = cellVal(a.cells[col], mode), y = cellVal(b.cells[col], mode);
            var c = mode === 'num' ? x - y : String(x).localeCompare(String(y), 'vi');
            return dir === 'asc' ? c : -c;
          });
          sorted.forEach(function (r) { tbody.insertBefore(r, tbody.querySelector('.k-sheet__empty')); });
        });
      });
    }
  }
  function alignNum(table) {
    var head = table.tHead && table.tHead.rows[table.tHead.rows.length - 1], body = table.tBodies[0];
    if (!head || !body || !body.rows.length) return;
    Array.prototype.forEach.call(head.cells, function (th, col) {
      if (th.colSpan > 1 || th.classList.contains('num')) return;
      var all = Array.prototype.every.call(body.rows, function (r) { var c = r.cells[col]; return !c || r.cells.length !== head.cells.length || c.classList.contains('num'); });
      var any = Array.prototype.some.call(body.rows, function (r) { var c = r.cells[col]; return c && c.classList.contains('num'); });
      if (all && any) th.classList.add('num');
    });
  }
  return {
    enhance: enhance, alignNum: alignNum,
    init: function () { all(); },
    mount: all
  };
});
