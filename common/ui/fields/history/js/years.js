/* fields/history/js/years.js — phép tính niên đại, dùng chung cho mọi component History. Không vẽ gì. Tự kiểm: node common/ui/fields/history/years.test.cjs
   Năm viết như sách sử: 938, -44 hoặc "44 BCE" (= 44 trước Công nguyên). KHÔNG có năm 0: sau 1 BCE là 1 CE.
   Ngày: "1789-01-30", "-44-03-15", "1789-01"; ước tính: "c. 1450" hoặc "~1450". Ngày giữ nguyên lịch người viết đưa vào, không tự đổi Julius ↔ Gregorius.
   Xuất Kit.histYears:
     parse(v) → {y, m, d, approx, t}   t: số thực trên trục liên tục (năm thiên văn: 1 BCE = 0, 2 BCE = −1), null khi sai (kể cả năm 0)
     toAstro(y), fromAstro(a)
     fmt(v, ce) → "30 Jan 1789", "c. 1450", "44 BCE"; ce: ghi "CE" cho năm sau Công nguyên.   range(a, b, ce) → "202 BCE – 9 CE"
     between(a, b) → {years, days, exact}   số năm trọn; đủ ngày tháng thì có days (hiệu số ngày, cùng một lịch)
     distance(a, b) → "78 years", "39 days", "about 60 years"
     century(y) → −3 | 18;  centuryName(y) → "3rd century BCE"
     age(born, at) → {min, max};  ageText(born, at) → "31", "19–20"
     canChi(y) → "Kỷ Dậu" (tên năm âm lịch bắt đầu trong năm y)
     ticks(t0, t1, n, ce) → [{t, text, major}]   vạch chia tròn theo năm lịch sử, tới tháng và ngày khi phóng to
     lock(nút, bool) → khoá nút tới hạn bằng aria-disabled, giữ focus
     crosses(list) → true khi danh sách ngày có năm trước Công nguyên (thì nên ghi CE) */
Kit.define('hist-years', function (Kit) {
  'use strict';
  /* Chữ của ngày tháng đi qua Kit.t (bản tiếng Việt: viUi ở core/strings.js); years.test.cjs chạy không có Kit.t thì điền thẳng vào khuôn. */
  function tr(key, vars) { return Kit.t ? Kit.t(key, vars) : key.replace(/\{(\w+)\}/g, function (m, k) { return vars[k]; }); }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'], CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
  var CUM = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365];

  function toAstro(y) { return y > 0 ? y : y + 1; }
  function fromAstro(a) { a = Math.floor(a); return a > 0 ? a : a - 1; }
  /** Năm nhuận theo năm thiên văn: Gregorius từ 1583, trước đó theo lịch Julius. */
  function leap(a) { return a % 4 === 0 && (a < 1583 || a % 100 !== 0 || a % 400 === 0); }
  function days(m, a) { return m === 2 && leap(a) ? 29 : CUM[m] - CUM[m - 1]; }
  function yday(a, m, d) { return CUM[m - 1] + (m > 2 && leap(a) ? 1 : 0) + d - 1; }
  function group(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  function parse(v) {
    if (v && typeof v === 'object') return v;
    var m = /^\s*(c\.|ca\.|~)?\s*(-|−)?(\d{1,6})(?:-(\d{1,2}))?(?:-(\d{1,2}))?\s*(BCE|BC|CE|AD)?\s*$/i.exec(String(v == null ? '' : v));
    if (!m) return null;
    var y = +m[3], bce = !!m[2] || /^B/i.test(m[6] || '');
    if (!y) return null;
    if (bce) y = -y;
    var a = toAstro(y), mo = m[4] ? +m[4] : 0, d = m[5] ? +m[5] : 0;
    if (mo > 12 || (m[4] && !mo) || (m[5] && !d) || (mo && d > days(mo, a))) return null;
    return { y: y, m: mo, d: d, approx: !!m[1], t: a + (mo ? yday(a, mo, d || 1) / (leap(a) ? 366 : 365) : 0) };
  }
  function era(y, ce) { return y < 0 ? ' ' + tr('BCE') : ce ? ' ' + tr('CE') : ''; }
  function fmt(v, ce) {
    var p = parse(v);
    if (!p) return '?';
    var part = { day: p.d, month: p.m ? MON[p.m - 1] : '', n: p.m, year: Math.abs(p.y) };
    return (p.approx ? tr('c.') + ' ' : '') + (p.d ? tr('{day} {month} {year}', part) : p.m ? tr('{month} {year}', part) : part.year) + era(p.y, ce);
  }
  function range(a, b, ce) {
    var p = parse(a), q = parse(b);
    if (!q) return fmt(p, ce);
    if (!p) return '? – ' + fmt(q, ce);
    var same = p.y < 0 === q.y < 0, l = fmt(p, ce);
    if (same && era(p.y, ce)) l = l.slice(0, -era(p.y, ce).length);
    return l + (same && !p.m && !q.m && !p.approx && !q.approx ? '–' : ' – ') + fmt(q, ce);
  }
  /** Số thứ tự ngày liên tục (chỉ để trừ hai ngày cùng một lịch). */
  function serial(p) {
    var a = toAstro(p.y), g = a >= 1583, k = a - 1;
    return k * 365 + Math.floor(k / 4) - (g ? Math.floor(k / 100) - Math.floor(k / 400) : 0) + yday(a, p.m, p.d);
  }
  function between(a, b) {
    var p = parse(a), q = parse(b);
    if (p.t > q.t) { var s = p; p = q; q = s; }
    var full = !!(p.d && q.d), n = toAstro(q.y) - toAstro(p.y);
    if (full && (q.m < p.m || (q.m === p.m && q.d < p.d))) n--;
    var mix = toAstro(p.y) < 1583 && toAstro(q.y) >= 1583;      // hai bên mốc đổi lịch: không trừ ngày
    return { years: n, days: full && !mix ? serial(q) - serial(p) : null, exact: !(p.approx || q.approx) };
  }
  function distance(a, b) {
    var r = between(a, b), days = r.years < 2 && r.days != null, n = days ? r.days : r.years;
    return (r.exact ? '' : tr('about') + ' ') + tr('{n} ' + (days ? 'day' : 'year') + (n === 1 ? '' : 's'), { n: group(n) });
  }
  function century(y) { return y > 0 ? Math.ceil(y / 100) : -Math.ceil(-y / 100); }
  function ord(n) { var u = n % 100; return n + (u > 10 && u < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }
  function centuryName(y) { var c = century(y); return tr('{nth} century', { nth: ord(Math.abs(c)), n: Math.abs(c) }) + (c < 0 ? ' ' + tr('BCE') : ''); }
  function age(born, at) {
    var p = parse(born), q = parse(at), n = toAstro(q.y) - toAstro(p.y);
    if (p.m && q.m && p.m !== q.m) { if (q.m < p.m) n--; return { min: n, max: n }; }
    if (p.d && q.d) { if (p.m === q.m && q.d < p.d) n--; return { min: n, max: n }; }
    return { min: Math.max(0, n - 1), max: n };                    // thiếu ngày sinh: chưa hoặc đã qua sinh nhật
  }
  function ageText(born, at) { var a = age(born, at), c = parse(born).approx || parse(at).approx; return c ? tr('about') + ' ' + a.max : a.min === a.max ? String(a.max) : a.min + '–' + a.max; }
  function mod(a, n) { return ((a % n) + n) % n; }
  function canChi(y) { var k = toAstro(y) - 4; return CAN[mod(k, 10)] + ' ' + CHI[mod(k, 12)]; }

  function ticks(t0, t1, n, ce) {
    var span = t1 - t0, out = [], a, m, d;
    if (span < .25) {
      var ds = [1, 2, 5, 10, 15].filter(function (s) { return span * 365 / s <= n; })[0] || 15;
      for (a = Math.floor(t0); a <= t1; a++) for (m = 1; m <= 12; m++) for (d = 1; d <= days(m, a) - (ds > 1 ? ds / 2 : 0); d += ds === 1 ? 1 : d === 1 ? ds - 1 || 1 : ds) push(a, m, d);
    } else if (span / n < .5) {
      var ms = [1, 2, 3, 6].filter(function (s) { return span * 12 / s <= n; })[0] || 6;
      for (a = Math.floor(t0); a <= t1; a++) for (m = 1; m <= 12; m += ms) push(a, m, 0);
    } else {
      var p = Math.pow(10, Math.floor(Math.log10(span / n))), st = [1, 2, 5, 10].map(function (k) { return Math.max(1, k * p); }).filter(function (s) { return span / s <= n; })[0];
      for (var y = Math.ceil((fromAstro(t0) - 1) / st) * st; y <= t1 + 1; y += st) {
        if (y === 0 && st === 1) continue;
        var h = y === 0 ? 1 : y, t = toAstro(h);                 // không có năm 0: vạch ở mốc chuyển là năm 1 CE
        if (t >= t0 && t <= t1) out.push({ t: t, text: Math.abs(h) + era(h, ce && h < 1000), major: h === 1 });
      }
    }
    function push(a, m, d) {
      var q = parse((fromAstro(a) < 0 ? '-' : '') + Math.abs(fromAstro(a)) + '-' + m + (d ? '-' + d : ''));
      if (q && q.t >= t0 && q.t <= t1) out.push({ t: q.t, text: m === 1 && !d ? fmt({ y: q.y }, ce) : (d ? tr('{day} {month}', { day: d, month: MON[m - 1], n: m }) : tr(MON[m - 1])), major: m === 1 && (!d || d === 1) });
    }
    return out;
  }
  function crosses(list) { return list.some(function (v) { var p = parse(v); return p && p.y < 0; }); }

  /* Nút tới hạn: khoá mà vẫn giữ focus, để người dùng bàn phím không bị rơi về đầu trang. */
  function lock(btn, on) { if (on) btn.setAttribute('aria-disabled', 'true'); else btn.removeAttribute('aria-disabled'); }

  return { lock: lock, parse: parse, toAstro: toAstro, fromAstro: fromAstro, fmt: fmt, range: range, between: between, distance: distance, century: century, centuryName: centuryName,
    age: age, ageText: ageText, canChi: canChi, ticks: ticks, crosses: crosses, group: group };
});
