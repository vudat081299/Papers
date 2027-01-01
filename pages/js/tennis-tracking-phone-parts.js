/* pages/js/tennis-tracking-phone-parts.js — mảnh dùng lại của viz-phone-app: trang có đỉnh xanh đậm, thanh ba tab, dòng việc, thanh chia, mặt sân. Biểu đồ nhỏ: -phone-charts.js.
   Vẽ theo tennis-tracking/app/Phone/Design và Features/Review/Session/CourtStageView. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, T = window.TENNIS, D = T.device, P = T.phone, btn = D.btn;
  if (!P) return;

  /* ---------- Khung trang ---------- */
  /** Đỉnh xanh đậm rồi tới trang bo tròn, cuộn chung. o: {label, hero, strip (đứng thay đỉnh khi cuộn qua), page, foot}. */
  P.heroPage = function (o) {
    var page = h('div', { class: 'tt-page' }, o.page), strip = h('div', { class: 'tt-strip', 'aria-hidden': 'true' }, o.strip);
    var body = h('div', { class: 'tt-p__body', tabindex: '0', role: 'region', 'aria-label': o.label, 'data-home': '' }, [h('div', { class: 'tt-hero' }, o.hero), page]);
    body.addEventListener('scroll', function () { strip.classList.toggle('is-on', page.offsetTop - body.scrollTop <= strip.offsetHeight); });
    return [body, strip, o.foot];
  };
  P.title = function (question, answer) { return h('div', { class: 'tt-title' }, [h('p', null, question), h('h4', null, answer)]); };
  P.nav = function (title, back, label, icon) { return h('div', { class: 'tt-nav' }, [btn('tt-glass', D.icon(icon || 'back', 20, 2.6), back, 'back', { 'aria-label': label }), h('span', { class: 'tt-num' }, title), h('span')]); };
  P.foot = function (kids) { return h('div', { class: 'tt-foot' }, kids); };
  P.tabs = function () {
    var on = P.st.screen;
    return P.foot([h('div', { class: 'tt-tabs', role: 'group', 'aria-label': 'Trang chính' }, [['home', 'Buổi chơi', 'ring'], ['answer', 'Trả lời', 'bubble'], ['practice', 'Tập', 'swap']].map(function (t) {
      return btn('', [D.icon(t[2], 23, t[0] === 'home' ? 3.2 : 2.2), t[1]], function () { P.go(t[0]); }, 'tab-' + t[0], { 'aria-pressed': String(on === t[0]) });
    })), btn('tt-film-btn', [h('i', { 'aria-hidden': 'true' }), 'Quay'], function () { P.go('film'); }, 'film', { 'aria-label': 'Quay buổi mới' })]);
  };
  P.soft = function (label, fn, key, icon) { return btn('tt-btn tt-btn--soft', [icon && D.icon(icon, 17), label], fn, key); };
  P.main = function (label, fn, key, icon) { return btn('tt-btn', [icon && D.icon(icon, 18, 2.6), label], fn, key || 'main'); };

  /* ---------- Phần của trang ---------- */
  P.part = function (kids, title, remark, side) {
    return h('section', { class: 'tt-part' }, [title && h('div', { class: 'tt-side' }, [h('b', null, title), side]), remark && h('p', { class: 'tt-small' }, remark)].concat(kids));
  };
  P.small = function (text) { return h('p', { class: 'tt-small' }, text); };
  P.task = function (title, share, remark, fn) {
    return h('div', { class: 'tt-side tt-task' }, [h('div', null, [h('b', null, title), share != null && D.bar(share), P.small(remark)]), btn('tt-btn tt-btn--small tt-btn--soft', 'Chấm', fn, 'record')]);
  };

  /* ---------- Bảng dòng, như Cài đặt của máy ---------- */
  /** Một bảng sáng bo góc chứa các dòng; tên nhóm nhỏ màu xám đứng ngoài, lùi ra trái hơn dòng; lời giải thích ở dưới. */
  P.group = function (rows, title, foot) {
    return h('div', { class: 'tt-group' }, [title && h('p', { class: 'tt-group__title' }, title), h('div', { class: 'tt-panel' }, rows), foot && P.small(foot)]);
  };
  /** Ký hiệu trắng trên ô màu; tint: tên một màu --tt-sign-*. */
  P.sign = function (icon, tint) { return h('i', { class: 'tt-sign', style: '--sign: var(--tt-sign-' + (tint || 'night') + ')', 'aria-hidden': 'true' }, D.icon(icon, 18, 2.4)); };
  /** Một dòng của bảng. fn trống thì chỉ để đọc. o: {tint, value, end: tên ký hiệu cuối dòng, '' là không có}. */
  P.open1 = function (icon, title, remark, fn, key, o) {
    o = o || {};
    var end = o.end != null ? o.end : fn ? 'next' : '';
    var kids = [P.sign(icon, o.tint), h('span', { class: 'tt-cell__body' }, [h('span', null, [h('b', null, title), remark && h('span', { class: 'tt-small' }, remark)]), o.value != null && h('span', { class: 'tt-cell__value tt-num' }, o.value)]), end && h('span', { class: 'tt-cell__end' }, D.icon(end, 14, 3))];
    return fn ? btn('tt-cell', kids, fn, key) : h('div', { class: 'tt-cell' }, kids);
  };
  /** Nhãn thiết bị của một buổi. onlyMissing: trong danh sách chỉ nhắc cái không có. */
  P.tags = function (watch, video, onlyMissing) {
    return h('span', { class: 'tt-tags' }, [[watch, 'Watch', 'applewatch'], [video, 'Video', 'videofill']].filter(function (t) { return !(onlyMissing && t[0]); }).map(function (t) {
      return h('span', { class: 'tt-cap' + (t[0] ? ' is-on' : '') }, [h('i', { 'aria-hidden': 'true' }, D.icon(t[2], 14, 2.4)), (t[0] ? '' : 'No ') + t[1]]);
    }));
  };
  P.goals = function (rows) {
    return h('div', { class: 'tt-goals tt-num' }, rows.map(function (r) { return h('div', null, [h('span', null, r[0]), D.bar(r[1] / r[2]), h('b', null, r[1] >= r[2] ? 'đủ' : r[1] + '/' + r[2])]); }));
  };
  /** Công tắc bật tắt. */
  P.toggle = function (label, on, fn, key) { return h('button', { type: 'button', class: 'tt-toggle', role: 'switch', 'aria-checked': String(on), 'data-key': key, onclick: fn }, [h('b', null, label), h('i', { 'aria-hidden': 'true' })]); };
  /** Một lựa chọn bày sẵn mọi mức. options: [[giá trị, chữ]]. */
  P.choice = function (name, options, now, fn, key) {
    return h('div', { class: 'tt-option' }, [h('p', null, name), h('div', { class: 'tt-choice', role: 'group', 'aria-label': name }, options.map(function (o) {
      return btn('', o[1], function () { fn(o[0]); }, key + '-' + o[0], { 'aria-pressed': String(o[0] === now) });
    }))]);
  };
  /** Ô chọn của máy, trông như nút chữ. */
  P.pick = function (cls, label, options, value, fn, key) {
    var el = h('select', { class: cls, 'aria-label': label, 'data-k-dropdown': 'off', 'data-key': key }, options.map(function (o) { return h('option', { value: o[0] }, o[1]); }));
    el.value = value;
    el.addEventListener('change', function () { fn(el.value); });
    return el;
  };
  P.kindOptions = function () { return D.KINDS.slice(0, 5).map(function (k) { return [k, P.KIND[k]]; }); };
  /** Kiểu tô của một kết quả: lưới có sọc, chưa chấm là ô rỗng. */
  P.swatch = function (out) { return h('i', { class: 'tt-sw tt-sw--' + out, 'aria-hidden': 'true' }); };
  P.split = function (tally) {
    return h('div', { class: 'tt-split', 'aria-hidden': 'true' }, ['in', 'out', 'net', 'unsure', 'missing'].filter(function (k) { return tally[k]; }).map(function (k) { return h('i', { class: 'tt-sw tt-sw--' + k, style: '--n: ' + tally[k] }); }));
  };
  /** Bốn nút kết quả. */
  P.outcomes = function (cls, chosen, fn) {
    return h('div', { class: 'tt-outs ' + cls, role: 'group', 'aria-label': 'Kết quả' }, P.OUT.map(function (o) {
      return btn('', [D.icon(o[2], cls === 'tt-outs--grid' ? 28 : 20, 2.6), o[1]], function (e) { fn(o[0], e.currentTarget); }, 'out-' + o[0], { 'aria-pressed': String(chosen === o[0]) });
    }));
  };
  P.kindChips = function (chosen, fn) {
    return h('div', { class: 'tt-chips tt-chips--wrap', role: 'group', 'aria-label': 'Loại cú' }, D.KINDS.slice(0, 5).map(function (k) { return btn('', [D.mark(k), P.SHORT[k]], function () { fn(k); }, 'set-' + k, { 'aria-pressed': String(chosen === k) }); }));
  };

  /* ---------- Mặt sân của một buổi: vạch cuối ở dưới, lưới ở phía trên ---------- */
  var CW = 354, CH = 398, BEHIND = 3.8, METRE = CW / (T.W + 1.8);
  function X(y) { return CW / 2 + (y - T.W / 2) * METRE; }
  function Y(deep) { return CH - (BEHIND - deep) * METRE; }
  function cross(svg, x, y, arm, width) { V.el('path', { d: 'M' + (x - arm) + ' ' + (y - arm) + 'l' + 2 * arm + ' ' + 2 * arm + 'm0 ' + -2 * arm + 'l' + -2 * arm + ' ' + 2 * arm, stroke: 'var(--tt-night-coral)', 'stroke-width': width, 'stroke-linecap': 'round' }, svg); }
  function spot(svg, s, x, y, big) {
    if (P.isMiss(s)) return cross(svg, x, y, big ? 4.5 : 3.7, big ? 3.2 : 2.7);
    var known = s.out === 'in';
    V.el('circle', { cx: x, cy: y, r: known ? big ? 5 : 3.4 : big ? 4 : 2.6, fill: 'var(--tt-' + (known ? 'night-jade' : 'white') + ')', 'fill-opacity': known || big ? 1 : 0.65 }, svg);
  }
  P.spoken = function (s) { return P.KIND[s.kind] + ', phút ' + D.clock(s.t) + ', ' + (s.out ? P.NAME[s.out].toLowerCase() : 'chưa chấm') + ', ' + P.metres(s.deep); };
  /** list: các cú hiện trên sân; picked: cú đang chọn; onPick(cú hoặc null). Phím mũi tên đi qua từng cú, Enter mở. */
  P.court = function (list, picked, onPick, onOpen) {
    var at = list.indexOf(picked), box = h('div', { class: 'tt-court', role: 'slider', tabindex: '0', 'data-key': 'court', 'aria-label': 'Mặt sân, ' + list.length + ' cú', 'aria-valuemin': 0, 'aria-valuemax': list.length, 'aria-valuenow': at + 1, 'aria-valuetext': picked ? P.spoken(picked) : 'Chưa chọn cú nào' });
    var svg = V.svg(box, { w: CW, h: CH, label: 'Court' });
    svg.removeAttribute('role'); svg.removeAttribute('aria-label'); svg.setAttribute('aria-hidden', 'true');
    V.el('rect', { x: X(0), y: 0, width: T.W * METRE, height: Y(0), fill: 'var(--tt-night-glow)', 'fill-opacity': 0.75 }, svg);
    var S1 = 1.372, base = Y(0), service = Y(-T.L / 2 + 6.4), mid = X(T.W / 2);
    V.el('path', { d: [0, S1, T.W - S1, T.W].map(function (y) { return 'M' + X(y) + ' 0V' + base; }).join('') + 'M' + X(0) + ' ' + base + 'H' + X(T.W) + 'M' + X(S1) + ' ' + service + 'H' + X(T.W - S1) + 'M' + mid + ' 0V' + service + 'M' + mid + ' ' + base + 'v-9', fill: 'none', stroke: 'var(--tt-white)', 'stroke-opacity': 0.5, 'stroke-width': 1.8 }, svg);
    var spots = list.map(function (s) { return [s, X(s.y), Math.min(CH - 8, Y(s.deep))]; });
    spots.filter(function (p) { return !P.isMiss(p[0]); }).concat(spots.filter(function (p) { return P.isMiss(p[0]); })).forEach(function (p) { spot(svg, p[0], p[1], p[2]); });
    var wrap = h('div', { class: 'tt-courtbox' }, box);
    if (picked) {
      var x = spots[at][1], y = spots[at][2], left = Kit.clamp(x - 97, 12, CW - 206), top = 104, H = 110;
      V.el('path', { d: 'M' + x + ' ' + (y - 12.5) + 'V' + (top + H), stroke: 'var(--tt-white)', 'stroke-width': 1.5 }, svg);
      V.el('circle', { cx: x, cy: y, r: 12.5, fill: 'var(--tt-night-edge)', stroke: 'var(--tt-white)', 'stroke-width': 2.3 }, svg);
      spot(svg, picked, x, y, true);
      wrap.append(btn('tt-preview', [P.still(picked), h('span', { class: 'tt-num' }, [D.icon('play', 13), D.clock(picked.t), h('em', { class: 'is-' + (P.isMiss(picked) ? 'miss' : picked.out || 'open') }, picked.out ? P.NAME[picked.out] : 'Chưa chấm')])], onOpen, 'preview', { 'aria-label': 'Mở cú ' + P.spoken(picked), style: '--x: ' + (left / CW * 100).toFixed(2) + '%; --y: ' + (top / CH * 100).toFixed(2) + '%' }));
    }
    box.addEventListener('click', function (e) {
      var q = V.point(svg, e), best = spots.slice().sort(function (a, b) { return Math.hypot(a[1] - q.x, a[2] - q.y) - Math.hypot(b[1] - q.x, b[2] - q.y); })[0];
      onPick(best && Math.hypot(best[1] - q.x, best[2] - q.y) < 1.6 * METRE ? best[0] : null);
    });
    box.addEventListener('keydown', function (e) {
      var step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (step && list.length) { e.preventDefault(); onPick(list[at < 0 ? 0 : Math.min(list.length - 1, Math.max(0, at + step))]); }
      else if (e.key === 'Enter' && picked) { e.preventDefault(); onOpen(); }
    });
    return wrap;
  };
});
