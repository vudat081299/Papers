/* pages/js/tennis-tracking-phone-answers.js — tab Trả lời và tab Tập của viz-phone-app.
   Vẽ theo tennis-tracking/app/Phone/Features/Answers và Features/Trials. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var h = Kit.h, T = window.TENNIS, D = T.device, P = T.phone, S = P && P.S, GROUP = 30;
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
  /* Các câu trả lời khác: mỗi dòng là tên ngắn và câu trả lời; đang chờ thì số đã có nằm ở cuối dòng. Câu hỏi đầy đủ và hình ở trang của app, bản thử không có. */
  function answer(icon, tint, name, text, have, goal, unit) { return P.open1(icon, name, text, null, null, { tint: tint, value: goal && have + '/' + goal + ' ' + unit }); }
  function places() {
    var full = (P.zones('forehand', true) || []).filter(function (o) { return o.n >= GROUP; }).map(function (o) { return o.miss / o.n; });
    var low = full.length && P.percent(Math.min.apply(null, full)), high = full.length && P.percent(Math.max.apply(null, full));
    return answer('close', 'coral', 'Chỗ hay hỏng', !full.length ? 'Chưa đủ cú' : low === high ? 'Hỏng ' + low : 'Hỏng ' + low + ' tới ' + high + ', tuỳ chỗ');
  }
  function running(u) {
    function row(text, have, goal, unit) { return answer('run', 'amber', 'Hỏng khi chạy', text, have, goal, unit); }
    if (st.many) return row(P.say('need'), P.season(), P.TOLD, 'cú');
    if (!u.run && !u.still) return row('Chưa có cú nào đã chấm đủ', 0, P.TOLD, 'cú');
    if (u.run < GROUP) return row('Cần thêm cú lúc chạy', u.run, GROUP, 'cú');
    return u.still < GROUP ? row('Cần thêm cú lúc đứng', u.still, GROUP, 'cú') : row('Cần thêm 2 buổi', 1, 3, 'buổi');
  }
  function usual() {
    var n = P.ZONES.map(function (t, z) { return S.filter(function (s) { return P.zone(s.deep) === z; }).length; });
    return answer('pin', 'jade', 'Chỗ hay đứng', P.ZONES[n.indexOf(Math.max.apply(null, n))]);
  }
  /* Cần bốn buổi dài từ 20 phút cùng một bài. */
  function tired() { return answer('battery', 'violet', 'Đuối cuối buổi', 'Chưa đủ buổi', P.MINUTES < 20 ? 0 : st.many ? 4 : 1, 4, 'buổi'); }
  function last() { return answer('calendar', 'blue', 'Buổi gần nhất', 'Chưa so được', st.many ? P.LONG.sessions : 0, 10, 'buổi'); }
  function speed() { return answer('gauge', 'night', 'Tốc độ vung', P.speedRange(P.forehands().map(function (s) { return s.dps; }))); }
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
    return P.heroPage({ label: 'Trả lời', hero: [P.title(P.say('q-lost'), t.head)].concat(t.kids), strip: P.title(P.say('q-lost'), t.head), page: [P.nextPart(), task, missed(), P.part([P.group([places(), running(u), usual(), tired(), last(), speed()])], 'Các câu trả lời khác')], foot: P.tabs() });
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
