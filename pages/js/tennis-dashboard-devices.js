/* pages/js/tennis-dashboard-devices.js — thiết bị của một buổi: đeo hay đặt ở đâu, đo gì, không đo gì, và phần có đo mà bị mất. Hai điều sau khác nhau nên luôn nói riêng.
   TD.ui.devices() → {el, update(buổi)}: một dòng đóng sẵn ở cuối trang Session; file cũ không ghi thiết bị thì ẩn. TD.ui.noSwing(buổi) → vì sao buổi không có tốc độ vung.
   TD.ui.flags(buổi, đã nói là dựng sẵn?) → [{label, text, warn, short}]: điều phải biết trước khi đọc số của buổi. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui;
  var KIND = { watch: 'Watch', phone: 'Phone', racket_sensor: 'Racket sensor', other: 'Other sensor' },
    PLACE = { right_wrist: 'right wrist', left_wrist: 'left wrist', racket_handle: 'racket handle', tripod: 'on a tripod', other: null };
  var NAME = {
    acceleration: 'Acceleration', rotation: 'Rotation', gravity: 'Gravity', attitude: 'Orientation', heart_rate: 'Heart rate', energy: 'Energy', video: 'Video',
    audio: 'Sound', distance: 'Distance'
  };
  var BODY = ['rotation', 'acceleration', 'gravity', 'attitude', 'heart_rate', 'energy', 'distance'], CAMERA = ['video', 'audio'], FULL = .8;

  function has(d, name) { return d.channels.some(function (c) { return c.name === name; }); }
  function rate(c) {
    return c.name === 'video' && c.limit ? ' ' + c.limit + 'p' + (
      c.rate ? U.V.fmt(c.rate, 0) : ''
    ) : c.rate && c.rate >= 10 && c.name !== 'audio' ? ' ' + U.V.fmt(c.rate, 0) + '/s' : '';
  }
  function lost(s, d) {
    var L = U.T.lost, out = [];
    if (has(d, 'rotation') && s.gap >= .05) out.push(U.say(L.motion, { n: U.V.fmt(s.gap, 1) }));
    if (has(d, 'heart_rate') && !s.heart) out.push(L.heart);
    if (has(d, 'video') && s.track && s.strokes.length) {
      var n = s.strokes.filter(function (q) { return q.x == null; }).length; if (n) out.push(U.say(L.place, { n: n }));
    }
    return out;
  }
  U.noSwing = function (s) { return TD.measures(s, 'rotation') === false ? U.T.noRotation : U.T.noSwing; };

  /** Điều phải biết trước khi đọc số của một buổi. short: hiện cả trong danh sách buổi. Thiếu chút ít (FULL trở lên) thì không báo. known: đầu trang đã nói mọi buổi là dựng sẵn. */
  U.flags = function (s, known) {
    var F = U.T.flags, out = [], n = s.strokes.length, seen = s.strokes.filter(function (q) { return q.x != null; }).length,
      due = s.strokes.filter(TD.insight.due).length, rec = s.strokes.filter(function (q) { return q.outcome !== 'missing'; }).length;
    function add(label, text, warn, short) { out.push({ label: label, text: text, warn: warn, short: short }); }
    if (s.synthetic && !known) add('Made-up data', F.synthetic, true, false);
    if (TD.filmOnly(s)) { add('No Watch', F.filmOnly, false, true); return out; }
    if (!s.swing) add('No swing speed', TD.measures(s, 'rotation') === false ? F.noRotation : F.noSwing, false, true);
    if (s.sync === 'unverified') add('Clock not checked', F.unverified, true, true);
    if (s.sync === 'failed') add('No position', F.failed, true, true); else if (n && !seen) add('No position', s.sync ? F.noPlace : F.noVideo, false, true);
    else if (seen < n * FULL) add('Position seen', U.say(F.partPlace, { n: seen, all: n }), false, false);
    if (n && !rec) add('No results', F.noResult, true, true); else if (rec < due * FULL) add('Some results missing', U.say(F.partResult, { n: rec, all: due }), true, true);
    if (s.gap >= 1) add('Watch gap', U.say(F.gap, { n: s.gap }), false, false);
    return out;
  };

  U.devices = function () {
    var h = U.h, box = h('div', { class: 'td-devs', lang: 'en' }), said = h('small'),
      el = h('details', { class: 'k-details td-gear' }, [
        h('summary', null, [h('span', { class: 'k-details__title', lang: 'en' }, 'Devices'), said]),
        h('div', { class: 'k-details__body' }, [box, h('p', { class: 'td-fine' }, U.T.devicesNote)])
      ]);
    function line(name, text, lang) { return h('div', null, [h('dt', null, name), h('dd', { lang: lang || null }, text)]); }
    function chips(names, cls) { return h('span', { class: 'td-chips' }, names.map(function (n) { return h('span', { class: 'k-chip ' + cls }, n); })); }
    function one(s, d) {
      var not = (d.kind === 'phone' ? CAMERA : BODY).filter(function (n) { return !has(d, n); }), gone = lost(s, d);
      var so = not.filter(function (n) { return U.T.without[n] && TD.measures(s, n) === false; }).map(function (n) { return U.T.without[n]; });
      return h('div', { class: 'td-dev' }, [h('p', { class: 'td-dev__name' }, [h('b', null, KIND[d.kind] || KIND.other),
        h('span', null, [[d.maker, d.model].filter(Boolean).join(' '), d.os, PLACE[d.placement]].filter(Boolean).join(' · '))]),
        h('dl', null, [line('Measures', d.channels.length ? chips(d.channels.map(function (c) { return (NAME[c.name] || c.name) + rate(c); }), 'k-chip--outline') : '—'),
          line('Does not measure', not.length ? [
            chips(not.map(function (n) { return NAME[n]; }), ''), so.length ? h('p', { lang: 'vi' }, so.join(' ')) : null
          ] : 'Nothing missing'),
          gone.length ? line('Measured, but lost', gone.join(' '), 'vi') : null])]);
    }
    return { el: el, update: function (s) {
      var list = s.devices || [];
      el.hidden = !list.length; el.open = false;
      said.textContent = list.map(function (d) {
        return [d.maker, d.model].filter(Boolean).join(' ') || KIND[d.kind] || KIND.other;
      }).filter(function (n, i, a) { return a.indexOf(n) === i; }).join(' · ');
      box.replaceChildren.apply(box, list.map(function (d) { return one(s, d); }));
    } };
  };
})();
