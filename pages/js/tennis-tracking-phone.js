/* pages/js/tennis-tracking-phone.js — viz-phone-app: máy iPhone bấm thử, tab Buổi chơi, một buổi, danh sách cú; nạp sau cùng vì mở màn đầu tiên.
   Dữ liệu: -phone-data.js; mảnh dùng lại: -phone-parts.js, -phone-charts.js; hình: -phone-film.js; một cú, chấm: -phone-stroke.js; Trả lời, Tập: -phone-answers.js;
   đoạn có bóng, nhịp tim: -phone-plays.js; một buổi quay: -phone-capture.js, -place.js, -marking.js, -options.js; Thể lực: -phone-health.js; xem trực tiếp: -phone-live.js; Cài đặt, tài khoản: -phone-account.js.
   Vẽ theo tennis-tracking/app/Phone/Features/Sessions và Features/Review. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, T = window.TENNIS, D = T.device, P = T.phone, btn = D.btn;
  if (!P) return;
  var st = P.st, S = P.S, SCREEN = P.SCREEN, fig = P.fig, DAY = P.say('day');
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
    P.note({ home: st.many ? 'home-many' : 'home', answer: st.many ? 'found' : 'answer', walk: st.each || st.others ? 'walk-each' : 'walk', practice: st.many ? 'practice-many' : 'practice', live: { ready: 'live-ready', opening: 'live-ready', playing: 'live-play' }[st.stage] || 'live-end', filming: st.asks ? 'asks' : st.moved ? 'moved' : st.alone ? 'film-alone' : st.saves ? 'film-keep' : 'film-go', account: !st.email ? 'account-in' : st.sends ? 'account-on' : 'account-ask' }[st.screen] || st.screen);
  };

  /* ---------- Buổi chơi ---------- */
  function dial(small) { return D.ring({ ticks: P.ticks(), marks: P.marks(), reach: 0.15, small: small }); }
  function legend() {
    var miss = S.filter(P.isMiss).length, marks = P.marks().length;
    return h('div', { class: 'tt-legend' }, [['night-jade', 'mỗi vạch 1 phút'], miss && ['night-coral', miss + ' hỏng'], marks && ['ball', marks + ' đánh dấu']].filter(Boolean).map(function (k) { return h('span', { style: '--c: var(--tt-' + k[0] + ')' }, k[1]); }));
  }
  function open() { P.go('session', { picked: null }); }
  function weeks() {
    var w = [[], [], [], []];
    if (st.many) P.PAST.concat(NO_VIDEO).forEach(function (p) { w[Math.floor(p.ago / 7)].push(p.n); });
    w[0].push(S.length);
    return w;
  }
  /* ---------- Các buổi trước ---------- */
  var NO_VIDEO = { ago: 3, n: 64 };      // ví dụ: một buổi chỉ có Watch
  /* Sân vẽ đứng thay hình của buổi không có video. */
  function glyph() {
    var box = h('span', { class: 'tt-still tt-still--court' }), svg = V.svg(box, { w: 64, h: 42, label: 'Court' });
    svg.removeAttribute('role'); svg.removeAttribute('aria-label'); svg.setAttribute('aria-hidden', 'true');
    V.el('path', { d: 'M10 7h44v28H10zM32 7v28M18 7v28M46 7v28M18 21h28', fill: 'none', stroke: 'var(--tt-white)', 'stroke-opacity': 0.6, 'stroke-width': 1.5 }, svg);
    return box;
  }
  function sessionRow(x) {
    function mark(icon, off, say) { return h('i', { class: off ? 'is-off' : null, role: 'img', 'aria-label': say }, D.icon(icon, 15, 2.2)); }
    var marks = [!x.watch && mark('applewatch', true, 'No Watch'), !x.video && mark('videofill', true, 'No Video'), st.sends && mark('cloud', false, 'đã lên web')];
    return h('div', { class: 'tt-sess' }, [x.picture, h('span', null, [h('span', null, [h('b', null, x.day), x.count && h('span', { class: 'tt-num' }, x.count)]),
      h('span', { class: 'tt-small' }, x.facts), h('span', { class: 'tt-small tt-num' }, [h('span', null, x.result), h('span', { class: 'tt-marks' }, marks)])])]);
  }
  function earlier() {
    var rows = P.PAST.map(function (p, i) { return { picture: P.still(S[(i * 5 + 6) % S.length]), day: p.day, count: p.n + ' cú', facts: P.say('drill') + ' · ' + Math.round(p.n / 5.5) + ' phút', result: 'Thuận tay vào ' + P.percent(p.rate), watch: true, video: true }; });
    var days = P.say('past-partial').split(' | ');
    rows.splice(1, 0, { picture: glyph(), day: days[0], count: NO_VIDEO.n + ' cú', facts: P.say('drill-serve'), watch: true, video: false });
    rows.splice(3, 0, { picture: P.still(S[3]), day: days[1], facts: '52 phút', result: '18 phút có bóng', watch: false, video: true });
    return P.part([P.group(rows.map(sessionRow))], 'Trước đó');
  }
  /* Một cú nên xem: hình, tên cú đậm với kết quả ở cuối dòng, lý do ở dưới. */
  function pick(p, i, list) {
    var s = p.s, o = P.OUT.filter(function (x) { return x[0] === s.out; })[0];
    return btn('tt-cell tt-cell--pick', [h('span', { class: 'tt-thumb' }, [P.still(s), h('small', { class: 'tt-num' }, [D.icon('play', 9), D.clock(s.t)])]), h('span', null, [h('span', null, [h('b', null, P.KIND[s.kind]), o && h('span', { class: 'tt-tag tt-tag--' + (P.isMiss(s) ? 'miss' : s.out) }, [o[1], D.icon(o[2], 14, 3)])]), h('span', { class: 'tt-small' }, P.say('why-' + p.why))])],
      function () { P.openStroke(s, list.map(function (x) { return x.s; }), 'home'); }, 'pick-' + i, { 'aria-label': P.spoken(s) + ', ' + P.say('why-' + p.why) });
  }
  /** Một điều để thử buổi tới, và vì sao. Chưa đủ cú thì chỉ nói còn thiếu bao nhiêu. */
  P.nextPart = function () {
    if (!st.many) return P.part([h('p', null, P.say('try-none', D.count(P.toGo())))], 'Buổi tới tập gì');
    var c = P.lost();
    return P.part([h('p', null, P.say('new-way') + '.'), P.small(P.say('try-why', c.title + ': hỏng ' + P.percent(c.miss) + ' trong ' + c.n + ' cú', P.percent(c.otherMiss))), P.soft('Tạo phiên thử', function () { P.go('trial', { from: st.screen }); }, 'trial')], 'Buổi tới thử: ' + P.say('try').toLowerCase());
  };
  SCREEN.home = function () {
    var left = P.open().length, rates = P.rates(), known = rates.filter(function (q) { return q.value != null; }), picks = P.picks();
    var head = known.length ? known.map(function (q, i) { return i ? P.KIND[q.kind].toLowerCase() + ' ' + P.percent(q.value) : 'Thuận tay vào ' + P.percent(q.value); }).join(', ') : S.length + ' cú trong ' + P.MINUTES + ' phút';
    function gear() { return btn('tt-glass', D.icon('gear', 22, 1.9), function () { P.go('settings'); }, 'gear', { 'aria-label': 'Cài đặt, tài khoản, xuất' }); }
    return P.heroPage({
      label: 'Buổi chơi',
      hero: [h('div', { class: 'tt-side tt-top tt-headline' }, [btn('tt-title', [h('span', null, [st.sends && D.icon('cloud', 17, 2), DAY + ' · ' + P.say('drill')]), h('b', null, [head, D.icon('next', 19, 3)])], open, 'latest', { 'aria-label': DAY + ', ' + (st.sends ? 'đã lên web, ' : '') + head }), gear()]),
        P.dotRows(rates), P.small(P.say(st.many ? 'dots-many' : 'dots-first', P.say('drill')))],
      strip: h('div', { class: 'tt-top tt-ministrip' }, [dial(true), h('div', null, [h('b', null, DAY), h('p', null, head)])]),
      page: [P.part([P.group(picks.map(pick))], 'Xem ' + picks.length + ' cú này'),
        left ? P.part([P.main('Chấm', P.record, 'record')], 'Chấm ' + left + ' cú', P.say('tap-misses')) : null,
        P.nextPart(),
        P.part([h('div', { class: 'tt-nightcard' }, [h('div', { class: 'tt-dial' }, [dial(), h('div', { class: 'tt-num' }, [h('strong', null, String(S.length)), h('span', null, 'cú trong ' + P.MINUTES + ' phút')])]), legend()])], 'Buổi này theo phút'),
        P.part([P.weeks(weeks())], 'Cú mỗi tuần', 'Mỗi khúc là một buổi.'),
        P.part([P.group([P.open1('waves', 'Xem trực tiếp', 'Từ Watch, không cần quay', function () { P.go('live', { stage: 'ready' }); }, 'live', { tint: 'blue' }),
          P.open1('heartfill', 'Thể lực', null, function () { P.go('health', { from: 'home' }); }, 'health', { tint: 'red' })])]),
        st.many && earlier()],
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
  function speeds(kind) { return S.filter(function (s) { return s.kind === kind; }).map(function (s) { return s.dps; }); }
  function range(v) { return [0.25, 0.75].map(function (q) { return D.count(Math.round(T.quantile(v, q) / 10) * 10); }).join(' đến ') + ' °/s'; }
  P.speedRange = range;
  function swings(kind) {
    var v = speeds(kind);
    if (v.length < P.ENOUGH) return P.part([], 'Vung nhanh cỡ nào', P.say('swings', P.forehands().length));
    return P.part([P.histogram(v), P.small(P.say('swing-half', P.KIND[kind].toLowerCase(), range(v)))].concat(P.group(['forehand', 'backhand'].filter(function (k) { return k !== kind; }).map(function (k) {
      return btn('tt-cell tt-cell--plain', [h('span', { class: 'tt-cell__body' }, [h('b', null, P.KIND[k]), h('span', { class: 'tt-cell__value tt-num' }, range(speeds(k)))]), h('span', { class: 'tt-cell__end' }, D.icon('next', 14, 3))], list(k, P.KIND[k]), 'swing-' + k);
    }))), 'Vung nhanh cỡ nào');
  }
  function versus(kind) {
    var row = P.rates().filter(function (q) { return q.kind === kind; })[0];
    if (!row || row.value == null || !row.earlier.length) return P.part([], 'So với các buổi trước', P.say('versus-none'));
    return P.part([P.sessions(row.earlier.concat(row.value))], P.KIND[kind] + ' vào sân', P.say('versus', P.tally(S.filter(function (s) { return s.kind === kind; })).known, row.earlier.length), h('b', { class: 'tt-num' }, P.percent(row.value)));
  }
  function list(filter, name) { return function () { P.go('strokes', { filter: filter, name: name }); }; }
  SCREEN.session = function () {
    var mine = ofKind(), t = P.tally(mine), shown = onCourt(), left = P.open().length, misses = P.forehands().filter(P.isMiss), mixed = st.kind === 'all', about = mixed ? 'forehand' : st.kind, zones = P.zones(about), word = mixed ? 'cú đã chấm' : P.KIND[st.kind].toLowerCase() + ' vào sân';
    if (shown.indexOf(st.picked) < 0) st.picked = null;
    function pick(s) { st.picked = s; P.show(); }
    var rate = !mixed && t.known >= P.ENOUGH && t.done >= 0.8 * t.all, number = mixed ? String(t.done) : rate ? P.percent(t.in / t.known) : t.in + '/' + t.known;      // không bao giờ gộp tỷ lệ của nhiều loại
    var main = left ? P.main('Chấm ' + left + ' cú', P.record, 'record', 'check') : misses.length ? P.main('Xem lại ' + misses.length + ' cú thuận tay hỏng', function () { P.openStroke(misses[0], misses, 'session'); }, 'misses', 'play') : null;
    /* Nút chính đã là việc đầu tiên; các việc còn lại là dòng, như app. */
    var every = S.filter(P.isMiss), watches = [left && misses.length && [misses, 'thuận tay ', 'misses'], every.length > misses.length && [every, '', 'every-miss']].filter(Boolean);
    return P.heroPage({
      label: 'Một buổi', hero: [P.court(shown, st.picked, pick, function () { P.openStroke(st.picked, shown, 'session'); }), filters()],
      page: [
        P.part([h('div', { class: 'tt-side tt-score tt-num' }, [h('span', null, [h('strong', null, number), h('b', null, word)]), h('span', { class: 'tt-small' }, mixed || t.known === t.all ? t.all + ' cú' : t.known + ' cú rõ kết quả')]), P.split(t),
          h('div', { class: 'tt-results tt-num' }, P.OUT.concat([['missing', 'chưa chấm']]).filter(function (o) { return t[o[0]]; }).map(function (o) { return btn('', [P.swatch(o[0]), h('b', null, String(t[o[0]])), o[1].toLowerCase()], list(o[0], o[0] === 'missing' ? 'Chưa chấm' : o[1]), 'only-' + o[0]); })), P.small(P.say('court-legend'))]),
        P.part([h('div', { class: 'tt-counts tt-num' }, kinds().map(function (k) { return btn('', [h('strong', null, String(S.filter(function (s) { return s.kind === k; }).length)), P.SHORT[k].toLowerCase()], list(k, P.KIND[k]), 'kind-' + k); })), P.small(P.say('drill') + ' · ' + P.MINUTES + ' phút'),
          P.group([P.open1('list', 'Tất cả các cú', null, list('all', 'Các cú'), 'every', { value: String(S.length) })].concat(watches.map(function (w) {
            return P.open1('play', 'Xem lại ' + w[0].length + ' cú ' + w[1] + 'hỏng', null, function () { P.openStroke(w[0][0], w[0], 'session'); }, w[2], { tint: 'coral' });
          })))]),
        P.playsPart(), P.heartPart(mine), P.healthPart(),
        P.part([zones && P.missRows(zones), mine.length >= P.ENOUGH && h('div', { class: 'tt-ground' }, [P.small(P.say('squares')), P.squares(S.filter(function (s) { return s.kind === about; }))])], P.KIND[about] + ': đứng đâu thì hỏng', zones ? P.say('standing') : P.say('standing-few', P.KIND[about].toLowerCase())),
        swings(about), versus(about),
        P.part([P.tags(true, true)], 'Data')],
      foot: main && P.foot(main)
    }).concat(P.nav(DAY, function () { P.go('home'); }, 'Về Buổi chơi'));
  };

  /* ---------- Danh sách cú ---------- */
  function passes(s) { var f = st.filter; return f === 'all' || (f === 'miss' ? P.isMiss(s) : f === 'mark' ? s.flag : f === 'missing' ? !s.out : s.kind === f || s.out === f); }
  function zone(s) { return P.ZONES[P.zone(s.deep)]; }
  function chip(key, title, n, mark) {
    var on = st.filter === key;
    return btn('', [mark, (on || key === 'all' || key === 'miss') && title, h('span', { class: 'tt-num' }, String(n))], function () { P.go('strokes', { filter: on ? 'all' : key }); }, 'chip-' + key, { 'aria-pressed': String(on), 'aria-label': title + ', ' + n + ' cú' });
  }
  SCREEN.strokes = function () {
    var rows = S.filter(passes), marked = S.filter(function (s) { return s.flag; }).length, miss = S.filter(P.isMiss).length;
    return [h('div', { class: 'tt-p__body tt-plain', tabindex: '0', role: 'region', 'aria-label': st.name, 'data-home': '' }, [
      h('div', { class: 'tt-chips', role: 'group', 'aria-label': 'Lọc cú' }, [chip('all', 'Tất cả', S.length), chip('mark', 'Đã đánh dấu', marked, D.icon('flag', 14, 2.6)), miss ? chip('miss', 'Hỏng', miss, D.icon('close', 13, 3.4)) : null].concat(kinds().map(function (k) { return chip(k, P.KIND[k], S.filter(function (s) { return s.kind === k; }).length, D.mark(k)); }))),
      st.filter !== 'all' && h('div', { class: 'tt-side tt-small tt-num' }, [rows.length + ' trên ' + S.length + ' cú', btn('tt-link', 'Bỏ lọc', list('all', st.name), 'unfilter')]),
      rows.length > 0 && P.group(rows.map(function (s) {
        var o = P.OUT.filter(function (x) { return x[0] === s.out; })[0];
        return btn('tt-cell tt-cell--stroke', [D.mark(s.kind, 13), h('span', null, [h('b', null, [P.KIND[s.kind], s.flag && D.icon('flag', 13, 2.6)]), h('span', { class: 'tt-small tt-num' }, D.clock(s.t) + ' · ' + zone(s))]), h('span', { class: o ? 'tt-tag tt-tag--' + (P.isMiss(s) ? 'miss' : s.out) : null }, o && [o[1], D.icon(o[2], 14, 3)]), h('span', { class: 'tt-cell__end' }, D.icon('next', 14, 3))], function () { P.openStroke(s, rows, 'strokes'); }, 'row-' + s.id);
      }))]), h('div', { class: 'tt-band' }), P.nav(st.name, function () { P.go('session'); }, 'Quay lại')];
  };

  function many(on) { ['one', 'many'].forEach(function (a) { fig.querySelector('[data-act=' + a + ']').setAttribute('aria-pressed', String(on === (a === 'many'))); }); P.go(['home', 'answer', 'practice', 'session'].indexOf(st.screen) >= 0 ? st.screen : 'home', { many: on }); }
  fig.querySelector('[data-act=one]').addEventListener('click', function () { many(false); });
  fig.querySelector('[data-act=many]').addEventListener('click', function () { many(true); });
  P.show();
  V.hold(note, ['home', 'home-many', 'session', 'body', 'strokes', 'stroke', 'walk', 'walk-each', 'untapped', 'done', 'answer', 'found', 'practice', 'practice-many', 'trial', 'film', 'film-go', 'film-keep', 'film-alone', 'asks', 'oldlines', 'marking', 'moved', 'paused', 'finished', 'dark', 'options', 'health', 'settings', 'drawn', 'plays', 'live-ready', 'live-play', 'live-gap', 'live-end', 'account-in', 'account-ask', 'account-on'].map(function (k) { return V.ui.text(fig, k).textContent; }));
});
