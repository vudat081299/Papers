/* pages/js/tennis-tracking-phone-answers.js — tab Trả lời và tab Tập của viz-phone-app.
   Vẽ theo tennis-tracking/app/Phone/Features/Answers và Features/Trials. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var h = Kit.h, T = window.TENNIS, D = T.device, P = T.phone, S = P && P.S, FIRST = 240, NEXT = 480, GROUP = 30;
  if (!P) return;
  var st = P.st, SCREEN = P.SCREEN;
  function ring(svg, number, caption) { return h('div', { class: 'tt-dial tt-dial--goal' }, [svg, h('div', { class: 'tt-num' }, [h('strong', null, number), h('span', null, caption)])]); }

  /* ---------- Trả lời ---------- */
  /* Đỉnh trang: mất nhiều bóng nhất ở đâu, hoặc còn thiếu mấy cú rõ kết quả. */
  function top() {
    var left = P.toGo(), have = P.TOLD - left;
    if (!st.many) return { head: P.say('need'), kids: [ring(D.ring({ ticks: Kit.viz.range(Math.round(60 * have / P.TOLD)).map(function () { return { n: 1, miss: 0 }; }), reach: 0.09, rest: 0.4 }), D.count(have), 'trên ' + P.TOLD + ' cú'), P.small(P.say('need-why', D.count(left)))] };
    var c = P.lost();
    return { head: c.title, kids: [P.columns([{ title: c.title, n: c.n, miss: c.miss }, { title: 'Ở chỗ khác', n: c.others, miss: c.otherMiss }]), P.small(P.say('together', D.count(c.size), c.sessions))] };
  }
  /** Một câu hỏi khác: câu hỏi, câu trả lời ngắn, dựa trên gì, hình nhỏ. */
  function ask(question, answer, scope, picture, waiting) { return h('div', { class: 'tt-ask' }, [h('div', null, [P.small(question), h('b', { class: waiting ? 'is-waiting' : '' }, answer), h('p', { class: 'tt-tiny' }, scope)]), picture]); }
  function towards(have, next, unit) { return h('div', { class: 'tt-towards tt-num' }, [h('span', null, String(have)), h('span', null, next + ' ' + unit), D.bar(have / next, 'tt-bar--faint')]); }
  function q(key) { return P.say('q-' + key); }
  function places() {
    var z = P.zones('forehand', true), full = (z || []).filter(function (o) { return o.n >= GROUP; }).map(function (o) { return o.miss / o.n; });
    if (!full.length) return ask(q('places'), 'Chưa đủ cú', P.say('s-places-few'), null, true);
    var n = z.concat(P.zones('backhand', true)).reduce(function (a, o) { return a + o.n; }, 0), low = P.percent(Math.min.apply(null, full)), high = P.percent(Math.max.apply(null, full));
    return ask(q('places'), low === high ? 'Hỏng ' + low : 'Hỏng ' + low + ' tới ' + high + ', tuỳ chỗ', P.say('s-places', D.count(n)), P.missRows(z, true));
  }
  function running(u) {
    if (st.many) return ask(q('run'), P.say('a-run'), P.say('s-run'));
    if (u.tooUnsure) return ask(q('run'), 'Chưa rõ', P.say('unsure-why'), null, true);
    return ask(q('run'), 'Cần thêm ' + (FIRST - u.n) + ' cú', P.say('s-run-few') + (u.unfinished ? ' ' + P.say('unfinished', u.unfinished) : ''), towards(u.n, FIRST, 'cú'), true);
  }
  function usual() {
    var n = P.ZONES.map(function (t, z) { return S.filter(function (s) { return P.zone(s.deep) === z; }).length; });
    return ask(q('stand'), P.ZONES[n.indexOf(Math.max.apply(null, n))], D.count(st.many ? S.length + P.PAST.reduce(function (a, p) { return a + p.n; }, 0) : S.length) + ' cú, ' + (st.many ? 9 : 1) + ' buổi', P.squares(S));
  }
  function tired(u) { return st.many ? ask(q('tired'), 'Chưa thấy khác biệt', P.say('s-tired', P.LONG.usable, P.LONG.sessions), towards(P.LONG.usable + u.n, NEXT, 'cú')) : ask(q('tired'), 'Chưa đủ buổi', P.say('s-tired-few', u.sessions), towards(u.sessions, 4, 'buổi'), true); }
  function last() { return ask(q('last'), 'Chưa so được', P.say('s-last', st.many ? P.LONG.sessions : 0), null, true); }
  function speed() { var v = P.forehands().map(function (s) { return s.dps; }); return ask(q('swing'), P.speedRange(v), P.say('s-swing', v.length), P.histogram(v)); }
  /* Cú thuận tay hỏng của buổi ví dụ, cộng tám buổi trước khi đang xem chín buổi. */
  function missed() {
    var t = P.tally(P.forehands()), out = t.out + (st.many ? P.LONG.out : 0), net = t.net + (st.many ? P.LONG.net : 0), all = out + net, sessions = st.many ? 9 : 1;
    if (!all) return null;
    if (all < GROUP) return P.part([P.piles(out, net)], 'Thuận tay hỏng kiểu gì', P.say('few-misses', all, sessions));
    var share = Math.round(out / all * 100);
    return P.part([P.piles(share, 100 - share)], 'Thuận tay hỏng kiểu gì', P.say('misses', all, sessions));
  }
  SCREEN.answer = function () {
    var u = P.report(), t = top(), n = P.open().length, all = P.ground().length;
    var task = n > 0 && P.part([P.task('Buổi ' + P.say('short-day') + ' còn ' + n + ' cú chưa chấm', 1 - n / all, P.say('soon'), P.record)]);
    return P.heroPage({ label: 'Trả lời', hero: [P.title(P.say('q-lost'), t.head)].concat(t.kids), strip: P.title(P.say('q-lost'), t.head), page: [P.nextPart(), task, missed(), places(), running(u), usual(), tired(u), last(), speed()], foot: P.tabs() });
  };

  /* ---------- Tập ---------- */
  function lots(n) {      // bốc thăm n lượt mỗi cách
    var r = T.rng(7), a = Kit.viz.range(2 * n).map(function (i) { return i < n ? 'arm-new' : 'arm-old'; }), i, j, x;
    for (i = a.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }
  function step(icon, key) { var words = P.say(key).split(' | '); return h('div', { class: 'tt-step' }, [h('span', null, D.icon(icon, 25, 2.2)), h('div', null, [h('b', null, words[0]), P.small(words[1])])]); }
  SCREEN.practice = function () {
    var title = P.title('Sửa một điều', P.say('q-trial'));
    return P.heroPage({ label: 'Tập', strip: title.cloneNode(true), hero: [title, h('div', { class: 'tt-dial tt-dial--small' }, [D.segments(lots(13)), h('div', null, h('b', null, P.say('no-trial')))])],
      page: [step('branch', 'step-one'), step('shuffle', 'step-draw'), step('check', 'step-count'), P.main('Tạo phiên thử', function () { P.go('trial', { from: 'practice' }); })], foot: P.tabs() });
  };
  /* Phiên thử mới. Mở từ gợi ý ở Trả lời thì tên và hai cách đã điền sẵn. */
  SCREEN.trial = function () {
    var filled = st.from !== 'practice';
    function number(v, name) { return h('div', null, [h('strong', null, String(v)), name]); }
    return [h('div', { class: 'tt-p__body tt-plain', tabindex: '0', role: 'region', 'aria-label': 'Phiên thử mới', 'data-home': '' }, [
      P.part([h('div', { class: 'tt-counts tt-num' }, [number(26, 'lượt'), number(260, 'cú'), number(50, 'phút, ước chừng')])], 'Cần bao nhiêu?', 'Chia ra nhiều buổi được.'),
      P.part([[P.say('try'), 'Tên'], [P.say('old-way'), 'Cách cũ'], [P.say('new-way'), 'Cách mới']].map(function (f, i) { return h('div', { class: 'tt-field' }, [h('b', null, f[1]), h('p', { class: filled ? '' : 'is-empty' }, filled ? f[0] : 'Ví dụ: ' + P.say('example').split(' | ')[i])]); }).concat(P.small(P.say('one-change'))), 'So hai cách'),
      h('button', { type: 'button', class: 'tt-btn', disabled: !filled, 'data-key': 'draw', onclick: function () { P.note('drawn'); } }, 'Bốc thăm thứ tự và tạo'), P.small(P.say('draw-once'))
    ]), h('div', { class: 'tt-band' }), P.nav('Phiên thử mới', function () { P.go(st.from); }, 'Quay lại')];
  };
});
