/* pages/js/tennis-tracking-phone-charts.js — biểu đồ nhỏ của viz-phone-app: hàng chấm, phần hỏng theo chỗ, ô mét vuông, cột tốc độ, khoảng hay gặp, tuần, hai cột, chấm hỏng.
   Vẽ theo tennis-tracking/app/Phone/Design (DotStrip, Charts, Bars) và Features/Common/MissRows, Features/Answers. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, T = window.TENNIS, D = T.device, P = T.phone;
  if (!P) return;
  function box(cls, w, H) { var el = h('div', { class: 'tt-chart ' + cls, 'aria-hidden': 'true' }), svg = V.svg(el, { w: w, h: H, label: 'Chart' }); svg.removeAttribute('role'); svg.removeAttribute('aria-label'); return { el: el, svg: svg }; }

  /** Mỗi loại cú một hàng trên nền xanh đậm: hôm nay một chấm to, các buổi trước chấm mờ, rồi con số. rows: P.rates(). */
  P.dotRows = function (rows) {
    var all = [].concat.apply([], rows.map(function (q) { return q.earlier.concat(q.value == null ? [] : [q.value]); })), low = Math.min.apply(null, all), high = Math.max.apply(null, all), room = Math.max((high - low) * 0.08, high * 0.02), x = V.linear([low - room, high + room], [8, 112]);
    return h('div', { class: 'tt-dots tt-num' }, rows.map(function (q) {
      var c = box('', 120, 28);
      V.el('path', { d: 'M0 14H120', stroke: 'var(--tt-glass)', 'stroke-width': 2 }, c.svg);
      q.earlier.forEach(function (v) { V.el('circle', { cx: x(v), cy: 14, r: 5, fill: 'var(--tt-white)', 'fill-opacity': 0.4 }, c.svg); });
      if (q.value != null) { V.el('circle', { cx: x(q.value), cy: 14, r: 10, fill: 'var(--tt-white)' }, c.svg); V.el('circle', { cx: x(q.value), cy: 14, r: 8, fill: 'var(--tt-night-jade)' }, c.svg); }
      return h('div', null, [h('span', null, [h('b', null, P.SHORT[q.kind]), h('small', null, q.n + ' cú' + (q.value == null ? ', chưa chấm đủ' : ''))]), c.el, h('strong', null, q.value == null ? '–' : P.percent(q.value))]);
    }));
  };
  /** Phần cú hỏng của từng nhóm: [{title, n, miss}]. Dưới 30 cú thì chỉ đếm, không có thanh. small: hình nhỏ cạnh câu trả lời. */
  P.missRows = function (rows, small) {
    if (small) return h('div', { class: 'tt-missbars', 'aria-hidden': 'true' }, rows.map(function (q) { return D.bar(q.n < P.ENOUGH ? 0 : q.miss / q.n, 'tt-bar--coral'); }));
    return h('div', { class: 'tt-misses tt-num' }, rows.map(function (q) {
      var few = q.n < P.ENOUGH;
      return h('div', null, [h('div', { class: 'tt-side' }, [h('span', null, q.title), h('b', { class: few ? 'is-few' : '' }, few ? q.miss + ' trên ' + q.n + ' cú' : P.percent(q.miss / q.n) + ' của ' + q.n + ' cú')]), !few && D.bar(q.miss / q.n, 'tt-bar--coral')]);
    }));
  };
  /** Mỗi ô một mét vuông quanh vạch cuối, càng đậm càng nhiều cú; vạch đậm là vạch cuối. */
  P.squares = function (list) {
    var n = {}, most = 1, ahead = [-2, 2], side = 10;
    list.forEach(function (s) { var a = Math.max(-4, Math.min(3, Math.floor(-s.deep))), c = Math.max(0, Math.min(10, Math.floor(s.y))), k = a + ',' + c; n[k] = (n[k] || 0) + 1; most = Math.max(most, n[k]); ahead = [Math.min(ahead[0], a), Math.max(ahead[1], a)]; });
    var rows = V.range(ahead[1] - ahead[0] + 1).map(function (i) { return ahead[1] - i; }), c = box('tt-squares', 11 * side, rows.length * side);
    rows.forEach(function (a, i) {
      V.range(11).forEach(function (q) {
        var v = n[a + ',' + q] || 0;
        V.el('rect', { x: q * side + 0.5, y: i * side + 0.5, width: side - 1, height: side - 1, rx: 1.8, fill: v ? 'color-mix(in srgb, var(--tt-jade) ' + Math.round(v / most * 100) + '%, var(--tt-few))' : 'var(--tt-sunken)' }, c.svg);
      });
    });
    V.el('rect', { x: 0, y: (ahead[1] + 1) * side - 0.8, width: 11 * side, height: 1.6, fill: 'var(--tt-ink)' }, c.svg);
    return c.el;
  };
  /** Tốc độ vung: 14 cột, ba cột giữa là một nửa số cú nằm giữa. ends: ghi số ở hai đầu phần đậm. */
  P.histogram = function (values, ends) {
    var a = T.quantile(values, 0.25), b = T.quantile(values, 0.75), w = (b - a) / 3, start = a - 5 * w, n = V.range(14).map(function () { return 0; }), H = ends ? 84 : 44, step = 322 / 14;
    values.forEach(function (v) { n[Math.max(0, Math.min(13, Math.floor((v - start) / w)))]++; });
    var most = Math.max.apply(null, n), c = box('', 322, H + (ends ? 18 : 0));
    n.forEach(function (v, i) { if (v) { var t = Math.max(2, H * v / most); V.el('rect', { x: i * step + 1.2, y: H - t, width: step - 2.4, height: t, rx: 2, fill: 'var(--tt-' + (i > 4 && i < 8 ? 'jade' : 'muted') + ')' }, c.svg); } });
    if (ends) [[5, a, 'end'], [8, b, 'start']].forEach(function (e) { V.text(c.svg, e[0] * step + (e[2] === 'end' ? 14 : -14), H + 15, D.count(Math.round(e[1] / 10) * 10), { 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--tt-faint)' }); });
    return c.el;
  };
  /** Một số của cú này trên khoảng hay gặp (một nửa số cú cùng loại). → null khi chưa đủ 30 cú, có thì {el, remark}. words: [thấp hơn, cao hơn]. */
  P.usual = function (value, values, words) {
    if (values.length < P.ENOUGH) return null;
    var q = [0.05, 0.25, 0.75, 0.95].map(function (k) { return T.quantile(values, k); }), low = Math.min(q[0], value), high = Math.max(q[3], value), x = V.linear([low, high], [7, 105]), c = box('tt-usual', 112, 20);
    V.el('rect', { x: 0, y: 8, width: 112, height: 4, rx: 2, fill: 'var(--tt-sunken)' }, c.svg);
    V.el('rect', { x: x(q[1]) - 7, y: 4, width: x(q[2]) - x(q[1]) + 14, height: 12, rx: 6, fill: 'var(--tt-muted)' }, c.svg);
    V.el('circle', { cx: x(value), cy: 10, r: 7, fill: 'var(--tt-accent)', stroke: 'var(--tt-bg)', 'stroke-width': 2.5 }, c.svg);
    return { el: c.el, remark: value < q[1] ? words[0] : value > q[2] ? words[1] : 'như hay gặp' };
  };
  /** Một số mỗi buổi, buổi cuối là buổi đang xem. */
  P.sessions = function (values) {
    var low = Math.min.apply(null, values), high = Math.max.apply(null, values), x = V.linear([0, values.length - 1], [8, 314]), y = V.linear([low, high], [62, 10]), c = box('', 322, 72);
    V.el('path', { d: V.path(values.map(function (v, i) { return [i, v]; }), x, y), fill: 'none', stroke: 'var(--tt-muted)', 'stroke-width': 1.5 }, c.svg);
    values.forEach(function (v, i) { var last = i === values.length - 1; V.el('circle', { cx: x(i), cy: y(v), r: last ? 7 : 4, fill: 'var(--tt-' + (last ? 'jade' : 'muted') + ')', stroke: 'var(--tt-bg)', 'stroke-width': last ? 2 : 0 }, c.svg); });
    return c.el;
  };

  /** Bốn tuần, mỗi khúc một buổi; weeks[0] là bảy ngày qua. */
  P.weeks = function (weeks) {
    var sum = weeks.map(function (w) { return w.reduce(function (a, b) { return a + b; }, 0); }), most = Math.max.apply(null, sum);
    return h('div', { class: 'tt-weeks tt-num' }, weeks.map(function (w, i) {
      return h('div', { class: i ? '' : 'is-now' }, [h('b', null, String(sum[i]))].concat(!w.length ? h('i', { style: 'height: 3px' }) : w.map(function (n) { return h('i', { style: 'height: ' + Math.max(2, Math.round(62 * n / most) - 2) + 'px' }); }), h('span', null, i ? i + ' tuần trước' : '7 ngày qua')));
    }).reverse());
  };
  /** Hai tỷ lệ hỏng thành hai cột cao đúng tỷ lệ; cột thấp quá thì chữ đứng trên cột. */
  P.columns = function (cols) {
    var most = Math.max.apply(null, cols.map(function (c) { return c.miss; }));
    return h('div', { class: 'tt-columns tt-num' }, cols.map(function (c) {
      var tall = Math.round(218 * c.miss / most), words = [h('strong', null, [String(Math.round(c.miss * 100)), h('small', null, '%')]), h('span', null, [h('b', null, c.title), 'hỏng, trên ' + c.n + ' cú'])], fits = tall >= 112;
      return h('div', { class: c.miss === most ? 'is-most' : '' }, [!fits && h('div', { class: 'tt-columns__words' }, words), h('div', { class: 'tt-columns__bar', style: 'height: ' + tall + 'px' }, fits ? words : null)]);
    }));
  };
  /** Cứ 100 cú hỏng: chấm đặc là ra ngoài, chấm rỗng là lưới. */
  P.piles = function (out, net) {
    return h('div', { class: 'tt-piles tt-num' }, [[out, 'ra ngoài', ''], [net, 'lưới', 'is-net']].filter(function (p) { return p[0]; }).map(function (p) {
      return h('div', { class: p[2] + (out + net < 30 ? ' is-few' : '') }, [h('div', { 'aria-hidden': 'true' }, V.range(p[0]).map(function () { return h('i'); })), h('span', null, [h('b', null, String(p[0])), ' ' + p[1]])]);
    }));
  };
});
