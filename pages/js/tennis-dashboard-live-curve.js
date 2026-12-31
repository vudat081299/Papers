/* pages/js/tennis-dashboard-live-curve.js — đường tốc độ cổ tay chạy từ phải sang trái. Mỗi lần hỏi mang ít nhất 3 giây cuối; hình vẽ trễ một chút, lâu hơn nhịp gửi của Watch, nên luôn có sẵn số để chạy tiếp, không giật giữa hai lần hỏi.
   TD.ui.liveCurve() → {el, feed(dòng live, thời điểm nhận), stop()}. Máy đặt giảm chuyển động: hình đứng yên, vẽ lại mỗi 2 giây. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, SPAN = 8, STILL = 2000;

  U.liveCurve = function () {
    var h = U.h, el = h('div', { class: 'td-live__curve' }), cv = null, buf = [], marks = [], who = null, ahead = null, head = null, last = 0, frame = 0, drawn = 0, top = 1200, delay = 1.1;
    var calm = matchMedia('(prefers-reduced-motion: reduce)');
    function reset(id) { who = id; buf = []; marks = []; ahead = head = null; top = 1200; }

    function feed(now, at) {
      if (who !== now.session) reset(now.session);
      marks = now.strokes; delay = .86 + 1.2 * now.every;                                      // đủ cho một gói, một lần hỏi và một chút tới muộn
      if (now.curve) {
        var c = now.curve, from = c.to - (c.v.length - 1) * c.step, lead = c.to - at / 1000;
        while (buf.length && buf[buf.length - 1].t > from - c.step / 2) buf.pop();             // bản tới sau đầy đủ hơn thì thắng
        c.v.forEach(function (v, i) { buf.push({ t: from + i * c.step, v: v }); });
        while (buf.length && buf[0].t < c.to - SPAN - 3 - 2 * delay) buf.shift();
        ahead = ahead == null || Math.abs(lead - ahead) > Math.max(2, delay) ? lead : ahead + (lead - ahead) * (now.every >= 1 && lead > ahead ? .5 : .1);   // giờ của cảm biến so với đồng hồ máy này, lọc phần mạng nhanh chậm
      }
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
    }
    function step(ms) {
      frame = requestAnimationFrame(step);
      var dt = Math.min(.1, (ms - last) / 1000); last = ms;
      if (ahead == null || !el.isConnected) return;
      var want = ms / 1000 + ahead - delay;
      if (head == null || Math.abs(want - head) > 1.5) head = want; else head += dt * (1 + U.Kit.clamp((want - head) * .8, -.4, .4));   // đuổi kịp bằng cách chạy nhanh chậm hơn, không nhảy
      if (buf.length) head = Math.min(head, buf[buf.length - 1].t);                           // hết số mới (nghỉ, mất tín hiệu, hết phiên): đứng lại, không trôi thành hình trống
      if (calm.matches && ms - drawn < STILL) return;
      drawn = ms; draw();
    }
    function draw() {
      if (!cv) { cv = U.V.canvas(el, { h: 10, label: 'Wrist speed, live' }); cv.onResize = draw; }
      if (cv.w < 2) return;
      var c = cv.ctx, w = cv.w, H = cv.h, col = U.colors(cv.canvas), base = H - 2, x = U.V.linear([head - SPAN, head], [0, w]), peak = 1200, on = false, open = 0;
      buf.forEach(function (p) { if (p.t >= head - SPAN && p.t <= head && p.v > peak) peak = p.v; });
      top += (Math.ceil(peak * 1.12 / 200) * 200 - top) * (calm.matches ? 1 : .12);
      var y = U.V.linear([0, top], [base, 10]);
      c.clearRect(0, 0, w, H);
      c.strokeStyle = col.grid; c.lineWidth = 1; c.fillStyle = col.ink3; c.font = w > 1400 ? col.mono.replace('11px', '16px') : col.mono; c.textAlign = 'left';
      for (var v = 500; v < top; v += 500) { c.beginPath(); c.moveTo(0, y(v)); c.lineTo(w, y(v)); c.stroke(); c.fillText(U.int(v), 4, y(v) - 5); }
      function shape() {                                                                       // một đoạn liền; chỗ mất mẫu thì đứt
        c.beginPath(); on = false;
        buf.forEach(function (p) {
          if (p.t < head - SPAN - .1 || p.t > head) return;
          if (p.v == null) { if (on) close(); on = false; return; }
          if (on) c.lineTo(x(p.t), y(p.v)); else { open = x(p.t); c.moveTo(open, y(p.v)); }
          on = true; end = x(p.t);
        });
        if (on) close();
      }
      var end = 0, fill = true;
      function close() { if (fill) { c.lineTo(end, base); c.lineTo(open, base); c.closePath(); } }
      c.fillStyle = col.c1; c.globalAlpha = .16; shape(); c.fill(); c.globalAlpha = 1;
      fill = false; c.strokeStyle = col.c1; c.lineWidth = w > 1400 ? 4 : 3; c.lineJoin = 'round'; shape(); c.stroke();
      marks.forEach(function (s) {
        if (s.t == null || s.swing == null || s.t < head - SPAN || s.t > head) return;
        var px = x(s.t), py = y(Math.min(top, s.swing));
        c.fillStyle = col.v.hot; c.beginPath(); c.arc(px, py, w > 1400 ? 8 : 6, 0, 7); c.fill();
      });
      c.strokeStyle = col.axis; c.lineWidth = 1; c.beginPath(); c.moveTo(0, base); c.lineTo(w, base); c.stroke();
    }
    return { el: el, feed: feed, stop: function () { cancelAnimationFrame(frame); frame = 0; } };
  };
})();
