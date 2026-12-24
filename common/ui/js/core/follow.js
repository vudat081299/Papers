/* core/follow.js — hình có đi theo chuột khi chỉ lướt qua không.
   'hover' (mặc định): lướt chuột là điểm, vạch, thẻ số đi theo. 'hold': lướt qua không có gì xảy ra; nhấn giữ rồi kéo mới đi theo. Ngón tay luôn là kéo, bàn phím không đổi.
   Đặt cho cả trang, một mục hay một hình: <html data-k-follow="hold">, <figure data-k-follow="hold">; thẻ gần nhất thắng.
   Người đọc tự chọn: nút [data-k-follow-toggle] (để trống thì kit vẽ icon), nhớ ở localStorage 'hub-follow'; lựa chọn này thắng, chỉ trên trang có nút.
   Xuất: Kit.follow(e, el) → bool, hỏi ở đầu mọi listener pointermove / pointerenter làm hình đổi; Kit.follow.mode(el), Kit.follow.set('hover' | 'hold' | null). */
(function (Kit) {
  'use strict';
  var KEY = 'hub-follow', FIG = 'figure, .k-viz', root = document.documentElement, own = root.getAttribute('data-k-follow'), chosen = null, down = null;
  function known(v) { return v === 'hold' || v === 'hover' ? v : null; }
  function mode(el) {
    if (chosen) return chosen;
    var a = el && el.closest && el.closest('[data-k-follow]');
    return known(a && a.getAttribute('data-k-follow')) || 'hover';
  }
  Kit.follow = function (e, el) {
    el = el || e.currentTarget;
    if (e.type === 'pointerdown') return !e.button;
    if (e.pointerType && e.pointerType !== 'mouse') return e.type !== 'pointermove' || !!e.buttons;
    if (mode(el) === 'hover') return true;
    var box = el.closest(FIG) || el;
    return !!(e.buttons & 1) && !!down && box.contains(down);   // nhấn từ trong chính hình này: kéo bôi đen chữ ngang qua thì không tính
  };
  addEventListener('pointerdown', function (e) { down = e.button ? null : e.target.closest(FIG) || e.target; }, true);   // giữ khung hình, vì hình có thể vẽ lại phần vừa nhấn
  addEventListener('pointerup', function () { down = null; }, true);
  addEventListener('pointercancel', function () { down = null; }, true);

  function put(v) {
    chosen = known(v);
    if (chosen || own) root.setAttribute('data-k-follow', chosen || own); else root.removeAttribute('data-k-follow');
    Kit.$$('[data-k-follow-toggle]').forEach(function (b) { b.setAttribute('aria-pressed', String(mode(root) === 'hold')); });
  }
  Kit.follow.mode = mode;
  Kit.follow.set = function (v) { if (known(v)) Kit.store.set(KEY, v); else Kit.store.remove(KEY); put(v); };
  function init() {
    var btns = Kit.$$('[data-k-follow-toggle]');
    if (!btns.length) return;
    btns.forEach(function (b) {
      if (!b.innerHTML.trim()) b.innerHTML = Kit.icon('press');
      b.title = Kit.t('Charts move only while pressed');
      b.setAttribute('aria-label', b.title);
      b.addEventListener('click', function () { Kit.follow.set(mode(root) === 'hold' ? 'hover' : 'hold'); });
    });
    put(Kit.store.get(KEY));
    addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) put(Kit.store.get(KEY)); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window.Kit);
