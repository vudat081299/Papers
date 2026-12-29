/* pages/js/tennis-tracking-phone.js — viz-phone-app: máy iPhone bấm thử, tab Buổi chơi, một buổi, danh sách cú; nạp sau cùng vì mở màn đầu tiên.
   Dữ liệu: -phone-data.js; mảnh dùng lại: -phone-parts.js; hình: -phone-film.js; một cú, chấm: -phone-stroke.js; Trả lời, Tập: -phone-answers.js;
   đoạn có bóng, nhịp tim, chuẩn bị quay: -phone-plays.js; xem trực tiếp: -phone-live.js; Cài đặt, tài khoản: -phone-account.js.
   Vẽ theo tennis-tracking/app/Phone/Features/Sessions và Features/Review. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, T = window.TENNIS, D = T.device, P = T.phone, btn = D.btn;
  if (!P) return;
  var st = P.st, S = P.S, SCREEN = P.SCREEN, fig = P.fig, DAY = P.say('day'), ENOUGH = 30;
  V.ui(fig, { head: V.ui.btns([{ label: 'First session', act: 'one', pressed: true }, { label: 'Nine sessions', act: 'many', pressed: false }]) });
  var stage = fig.querySelector('[data-stage]'), dev = h('div', { class: 'tt-p', role: 'group', 'aria-label': 'iPhone', tabindex: '-1' }), note = h('p', { class: 'tt-note', 'aria-live': 'polite' });
  stage.append(h('div', { class: 'tt tt-phone', 'data-k-device': '' }, dev), note);
  P.loop = V.loop(function (dt) { return P.play ? P.play(dt) : false; }, dev);

  /* ---------- Đi giữa các màn ---------- */
  P.note = function (key) { if (note.getAttribute('data-now') === key) return; note.setAttribute('data-now', key); note.replaceChildren(V.ui.text(fig, key)); };
  P.focus = function (key) { var el = dev.querySelector('[data-key="' + key + '"]'); if (el) el.focus({ preventScroll: true }); };
  P.go = function (screen, o) { Object.assign(st, { screen: screen, editing: false }, o); P.show(); };
  P.show = function () {
    P.play = null;
    var old = dev.querySelector('[data-home]'), same = dev.getAttribute('data-screen') === st.screen, top = same && old ? old.scrollTop : 0;
    D.keepFocus(dev, function () {
      dev.setAttribute('data-screen', st.screen);
      dev.replaceChildren.apply(dev, SCREEN[st.screen]().filter(Boolean).concat(h('div', { class: 'tt-p__status', 'aria-hidden': 'true' }, [h('span', { class: 'tt-num' }, '9:41'), h('i')])));
    });
    if (top) dev.querySelector('[data-home]').scrollTop = top;
    P.note({ answer: st.many ? 'found' : 'answer', practice: st.many ? 'practice-many' : 'practice', live: { ready: 'live-ready', opening: 'live-ready', playing: 'live-play' }[st.stage] || 'live-end', account: !st.email ? 'account-in' : st.sends ? 'account-on' : 'account-ask' }[st.screen] || st.screen);
  };

  /* ---------- Buổi chơi ---------- */
  function dial() { return D.ring({ ticks: P.ticks(), marks: P.marks(), reach: 0.15 }); }
  function legend() {
    var miss = S.filter(P.isMiss).length, marks = P.marks().length;
    return h('div', { class: 'tt-legend' }, [['night-jade', 'mỗi vạch 1 phút'], miss && ['night-coral', miss + ' hỏng'], marks && ['ball', marks + ' đánh dấu']].filter(Boolean).map(function (k) { return h('span', { style: '--c: var(--tt-' + k[0] + ')' }, k[1]); }));
  }
  function open() { P.go('session', { picked: null }); }
  function weeks() {
    var w = [[], [], [], []];
    if (st.many) P.PAST.forEach(function (p) { w[Math.floor(p.ago / 7)].push(p.n); });
    w[0].push(S.length);
    return w;
  }
  SCREEN.home = function () {
    var left = P.open().length, all = P.forehands().length;
    function gear() { return btn('tt-glass', D.icon('gear', 22, 1.9), function () { P.go('settings'); }, 'gear', { 'aria-label': 'Cài đặt và xuất' }); }
    return P.heroPage({
      label: 'Buổi chơi',
      hero: [h('div', { class: 'tt-side tt-top' }, [btn('tt-title', [h('span', null, 'Buổi gần nhất' + (st.sends ? ' · đã lên web' : '')), h('b', null, [DAY, D.icon('next', 19, 3)])], open, 'latest', { 'aria-label': 'Buổi gần nhất, ' + DAY }), gear()]),
        h('div', { class: 'tt-dial' }, [dial(), h('div', { class: 'tt-num' }, [h('strong', null, String(S.length)), h('span', null, 'cú trong ' + P.MINUTES + ' phút')])]), legend()],
      strip: h('div', { class: 'tt-top tt-ministrip' }, [dial(), h('div', null, [h('b', null, DAY), h('p', null, S.length + ' cú')])]),
      page: [left ? P.part([P.task('Buổi này còn ' + left + ' cú chưa chấm', 1 - left / all, 'Đã chấm ' + (all - left) + ' trên ' + all + ' cú thuận tay, mỗi cú một chạm', P.record)]) : null,
        P.part([P.open1('watch', 'Xem trực tiếp', 'Từ Watch, không cần quay', function () { P.go('live', { stage: 'ready' }); }, 'live')]),
        P.part([P.weeks(weeks())], 'Cú mỗi tuần', 'Mỗi khúc là một buổi.'),
        st.many && P.part([h('div', { class: 'tt-rows' }, P.PAST.map(function (p, i) { return h('div', { class: 'tt-row' }, [P.still(S[(i * 5 + 6) % S.length]), h('div', null, [h('b', null, p.day), P.small(P.say('drill'))]), h('b', { class: 'tt-num' }, p.n + ' cú')]); }))], 'Trước đó')],
      foot: P.tabs()
    });
  };

  /* ---------- Một buổi ---------- */
  function ofKind() { return S.filter(function (s) { return st.kind === 'all' || s.kind === st.kind; }); }
  function onCourt() { return ofKind().filter(function (s) { return st.result === 'all' || (st.result === 'in' ? s.out === 'in' : P.isMiss(s)); }); }
  function kinds() { return D.KINDS.filter(function (k) { return S.some(function (s) { return s.kind === k; }); }); }
  function filters() {
    return h('div', { class: 'tt-filter' }, [
      P.pick('tt-glass-pick', 'Loại cú trên sân', [['all', 'Mọi loại']].concat(kinds().map(function (k) { return [k, P.SHORT[k]]; })), st.kind, function (k) { P.go('session', { kind: k, picked: null }); }, 'court-kind'),
      h('div', { role: 'group', 'aria-label': 'Kết quả trên sân' }, [['all', 'Tất cả'], ['in', 'Vào'], ['miss', 'Hỏng']].map(function (r) { return btn('', r[1], function () { P.go('session', { result: r[0] }); }, 'court-' + r[0], { 'aria-pressed': String(st.result === r[0]) }); }))]);
  }
  function list(filter, name) { return function () { P.go('strokes', { filter: filter, name: name }); }; }
  SCREEN.session = function () {
    var mine = ofKind(), t = P.tally(mine), shown = onCourt(), left = P.open().length, misses = P.forehands().filter(P.isMiss), word = st.kind === 'all' ? 'vào sân' : P.KIND[st.kind].toLowerCase() + ' vào sân';
    if (shown.indexOf(st.picked) < 0) st.picked = null;
    function pick(s) { st.picked = s; P.show(); }
    var number = t.known >= ENOUGH ? Math.round(t.in / t.known * 100) + '%' : t.in + '/' + t.known;
    var main = left ? P.main('Chấm ' + left + ' cú thuận tay', P.record, 'record', 'check') : misses.length ? P.main('Xem lại ' + misses.length + ' cú thuận tay hỏng', function () { P.openStroke(misses[0], misses, 'session'); }, 'misses', 'play') : null;
    return P.heroPage({
      label: 'Một buổi', hero: [P.court(shown, st.picked, pick, function () { P.openStroke(st.picked, shown, 'session'); }), filters()],
      page: [
        P.part([h('div', { class: 'tt-side tt-score tt-num' }, [h('span', null, [h('strong', null, number), h('b', null, word)]), h('span', { class: 'tt-small' }, t.known === t.all ? t.all + ' cú' : t.known + ' cú rõ kết quả')]), P.split(t),
          h('div', { class: 'tt-results tt-num' }, P.OUT.concat([['missing', 'chưa chấm']]).filter(function (o) { return t[o[0]]; }).map(function (o) { return btn('', [P.swatch(o[0]), h('b', null, String(t[o[0]])), o[1].toLowerCase()], list(o[0], o[0] === 'missing' ? 'Chưa chấm' : o[1]), 'only-' + o[0]); })), P.small(P.say('court-legend'))]),
        P.part([h('div', { class: 'tt-counts tt-num' }, kinds().map(function (k) { return btn('', [h('strong', null, String(S.filter(function (s) { return s.kind === k; }).length)), P.SHORT[k].toLowerCase()], list(k, P.KIND[k]), 'kind-' + k); })), P.small(P.say('drill') + ' · ' + P.MINUTES + ' phút'),
          btn('tt-line', [D.icon('list', 19), 'Tất cả ' + S.length + ' cú', D.icon('next', 15, 3)], list('all', 'Các cú'), 'every')]),
        P.playsPart(), P.heartPart(mine),
        P.part([], 'Đứng ở đâu', P.say('standing')), P.part([], 'Vung nhanh cỡ nào', P.say('swings', P.forehands().length))],
      foot: main && P.foot(main)
    }).concat(P.nav(DAY, function () { P.go('home'); }, 'Về Buổi chơi'));
  };

  /* ---------- Danh sách cú ---------- */
  function passes(s) { var f = st.filter; return f === 'all' || (f === 'miss' ? P.isMiss(s) : f === 'mark' ? s.flag : f === 'missing' ? !s.out : s.kind === f || s.out === f); }
  function zone(s) { return P.ZONES[s.deep <= -5.485 ? 0 : s.deep <= 0 ? 1 : s.deep <= 1 ? 2 : 3]; }
  function chip(key, title, n, mark) {
    var on = st.filter === key;
    return btn('', [mark, (on || key === 'all' || key === 'miss') && title, h('span', { class: 'tt-num' }, String(n))], function () { P.go('strokes', { filter: on ? 'all' : key }); }, 'chip-' + key, { 'aria-pressed': String(on), 'aria-label': title + ', ' + n + ' cú' });
  }
  SCREEN.strokes = function () {
    var rows = S.filter(passes), marked = S.filter(function (s) { return s.flag; }).length, miss = S.filter(P.isMiss).length;
    return [h('div', { class: 'tt-p__body tt-plain', tabindex: '0', role: 'region', 'aria-label': st.name, 'data-home': '' }, [
      h('div', { class: 'tt-chips', role: 'group', 'aria-label': 'Lọc cú' }, [chip('all', 'Tất cả', S.length), chip('mark', 'Đã đánh dấu', marked, D.icon('flag', 14, 2.6)), miss ? chip('miss', 'Hỏng', miss, D.icon('close', 13, 3.4)) : null].concat(kinds().map(function (k) { return chip(k, P.KIND[k], S.filter(function (s) { return s.kind === k; }).length, D.mark(k)); }))),
      st.filter !== 'all' && h('div', { class: 'tt-side tt-small tt-num' }, [rows.length + ' trên ' + S.length + ' cú', btn('tt-link', 'Bỏ lọc', list('all', st.name), 'unfilter')]),
      h('div', { class: 'tt-rows' }, rows.map(function (s) {
        var o = P.OUT.filter(function (x) { return x[0] === s.out; })[0];
        return btn('tt-row', [D.mark(s.kind, 13), h('span', null, [h('b', null, [P.KIND[s.kind], s.flag && D.icon('flag', 13, 2.6)]), h('span', { class: 'tt-small tt-num' }, D.clock(s.t) + ' · ' + zone(s))]), o && h('span', { class: 'tt-tag tt-tag--' + (P.isMiss(s) ? 'miss' : s.out) }, [o[1], D.icon(o[2], 14, 3)])], function () { P.openStroke(s, rows, 'strokes'); }, 'row-' + s.id);
      }))]), h('div', { class: 'tt-band' }), P.nav(st.name, function () { P.go('session'); }, 'Quay lại')];
  };

  function many(on) { ['one', 'many'].forEach(function (a) { fig.querySelector('[data-act=' + a + ']').setAttribute('aria-pressed', String(on === (a === 'many'))); }); P.go('answer', { many: on }); }
  fig.querySelector('[data-act=one]').addEventListener('click', function () { many(false); });
  fig.querySelector('[data-act=many]').addEventListener('click', function () { many(true); });
  P.show();
  V.hold(note, ['home', 'session', 'strokes', 'stroke', 'walk', 'done', 'answer', 'found', 'practice', 'practice-many', 'trial', 'film', 'film-go', 'film-keep', 'film-alone', 'settings', 'drawn', 'plays', 'live-ready', 'live-play', 'live-gap', 'live-end', 'account-in', 'account-ask', 'account-on'].map(function (k) { return V.ui.text(fig, k).textContent; }));
});
