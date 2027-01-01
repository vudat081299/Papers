/* pages/js/tennis-tracking-watch.js — viz-watch-app: bản bấm thử của app Watch. Vẽ theo tennis-tracking/app/Watch/Views.
   Trước khi ghi: Start, buổi vừa xong, danh sách buổi. Khi ghi: vỗ tay, đang chơi, vừa Mark; vuốt ngang sang trang Stop. Số nhịp vung là ví dụ. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, T = window.TENNIS, D = T.device, btn = D.btn, fig = document.getElementById('viz-watch-app');
  if (!fig) return;
  V.ui(fig, { head: V.ui.btns([{ label: 'iPhone: filming', act: 'phone' }, { label: 'Next page', act: 'page' }]) });
  var stage = fig.querySelector('[data-stage]'), swap = fig.querySelector('[data-act=page]'), other = fig.querySelector('[data-act=phone]');
  /* Tình trạng iPhone: [nút trên hình, dòng trên trang đang chơi, dòng trên trang Stop, câu dưới máy]. */
  var PHONE = [['iPhone: filming', null, 'iPhone đang quay', null], ['iPhone: paused', 'Tạm dừng', 'iPhone tạm dừng', 'paused'], ['iPhone: moved', 'Bị xê dịch', 'iPhone đang quay', 'moved']], at = 0;
  var dev = h('div', { class: 'tt-w tt-dark', role: 'group', 'aria-label': 'Apple Watch', tabindex: '-1' }), note = h('p', { class: 'tt-note', 'aria-live': 'polite' });
  stage.append(h('div', { class: 'tt tt-watch', 'data-k-device': '' }, h('div', { class: 'tt-watch__case' }, dev)), note);
  function say(key) { return V.ui.text(fig, key).textContent; }

  var FAST = 60, CLAPS = [1.1, 1.7, 3.2, 3.9], MARKED = 1.6;      // đồng hồ chạy nhanh 60 lần; giây của ba cái vỗ, rồi lúc sang màn đang chơi; màn vừa Mark giữ 1.6 giây
  /* chunks: mỗi phút một phần, cộng một phần ghi danh sách */
  var OLD = { id: 'old', when: '26/12, 08:10', secs: 2520, chunks: 43, sent: 43 }, runs = [OLD], over = null, st = { screen: 'ready', t: 0, wait: 0, marks: [], open: null, asking: 0 }, live = {};

  /* ---------- Nhịp vung ví dụ ---------- */
  var seed = T.rng(7), minutes = [];
  function perMinute(i) { while (minutes.length <= i) { var k = minutes.length; minutes.push(k % 14 > 11 ? 1 : Math.round(3 + 3 * Math.sin(k / 5) + 4 * seed())); } return minutes[i]; }
  function swings(t) { var m = Math.floor(t / 60), n = Math.floor(perMinute(m) * (t % 60) / 60); for (var i = 0; i < m; i++) n += perMinute(i); return n; }
  /* Quá một giờ thì hai phút chung một vạch, như app. */
  function ring(o) {
    var last = Math.floor(st.t / 60), per = Math.ceil((last + 1) / 60), ticks = [];
    for (var i = 0; i <= last; i++) { var k = Math.floor(i / per); ticks[k] = ticks[k] || { n: 0, miss: 0 }; ticks[k].n += i < last ? perMinute(i) : swings(st.t) - swings(last * 60); }
    return D.ring(Object.assign({ ticks: ticks, reach: 0.1, marks: st.marks.map(function (t) { return Math.floor(t / 60 / per); }) }, o));
  }
  function empty() { return D.ring({ ticks: [], reach: 0.02 }); }

  var loop = V.loop(function (dt) {
    if (st.screen === 'claps') { st.wait += dt; var felt = CLAPS.filter(function (c) { return st.wait >= c; }).length; if (felt === 4) play(); else if (felt !== live.felt) show('claps'); return; }
    if (st.screen === 'playing' || st.screen === 'marked' || st.screen === 'stop') { record(dt); return; }
    if (st.asking > 0) { st.asking -= dt; if (st.asking <= 0 && st.screen === 'sync') show('sync'); return; }
    var r = runs[0]; if (!r || r.sent >= r.chunks) return false;
    r.sent = Math.min(r.chunks, r.sent + dt * Math.max(1.4, r.chunks / 5));
    if (r.sent >= r.chunks && st.screen !== 'ready') return show(st.screen);      // vẽ lại: dấu đã nhận, nút xoá mở
    if (live.sending) live.sending(r);
  }, dev);
  function record(dt) {
    var before = Math.floor(st.t / 60);
    st.t += dt * FAST;
    if (st.screen === 'marked' && (st.wait -= dt) <= 0) { show('playing'); return; }
    if (st.screen !== 'playing') return;
    live.clock.textContent = D.clock(st.t); live.count.textContent = swings(st.t) + ' nhịp vung';
    if (Math.floor(st.t / 60) !== before) { var next = ring({ live: true }); live.ring.replaceWith(next); live.ring = next; }
  }

  /* ---------- Việc ---------- */
  function start() { Object.assign(st, { t: 0, wait: 0, marks: [] }); show('claps'); loop.start(); }
  function play() { show('playing'); loop.start(); }
  function mark() { st.marks.push(st.t); st.wait = MARKED; show('marked'); }
  function stop() {
    var n = Math.max(1, Math.ceil(st.t / 60)) + 1;
    over = { id: 'new', when: '27/12, 10:09', secs: st.t, chunks: n, sent: 0, swings: swings(st.t), ring: ring({}) };
    runs = [over].concat(runs.filter(function (r) { return r === OLD; }));
    show('over'); loop.start();
  }
  /* Nút Đồng bộ: hỏi iPhone một lát, rồi iPhone báo vẫn có đủ. */
  function sync() { st.asking = 1.4; show('sync'); loop.start(); }
  function remove() { var gone = st.open; runs = runs.filter(function (r) { return r !== gone; }); if (gone === over) over = null; show('sync'); }

  /* ---------- Màn hình ---------- */
  function top(sign) { return h('div', { class: 'tt-w__top' }, [sign || h('span'), h('span', { class: 'tt-num' }, '10:09')]); }
  function rec() { return h('i', { class: 'tt-w__rec', role: 'img', 'aria-label': 'Đang ghi' }); }
  function phone(label) { return h('span', { class: 'tt-w__phone', role: 'img', 'aria-label': label }, D.icon('phone', 21, 1.9)); }
  function dial(mood, picture, kids) { dev.setAttribute('data-mood', mood); live.ring = picture; return h('div', { class: 'tt-w__dial' }, [picture, h('div', { class: 'tt-w__lines tt-num' }, kids)]); }
  function dots(on, n, cls) { return h('span', { class: 'tt-w__dots ' + (cls || ''), 'aria-hidden': 'true' }, V.range(n).map(function (i) { return h('i', { class: i === on ? 'is-on' : '' }); })); }
  function pages(name) { var all = over ? ['ready', 'over', 'sync'] : ['ready', 'sync']; return dots(all.indexOf(name), all.length, 'tt-w__dots--side'); }
  function page(title, kids) { dev.setAttribute('data-mood', 'list'); return h('div', { class: 'tt-w__page', role: 'region', 'aria-label': title, tabindex: '0', 'data-home': '' }, [h('p', { class: 'tt-w__title' }, title)].concat(kids)); }
  /* also: thêm một nút đỏ nữa ở giữa. */
  function ask(title, text, yes, act, no, back, also) { return h('div', { class: 'tt-w__ask', role: 'dialog', 'aria-label': title }, [h('b', null, title), h('p', null, text), btn('is-stop', yes, act, 'main'), also && btn('is-stop', also, act, 'also'), btn('', no, back, 'keep')]); }
  function share(r) { return Math.floor(r.sent / r.chunks * 100); }
  function got(r) { return r.sent >= r.chunks; }
  /* Thẻ trạng thái chung của trang Đồng bộ. */
  function news() {
    var waiting = runs.filter(function (r) { return !got(r); });
    if (st.asking > 0) return [h('b', null, 'Đang hỏi iPhone…'), h('span', null, 'Xem còn thiếu gì')];
    if (!waiting.length) return [h('b', { class: 'tt-w__got' }, [D.icon('check', 13, 3.4), 'iPhone đã có đủ']), h('span', null, runs.length + ' buổi, lúc 10:09')];
    var r = waiting[0], bar = D.bar(share(r) / 100), left = h('span', { class: 'tt-num' }, share(r) + '%, còn dưới 1 phút');
    live.parts.push(function (r) { bar.firstChild.style.setProperty('--w', share(r) + '%'); left.textContent = share(r) + '%, còn dưới 1 phút'; });
    return [h('b', { class: 'tt-w__got' }, 'Đang gửi ' + waiting.length + ' buổi'), h('span', null, bar), left];
  }
  var SCREEN = {
    ready: function () { return [dial('ready', empty(), [btn('tt-w__round', 'Start', start, 'main'), h('span', null, 'Có video')]), top(phone('iPhone đã nối')), pages('ready')]; },
    claps: function () {
      live.felt = CLAPS.filter(function (c) { return st.wait >= c; }).length;
      return [dial('ready', empty(), [phone('Đứng gần iPhone'), h('div', { class: 'tt-w__claps', role: 'img', 'aria-label': 'Watch cảm thấy ' + live.felt + ' trên 3 cái vỗ' }, V.range(3).map(function (i) { return h('i', { class: i < live.felt ? 'is-on' : '' }); })),
        h('b', { class: 'tt-w__say' }, 'Vỗ tay ba cái'), btn('tt-w__text', 'Bỏ qua', play, 'main')]), top(rec())];
    },
    playing: function () {
      live.clock = h('b', { class: 'tt-w__big' }, D.clock(st.t)); live.count = h('span', null, swings(st.t) + ' nhịp vung');
      return [dial('play', ring({ live: true }), [live.clock, PHONE[at][1] ? h('span', { class: 'tt-w__line' }, PHONE[at][1]) : live.count, PHONE[at][3] === 'paused' ? btn('tt-w__pill', 'Quay tiếp', function () { phoneIs(0); }, 'main', { 'data-go': '' }) : btn('tt-w__pill', 'Mark', null, 'main', { 'aria-description': 'Đã đánh dấu ' + st.marks.length + ' lần' })]), top(rec()), dots(0, 2)];
    },
    marked: function () {
      var ball = V.el('svg', { viewBox: '0 0 160 160', class: 'tt-w__ball', 'aria-hidden': 'true' });
      // Sóng hở ở dưới, chỗ của chữ.
      [1, 2, 3].forEach(function (i) { V.el('circle', { cx: 80, cy: 80, r: 29 + i * 11, fill: 'none', stroke: 'var(--tt-ball)', 'stroke-width': 2, 'stroke-linecap': 'round', pathLength: 100, 'stroke-dasharray': '76 24', transform: 'rotate(133.2 80 80)', 'stroke-opacity': 0.66 - 0.16 * i }, ball); });
      D.ball(ball, 80, 80, 29);
      return [dial('mark', ring({ live: true, newMark: true }), [h('span', { class: 'tt-w__marked' }, [ball, h('b', null, 'Mark ' + st.marks.length)])]), top()];
    },
    stop: function (asks) {
      if (asks) return [ask('Dừng ghi?', say(PHONE[at][3] === 'paused' ? 'ask-stop-paused' : 'ask-stop'), 'Dừng cả hai', stop, 'Không dừng', function () { show('stop'); }, 'Chỉ dừng Watch')];
      return [dial('stop', ring({}), [h('b', { class: 'tt-w__hint' }, PHONE[at][3] === 'paused' ? '\u00a0' : 'Vỗ tay ba cái'), btn('tt-w__round tt-w__round--stop', 'Stop', function () { show('stop', true); }, 'main'), h('span', null, 'Pin 82%')]), top(phone(PHONE[at][2])), dots(1, 2)];
    },
    over: function () {
      var bar = D.bar(share(over) / 100), news = h('b', { class: 'tt-w__news' }, got(over) ? 'Đã gửi đủ' : 'Gửi ' + share(over) + '%');
      live.sending = function (r) { bar.firstChild.style.setProperty('--w', share(r) + '%'); news.textContent = 'Gửi ' + share(r) + '%'; };
      return [dial('over', over.ring, [h('b', { class: 'tt-w__big' }, D.count(over.swings)), h('span', null, 'nhịp vung · ' + D.spoken(over.secs)), btn('tt-w__text', [!got(over) && bar, news], function () { show('sync'); }, 'main', { 'aria-description': 'Xem các buổi trên Watch' })]), top(), pages('over')];
    },
    sync: function () {
      live.parts = []; live.sending = function (r) { live.parts.forEach(function (f) { f(r); }); };
      var head = runs.length ? [h('div', { class: 'tt-w__card' }, news())] : [h('p', null, 'Chưa có buổi nào trên Watch.')];
      if (runs.length && runs.every(got) && !(st.asking > 0)) head.push(btn('tt-w__card tt-w__card--sync', 'Đồng bộ', sync, 'main'));
      return [page('Đồng bộ', head.concat(runs.map(function (r) {
        var mark = h('span', { class: got(r) ? 'tt-w__got' : 'tt-w__got tt-num' }, got(r) ? D.icon('check', 13, 3.4) : share(r) + '%');
        if (!got(r)) live.parts.push(function (r) { mark.textContent = share(r) + '%'; });
        return btn('tt-w__card tt-w__card--row', h('span', null, [h('b', null, r.when), mark]), function () { st.open = r; show('session'); }, r.id, { 'aria-label': r.when + (got(r) ? ', iPhone đã nhận đủ' : ', đang gửi') });
      }))), top(), pages('sync')];
    },
    session: function (asks) {
      var r = st.open, sent = h('span', { class: 'tt-num' }, got(r) ? 'iPhone đã nhận đủ' : 'Đã gửi ' + share(r) + '%');
      if (asks) return [ask('Xoá buổi này khỏi Watch?', say('ask-delete'), 'Xoá', remove, 'Giữ lại', function () { show('session'); })];
      if (!got(r)) live.sending = function () { sent.textContent = 'Đã gửi ' + share(r) + '%'; };
      function row(name, value) { return h('div', { class: 'tt-w__card' }, [h('b', null, name), value]); }
      return [page('Buổi', [row('Bắt đầu lúc', h('span', null, r.when)), row('Gửi sang iPhone', sent), row('Đã ghi', h('span', null, D.spoken(r.secs))), got(r) && btn('tt-w__card tt-w__card--del', 'Xoá khỏi Watch', function () { show('session', true); }, 'main')]), top()];
    }
  };

  /* ---------- Đi giữa các màn ---------- */
  function next() { return { ready: over ? 'over' : 'sync', over: 'sync', sync: 'ready', session: 'sync', claps: 'stop', playing: 'stop', marked: 'stop', stop: 'playing' }[st.screen]; }
  function about(s) { return s === 'sync' || s === 'session' ? got((s === 'sync' ? runs[0] : st.open) || OLD) ? 'acked' : s === 'sync' ? 'sync' : 'locked' : s; }
  function show(s, asks) {
    st.screen = s; live = {};
    D.keepFocus(dev, function () { dev.replaceChildren.apply(dev, SCREEN[s](asks).filter(Boolean)); });
    swap.textContent = s === 'session' ? 'Back' : 'Next page';
    var k = (s === 'playing' || s === 'stop') && PHONE[at][3] || about(s); if (note.getAttribute('data-now') !== k) { note.setAttribute('data-now', k); note.replaceChildren(V.ui.text(fig, k)); }
  }
  swap.addEventListener('click', function () { show(next()); });
  function phoneIs(i) { at = i; other.textContent = PHONE[at][0]; if (st.screen !== 'playing' && st.screen !== 'stop') { start(); play(); } else show(st.screen); }
  other.addEventListener('click', function () { phoneIs((at + 1) % PHONE.length); });

  /* Khi ghi: vuốt ngang để đổi trang; chạm bất cứ đâu trên màn đang chơi, trừ nút Quay tiếp, là Mark. */
  var from = null, swiped = false;
  dev.addEventListener('pointerdown', function (e) { from = [e.clientX, e.clientY]; });
  window.addEventListener('pointerup', function (e) {
    if (!from) return;
    var dx = e.clientX - from[0], dy = e.clientY - from[1], left = dx < 0; from = null;
    if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) || (st.screen !== 'playing' || !left) && (st.screen !== 'stop' || left)) return;
    swiped = true; setTimeout(function () { swiped = false; }, 60); show(next());
  });
  dev.addEventListener('click', function (e) { if (swiped) { e.stopPropagation(); return; } if ((st.screen === 'playing' || st.screen === 'marked') && !e.target.closest('[data-go]')) mark(); }, true);

  show('ready');
  V.hold(note, ['ready', 'claps', 'playing', 'marked', 'stop', 'over', 'sync', 'acked', 'locked', 'paused', 'moved'].map(function (k) { return V.ui.text(fig, k).textContent; }));
});
