/* components/numeric.js — bài tập điền số, có sai số cho phép và đơn vị (css/components/numeric.css).
   <div class="k-quiz k-numeric" data-answer="2" data-tol="1%" data-unit="km" data-units="km, m=0.001, cm"><p class="k-quiz__q">…</p><div class="k-quiz__explain">…</div></div>
   data-tol: "0.05" (cùng đơn vị với đáp án) hoặc "2%"; bỏ trống: phải đúng số ấy. data-unit: đơn vị của đáp án, in sau ô nhập.
   data-units: cho người học tự chọn đơn vị. "m=0.001": nhận cả m, đổi về km bằng cách nhân 0.001; đơn vị không kèm hệ số là đơn vị sai.
   Đọc được 9.8 · 9,8 · 1,250 · 3/4 · 6.02e23 · 6.02×10^23. Xuất: Kit.numeric.parse(chữ) → số | NaN. */
Kit.define('numeric', function (Kit) {
  'use strict';
  var SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹', t = Kit.t;
  function parse(s) {
    s = String(s).trim().replace(/[−–]/g, '-').replace(/[\s\u00a0_]/g, '');
    s = s.replace(/[x×*·]10\^?([-⁻]?[\d⁰¹²³⁴⁵⁶⁷⁸⁹]+)$/, function (_, e) { return 'e' + e.replace('⁻', '-').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, function (c) { return SUP.indexOf(c); }); });
    var f = /^([^/]+)\/([^/]+)$/.exec(s);
    if (f) { var b = parse(f[2]); return b ? parse(f[1]) / b : NaN; }
    if (/^[+-]?[1-9]\d{0,2}(,\d{3})+(\.\d+)?(e[+-]?\d+)?$/i.test(s)) s = s.replace(/,/g, '');   // 1,250: phẩy ngăn hàng nghìn
    else if (/^[+-]?[1-9]\d{0,2}(\.\d{3}){2,}(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');           // 96.208.984: chấm ngăn hàng nghìn
    else s = s.replace(/^([+-]?\d*),(\d+)/, '$1.$2');                                            // 9,8: phẩy thập phân
    return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s) ? +s : NaN;
  }
  function pretty(s) {
    var m = /^([+-]?[\d.]+)e([+-]?\d+)$/i.exec(s), v = +s;
    if (m) return m[1].replace('-', '−') + ' × 10' + String(+m[2]).replace('-', '⁻').replace(/\d/g, function (d) { return SUP[d]; });
    return (Math.abs(v) >= 1000 ? v.toLocaleString('en-US', { maximumFractionDigits: 10 }) : String(s)).replace('-', '−');
  }
  function setup(q) {
    var raw = q.getAttribute('data-answer'), want = parse(raw), tol = q.getAttribute('data-tol') || '0', unit = q.getAttribute('data-unit') || '';
    if (isNaN(want)) return Kit.exercise.fail(q, 'data-answer="' + (raw || '') + '" không phải một số.');
    var units = (q.getAttribute('data-units') || '').split(',').map(function (u) { u = u.trim().split('='); return { name: u[0], k: u[1] ? +u[1] : u[0] === unit ? 1 : null }; }).filter(function (u) { return u.name; });
    var gap = parse(tol.replace(/%$/, '')) * (/%$/.test(tol) ? Math.abs(want) / 100 : 1);
    if (!(gap >= 0)) return Kit.exercise.fail(q, 'data-tol="' + tol + '" không phải một số hoặc phần trăm.');
    if (units.some(function (u) { return u.k !== null && !(u.k > 0); })) return Kit.exercise.fail(q, 'data-units: hệ số phải là số dương, ví dụ "km, m=0.001".');
    var ask = Kit.$('.k-quiz__q', q); ask.id = ask.id || Kit.uid('k-q');
    var inp = Kit.h('input', { class: 'k-input k-numeric__in', type: 'text', inputmode: want < 0 || /e/i.test(raw) ? 'text' : 'decimal', autocomplete: 'off', spellcheck: 'false', 'aria-labelledby': ask.id, placeholder: '0' });
    var sel = units.length ? Kit.h('select', { class: 'k-select', 'aria-label': t('Unit') }, [Kit.h('option', { value: '' }, t('Unit'))].concat(units.map(function (u, i) { return Kit.h('option', { value: i }, u.name); }))) : null;
    var row = Kit.h('div', { class: 'k-numeric__row' }, [inp, sel || (unit ? Kit.h('span', { class: 'k-numeric__unit' }, unit) : null)]), why = '';
    ask.after(row);
    if (sel) Kit.use('dropdown');
    var ex = Kit.exercise.setup(q, {
      check: function () {
        var v = parse(inp.value), u = sel ? units[sel.value === '' ? -1 : +sel.value] : { k: 1 };
        why = !inp.value.trim() ? t('Type a number first.') : isNaN(v) ? t('Could not read this number. Examples: 9.8 or 1,250.') : !u ? t('Choose a unit first.') : '';
        inp.setAttribute('aria-invalid', String(isNaN(v)));
        if (why) { (isNaN(v) ? inp : sel).focus(); return null; }
        var x = v * u.k, right = u.k != null && Math.abs(x - want) <= gap + 1e-9 * Math.max(1, Math.abs(want));
        if (Math.abs(want) < 1e-6 && want) right = u.k != null && Math.abs(x - want) <= gap + 1e-9 * Math.abs(want);
        row.classList.add(right ? 'is-right' : 'is-wrong');
        inp.readOnly = true; if (sel) sel.disabled = true;
        answer.hidden = right && !gap;
        return { score: right ? 1 : 0, max: 1, say: right ? null : t(u.k == null ? 'Wrong unit' : x < want ? 'Not quite, the answer is larger' : 'Not quite, the answer is smaller') };
      },
      missing: function () { return why; },
      reset: function () {
        inp.value = ''; inp.readOnly = false; row.classList.remove('is-right', 'is-wrong');
        if (sel) { sel.disabled = false; sel.value = ''; }
      },
      first: function () { return inp; }
    });
    var answer = Kit.h('p', { class: 'k-quiz__answer' }, [t('Answer:') + ' ', Kit.h('b', null, (q.getAttribute('data-show') || pretty(raw)) + (unit ? '\u00a0' + unit : '')), gap ? ' ' + t('(within ± {gap})', { gap: /%$/.test(tol) ? tol : pretty(tol) + (unit ? '\u00a0' + unit : '') }) : '']);
    ex.verdict.after(answer);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); ex.grade(); } });
    inp.addEventListener('input', function () { inp.removeAttribute('aria-invalid'); ex.hint(''); });
  }
  function all(root) { Kit.$$('.k-numeric', root).forEach(function (q) { if (!q._kEx) setup(q); }); }
  return { init: function () { all(); }, mount: all, parse: parse };
});
