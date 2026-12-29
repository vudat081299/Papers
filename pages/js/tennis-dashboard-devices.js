/* pages/js/tennis-dashboard-devices.js — thiết bị của một buổi: đeo hay đặt ở đâu, đo gì, không đo gì, và phần có đo mà bị mất. Hai điều sau khác nhau nên luôn nói riêng.
   TD.ui.devices(card) → {update(buổi)}; file cũ không ghi thiết bị thì ẩn thẻ. TD.ui.noSwing(buổi) → vì sao buổi không có tốc độ vung. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui;
  var KIND = { watch: 'Watch', phone: 'Phone', racket_sensor: 'Racket sensor', other: 'Other sensor' }, PLACE = { right_wrist: 'right wrist', left_wrist: 'left wrist', racket_handle: 'racket handle', tripod: 'on a tripod', other: null };
  var NAME = { acceleration: 'Acceleration', rotation: 'Rotation', gravity: 'Gravity', attitude: 'Orientation', heart_rate: 'Heart rate', energy: 'Energy', video: 'Video', audio: 'Sound' };
  var BODY = ['rotation', 'acceleration', 'gravity', 'attitude', 'heart_rate', 'energy'], CAMERA = ['video', 'audio'];

  function has(d, name) { return d.channels.some(function (c) { return c.name === name; }); }
  function rate(c) { return c.name === 'video' && c.limit ? ' ' + c.limit + 'p' + (c.rate ? U.V.fmt(c.rate, 0) : '') : c.rate && c.rate >= 10 && c.name !== 'audio' ? ' ' + U.V.fmt(c.rate, 0) + '/s' : ''; }
  function lost(s, d) {
    var L = U.T.lost, out = [];
    if (has(d, 'rotation') && s.gap >= .05) out.push(U.say(L.motion, { n: U.V.fmt(s.gap, 1) }));
    if (has(d, 'heart_rate') && !s.heart) out.push(L.heart);
    if (has(d, 'video') && s.track && s.strokes.length) { var n = s.strokes.filter(function (q) { return q.x == null; }).length; if (n) out.push(U.say(L.place, { n: n })); }
    return out;
  }
  U.noSwing = function (s) { return TD.measures(s, 'rotation') === false ? U.T.noRotation : U.T.noSwing; };

  U.devices = function (card) {
    var h = U.h;
    function line(name, text, lang) { return h('div', null, [h('dt', null, name), h('dd', { lang: lang || null }, text)]); }
    function chips(names, cls) { return h('span', { class: 'td-chips' }, names.map(function (n) { return h('span', { class: 'k-chip ' + cls }, n); })); }
    function one(s, d) {
      var not = (d.kind === 'phone' ? CAMERA : BODY).filter(function (n) { return !has(d, n); }), gone = lost(s, d);
      var so = not.filter(function (n) { return U.T.without[n] && TD.measures(s, n) === false; }).map(function (n) { return U.T.without[n]; });
      return h('div', { class: 'td-dev' }, [h('p', { class: 'td-dev__name' }, [h('b', null, KIND[d.kind] || KIND.other), h('span', null, [[d.maker, d.model].filter(Boolean).join(' '), d.os, PLACE[d.placement]].filter(Boolean).join(' · '))]),
        h('dl', null, [line('Measures', d.channels.length ? chips(d.channels.map(function (c) { return (NAME[c.name] || c.name) + rate(c); }), 'k-chip--outline') : '—'),
          line('Does not measure', not.length ? [chips(not.map(function (n) { return NAME[n]; }), ''), so.length ? h('p', { lang: 'vi' }, so.join(' ')) : null] : 'Nothing missing'),
          gone.length ? line('Measured, but lost', gone.join(' '), 'vi') : null])]);
    }
    return { update: function (s) {
      var list = s.devices || [];
      card.el.hidden = !list.length;
      if (!list.length) return;
      card.stage.replaceChildren(h('div', { class: 'td-devs', lang: 'en' }, list.map(function (d) { return one(s, d); })));
      card.note(U.T.devicesNote);
    } };
  };
})();
