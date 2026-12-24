/* viz/animate.js — vòng lặp và chuyển tiếp.
   const loop = V.loop((dt, t) => { …; return false để dừng }, el); loop.start(), stop(), toggle(), running.
     el (tuỳ chọn): khung của hình; hình đang ẩn (popup đóng, tab khác) thì tạm đứng, hiện lại thì chạy tiếp.
     Tự dừng khi tab ẩn; dt tính bằng giây, chặn tối đa 0,1 s. Người dùng bật "giảm chuyển động" (V.reduced) thì đừng tự chạy:
     chỉ start khi họ bấm Play.
   V.tween(from, to, ms, fn, ease) → Promise; fn(giá trị) mỗi khung hình. V.ease.inOut / out. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  V.ease = {
    linear: function (t) { return t; },
    out: function (t) { return 1 - Math.pow(1 - t, 3); },
    inOut: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  };
  V.loop = function (fn, el) {
    var id = 0, last = 0, t = 0;
    var api = { running: false };
    function frame(now) {
      var dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (el && !el.getClientRects().length) { id = requestAnimationFrame(frame); return; }
      t += dt;
      if (fn(dt, t) === false) { api.stop(); return; }
      if (api.running) id = requestAnimationFrame(frame);
    }
    api.start = function () { if (api.running) return api; api.running = true; last = 0; id = requestAnimationFrame(frame); return api; };
    api.stop = function () { api.running = false; cancelAnimationFrame(id); return api; };
    api.toggle = function () { return api.running ? api.stop() : api.start(); };
    document.addEventListener('visibilitychange', function () { if (document.hidden) api.stop(); });
    return api;
  };
  V.tween = function (from, to, ms, fn, ease) {
    ease = ease || V.ease.inOut;
    if (V.reduced || !ms) { fn(to); return Promise.resolve(); }
    return new Promise(function (ok) {
      var t0 = performance.now();
      (function step(now) {
        var k = Math.max(0, Math.min(1, (now - t0) / ms));      // khung hình đầu có thể mang mốc trước t0
        fn(from + (to - from) * ease(k));
        if (k < 1) requestAnimationFrame(step); else ok();
      })(t0);
    });
  };
})(window.Kit);
