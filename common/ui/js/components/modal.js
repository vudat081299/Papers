/* components/modal.js — popup trên <dialog class="k-modal">. Mở: nút [data-k-open="id"]; đóng: [data-k-close], Esc, bấm lớp mờ.
   Trang sau đứng yên khi mở (html.k-lock). Nội dung ngắn vẫn là tấm đáy; muốn hộp giữa thì thêm .k-modal--center.
   Xuất: Kit.modal.open(el|id), close(el|id), create({title, body: Node|string(HTML), center}) → dialog. Phát k:modal {open, el}. */
Kit.define('modal', function (Kit) {
  'use strict';
  function get(x) { return typeof x === 'string' ? document.getElementById(x) : x; }
  var opener = null;
  function open(x) {
    var d = get(x);
    if (!d) return;
    if (d.open) {   // đang đóng dở (hiệu ứng 180 ms): huỷ đóng, giữ popup mở
      if (d.classList.contains('is-closing')) { clearTimeout(d._kClose); d.classList.remove('is-closing'); }
      return;
    }
    opener = document.activeElement;
    d.classList.remove('is-closing');
    d.showModal();
    document.documentElement.classList.add('k-lock');
    var body = Kit.$('.k-modal__body', d); if (body) body.scrollTop = 0;
    if (Kit.math && Kit.math.render) Kit.math.render(d);
    Kit.emit('modal', { open: true, el: d });
  }
  function close(x) {
    var d = get(x);
    if (!d || !d.open || d.classList.contains('is-closing')) return;
    var done = function () {
      d.classList.remove('is-closing'); d.close();
      if (!Kit.$('dialog.k-modal[open]')) document.documentElement.classList.remove('k-lock');
      if (opener && opener.focus) opener.focus({ preventScroll: true });
      Kit.emit('modal', { open: false, el: d });
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
    d.classList.add('is-closing');
    d._kClose = setTimeout(done, 180);
  }
  function wire(d) {
    if (d.dataset.kWired) return;
    d.dataset.kWired = '1';
    if (!d.getAttribute('aria-labelledby')) {
      var t = Kit.$('.k-modal__title', d);
      if (t) { t.id = t.id || Kit.uid('k-modal-title'); d.setAttribute('aria-labelledby', t.id); }
    }
    Kit.$$('.k-modal__head', d).forEach(function (head) {
      if (!Kit.$('[data-k-close]', head)) head.appendChild(Kit.h('button', { class: 'k-icbtn k-icbtn--ghost', type: 'button', 'data-k-close': '', 'aria-label': 'Close', html: Kit.icon('close') }));
    });
    d.addEventListener('cancel', function (e) { e.preventDefault(); close(d); });
    // Lớp mờ: chỉ đóng khi nhấn và thả đều trên lớp mờ (kéo bôi chữ trong popup rồi thả ra ngoài thì không đóng).
    var downOut = false;
    d.addEventListener('pointerdown', function (e) { downOut = e.target === d; });
    d.addEventListener('click', function (e) {
      var out = e.target === d && downOut;
      downOut = false;
      if (out || e.target.closest('[data-k-close]')) close(d);
    });
  }
  function create(o) {
    var body = Kit.h('div', { class: 'k-modal__body' });
    if (typeof o.body === 'string') body.innerHTML = o.body; else if (o.body) body.appendChild(o.body);
    var d = Kit.h('dialog', { class: 'k-modal' + (o.center ? ' k-modal--center' : '') }, Kit.h('div', { class: 'k-modal__panel' }, [
      Kit.h('div', { class: 'k-modal__head' }, Kit.h('h2', { class: 'k-modal__title' }, o.title || '')), body
    ]));
    document.body.appendChild(d);
    wire(d);
    return d;
  }
  return {
    open: open, close: close, create: create,
    init: function () {
      Kit.$$('dialog.k-modal').forEach(wire);
      document.addEventListener('click', function (e) {
        var b = e.target.closest('[data-k-open]');
        if (!b) return;
        e.preventDefault();
        var d = get(b.getAttribute('data-k-open'));
        if (d) { wire(d); open(d); } else console.warn('Kit.modal: no dialog #' + b.getAttribute('data-k-open'));
      });
      Kit.$$('[data-k-open]').forEach(function (b) { b.setAttribute('aria-haspopup', 'dialog'); });
    }
  };
});
