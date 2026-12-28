/* components/code-block.js — khối code có nhãn và nút Copy (css/components/code-block.css).
   Tự gắn cho .k-codeblock > pre. data-label: nhãn bên trái (mặc định "Code").
   Xuất: Kit.codeBlock.create({label, text}) → Node; Kit.codeBlock.copyButton(() => text) → nút Copy dùng lại được. */
Kit.define('code-block', function (Kit) {
  'use strict';
  function write(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (ok, no) {          // http trong mạng nội bộ: không có Clipboard API
      var t = Kit.h('textarea', { class: 'k-sr', 'aria-hidden': 'true', tabindex: -1 });
      t.value = text; document.body.appendChild(t); t.select();
      var done = document.execCommand('copy'); t.remove();
      if (done) ok(); else no(new Error('copy refused'));
    });
  }
  function copyButton(get) {
    var label = Kit.h('span', { 'aria-live': 'polite' }, Kit.t('Copy')), ico = Kit.h('span', { class: 'k-btn__ico', html: Kit.icon('copy') }), timer;
    var b = Kit.h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button' }, [ico, label]);
    function show(name, text, done) {
      ico.innerHTML = Kit.icon(name); label.textContent = text; b.classList.toggle('is-done', !!done);
      clearTimeout(timer); if (text !== Kit.t('Copy')) timer = setTimeout(function () { show('copy', Kit.t('Copy')); }, 1600);
    }
    b.addEventListener('click', function () { write(get()).then(function () { show('check', Kit.t('Copied'), true); }, function () { show('copy', Kit.t('Copy failed')); }); });
    return b;
  }
  function enhance(box) {
    var pre = Kit.$('pre', box);
    if (!pre || Kit.$('.k-codeblock__bar', box)) return;
    pre.tabIndex = 0;
    box.insertBefore(Kit.h('div', { class: 'k-codeblock__bar' }, [
      Kit.h('span', { class: 'k-label' }, box.getAttribute('data-label') || Kit.t('Code')), copyButton(function () { return pre.textContent; })]), pre);
  }
  return {
    init: function () { Kit.$$('.k-codeblock').forEach(enhance); },
    mount: function (root) { Kit.$$('.k-codeblock', root).forEach(enhance); },
    copyButton: copyButton,
    create: function (o) {
      var box = Kit.h('div', { class: 'k-codeblock', 'data-label': o.label }, Kit.h('pre', null, Kit.h('code', null, o.text)));
      enhance(box);
      return box;
    }
  };
});
