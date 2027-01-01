/* pages/js/tennis-tracking-phone-health.js — viz-phone-app: phần “Thể lực” của một buổi và trang Thể lực. Số là ví dụ; vùng tính như app, với nhịp tim tối đa ví dụ.
   Vẽ theo tennis-tracking/app/Phone/Features/Health. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, D = window.TENNIS.device, P = window.TENNIS.phone, btn = D.btn;
  if (!P) return;
  var st = P.st, HR_MAX = 190, KCAL = 7, WATCH_M = 62, SEEN_M = 51;      // ví dụ: mỗi phút
  var SPANS = [['session', 'Buổi', 1], ['week', '7 ngày', 3], ['month', '30 ngày', 9]];

  function beats() { return V.range(Math.floor(P.MINUTES * 60 / 5)).map(function (i) { return P.bpm(i * 5); }); }
  function numbers(times) {
    var b = beats(), m = P.MINUTES * times;
    return { played: m + ' phút', energy: D.count(m * KCAL) + ' kcal', mean: Math.round(b.reduce(function (a, v) { return a + v; }) / b.length), max: Math.max.apply(null, b), watch: D.count(m * WATCH_M) + ' m', film: D.count(m * SEEN_M) + ' m' };
  }
  function value(name, v) { return h('div', { class: 'tt-side tt-value tt-num' }, [h('span', null, name), h('b', null, v)]); }
  P.healthPart = function () {
    var n = numbers(1);
    return P.part([P.group([['clock', 'jade', 'Thời gian chơi', n.played], ['flame', 'amber', 'Năng lượng, ước tính', n.energy], ['heartfill', 'red', 'Nhịp tim trung bình', String(n.mean)], ['heartup', 'red', 'Nhịp tim cao nhất', String(n.max)],
      ['applewatch', 'blue', 'Quãng đường theo Watch', n.watch], ['videofill', 'blue', 'Quãng đường theo video', n.film]].map(function (r) { return P.open1(r[0], r[2], null, null, null, { tint: r[1], value: r[3] }); })
      .concat(P.open1('chart', 'Xem thêm', 'Vùng nhịp tim, 7 ngày, 30 ngày', function () { P.go('health', { from: 'session' }); }, 'health')))], 'Thể lực');
  };
  function zones(times) {
    var seconds = [0, 0, 0, 0, 0, 0];
    beats().forEach(function (b) { seconds[Math.max(0, Math.min(5, Math.floor(10 * b / HR_MAX) - 4))] += 5 * times; });
    return h('div', { class: 'tt-zones' }, [h('div', { class: 'tt-zonebar', 'aria-hidden': 'true' }, seconds.map(function (s, i) { return h('i', { style: '--n: ' + s + '; --z: ' + i }); }))].concat(seconds.map(function (s, i) {
      return value(i ? 'Vùng ' + i + ', từ ' + Math.ceil((i + 4) * HR_MAX / 10) : 'Dưới vùng 1', D.clock(s));
    })));
  }
  P.SCREEN.health = function () {
    var span = SPANS.filter(function (s) { return s[0] === (st.span || 'session'); })[0], times = st.many ? span[2] : 1, n = numbers(times);
    return P.heroPage({
      label: 'Thể lực',
      hero: [P.title(span[2] > 1 ? span[1] + ' qua, ' + times + ' buổi' : P.say('day'), n.played), P.small('Thời gian chơi.')],
      page: [
        h('div', { class: 'tt-choice', role: 'group', 'aria-label': 'Khoảng thời gian' }, SPANS.map(function (s) { return btn('', s[1], function () { P.go('health', { span: s[0] }); }, 'span-' + s[0], { 'aria-pressed': String(s === span) }); })),
        P.part([value('Trung bình', String(n.mean)), value('Cao nhất', String(n.max)), zones(times)], 'Nhịp tim', 'Nhịp mỗi phút.'),
        P.part([h('strong', { class: 'tt-figure tt-num' }, n.energy)], 'Năng lượng, ước tính'),
        P.part([value('Theo Watch', n.watch), value('Theo video', n.film), P.small('Thấy bạn trong ' + Math.round(P.MINUTES * times * 0.8) + ' phút.')], 'Quãng đường', 'Hai cách đo khác nhau, không cộng lại.')]
    }).concat(P.nav('Thể lực', function () { P.go(st.from || 'home', { from: null }); }, 'Quay lại'));
  };
});
