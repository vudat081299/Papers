/* fields/economics/js/statement.js — Financial statement: báo cáo kết quả kinh doanh, lưu chuyển tiền (cộng dồn), bảng cân đối kế toán (hai vế). figure.k-viz.k-econ-statement.
   JSON: { "periods": ["2023", "2022"] (kỳ mới nhất đứng đầu), "lines": [dòng…] hoặc "sides": [dòng có items, dòng có items], "unit"?: "$ million", "currency"?: "$", "digits"?: số lẻ (bỏ: theo dữ liệu, tối đa 2), "base"?: tên dòng làm 100% }
   dòng: {"label", "values": [mỗi kỳ một số]} | {"label", "items": [dòng…]} | {"total": "Gross profit"} — cộng dồn mọi dòng cùng cấp phía trên. Chi phí ghi số âm. Tổng do trang tự tính: js/calc.js (statement). */
Kit.define('econ-statement', function (Kit) {
  'use strict';
  var V = Kit.viz, E = Kit.econ;
  return Kit.dataFigure.module('k-econ-statement', function (f) {
    var d = f.data, n = (d.periods || []).length, digits, cur = d.currency == null ? '$' : d.currency, common = false, pick = null;
    f.need(n > 0, '"periods" cần ít nhất một kỳ.');
    f.need(Array.isArray(d.lines) && d.lines.length || Array.isArray(d.sides) && d.sides.length === 2 && d.sides.every(function (s) { return Array.isArray(s.items); }), 'Cần "lines": [dòng…], hoặc "sides": hai dòng có "items" (bảng cân đối).');
    var nums = [];
    (function check(list, up) { list.forEach(function (r, i) {
      if (r.total != null) return;
      f.need(r.label, 'Dòng thứ ' + (i + 1) + (up ? ' trong "' + up + '"' : '') + ' thiếu "label".');
      if (r.items) { f.need(Array.isArray(r.items) && r.items.length, 'Nhóm "' + r.label + '" cần ít nhất một dòng trong "items".'); check(r.items, r.label); return; }
      f.need(Array.isArray(r.values) && r.values.length === n && r.values.every(E.isNum), 'Dòng "' + r.label + '" cần "values" gồm ' + n + ' số, theo thứ tự của "periods".');
      nums = nums.concat(r.values);
    }); })(d.lines || d.sides);
    digits = d.digits != null ? d.digits : Math.max.apply(null, nums.map(function (v) { return Math.min(2, (String(v).split('.')[1] || '').length); }));
    var S = E.calc.statement(d), R = S.rows, base = R.filter(function (r) { return d.base ? r.label === d.base : true; })[0];
    f.need(base, 'Không có dòng nào tên "' + d.base + '" để làm "base".');
    var lo = Math.min.apply(null, [0].concat(R.map(function (r) { return Math.min(r.from[0], r.to[0]); }))), hi = Math.max.apply(null, R.map(function (r) { return Math.max(r.from[0], r.to[0]); }));
    function pos(v) { return (v - lo) / (hi - lo || 1) * 100; }

    /** Số âm đứng trong ngoặc, theo lối kế toán. */
    function paren(s, neg) { return neg ? '(' + s + ')' : s; }
    function amount(v, sign) { var s = V.fmt(Math.abs(v), digits); return paren(!sign || !cur ? s : /^\s/.test(cur) ? s + cur : cur + s, v < 0 && /[1-9]/.test(s)); }
    function share(v, i) { var b = base.values[i]; return b ? paren(V.fmt(Math.abs(v / b * 100), 1) + '%', v / b < 0) : '—'; }
    function change(r) { var a = r.values[1], b = r.values[0]; if (!a) return '—'; if (a * b < 0 || r.kind === 'total' && a < 0) return 'n/m'; var c = (Math.abs(b) - Math.abs(a)) / Math.abs(a) * 100;   // so độ lớn: chi phí tăng ghi dấu cộng; đổi dấu, hoặc tổng đang âm (lỗ) thì phần trăm không có nghĩa (n/m)
      return (c > .05 ? '+' : c < -.05 ? '−' : '') + (Math.abs(c) >= 1000 ? '>999' : V.fmt(Math.abs(c), 1)) + '%'; }

    var last = R.map(function (r, i) { return d.sides ? r.side : r.kind === 'total' && i === R.length - 1; });
    var trs = R.map(function (r, i) {
      var name = r.feeds.length ? Kit.h('button', { type: 'button', 'aria-pressed': 'false', onclick: function () { pick = pick === r.id ? null : r.id; mark(); } }, r.label) : r.label;
      var a = pos(Math.min(r.from[0], r.to[0])), b = pos(Math.max(r.from[0], r.to[0])), col = r.kind === 'total' ? 'viz-5' : r.values[0] < 0 ? 'c2' : 'c1';
      if (r.kind === 'group') col = 'viz-axis';
      var tr = Kit.h('tr', { class: 'is-' + r.kind + (last[i] ? ' is-last' : '') + (r.side ? ' is-side' : ''), style: '--d: ' + r.depth }, [Kit.h('th', { scope: 'row' }, name),
        Kit.h('td', { class: 'is-bar', 'aria-hidden': 'true' }, Kit.h('span', { class: 'k-econ-statement__bar', style: '--c: ' + V.css(col) + '; --z: ' + pos(0).toFixed(2) + '%; --a: ' + a.toFixed(2) + '%; --w: ' + (b - a).toFixed(2) + '%' }, Kit.h('i')))]
        .concat(r.values.map(function () { return Kit.h('td', { class: 'is-num' }); }), n > 1 ? Kit.h('td', { class: 'is-change' }, change(r)) : []));
      return tr;
    });
    var table = Kit.h('table', { class: 'k-econ-statement__t' }, [Kit.h('caption', { class: 'k-sr' }, d.sides ? 'Balance sheet' : 'Statement'),
      Kit.h('thead', null, Kit.h('tr', null, [Kit.h('th', { scope: 'col' }, d.unit || ''), Kit.h('th', { class: 'is-bar', 'aria-hidden': 'true' }, '')].concat(d.periods.map(function (p) { return Kit.h('th', { scope: 'col' }, String(p)); }), n > 1 ? Kit.h('th', { scope: 'col', class: 'is-change' }, 'Change') : []))), Kit.h('tbody', null, trs)]);
    /* Số quá dài: bỏ thanh ở giữa, bảng rộng hơn khung thì cuộn ngang */
    var chars = Math.max.apply(null, R.map(function (r) { return Math.max.apply(null, r.values.map(function (v) { return amount(v, true).length; })); }));
    var scroll = Kit.h('div', { class: 'k-econ-statement__scroll', 'data-k-scroll-x': '' }, table);
    if (chars > 13 || chars * n > 33) { table.classList.add('is-wide'); table.style.setProperty('--col', (chars * 7.9 + 20).toFixed(0) + 'px'); table.style.setProperty('--n', n); }
    f.stage.appendChild(scroll);

    var ui = [];
    if (S.diff) {
      var ok = S.diff.every(function (v) { return Math.abs(v) < .5 * Math.pow(10, -digits); }), sides = R.filter(function (r) { return r.side; });
      ui.push(Kit.h('div', { class: 'k-econ-statement__check' + (ok ? '' : ' is-bad') }, [Kit.h('b', null, ok ? '✓ Balanced' : '✗ Does not balance')].concat(d.periods.map(function (p, i) {
        return Kit.h('span', null, p + ': ' + amount(sides[0].values[i]) + (Math.abs(S.diff[i]) < .5 * Math.pow(10, -digits) ? ' = ' : ' ≠ ') + amount(sides[1].values[i]) + (Math.abs(S.diff[i]) < .5 * Math.pow(10, -digits) ? '' : ', off by ' + amount(Math.abs(S.diff[i]))));
      }))));
    }
    var foot = Kit.h('div', { class: 'k-econ-statement__foot', role: 'status' });
    ui.push(foot);
    V.ui(f.fig, { head: f.choice({ label: 'Units', value: false, options: [[false, 'Amounts'], [true, base.label.length > 24 ? 'Percent' : '% of ' + base.label.toLowerCase()]], onChange: function (v) { common = v; paint(); } }), ui: ui });

    function say(id) {
      if (id == null) return Kit.t('Choose a total to see what it is made of.');
      var r = R[id];
      return [r.label + ' ' + d.periods[0] + ' = ', Kit.h('b', null, r.feeds.map(function (k, i) { var v = R[k].values[0], s = V.fmt(Math.abs(v), digits); return (i ? (v < 0 ? ' − ' : ' + ') : v < 0 ? '−' : '') + s; }).join('') + ' = ' + amount(r.values[0]))];
    }
    function put(id) { foot.replaceChildren(Kit.h('span', null, say(id))); }
    function mark() {
      table.classList.toggle('has-pick', pick != null);
      trs.forEach(function (tr, i) {
        tr.classList.toggle('is-pick', i === pick); tr.classList.toggle('is-feed', pick != null && R[pick].feeds.indexOf(i) >= 0);
        var b = Kit.$('button', tr); if (b) b.setAttribute('aria-pressed', String(i === pick));
      });
      put(pick);
    }
    function paint() {
      trs.forEach(function (tr, i) { Kit.$$('.is-num', tr).forEach(function (td, k) { var v = R[i].values[k]; td.textContent = common ? share(v, k) : amount(v, i === 0 || R[i].kind === 'total' || R[i].side); }); });
    }
    paint(); mark();
    V.hold(foot, function (snap) { R.forEach(function (r) { if (r.feeds.length) { put(r.id); snap(); } }); put(pick); });
  });
});
