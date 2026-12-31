/* pages/js/tennis-tracking-phone-account.js — viz-phone-app: Cài đặt, đăng nhập, đồng ý gửi, tài khoản. Không có ô nhập thật và không gửi gì đi.
   Vẽ theo tennis-tracking/app/Phone/Features/Settings và Features/Account. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var h = Kit.h, D = window.TENNIS.device, P = window.TENNIS.phone, btn = D.btn, EMAIL = 'ban@example.com';
  if (!P) return;
  var st = P.st, SCREEN = P.SCREEN;
  function count() { return st.many ? P.PAST.length + 1 : 1; }
  function page(title, back, kids) { return [h('div', { class: 'tt-p__body tt-plain', tabindex: '0', role: 'region', 'aria-label': title, 'data-home': '' }, kids), h('div', { class: 'tt-band' }), P.nav(title, function () { P.go(back); }, 'Quay lại')]; }
  function value(name, v) { return h('div', { class: 'tt-side tt-value tt-num' }, [h('span', null, name), h('b', null, v)]); }
  function big(title, remark) { return h('div', null, [h('h4', { class: 'tt-h2' }, title), P.small(remark)]); }
  function list(key, icon) { return h('ul', { class: 'tt-list is-' + icon }, P.say(key).split(' | ').map(function (t) { return h('li', null, [D.icon(icon, 14, 3), h('span', null, t)]); })); }

  SCREEN.settings = function () {
    var detail = !st.email ? P.say('settings-account') : st.sends ? 'Đã lên web hết' : 'Chưa gửi gì lên web';
    return page('Cài đặt', 'home', [P.part([value('Tay cầm vợt', 'Phải'), value('Tay đeo Watch', 'Phải')], 'Người chơi'),
      P.part([P.open1('video', 'Cách quay', null, function () { P.go('options', { from: 'settings' }); }, 'options')], 'Quay video'),
      P.part([P.choice('Nhịp gửi trực tiếp', P.PACES.map(function (p, i) { return [i, p[0] + ' giây']; }), st.pace, function (i) { P.go('settings', { pace: i }); }, 'pace'), P.small(P.say('settings-live', P.say('settings-delays').split(' | ')[st.pace]))], 'Xem trực tiếp'),
      P.part([value('Năm sinh', '1990'), value('Giới tính', 'Nam'), value('Chiều cao', '172 cm'), value('Cân nặng', '68 kg'), P.small(P.say('settings-body'))], 'Thông tin sức khoẻ'),
      P.part([P.open1('cloud', st.email || 'Xem số liệu trên web', detail, function () { P.go('account'); }, 'account')], 'Tài khoản'),
      P.part([value('Watch', 'Đã nối'), P.small(P.say('settings-place'))], 'Máy')]);
  };
  function signIn() {
    return [big('Đăng nhập', P.say('account-why')), h('div', { class: 'tt-field' }, [h('b', null, 'Email'), h('p', null, EMAIL)]), h('div', { class: 'tt-field' }, [h('b', null, 'Mật khẩu'), h('p', null, '••••••••••')]),
      btn('tt-btn', 'Đăng nhập', function () { P.go('account', { email: EMAIL }); }, 'main'), P.small(P.say('account-new'))];
  }
  function leave() { P.go('account', { email: null, sends: false }); }
  function consent() {
    return [big('Gửi số liệu lên web?', 'Đã đăng nhập: ' + st.email), P.part([list('sent', 'check')], 'Có gửi'), P.part([list('kept', 'close')], 'Không gửi'),
      btn('tt-btn', 'Đồng ý gửi', function () { P.go('account', { sends: true }); }, 'main'), btn('tt-link', 'Không gửi, đăng xuất', leave, 'leave')];
  }
  function account() {
    return [P.part([big('Đã lên web hết', count() + ' buổi xem được trên máy tính'), value('Đã lên web', count() + ' buổi'), P.toggle('Tự đồng bộ', st.auto !== false, function () { P.go('account', { auto: st.auto === false }); }, 'auto'), P.small(P.say('account-auto'))]),
      P.part([P.small(P.say('account-open'))], 'Xem trên máy tính'), P.part([value('Email', st.email), btn('tt-link', 'Đăng xuất', leave, 'leave'), P.small(P.say('account-leave'))], 'Tài khoản')];
  }
  SCREEN.account = function () { return page('Tài khoản', 'settings', !st.email ? signIn() : st.sends ? account() : consent()).map(function (e, i) { if (!i) e.classList.add('tt-form'); return e; }); };
});
