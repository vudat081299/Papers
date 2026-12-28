/* viz/animate.js — vòng lặp và chuyển tiếp.
   const loop = V.loop((dt, t) => { …; return false để dừng }, el); loop.start(), stop(), toggle(), running.
     el: khung của hình; hình khuất (cuộn khỏi màn, popup đóng, đã gỡ khỏi trang) thì ngừng xin khung, hiện lại thì chạy tiếp
       từ chỗ đang đứng; running vẫn là true. Luôn truyền el.
     Tab ẩn cũng nghỉ rồi chạy tiếp như vậy. dt tính bằng giây, chặn tối đa 0,1 s. Người dùng bật "giảm chuyển động" (V.reduced) thì đừng tự chạy:
     chỉ start khi họ bấm Play.
   V.reduced: true / false, theo cài đặt của máy ngay lúc đọc.
   V.tween(from, to, ms, fn, ease) → Promise có thêm cancel(); fn(giá trị) mỗi khung hình. V.ease.linear / out / inOut (mặc định), hoặc hàm t → t.
     Chạy hết: Promise trả true. cancel(): đứng ở giá trị đang có, không gọi fn nữa, Promise trả false. V.reduced hoặc ms = 0: gọi fn(to) một lần, ngay lập tức. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  Object.defineProperty(V, 'reduced', { enumerable: true, get: function () { return calm.matches; } });
  V.ease = {
    linear: function (t) { return t; },
    out: function (t) { return 1 - Math.pow(1 - t, 3); },
    inOut: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  };
  V.loop = function (fn, el) {
    var id = 0, last = 0, t = 0, seen = true, eye = null;
    var api = { running: false };
    function frame(now) {
      var dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      id = 0;
      if (el && !el.getClientRects().length) { ask(); return; }   // vừa bị giấu, eye chưa kịp báo: đừng vẽ ở bề rộng 0
      t += dt;
      if (fn(dt, t) === false) { api.stop(); return; }
      ask();
    }
    function ask() { if (api.running && seen && !id) id = requestAnimationFrame(frame); }
    function rest() { cancelAnimationFrame(id); id = 0; last = 0; }   // last = 0: nối lại thì dt bắt đầu từ 0
    function look(list) {
      seen = list[list.length - 1].isIntersecting;
      if (seen) ask(); else rest();
    }
    api.start = function () {
      if (api.running) return api;
      api.running = true; seen = true; last = 0;
      if (el) { eye = eye || new IntersectionObserver(look); eye.observe(el); }
      ask();
      return api;
    };
    api.stop = function () { api.running = false; rest(); if (eye) eye.disconnect(); return api; };
    api.toggle = function () { return api.running ? api.stop() : api.start(); };
    document.addEventListener('visibilitychange', function () { if (document.hidden) rest(); else ask(); });
    return api;
  };
  V.tween = function (from, to, ms, fn, ease) {
    ease = ease || V.ease.inOut;
    var id = 0, over = false, done, p = new Promise(function (ok) { done = function (all) { if (over) return; over = true; cancelAnimationFrame(id); ok(all); }; }), t0 = performance.now();
    p.cancel = function () { done(false); };
    function step(now) {
      var k = Math.max(0, Math.min(1, (now - t0) / ms));      // khung hình đầu có thể mang mốc trước t0
      fn(from + (to - from) * ease(k));
      if (over) return;
      if (k < 1) id = requestAnimationFrame(step); else done(true);
    }
    if (V.reduced || !ms) { fn(to); done(true); } else step(t0);
    return p;
  };
})(window.Kit);
