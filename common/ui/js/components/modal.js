/* components/modal.js — popup trên <dialog class="k-modal">. Mở: nút [data-k-open="id"]; đóng: [data-k-close], Esc, bấm lớp mờ.
   Trang sau đứng yên khi mở (html.k-lock; chỗ của thanh cuộn được giữ nên không giật ngang).
   Dáng: đo chiều cao trước khi vẽ. Dưới 45% màn → hộp giữa (.k-modal--center), còn lại là tấm đáy. Ép dáng: viết sẵn .k-modal--center,
   hoặc data-k-modal="sheet | center". Popup rộng, chứa hình: .k-modal--wide. Lật nhiều nội dung mà khung đứng yên: .k-modal--fixed.
   Xuất: Kit.modal.open(el|id), close(el|id), create({title, body: Node|string(HTML), center, sheet, wide, fixed, foot: Node}) → dialog,
   confirm({title, text | body, safe, action, destructive, run, fail}) → Promise<boolean>: hỏi trước khi làm một việc.
   Nút có autofocus được chọn sẵn khi mở: Enter là bấm nó, nên đặt ở nút an toàn. Phát k:modal {open, el}. */
Kit.define('modal', function (Kit) {
  'use strict';
  var SHORT = .45, bound = false;
  function get(x) { return typeof x === 'string' ? document.getElementById(x) : x; }
  function shape(d) {
    var force = d.getAttribute('data-k-modal');
    if (force) { d.classList.toggle('k-modal--center', force === 'center'); return; }
    var card = Kit.$('.k-modal__panel', d), body = Kit.$('.k-modal__body', d);
    if (!card || !body) return;
    d.classList.remove('k-modal--center');
    d.classList.toggle('k-modal--center', card.offsetHeight - body.clientHeight + body.scrollHeight < innerHeight * SHORT);
  }
  function open(x) {
    var d = get(x);
    if (!d) return;
    wire(d);
    if (d.open) {   // đang đóng dở: huỷ đóng, giữ popup mở
      if (d.classList.contains('is-closing')) { d._kCancel(); d.classList.remove('is-closing'); }
      return;
    }
    d._kOpener = document.activeElement;
    d.classList.remove('is-closing');
    d.classList.add('is-measure');
    document.documentElement.classList.add('k-lock');
    d.showModal();
    d.scrollTop = 0;   // showModal focus nút × và cuộn lớp phủ tới nó: tấm đang đợi dưới đáy màn (gallery.js) bị lôi lên giữa chừng
    // Trình duyệt đưa focus vào nút × đầu tiên, mở bằng phím thì × có vòng: đưa focus về chính popup, Tab tới × mới có vòng.
    var at = document.activeElement;
    if (at && at.hasAttribute('data-k-close') && !at.autofocus) { d.tabIndex = -1; d.focus({ preventScroll: true }); }
    if (Kit.math && Kit.math.render) Kit.math.render(d);
    var body = Kit.$('.k-modal__body', d); if (body) body.scrollTop = 0;
    shape(d);
    d.classList.remove('is-measure');
    watch(d);
    Kit.emit('modal', { open: true, el: d });
  }
  /* Popup bị gỡ khỏi trang khi đang mở: đóng hẳn, để trang sau cuộn lại được. */
  function watch(d) {
    var o = d._kWatch = d._kWatch || new MutationObserver(function () { if (!d.isConnected && d.open) d.close(); });
    o.observe(document.documentElement, { childList: true, subtree: true });
  }
  function close(x) {
    var d = get(x);
    if (!d || !d.open || d.classList.contains('is-closing')) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return d.close();
    var card = Kit.$('.k-modal__panel', d) || d;
    var done = function (e) { if (e && e.target !== card) return; d._kCancel(); d.close(); };   // animationend của phần tử con nổi lên tới đây
    var timer = setTimeout(done, 400);
    d._kCancel = function () { clearTimeout(timer); card.removeEventListener('animationend', done); };
    d.classList.add('is-closing');
    card.addEventListener('animationend', done);
  }
  /* Dọn ở sự kiện close: trình duyệt cũng tự đóng dialog được (Esc hai lần liền, form method=dialog). */
  function closed(d) {
    if (d._kWatch) d._kWatch.disconnect();
    d.classList.remove('is-closing');
    if (!Kit.$('dialog.k-modal[open]')) document.documentElement.classList.remove('k-lock');
    var o = d._kOpener; d._kOpener = null;
    if (o && o.focus && o.isConnected) o.focus({ preventScroll: true });
    Kit.emit('modal', { open: false, el: d });
  }
  function wire(d) {
    if (d.dataset.kWired) return;
    d.dataset.kWired = '1';
    if (d.classList.contains('k-modal--center') && !d.hasAttribute('data-k-modal')) d.setAttribute('data-k-modal', 'center');
    if (!d.getAttribute('aria-labelledby')) {
      var t = Kit.$('.k-modal__title', d);
      if (t) { t.id = t.id || Kit.uid('k-modal-title'); d.setAttribute('aria-labelledby', t.id); }
    }
    Kit.$$('.k-modal__head', d).forEach(function (head) {
      if (!Kit.$('[data-k-close]', head)) head.appendChild(Kit.h('button', { class: 'k-icbtn k-icbtn--ghost', type: 'button', 'data-k-close': '', 'aria-label': Kit.t('Close'), html: Kit.icon('close') }));
    });
    d.addEventListener('cancel', function (e) { if (e.target === d) { e.preventDefault(); close(d); } });
    d.addEventListener('close', function (e) { if (e.target === d) closed(d); });
    // Lớp mờ: chỉ đóng khi nhấn và thả đều trên lớp mờ (kéo bôi chữ trong popup rồi thả ra ngoài thì không đóng).
    var downOut = false;
    d.addEventListener('pointerdown', function (e) { downOut = e.target === d; });
    d.addEventListener('click', function (e) {
      var out = e.target === d && downOut;
      downOut = false;
      var x = e.target.closest('[data-k-close]');
      if (out || x && x.closest('dialog') === d) close(d);   // nút × của popup lồng bên trong không đóng popup ngoài
    });
  }
  function create(o) {
    var body = Kit.h('div', { class: 'k-modal__body' });
    if (typeof o.body === 'string') body.innerHTML = o.body; else if (o.body) body.appendChild(o.body);
    var d = Kit.h('dialog', { class: 'k-modal' + (o.center ? ' k-modal--center' : '') + (o.wide ? ' k-modal--wide' : '') + (o.fixed ? ' k-modal--fixed' : ''), 'data-k-modal': o.sheet ? 'sheet' : null }, Kit.h('div', { class: 'k-modal__panel' }, [
      Kit.h('div', { class: 'k-modal__head' }, Kit.h('h2', { class: 'k-modal__title' }, o.title || '')), body, o.foot ? Kit.h('div', { class: 'k-modal__foot' }, o.foot) : null
    ]));
    document.body.appendChild(d);
    wire(d);
    return d;
  }
  /* Hỏi một câu hai nút. safe được chọn sẵn; Esc, nút ×, lớp mờ cũng là safe. run trả về Promise thì popup chờ nó, hỏng thì ở lại với lời của fail. */
  function confirm(o) {
    return new Promise(function (answer) {
      var done = false, bad = Kit.h('p', { class: 'k-modal__bad', role: 'alert' }),
        safe = Kit.h('button', { class: 'k-btn', type: 'button', autofocus: true, 'data-k-close': '' }, o.safe || Kit.t('Cancel')),
        act = Kit.h('button', { class: 'k-btn k-btn--primary' + (o.destructive ? ' k-btn--danger' : ''), type: 'button', onclick: go }, o.action),
        d = create({ title: o.title, center: true, body: Kit.h('div', null, [o.body || Kit.h('p', null, o.text || ''), bad]), foot: Kit.h('div', { class: 'k-btns' }, [safe, act]) });
      function yes() { done = true; close(d); }
      function go() {
        if (!o.run) return yes();
        bad.textContent = ''; act.disabled = true; act.setAttribute('aria-busy', 'true');
        new Promise(function (ok) { ok(o.run()); }).then(yes, function (e) {
          act.disabled = false; act.removeAttribute('aria-busy');
          bad.textContent = o.fail ? o.fail(e) : e && e.message || String(e);
        });
      }
      d.addEventListener('close', function (e) { if (e.target === d) { d.remove(); answer(done); } });
      open(d);
    });
  }
  function mount(root) {
    Kit.$$('dialog.k-modal', root).forEach(wire);
    Kit.$$('[data-k-open]', root).forEach(function (b) { b.setAttribute('aria-haspopup', 'dialog'); });
  }
  return {
    open: open, close: close, create: create, confirm: confirm, mount: mount,
    init: function () {
      mount();
      if (bound) return;
      bound = true;
      document.addEventListener('click', function (e) {
        var b = e.target.closest('[data-k-open]');
        if (!b) return;
        e.preventDefault();
        var d = get(b.getAttribute('data-k-open'));
        if (d) open(d); else console.warn('Kit.modal: no dialog #' + b.getAttribute('data-k-open'));
      });
    }
  };
});
