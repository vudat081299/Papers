/* pages/js/tennis-tracking-phone-capture.js — viz-phone-app: một buổi quay, từ chuẩn bị tới sau Stop (quay, tạm dừng, màn đen, máy bị xê dịch).
   Đánh dấu vạch: -phone-marking.js; trang “Cách quay”: -phone-options.js.
   Vẽ theo tennis-tracking/app/Phone/Features/Capture. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var h = Kit.h, D = window.TENNIS.device, P = window.TENNIS.phone, btn = D.btn;
  if (!P) return;
  var st = P.st, SCREEN = P.SCREEN;

  function rec(label, cls, fn, key) { return btn('tt-btn ' + cls, [h('i', { 'aria-hidden': 'true', class: 'tt-rec' }), label], fn, key); }
  function stopKey() { return btn('tt-btn tt-btn--white', [h('i', { 'aria-hidden': 'true', class: 'tt-square' }), 'Stop'], function () { P.go('filming', { asks: true }); }, 'stop'); }
  function moonKey(from) { return btn('tt-btn tt-btn--glass tt-moon', D.icon('moon', 20), function () { P.go('dark', { from: from }); }, 'dark', { 'aria-label': 'Tắt màn hình' }); }
  function night(label, kids) { return h('div', { class: 'tt-p__body tt-night', tabindex: '0', role: 'region', 'aria-label': label, 'data-home': '' }, kids); }

  /* ---------- Chuẩn bị quay ---------- */
  /** Một mục kiểm; có fn thì bấm được. */
  function check(title, summary, fn, key, info) {
    var kids = [h('span', { class: 'tt-ok' + (info ? ' is-info' : '') }, D.icon(info ? 'close' : 'check', 15, 3)), h('span', null, [h('b', null, title), P.small(summary)]), fn && D.icon('next', 15, 3)];
    return fn ? btn('tt-row', kids, fn, key) : h('div', { class: 'tt-row' }, kids);
  }
  SCREEN.film = function () {
    var net = st.place === 'net', watch = !st.alone;
    return [h('div', { class: 'tt-p__body tt-plain', tabindex: '0', role: 'region', 'aria-label': 'Chuẩn bị quay', 'data-home': '' }, [
      P.part([h('div', { class: 'tt-seg', role: 'group', 'aria-label': 'Chỗ đặt máy' }, [['corner', 'Sau góc sân'], ['net', 'Ở lưới, nhìn về bạn']].map(function (o) { return btn('', o[1], function () { P.go('film', { place: o[0] }); }, 'place-' + o[0], { 'aria-pressed': String(st.place === o[0]) }); })),
        h('p', null, P.say(net ? 'place-net' : 'place-corner')), net && P.small(P.say('place-unseen'))], 'Chỗ đặt máy'),
      h('div', { class: 'tt-rows' }, [
        check('Chỗ đặt', 'Thấy đủ người chơi'),
        check('Vạch sân', st.marked ? 'Đã khớp' : 'Có vạch cũ, đánh dấu 2 ngày trước', function () { P.go(st.marked ? 'marking' : 'oldlines', { pulled: false, from: null }); }, 'check-lines', !st.marked),
        check('Watch', watch ? 'Sẵn sàng' : 'Quay không cần Watch', function () { P.go('film', { alone: watch }); }, 'alone', !watch),
        check('Người và bài', P.say('drill'))]),
      P.part([P.toggle('Tiết kiệm pin và dung lượng', st.saves, function () { P.go('film', { saves: !st.saves }); }, 'saves'), st.saves && P.small(P.say('saving')),
        btn('tt-link', 'Cách quay', function () { P.go('options', { from: 'film' }); }, 'tune')]),
      P.part([rec('Start', '', function () { P.go('filming', { asks: false, moved: false }); }, 'start')])
    ]), h('div', { class: 'tt-band' }), P.nav('Chuẩn bị quay', function () { P.go('home'); }, 'Đóng', 'close')];
  };

  /* ---------- Đang quay ---------- */
  function senses() {
    /* Mỗi dòng trong texts: “Tên: giá trị”. */
    var rows = P.say('senses').split(' | ').map(function (r) { return r.split(': '); }).filter(function (r) { return !(st.alone && r[0] === 'Watch'); });
    return h('dl', { class: 'tt-senses' }, rows.map(function (r) { return h('div', null, [h('dt', null, r[0]), h('dd', null, r[1])]); }));
  }
  function lineKeys() {
    return h('div', { class: 'tt-pills' }, [st.moved && btn('tt-btn tt-btn--glass tt-btn--small', 'Vạch vẫn khớp', function () { P.go('filming', { moved: false }); }, 'keep-lines'),
      btn('tt-btn tt-btn--glass tt-btn--small', 'Đánh dấu lại vạch', function () { P.go('marking', { from: 'filming', pulled: false }); }, 'mark-again')]);
  }
  function ask() {
    return h('div', { class: 'tt-ask', role: 'dialog', 'aria-label': 'Dừng quay?' }, [h('b', null, 'Dừng quay?'), h('p', null, P.say(st.alone ? 'stop-alone' : 'stop-ask')),
      btn('tt-btn tt-btn--stop', 'Stop', function () { P.go('finished', { asks: false }); }, 'main'),
      btn('tt-btn tt-btn--glass', 'Tạm dừng', function () { P.go('paused', { asks: false }); }, 'ask-pause'),
      btn('tt-btn tt-btn--glass', 'Không dừng', function () { P.go('filming', { asks: false }); }, 'keep')]);
  }
  SCREEN.filming = function () {
    var view = P.view('Picture from the camera with the marked court lines');
    view.lines(P.corners);
    return [night('Đang quay', [
      h('div', { class: 'tt-pills' }, [h('span', { class: 'tt-pill' }, [h('i', { 'aria-hidden': 'true', class: 'tt-rec' }), st.alone ? 'Đang quay, không có Watch' : 'Watch đang ghi']), h('span', { class: 'tt-pill' }, 'Pin 74%, đủ chỗ 3 giờ 10 phút')]),
      view.box,
      h('div', null, [h('strong', { class: 'tt-clock tt-num' }, '12:34'), st.saves && h('b', null, 'Đủ hình 12 phút'), h('p', null, P.say('lock'))]),
      st.moved && h('span', { class: 'tt-pill tt-pill--warn' }, [D.icon('warn', 16, 2.4), P.say('moved-text')]), lineKeys(),
      st.saves && (st.senses ? senses() : btn('tt-pill', 'Đang đánh, có người', function () { P.go('filming', { senses: true }); }, 'senses')),
      h('div', { class: 'tt-grow' }), h('div', { class: 'tt-keyrow' }, [moonKey('filming'), btn('tt-btn tt-btn--glass', 'Tạm dừng', function () { P.go('paused'); }, 'pause'), stopKey()])]), st.asks && ask()];
  };
  SCREEN.paused = function () {
    return [night('Đang tạm dừng', [h('h4', { class: 'tt-big' }, 'Đang tạm dừng'), h('b', { class: 'tt-num' }, 'Đã quay 12:34'),
      h('p', null, st.alone ? 'Camera và micro đã tắt.' : 'Camera đã tắt, Watch vẫn ghi.'), h('p', { class: 'tt-faded' }, 'Pin 74%, đủ chỗ 3 giờ 10 phút'), h('div', { class: 'tt-grow' }),
      rec('Quay tiếp', 'tt-btn--white', function () { P.go('filming', { moved: true }); }, 'main'),
      h('div', { class: 'tt-keyrow' }, [moonKey('paused'), stopKey()])]), st.screen === 'paused' && st.asks && ask()];
  };
  SCREEN.dark = function () {
    return [btn('tt-black', [h('span', null, st.from === 'paused' ? 'Đang tạm dừng' : st.moved ? P.say('moved-text') : st.saves ? 'Đang đánh, có người' : ''), h('span', null, st.from === 'paused' ? 'Chạm để sáng lại' : 'Vẫn đang quay. Chạm để sáng lại')], function () { P.go(st.from); }, 'wake')];
  };

  /* ---------- Sau Stop ---------- */
  function step(mark, title, detail) { return h('div', { class: 'tt-after' }, [h('span', { class: 'tt-ok' + (mark ? '' : ' is-info') }, mark && D.icon(mark, 15, 3)), h('div', null, [h('b', null, title), h('p', { class: 'tt-faded' }, detail)])]); }
  SCREEN.finished = function () {
    return [night('Sau khi quay', [h('h4', { class: 'tt-big' }, 'Đã lưu 12 phút'),
      step('check', 'Video', 'Đã lưu'), !st.alone && step(null, 'Watch', 'Đã gửi 3/12'), step(null, 'Phân tích', st.alone ? 'Sắp làm' : 'Chờ Watch'),
      !st.alone && h('p', null, P.say('near')), h('div', { class: 'tt-grow' }),
      btn('tt-btn tt-btn--white', 'Mở buổi này', function () { P.go('session', { picked: null }); }, 'main'),
      rec('Ghi tiếp buổi này', 'tt-btn--glass', function () { P.go('filming', { moved: false }); }, 'reopen'),
      rec('Quay buổi khác', 'tt-btn--glass', function () { P.go('film'); }, 'another')])];
  };
});
