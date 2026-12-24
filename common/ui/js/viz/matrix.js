/* viz/matrix.js — ma trận nhỏ dạng bảng HTML có ngoặc, sửa được từng ô (Q, K, V, output…). CSS: css/components/matrix.css.
   const m = V.matrix(container, M, {name, rows, cols, editable, step, digits, label, fit, onChange});
   name: chữ in đậm bên trái (TeX được: 'Q'); rows / cols: nhãn hàng / cột (không có rows thì không có cột nhãn);
   fit: true — ô tự hẹp lại (tới 2.2em, không cắt số dài nhất) khi khung hẹp; editable: ô là <input type=number>;
   heat: ô tô nhạt theo độ lớn, dương ngọc, âm san hô (mặc định bật; false: tắt; số: giá trị đậm nhất, bỏ trống = |giá trị| lớn nhất);
   onChange(M) gọi mỗi lần sửa (M là bản sao số). m.get(), m.set(M), m.mark(r, c, cls) tô hàng r (c bỏ trống)
   hoặc ô (r, c) bằng class cls (mặc định 'is-hl'); m.mark(null, c) tô cả cột c; m.mark(null) bỏ tô.
   V.matrixRow(container, [panel, '×', panel, '=', panel]) → div.k-matrix-row: phép tính trên một hàng, dấu đi liền ma trận đứng sau nó khi xuống dòng. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.matrix = function (container, M, o) {
    o = o || {};
    var R = M.length, C = (M[0] || []).length, digits = o.digits == null ? 3 : o.digits;
    var cells = [], lab = !!(o.rows && o.rows.some(function (r) { return String(r) !== ''; }));
    var table = Kit.h('table', { class: 'k-matrix__grid' });
    if (o.cols) {
      var hr = Kit.h('tr', null, (lab ? [Kit.h('td')] : []).concat(o.cols.map(function (c) { return Kit.h('th', { scope: 'col' }, String(c)); })));
      table.appendChild(Kit.h('thead', null, hr));
    }
    var body = Kit.h('tbody');
    for (var i = 0; i < R; i++) {
      var tr = Kit.h('tr');
      if (lab) tr.appendChild(Kit.h('th', { scope: 'row' }, String(o.rows[i])));
      cells.push([]);
      for (var j = 0; j < C; j++) {
        var td = Kit.h('td');
        var cell;
        if (o.editable) {
          cell = Kit.h('input', { class: 'k-matrix__in', type: 'number', inputmode: 'decimal', step: o.step || 0.1,
            'aria-label': (o.name || 'M') + ' ' + (o.rows ? o.rows[i] : i + 1) + ', ' + (o.cols ? o.cols[j] : j + 1) });
          cell.addEventListener('input', changed);
        } else {
          cell = Kit.h('span', { class: 'k-matrix__v' });
        }
        td.appendChild(cell);
        tr.appendChild(td);
        cells[i].push({ td: td, el: cell });
      }
      body.appendChild(tr);
    }
    table.appendChild(body);
    var root = Kit.h('div', { class: 'k-matrix', role: 'group', 'aria-label': o.label || o.name || 'Matrix' },
      [o.name ? Kit.h('span', { class: 'k-matrix__name' }, o.name) : null, Kit.h('div', { class: 'k-matrix__br' }, table)]);
    container.appendChild(root);
    function fmt(v) { return isFinite(v) ? String(+v.toFixed(digits)) : '—'; }
    function heat() {
      if (o.heat === false) return;
      var top = typeof o.heat === 'number' ? o.heat : Math.max.apply(null, [].concat.apply([], M).map(function (v) { return isFinite(v) ? Math.abs(v) : 0; })) || 1;
      cells.forEach(function (row, i) { row.forEach(function (c, j) {
        var v = M[i][j];
        c.td.style.setProperty('--k-heat', isFinite(v) ? Math.round(52 * Math.min(1, Math.abs(v) / top)) + '%' : '0%');
        c.td.classList.toggle('is-neg', v < 0);
      }); });
    }
    function set(m) {
      M = m.map(function (r) { return r.slice(); });
      cells.forEach(function (row, i) { row.forEach(function (c, j) {
        if (o.editable) { if (document.activeElement !== c.el) c.el.value = fmt(M[i][j]); }
        else c.el.textContent = V.minus(fmt(M[i][j]));
      }); });
      heat();
    }
    function changed() {
      cells.forEach(function (row, i) { row.forEach(function (c, j) { var v = parseFloat(c.el.value); M[i][j] = isFinite(v) ? v : 0; }); });
      heat();
      if (o.onChange) o.onChange(get());
    }
    function get() { return M.map(function (r) { return r.slice(); }); }
    function mark(r, c, cls) {
      cls = cls || 'is-hl';
      cells.forEach(function (row, i) { row.forEach(function (x, j) { x.td.classList.toggle(cls, (r != null || c != null) && (r == null || i === r) && (c == null || j === c)); }); });
    }
    set(M);
    if (o.fit && V.onResize) {
      var fit = function () {
        root.style.removeProperty('--k-mx');
        var w = cells[0][0].el.offsetWidth, em = parseFloat(getComputedStyle(cells[0][0].el).fontSize), over = root.scrollWidth - V.innerW(container, 0, 1e4);
        if (!(over > 0)) return;
        var len = Math.max.apply(null, [].concat.apply([], M).map(function (v) { return fmt(v).length; }));   // không cắt số dài nhất
        root.style.setProperty('--k-mx', Math.max(2.2 * em, len * 0.61 * em + 5, Math.floor(w - over / C)) + 'px');
      };
      fit(); V.onResize(container, fit);
    }
    return { el: root, get: get, set: set, mark: mark };
  };
  V.matrixRow = function (container, parts) {
    var row = Kit.h('div', { class: 'k-matrix-row' }), op = null;
    parts.forEach(function (p) {
      if (typeof p === 'string') { op = Kit.h('span', { class: 'k-matrix-row__op', 'aria-hidden': 'true' }, p); return; }
      row.appendChild(op ? Kit.h('div', { class: 'k-matrix-row__part' }, [op, p]) : p);
      op = null;
    });
    if (container) container.appendChild(row);
    return row;
  };
})(window.Kit);
