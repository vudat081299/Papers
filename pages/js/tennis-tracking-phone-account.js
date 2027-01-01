/* pages/js/tennis-tracking-phone-account.js — viz-phone-app: Cài đặt, đăng nhập, đồng ý gửi, tài khoản. Không có ô nhập thật và không gửi gì đi.
   Vẽ theo tennis-tracking/app/Phone/Features/Settings và Features/Account. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var h = Kit.h, D = window.TENNIS.device, P = window.TENNIS.phone, btn = D.btn, EMAIL = 'ban@example.com';
  if (!P) return;
  var st = P.st, SCREEN = P.SCREEN;
  function count() { return st.many ? P.PAST.length + 1 : 1; }
  function page(title, back, kids) { return [h('div', { class: 'tt-p__body tt-plain', tabindex: '0', role: 'region', 'aria-label': title, 'data-home': '' }, kids), h('div', { class: 'tt-band' }), P.nav(title, function () { P.go(back); }, 'Quay lại')]; }
  function big(title, remark) { return h('div', null, [h('h4', { class: 'tt-h2' }, title), P.small(remark)]); }
  function list(key, icon) { return h('ul', { class: 'tt-list is-' + icon }, P.say(key).split(' | ').map(function (t) { return h('li', null, [D.icon(icon, 14, 3), h('span', null, t)]); })); }

  /* Tay cầm vợt, tay đeo Watch: Trái đứng bên trái. */
  function hand(icon, tint, name, key) {
    var now = st[key] || 'right';
    return h('div', { class: 'tt-cell' }, [P.sign(icon, tint), h('span', { class: 'tt-cell__body' }, [h('b', null, name), h('span', { class: 'tt-choice tt-choice--small tt-cell__value', role: 'group', 'aria-label': name }, [['left', 'Trái'], ['right', 'Phải']].map(function (o) {
      return btn('', o[1], function () { var on = {}; on[key] = o[0]; P.go('settings', on); }, key + '-' + o[0], { 'aria-pressed': String(o[0] === now) });
    }))])]);
  }
  /* Dòng mở ra một thực đơn: ô chọn của máy phủ kín dòng. */
  function pace() {
    var row = P.open1('waves', 'Gửi trực tiếp mỗi', null, null, null, { tint: 'blue', value: P.PACES[st.pace][0] + ' giây', end: 'down' });
    row.classList.add('tt-cell--menu');
    row.append(P.pick('tt-cell__pick', 'Gửi trực tiếp mỗi', P.PACES.map(function (p, i) { return [String(i), p[0] + ' giây']; }), String(st.pace), function (i) { P.go('settings', { pace: +i }); }, 'pace'));
    return row;
  }
  SCREEN.settings = function () {
    var detail = !st.email ? P.say('settings-account') : st.sends ? 'Đã lên web hết' : 'Chưa gửi gì lên web';
    return page('Cài đặt', 'home', [
      P.group([P.open1('person', st.email || 'Đăng nhập', detail, function () { P.go('account'); }, 'account', { tint: 'blue' })]),
      P.group([hand('racket', 'jade', 'Tay cầm vợt', 'racket'), hand('applewatch', 'grey', 'Tay đeo Watch', 'wrist')], 'Người chơi'),
      (st.racket || 'right') !== (st.wrist || 'right') && P.small(P.say('other-wrist')),
      P.group([P.open1('heartfill', 'Sức khoẻ', 'Năm sinh, chiều cao, nhịp tim tối đa', function () { P.go('body'); }, 'body', { tint: 'red' })]),
      P.group([P.open1('videofill', 'Cách quay', null, function () { P.go('options', { from: 'settings' }); }, 'options', { tint: 'coral', value: (st.opt.fps || 60) + ' hình/giây' }), pace()],
        'Ghi buổi chơi', P.say('settings-live', P.say('settings-delays').split(' | ')[st.pace])),
      P.group([P.open1('applewatch', 'Đã kết nối với Watch', null, null, null, { tint: 'jade' })], 'Máy')].filter(Boolean));
  };
  function field(name, text) { return h('div', { class: 'tt-field' }, [h('b', null, name), h('p', { class: 'tt-num' }, text)]); }
  function part(kids) { return h('div', { class: 'tt-panel__part' }, kids); }
  SCREEN.body = function () {
    return page('Sức khoẻ', 'settings', [
      P.group([part([field('Năm sinh', '1990'), field('Giới tính', 'Nam'), field('Chiều cao, cm', '172'), field('Cân nặng, kg', '68'), P.small(P.say('settings-body'))])], 'Thông tin sức khoẻ'),
      P.group([part([field('Nhịp tim tối đa của bạn, nếu biết', '190'), h('p', null, 'Đang dùng 190 nhịp mỗi phút.'), P.small(P.say('settings-heart'))])], 'Nhịp tim tối đa')]);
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
    return [P.group([part([big('Đã lên web hết', count() + ' buổi xem được trên máy tính')]), h('div', { class: 'tt-panel__part' }, h('div', { class: 'tt-side tt-value tt-value--row tt-num' }, [h('b', null, 'Đã lên web'), h('span', { class: 'tt-cell__value' }, count() + ' buổi')])),
        part([P.toggle('Tự đồng bộ', st.auto !== false, function () { P.go('account', { auto: st.auto === false }); }, 'auto'), P.small(P.say('account-auto'))])]),
      P.group([part([P.small(P.say('account-open'))])], 'Xem trên máy tính'),
      P.group([P.open1('envelope', 'Email', st.email, null, null, { tint: 'blue' }), P.open1('signout', 'Đăng xuất', null, leave, 'leave', { tint: 'grey', end: '' })], 'Tài khoản', P.say('account-leave'))];
  }
  SCREEN.account = function () { return page('Tài khoản', 'settings', !st.email ? signIn() : st.sends ? account() : consent()).map(function (e, i) { if (!i) e.classList.add('tt-form'); return e; }); };
});
