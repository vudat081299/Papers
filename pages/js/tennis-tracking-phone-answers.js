/* pages/js/tennis-tracking-phone-answers.js — tab Trả lời và tab Tập của viz-phone-app.
   Vẽ theo tennis-tracking/app/Phone/Features/Answers và Features/Trials. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var h = Kit.h, T = window.TENNIS, D = T.device, P = T.phone, FIRST = 240, SESSIONS = 4, GROUP = 30;
  if (!P) return;
  var st = P.st, SCREEN = P.SCREEN;
  function ring(svg, number, caption) { return h('div', { class: 'tt-dial tt-dial--goal' }, [svg, h('div', { class: 'tt-num' }, [h('strong', null, number), h('span', null, caption)])]); }

  /* ---------- Trả lời ---------- */
  /* Đỉnh trang: đã thấy khác biệt, quá nhiều cú “Không rõ”, hoặc còn thiếu cú. */
  function top(u) {
    var L = P.LONG;
    if (st.many) return { head: P.say('a-miss'), kids: [P.columns([{ title: 'Đang chạy', n: L.run.n, miss: L.run.miss }, { title: 'Đã đứng lại', n: L.still.n, miss: L.still.miss }]), P.small(P.say('together', L.n, L.sessions))] };
    if (u.tooUnsure) return { head: 'Chưa rõ', kids: [h('div', { class: 'tt-unsure tt-num' }, [h('strong', null, String(u.unsure)), h('p', null, P.say('unsure', u.done)), D.bar(u.unsure / u.done), P.small(P.say('unsure-limit'))]), P.small(P.say('unsure-why'))] };
    return { head: P.say('need', FIRST - u.n), kids: [ring(D.ring({ ticks: Kit.viz.range(Math.ceil(u.n / FIRST * 60)).map(function () { return { n: 1, miss: 0 }; }), reach: 0.09, rest: 0.4 }), String(u.n), 'trên ' + FIRST + ' cú')] };
  }
  /* state: '' khi đã đủ cú, 'first-' khi mới có một buổi. */
  function row(state, key, n, picture) { return h('div', { class: 'tt-ask' }, [h('div', null, [P.small(P.say('q-' + key)), h('b', { class: state && key !== 'method' ? 'is-waiting' : '' }, P.say('a-' + state + key)), h('p', { class: 'tt-tiny' }, P.say('s-' + state + key, n))]), picture]); }
  function towards(have, next) { return h('div', { class: 'tt-towards tt-num' }, [h('span', null, String(have)), h('span', null, next + ' cú'), D.bar(have / next, 'tt-bar--faint')]); }
  /* Cú hỏng của buổi ví dụ, cộng tám buổi trước khi đang xem chín buổi. */
  function missed() {
    var t = P.tally(P.forehands()), out = t.out, net = t.net, all = out + net, sessions = all ? 1 : 0;
    if (st.many) { net += P.LONG.net; all += P.LONG.misses; sessions += P.LONG.sessions; }
    if (!all) return null;
    if (all < GROUP) return P.part([P.piles(out, net)], 'Hỏng kiểu gì', P.say('few-misses', all, sessions));
    var share = Math.round((all - net) / all * 100);
    return P.part([P.piles(share, 100 - share)], 'Hỏng kiểu gì', P.say('misses', all, sessions));
  }
  SCREEN.answer = function () {
    var u = P.report(), t = top(u), n = P.open().length, all = P.forehands().length;
    var task = n > 0 && P.part([P.task('Buổi ' + P.say('short-day') + ' còn ' + n + ' cú chưa chấm', 1 - n / all, P.say('soon'), P.record)]);
    var goals = !st.many && !u.tooUnsure && P.part([P.goals([['Số buổi', u.sessions, SESSIONS], ['Cú lúc chạy', u.run, GROUP], ['Cú lúc đứng', u.still, GROUP]]), P.small(P.say('scope') + (u.unfinished ? ' ' + P.say('unfinished', u.unfinished) : ''))]);
    var advice = st.many && P.part([h('div', { class: 'tt-side' }, [h('div', null, [h('b', null, P.say('a-practice')), P.small(P.say('advice'))]), D.btn('tt-btn tt-btn--small', 'Tạo phiên thử', function () { P.go('trial', { from: 'answer' }); }, 'trial')])]);
    var L = P.LONG, have = L.n + u.n, rows = st.many ? [row('', 'tired', L.n, towards(have, L.next)), row('', 'last'), row('', 'method', have, towards(have, L.next))]
      : [row('first-', 'place'), row('first-', 'tired', u.sessions), row('first-', 'practice'), row('first-', 'method', u.n, towards(u.n, FIRST))];
    return P.heroPage({ label: 'Trả lời', hero: [P.title(P.say('q-miss'), t.head)].concat(t.kids), strip: P.title(P.say('q-miss'), t.head), page: [advice, task, goals, missed()].concat(rows), foot: P.tabs() });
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
    var filled = st.from === 'answer';
    function number(v, name) { return h('div', null, [h('strong', null, String(v)), name]); }
    return [h('div', { class: 'tt-p__body tt-plain', tabindex: '0', role: 'region', 'aria-label': 'Phiên thử mới', 'data-home': '' }, [
      P.part([h('div', { class: 'tt-counts tt-num' }, [number(26, 'lượt'), number(260, 'cú'), number(50, 'phút, ước chừng')])], 'Cần bao nhiêu?', 'Chia ra nhiều buổi được.'),
      P.part([[P.say('a-practice'), 'Tên'], [P.say('old-way'), 'Cách cũ'], [P.say('new-way'), 'Cách mới']].map(function (f, i) { return h('div', { class: 'tt-field' }, [h('b', null, f[1]), h('p', { class: filled ? '' : 'is-empty' }, filled ? f[0] : 'Ví dụ: ' + P.say('example').split(' | ')[i])]); }).concat(P.small(P.say('one-change'))), 'So hai cách'),
      filled && P.small(P.say('learn-first')),
      h('button', { type: 'button', class: 'tt-btn', disabled: !filled, 'data-key': 'draw', onclick: function () { P.note('drawn'); } }, 'Bốc thăm thứ tự và tạo'), P.small(P.say('draw-once'))
    ]), h('div', { class: 'tt-band' }), P.nav('Phiên thử mới', function () { P.go(st.from); }, 'Quay lại')];
  };
});
