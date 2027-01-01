/* pages/js/tennis-dashboard-cloud-ui.js — thanh tài khoản ở đầu trang và popup đăng nhập, đăng ký, quên mật khẩu, đặt mật khẩu mới, xoá tài khoản. Lời: texts.account trong pages/data/tennis-dashboard.json.
   TD.account({pick(nguồn), said(loại, chữ)}) → {el, show({open, sync, source, files, fresh})}. source: 'account' hay 'files', dữ liệu đang xem; files: số buổi mở từ file; fresh: tin vừa nhận. */
(function () {
  'use strict';
  var TD = window.TD;

  TD.account = function (o) {
    var U = TD.ui, h = U.h, A = U.T.account, Kit = U.Kit, box = null, title = null;
    var line = h('p', { class: 'td-acct__say' }), news = h('span', { class: 'td-acct__news', role: 'status' }), acts = h('div', { class: 'k-btns' });
    var seg = U.seg('Data shown', [['account', 'From account'], ['files', 'From files']], 'account', o.pick), el = h('section', { class: 'td-acct', 'aria-label': 'Account' }, [h('div', { class: 'td-acct__text' }, [line, news]), seg, acts]);
    var buttons = { out: [U.btn('Sign in', function () { open('signIn'); }, { cls: 'k-btn--primary' }), U.btn('Create account', function () { open('signUp'); })], on: [U.btn('Manage account', function () { open('manage'); })], off: [] }, mode = null;
    seg.hidden = true; line.textContent = A.loading;

    function why(e) { if (!e.code) console.error(e); return A.errors[e.code] || A.errors.other; }
    function time(ms) { return new Date(ms).toLocaleTimeString('en-GB'); }
    function show(s) {
      var user = TD.cloud.user(), y = s.sync, now = !s.open ? 'off' : user ? 'on' : 'out', say;
      if (mode !== now) { mode = now; acts.replaceChildren.apply(acts, buttons[now]); }
      say = now === 'off' ? A.closed : now === 'out' ? A.invite : y.left ? U.say(A.fetching, { n: y.left }) : y.error ? why({ code: y.error }) + (y.at ? ' ' + U.say(A.lastSeen, { time: time(y.at) }) : '') : y.at ? U.say(y.box.sessions.size ? A.seen : A.seenNone, { time: time(y.at) }) : A.loading;
      if (now === 'on' && y.unread) say += ' ' + U.say(A.unread, { n: y.unread });
      line.replaceChildren.apply(line, [user ? h('b', null, user.email) : null, say].filter(Boolean));
      line.classList.toggle('is-bad', now === 'on' && !!y.error);
      if (news.textContent !== s.fresh) { news.textContent = s.fresh; news.classList.toggle('k-chip', !!s.fresh); news.classList.toggle('k-chip--ok', !!s.fresh); }
      seg.hidden = !(user && s.files); seg.set(s.source);
    }

    /* ---------- popup ---------- */
    function open(what, note) {
      if (!box) { box = Kit.modal.create({ title: ' ', body: h('div'), center: true }); box.classList.add('td-acct__box'); title = Kit.$('.k-modal__title', box); }
      title.textContent = { signIn: 'Sign in', signUp: 'Create account', forgot: 'Reset password', password: 'New password', manage: 'Account', sent: 'Check your email', remove: 'Delete account' }[what];
      title.lang = 'en';
      Kit.$('.k-modal__body', box).replaceChildren({ manage: manage, sent: sent, remove: remove }[what] ? { manage: manage, sent: sent, remove: remove }[what](note) : form(what, note));
      if (!box.open) Kit.modal.open(box);
      var first = Kit.$('input', box);
      if (first) setTimeout(function () { first.focus(); }, 60);
    }
    function close() { Kit.modal.close(box); }
    function link(label, to) { return h('button', { class: 'k-btn k-btn--ghost k-btn--sm', type: 'button', lang: 'en', onclick: function () { open(to); } }, label); }
    function field(label, attrs, hint) { return h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label', lang: 'en' }, label), h('input', Object.assign({ class: 'k-input', required: true }, attrs)), hint ? h('span', { class: 'k-control__hint' }, hint) : null]); }
    /** Chạy một việc gọi máy chủ: khoá nút trong lúc chờ, lỗi thì nói ngay dưới ô. */
    function run(button, bad, work, done) {
      bad.textContent = ''; button.disabled = true; button.setAttribute('aria-busy', 'true');
      work().then(done).catch(function (e) { bad.textContent = why(e); }).then(function () { button.disabled = false; button.removeAttribute('aria-busy'); });
    }
    function form(what, note) {
      var F = {
        signIn: { act: 'Sign in', say: A.signIn, email: true, password: 'current-password', links: [['Forgot password?', 'forgot'], ['Create account', 'signUp']], work: TD.cloud.signIn, done: close },
        signUp: { act: 'Create account', say: A.signUp, email: true, password: 'new-password', links: [['I have an account', 'signIn']], work: TD.cloud.signUp, done: function (inside, email) { if (inside) close(); else open('sent', U.say(A.sentConfirm, { email: email })); } },
        forgot: { act: 'Send the link', say: A.forgot, email: true, links: [['Back to sign in', 'signIn']], work: TD.cloud.forget, done: function (r, email) { open('sent', U.say(A.sentReset, { email: email })); } },
        password: { act: 'Save password', say: U.say(A.password, { email: (TD.cloud.user() || {}).email }), password: 'new-password', links: [], work: function (email, password) { return TD.cloud.setPassword(password); }, done: function () { close(); o.said('ok', A.passwordDone); } }
      }[what], bad = h('p', { class: 'td-acct__bad', role: 'alert' }, note || ''), go = h('button', { class: 'k-btn k-btn--primary', type: 'submit', lang: 'en' }, F.act);
      var email = F.email && field('Email', { type: 'email', name: 'email', placeholder: 'you@example.com', autocomplete: 'username', inputmode: 'email', autocapitalize: 'none', spellcheck: 'false' });
      var pass = F.password && field('Password', { type: 'password', name: 'password', placeholder: F.password === 'new-password' ? 'Enter a new password' : 'Enter your password', autocomplete: F.password, minlength: F.password === 'new-password' ? 8 : null }, F.password === 'new-password' ? A.passwordHint : null);
      return h('form', { class: 'td-acct__form', onsubmit: function (e) {
        e.preventDefault();
        var mail = email ? Kit.$('input', email).value.trim() : '', word = pass ? Kit.$('input', pass).value : '';
        run(go, bad, function () { return F.work(mail, word); }, function (r) { F.done(r, mail); });
      } }, [h('p', null, F.say), email || null, pass || null, bad, h('div', { class: 'k-btns' }, [go].concat(F.links.map(function (l) { return link(l[0], l[1]); })))]);
    }
    function sent(text) { return h('div', { class: 'td-acct__form' }, [h('p', null, text), h('div', { class: 'k-btns' }, [link('Back to sign in', 'signIn')])]); }
    function manage() {
      return h('div', { class: 'td-acct__form' }, [h('p', null, [h('b', null, (TD.cloud.user() || {}).email), h('br'), A.manage]),
        h('div', { class: 'k-btns' }, [h('button', { class: 'k-btn', type: 'button', lang: 'en', onclick: function () { TD.cloud.signOut(); close(); } }, 'Sign out'), h('button', { class: 'k-btn', type: 'button', lang: 'en', onclick: function () { open('password'); } }, 'Change password'), h('button', { class: 'k-btn k-btn--danger', type: 'button', lang: 'en', onclick: function () { open('remove'); } }, 'Delete account')])]);
    }
    function remove() {
      var bad = h('p', { class: 'td-acct__bad', role: 'alert' }), yes = h('button', { class: 'k-btn k-btn--danger k-btn--primary', type: 'button', lang: 'en', onclick: function () { run(yes, bad, TD.cloud.remove, function () { close(); o.said('ok', A.removed); }); } }, 'Delete account');
      return h('div', { class: 'td-acct__form' }, [h('p', null, U.say(A.removeAsk, { email: (TD.cloud.user() || {}).email })), bad, h('div', { class: 'k-btns' }, [yes, h('button', { class: 'k-btn', type: 'button', lang: 'en', onclick: close }, 'Keep')])]);
    }
    /** Trang vừa mở từ link trong email. */
    function landed(a) {
      if (a.error === 'other_account') o.said('warn', A.linkOther);
      else if (a.error) open(a.type === 'signup' ? 'signIn' : 'forgot', A.linkOld);
      else if (a.type === 'recovery') open('password');
      else o.said('ok', A.confirmed);
    }
    return { el: el, show: show, landed: landed };
  };
})();
