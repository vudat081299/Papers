/* pages/js/tennis-tracking-watch.js — viz-watch-app: bản bấm thử của app Watch. Vẽ theo tennis-tracking/app/Watch/Views.
   Hai trang trước khi ghi (Start, Đồng bộ), hai trang khi ghi (Mark, tình trạng và Stop); ghi xong thì tới Đồng bộ, chạm một buổi để xem và xoá. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById('viz-watch-app'), D = window.TENNIS.device;
  if (!fig) return;
  V.ui(fig, { head: V.ui.btns([{ label: 'Next page', act: 'page' }]) });
  var stage = fig.querySelector('[data-stage]'), swap = fig.querySelector('[data-act=page]');
  var dev = h('div', { class: 'tt-w tt-dark', role: 'group', 'aria-label': 'Apple Watch' }), note = h('p', { class: 'tt-note', 'aria-live': 'polite' });
  stage.append(h('div', { class: 'tt tt-watch', 'data-k-device': '' }, h('div', { class: 'tt-watch__case' }, dev)), note);
  /* chunks: mỗi phút một phần, cộng một phần ghi danh sách */
  var OLD = { id: 'old', when: '26/12, 08:10', secs: 2520, chunks: 43, sent: 43 }, st = { screen: 'ready', t: 0, marks: 0, open: null }, runs = [OLD], live = {};
  function time(s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function spoken(s) { var m = Math.max(1, Math.round(s / 60)); return m < 60 ? m + ' phút' : Math.floor(m / 60) + ' giờ ' + m % 60 + ' phút'; }
  function btn(cls, label, fn, key, more) { return h('button', Object.assign({ type: 'button', class: cls, 'data-key': key, onclick: fn }, more), label); }
  function got(r) { return h('span', { class: 'tt-w__got' }, [D.icon('check', 15, 2.6), 'iPhone đã nhận đủ']); }

  var loop = V.loop(function (dt) {
    if (st.screen === 'recording' || st.screen === 'status' || st.screen === 'stop') { st.t += dt * 60; if (live.clock) live.clock.textContent = time(st.t); return; }
    var r = runs[0]; if (!r || r.sent >= r.chunks) return false;
    r.sent = Math.min(r.chunks, r.sent + dt * Math.max(1.4, r.chunks / 5));
    if (r.sent >= r.chunks && (st.screen === 'sync' || st.screen === 'session')) return show(st.screen);      // vẽ lại: dấu đã nhận, nút xoá mở
    if (live.bar) { live.bar.style.width = r.sent / r.chunks * 100 + '%'; live.count.textContent = Math.floor(r.sent) + '/' + r.chunks; }
    if (live.sent) live.sent.textContent = 'Đã gửi ' + Math.floor(r.sent) + '/' + r.chunks + ' phần';
  }, dev);

  function top(rec) { return h('div', { class: 'tt-w__top' }, [rec ? h('span', { class: 'tt-w__rec' }, 'Đang ghi') : h('span'), h('span', { class: 'tt-num' }, '10:09')]); }
  function dots(i) { return h('span', { class: 'tt-w__dots', 'aria-hidden': 'true' }, [h('i', { class: i ? '' : 'is-on' }), h('i', { class: i ? 'is-on' : '' })]); }
  function start() { Object.assign(st, { t: 0, marks: 0 }); show('recording'); loop.start(); }
  function stop() {
    runs = [{ id: 'new', when: '27/12, 10:09', secs: st.t, chunks: Math.max(1, Math.ceil(st.t / 60)) + 1, sent: 0 }].concat(runs.filter(function (x) { return x === OLD; }));
    show('sync'); loop.start();
  }
  var SCREEN = {
    ready: function () { dev.append(top(), btn('tt-w__big', 'Start', start, 'main'), h('div', { class: 'tt-w__line' }, ['Tay phải · Pin 82%', D.icon('phone', 15)]), dots(0)); },
    recording: function () {
      var n = h('small', { class: 'tt-num' }, st.marks ? String(st.marks) : '');
      live.clock = h('div', { class: 'tt-w__time tt-num' }, time(st.t));
      dev.append(top(true), live.clock, btn('tt-w__big', ['Mark', n], function () { n.textContent = String(++st.marks); }, 'main', { 'aria-label': 'Mark' }), dots(0));
    },
    status: function () {
      dev.append(top(), h('div', { class: 'tt-w__page' }, [h('div', { class: 'tt-w__ok' }, [D.icon('check', 19, 2.8), 'Đang ghi tốt']), h('div', { class: 'tt-w__facts' }, [h('p', null, 'Pin 82%'), h('p', null, 'iPhone đang quay')]), btn('tt-w__big tt-w__big--stop', 'Stop', function () { show('stop'); }, 'main')]), dots(1));
    },
    stop: function () { SCREEN.status(); var under = dev.querySelector('.tt-w__page'); under.inert = true; under.querySelector('button').removeAttribute('data-key'); dev.append(h('div', { class: 'tt-w__ask' }, ['Dừng ghi?', btn('', 'Stop', stop, 'main'), btn('', 'Ghi tiếp', function () { show('status'); }, 'keep')])); },
    sync: function () {
      dev.append(top(), h('div', { class: 'tt-w__page' }, [h('p', { class: 'tt-w__title' }, 'Đồng bộ'), !runs.length && h('p', { class: 'tt-w__facts' }, 'Chưa có buổi nào trên Watch.')].concat(runs.map(function (r) {
        var state = got(r);
        if (r.sent < r.chunks) state = h('span', null, [h('span', { class: 'tt-w__bar' }, live.bar = h('i', { style: 'width: ' + r.sent / r.chunks * 100 + '%' })), live.count = h('span', { class: 'tt-num' }, Math.floor(r.sent) + '/' + r.chunks)]);
        return btn('tt-w__card', [h('span', null, [h('b', null, r.when), spoken(r.secs)]), state], function () { st.open = r; show('session'); }, r.id);
      }))), dots(1));
    },
    session: function () {
      var r = st.open, all = r.sent >= r.chunks;
      dev.append(top(), h('div', { class: 'tt-w__page' }, [h('p', { class: 'tt-w__title' }, 'Buổi'),
        h('div', { class: 'tt-w__card' }, [h('span', null, 'Gửi sang iPhone'), live.sent = h('b', { class: 'tt-num' }, all ? 'iPhone đã nhận đủ' : 'Đã gửi ' + Math.floor(r.sent) + '/' + r.chunks + ' phần')]),
        h('div', { class: 'tt-w__card' }, [h('span', null, 'Đã ghi'), h('b', { class: 'tt-num' }, spoken(r.secs))]),
        all && btn('tt-w__card tt-w__card--del', 'Xoá khỏi Watch', function () { runs = runs.filter(function (x) { return x !== r; }); show(runs.length ? 'sync' : 'ready'); }, 'main')]));
    }
  };
  var NEXT = { ready: 'sync', sync: 'ready', recording: 'status', status: 'recording', stop: 'recording', session: 'sync' };
  function say(s) { return s === 'stop' ? 'status' : s === 'sync' ? runs[0] && runs[0].sent < runs[0].chunks ? 'sync' : 'acked' : s === 'session' ? st.open.sent < st.open.chunks ? 'locked' : 'acked' : s; }
  function show(s) {
    st.screen = s; live = {};
    D.keepFocus(dev, function () { dev.textContent = ''; SCREEN[s](); });
    swap.textContent = s === 'session' ? 'Back' : 'Next page';
    var k = say(s); if (note.getAttribute('data-now') !== k) { note.setAttribute('data-now', k); note.replaceChildren(V.ui.text(fig, k)); }
  }
  swap.addEventListener('click', function () { show(NEXT[st.screen]); });
  show('ready');
  V.hold(note, ['ready', 'recording', 'status', 'sync', 'acked', 'locked'].map(function (k) { return V.ui.text(fig, k).textContent; }));
});
