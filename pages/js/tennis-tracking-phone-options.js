/* pages/js/tennis-tracking-phone-options.js — viz-phone-app: trang “Quay video”. Tên, lựa chọn và mặc định theo
   tennis-tracking/app/Phone/Features/Settings/CaptureOptionsView.swift và TennisCore/Model/CaptureOptions.swift. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var h = Kit.h, D = window.TENNIS.device, P = window.TENNIS.phone, btn = D.btn;
  if (!P) return;
  var st = P.st;

  function secs(a) { return a.map(function (v) { return [v, v + ' giây']; }); }
  /* [khoá, lựa chọn (null: công tắc), mặc định]; tên từng dòng nằm ở texts “options”, cùng thứ tự. */
  var CARDS = [
    ['', [['fps', [[30, '30'], [60, '60']], 60], ['dark', [[0, 'Không']].concat(secs([5, 10, 30])), 5], ['saves', null, false], ['shows', null, true]]],
    ['Sân trống', [['slows', null, true], ['look', secs([1, 5]), 5], ['empty', [[1, '1 lần'], [2, '2 lần'], [3, '3 lần']], 2], ['emptyFps', [[1, '1'], [5, '5']], 5]]],
    ['Tiếng bóng', [['ratio', [[3, '3 lần'], [5, '5 lần'], [8, '8 lần'], [12, '12 lần']], 5], ['tennis', null, true], ['unsure', [[true, 'Giữ đủ hình'], [false, 'Coi như nghỉ']], true]]],
    ['Pha bóng', [['finds', null, true], ['bySound', null, true], ['byPicture', null, true], ['byWatch', null, true], ['playEnd', secs([3, 5, 8]), 5], ['signs', [[1, '1'], [2, '2']], 1]]],
    ['Lúc nghỉ', [['thins', null, true], ['restFps', [[1, '1'], [2, '2'], [5, '5']], 2], ['margin', secs([3, 5, 8, 10]), 5], ['wait', secs([15, 30, 60]), 60]]]
  ];
  var KEYS = [].concat.apply([], CARDS.map(function (c) { return c[1].map(function (r) { return r[0]; }); }));
  function value(row) { return row[0] === 'saves' ? st.saves : row[0] in st.opt ? st.opt[row[0]] : row[2]; }
  function set(key, v) { if (key === 'saves') st.saves = v; else st.opt[key] = v; P.show(); }
  function option(row) {
    var key = row[0], now = value(row), name = P.say('options').split(' | ')[KEYS.indexOf(key)];
    if (!row[1]) return P.toggle(name, now, function () { set(key, !now); }, key);
    return h('div', { class: 'tt-option' }, [h('p', null, name), h('div', { class: 'tt-choice', role: 'group', 'aria-label': name }, row[1].map(function (o) {
      return btn('', o[1], function () { set(key, o[0]); }, key + '-' + o[0], { 'aria-pressed': String(o[0] === now) });
    }))]);
  }

  P.SCREEN.options = function () {
    var cards = st.saves && st.tunes ? CARDS : CARDS.slice(0, 1);
    function back() { P.go(st.from || 'settings', { from: null }); }
    return [h('div', { class: 'tt-p__body tt-plain', tabindex: '0', role: 'region', 'aria-label': 'Quay video', 'data-home': '' }, [
      cards.map(function (c) { return P.part(c[1].map(option), c[0]); }),
      st.saves && !st.tunes && P.soft('Chỉnh kỹ hơn', function () { P.go('options', { tunes: true }); }, 'tunes'),
      P.soft('Về mặc định', function () { Object.assign(st, { opt: {}, saves: false, tunes: false }); P.show(); }, 'reset'),
      P.small(P.say('options-when'))
    ].flat()), h('div', { class: 'tt-band' }), P.nav('Quay video', back, 'Quay lại')];
  };
});
