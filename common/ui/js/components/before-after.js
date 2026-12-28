/* components/before-after.js — hai ảnh cùng khung hình chồng lên nhau, thanh kéo ở giữa (css/components/before-after.css).
   <figure class="k-ba" data-before="1990" data-after="2020" data-start="50"><img alt="…"><img alt="…"><figcaption>…</figcaption></figure>
   Hai ảnh cùng tỉ lệ. Kéo, bấm, hoặc phím mũi tên (input range trong suốt phủ khung). Chưa có JS: hai ảnh đứng nối nhau. */
Kit.define('before-after', function (Kit) {
  'use strict';
  function setup(f) {
    var im = Kit.$$(':scope > img, :scope > svg, :scope > picture', f);
    if (im.length < 2 || Kit.$('.k-ba__frame', f)) return;
    var a = f.getAttribute('data-before') || Kit.t('Before'), b = f.getAttribute('data-after') || Kit.t('After'), v = f.getAttribute('data-start') || '50';
    var r = Kit.h('input', { class: 'k-ba__range', type: 'range', min: 0, max: 100, step: 1, value: v, 'aria-label': a + ' / ' + b });
    var frame = Kit.h('div', { class: 'k-ba__frame' });
    f.insertBefore(frame, im[0]);
    im[0].classList.add('k-ba__a'); im[1].classList.add('k-ba__b');
    Kit.$$('img', frame.parentNode).forEach(function (i) { i.draggable = false; });
    frame.append(im[1], im[0], Kit.h('span', { class: 'k-chip k-chip--float k-ba__tag k-ba__tag--a' }, a), Kit.h('span', { class: 'k-chip k-chip--float k-ba__tag k-ba__tag--b' }, b), r,
      Kit.h('span', { class: 'k-ba__bar', 'aria-hidden': 'true', html: '<i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 7-5 5 5 5M15 7l5 5-5 5"/></svg></i>' }));
    function sync() {
      frame.style.setProperty('--p', r.value + '%');
      var x = frame.clientWidth * r.value / 100, ta = Kit.$('.k-ba__tag--a', frame), tb = Kit.$('.k-ba__tag--b', frame);   // nhãn bị thanh kéo đè thì ẩn
      frame.classList.toggle('is-a', x > tb.offsetLeft - 4); frame.classList.toggle('is-b', x < ta.offsetLeft + ta.offsetWidth + 4);
      r.setAttribute('aria-valuetext', r.value + '% ' + a);
    }
    r.addEventListener('input', sync);
    /* Tự đặt vị trí theo con trỏ: nút của range lệch nửa bề rộng ở hai đầu, thanh vẽ thì không. */
    function at(e) { var q = frame.getBoundingClientRect(); r.value = Math.round(100 * Kit.clamp((e.clientX - q.left) / q.width, 0, 1)); sync(); }
    r.addEventListener('pointerdown', function (e) { if (e.button) return; e.preventDefault(); r.focus({ preventScroll: true }); r.setPointerCapture(e.pointerId); r._on = true; at(e); });
    r.addEventListener('pointermove', function (e) { if (r._on) at(e); });
    ['lostpointercapture', 'pointercancel'].forEach(function (n) { r.addEventListener(n, function () { r._on = false; }); });
    new ResizeObserver(sync).observe(frame);
  }
  function all(root) { Kit.$$('.k-ba', root).forEach(setup); }
  return { init: function () { all(); }, mount: all };
});
