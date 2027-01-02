/* pages/js/tennis-dashboard-timeline.js — thẻ “When did I miss?”: mọi cú của một buổi theo giờ, mỗi loại một hàng. Cú hỏng đậm và màu san hô, cú vào nhạt; nền xám là đoạn có bóng; dưới cùng là nhịp tim. Kéo ngang để phóng to.
   TD.ui.timeline(card) → {update(buổi, trials của answers), draw()}. Lượt thử new, old chỉ ghi khi thử nghiệm đã xong: biết sớm lượt nào là cách mới thì đếm được kết quả sớm. */
(function () {
  'use strict';
  // SMALL: loại cú ít hơn từng này phần thì vào hàng chung. GAP: nhịp tim cách nhau quá từng này giây thì đường đứt
  var TD = window.TD, U = TD.ui, S = TD.stats, I = TD.insight, LANE = 38, BEAT = 62, AX = 24, BLK = 20, SMALL = .08, GAP = 30;

  /** [nhỏ nhất, lớn nhất]. Vòng lặp, vì nhịp tim cả buổi có thể quá số tham số mà Math.min.apply nhận. */
  function span(v) { return v.reduce(function (a, x) { return [Math.min(a[0], x), Math.max(a[1], x)]; }, [Infinity, -Infinity]); }

  U.timeline = function (card) {
    var h = U.h, T = U.T, L = T.time, ses = null, list = [], lanes = [], rated = false, open = [], win = [0, 1], pts = [], drag = null, cv = null, scale = null;
    var heads = h('div', { class: 'td-heads td-heads--time', lang: 'en' }), plot = h('div'), wrap = h('div', { class: 'td-rows td-rows--time' }, [heads, plot]);
    var inn = U.btn('Zoom in', function () { zoom(.5); }), out = U.btn('Zoom out', function () { zoom(2); }),
      all = U.btn('Whole session', function () { go(0, ses.duration); });
    card.tools.append(all, out, inn);                                                      // Zoom in đứng ngoài cùng: hai nút kia ẩn, hiện mà nó không dời chỗ
    function top() { return ses.blocks.length ? BLK : 0; }
    function height() { return top() + lanes.length * LANE + (ses.heart ? BEAT : 0) + AX; }
    function missed(s) { return I.miss(s) === 1; }
    function go(a, b) {
      var full = Math.max(1, ses.duration), len = Math.min(full, Math.max(20, b - a));
      a = Math.max(0, Math.min(full - len, a)); win = [a, a + len];
      out.hidden = all.hidden = len >= full - .5; inn.disabled = len <= 20;
      cv.draw();
    }
    function zoom(k) {
      var sel = TD.app.sel, mid = sel && sel.t >= win[0] && sel.t <= win[1] ? sel.t : (win[0] + win[1]) / 2, half = (win[1] - win[0]) * k / 2; go(mid - half, mid + half);
    }
    function laneOf(s) { for (var i = 0; i < lanes.length; i++) if (lanes[i].kinds.indexOf(s.kind) >= 0) return i; return 0; }
    function sort() {
      var n = S.countBy(list, 'kind'), kinds = U.kindsIn(list), big = kinds.filter(function (k) { return n[k] >= SMALL * list.length; }),
        small = kinds.filter(function (k) { return big.indexOf(k) < 0; });
      lanes = big.map(function (k) { return { name: U.KIND[k].label, color: U.KIND[k].color, kinds: [k], n: n[k] }; });
      if (small.length === 1) lanes.push({ name: U.KIND[small[0]].label, color: U.KIND[small[0]].color, kinds: small, n: n[small[0]] });
      else if (small.length) lanes.push({ name: 'Other strokes', kinds: small, n: small.reduce(function (a, k) { return a + n[k]; }, 0) });
    }
    function draw(c, w, H, col) {
      var x = scale = U.V.linear(win, [8, w - 8]), base = H - AX, y0 = top(), sel = TD.app.sel, hit = null;
      pts = []; c.font = col.mono;
      (ses.plays || []).forEach(function (p) {
        var a = Math.max(0, x(p.from)), b = Math.min(w, x(p.to));
        if (b <= 0 || a >= w) return;
        c.fillStyle = col.ink; c.globalAlpha = p.sure ? .065 : .03; c.fillRect(a, y0, Math.max(1, b - a), base - y0); c.globalAlpha = 1;
      });
      ses.blocks.forEach(function (b) {
        var p = Math.max(0, x(b.from)), q = Math.min(w, x(b.to)), arm = open.indexOf(b.trial) < 0 && (b.arm === 'new' || b.arm === 'old') ? b.arm : '';
        if (q <= 0 || p >= w) return;
        c.fillStyle = col.ink3; c.globalAlpha = arm === 'new' ? .9 : .35; c.fillRect(p + 1, y0 - 4, Math.max(1, q - p - 2), 2); c.globalAlpha = 1;
        c.textAlign = 'left'; var name = arm || (b.trial ? 'trial' : b.drill || '');
        if (c.measureText(name).width < q - p - 6) c.fillText(name, p + 2, 11);
      });
      var tick = [10, 15, 30, 60, 120, 300, 600, 900, 1200, 1800, 3600].filter(function (s) { return x(win[0] + s) - x(win[0]) >= 58; })[0] || 3600;
      c.textAlign = 'center'; c.lineWidth = 1;
      for (var t = Math.ceil(win[0] / tick) * tick; t <= win[1]; t += tick) {
        c.fillStyle = col.ink3; c.fillText(U.clock(t), Math.min(w - 16, Math.max(16, x(t))), base + 16);
      }
      if (ses.heart) beat(c, x, base, col);
      c.strokeStyle = col.axis; c.beginPath(); c.moveTo(0, base); c.lineTo(w, base); c.stroke();
      var bad = [];
      list.forEach(function (s) {
        if (s.t < win[0] || s.t > win[1]) return;
        var q = { s: s, x: x(s.t), y: y0 + laneOf(s) * LANE + LANE / 2 + ((s.i * .618034) % 1 - .5) * 15 };
        if (s === sel) hit = q; else if (missed(s)) bad.push(q); else {
          c.globalAlpha = rated ? .5 : .8; c.fillStyle = c.strokeStyle = col.kind[s.kind];
          if (rated) U.mark(c, s.outcome, q.x, q.y, 3.2, col.kind[s.kind], col.bg); else { c.beginPath(); c.arc(q.x, q.y, 3.4, 0, 7); c.fill(); }
          c.globalAlpha = 1;
        }
        pts.push(q);
      });
      bad.forEach(function (q) { c.beginPath(); c.arc(q.x, q.y, 7, 0, 7); c.fillStyle = col.bg; c.fill(); U.mark(c, q.s.outcome, q.x, q.y, 5, col.miss, col.bg); });
      if (hit) {
        c.strokeStyle = col.ink; c.lineWidth = 1.5; c.beginPath(); c.moveTo(hit.x, y0); c.lineTo(hit.x, base); c.stroke(); U.ring(c, sel, hit.x, hit.y, 4.5, col);
      }
      if (drag) { c.fillStyle = col.ink; c.globalAlpha = .1; c.fillRect(Math.min(drag[0], drag[1]), 0, Math.abs(drag[1] - drag[0]), base); c.globalAlpha = 1; }
    }
    function beat(c, x, base, col) {
      var q = ses.heart, ends = span(q.bpm), lo = ends[0], hi = ends[1], y = U.V.linear([Math.min(lo, hi - 30), hi], [base - 8, base - BEAT + 12]),
        on = false, last = 0;
      c.strokeStyle = col.ink3; c.lineWidth = 1.6; c.lineJoin = 'round'; c.beginPath();
      q.t.forEach(function (t, i) {
        if (t < win[0] - GAP || t > win[1] + GAP) { on = false; return; } if (on && t - last <= GAP) c.lineTo(x(t), y(q.bpm[i])); else c.moveTo(x(t), y(q.bpm[i]));
        on = true; last = t;
      });
      c.stroke();
    }
    return {
      update: function (session, trials) {
        var fresh = !ses || ses.id !== session.id, bad;
        ses = session; list = ses.strokes; rated = list.some(function (s) { return I.miss(s) != null; }); bad = list.filter(missed);
        open = ses.blocks.map(function (b) { return b.trial; }).filter(function (id) {
          return id && !(trials || []).some(function (t) { return t.trial_id === id && t.verdict !== 'not_enough'; });
        });
        card.title.textContent = rated ? 'When did I miss?' : 'The whole session';
        if (!list.length) { card.empty(TD.app.empty([ses])); card.note(''); [inn, out, all].forEach(function (b) { b.hidden = true; }); return; }
        if (card.stage.firstChild !== wrap) card.stage.replaceChildren(wrap);
        inn.hidden = false; sort();
        heads.replaceChildren.apply(heads, (top() ? [h('span', { class: 'td-heads__gap' })] : []).concat(
          lanes.map(function (k) { return h('div', null, [h('b', null, [k.color ? U.dot(k.color) : null, k.name]), h('small', null, U.int(k.n))]); }),
          ses.heart ? h('div', { class: 'td-heads__beat' }, [h('b', null, 'Heart rate'), h('small', null, span(ses.heart.bpm).join('–') + ' bpm')]) : []
        ));
        if (!cv) cv = U.canvas(plot, {
          label: 'Every stroke of the session over time', h: height, draw: draw, near: function (x, y) {
            return U.nearest(pts, x, y, 13);
          }, at: function (s) { return U.spot(pts, s); },
          drag: function (a, b, end) {
            drag = end === false ? [a, b] : null; if (end && Math.abs(a - b) > 8) go(scale.invert(Math.min(a, b)), scale.invert(Math.max(a, b))); else cv.draw();
          }
        });
        card.foot.replaceChildren.apply(card.foot, [
          rated ? U.legendMarks(U.outsIn(list)) : null,
          ses.plays && ses.plays.length ? h('span', { class: 'td-key', lang: 'en' }, [h('i', { class: 'is-play' }), 'Ball in play']) : null
        ].filter(Boolean));
        card.note([rated ? U.say(bad.length ? L.missed : L.clean, { n: bad.length }) : '', open.length ? L.trial : ''].filter(Boolean).join(' '));
        if (fresh) go(0, ses.duration); else go(win[0], win[1]);
      },
      draw: function () {
        var s = TD.app.sel;
        if (!cv || !list.length) return;
        if (s && s.s === ses && (s.t < win[0] || s.t > win[1])) { var half = (win[1] - win[0]) / 2; go(s.t - half, s.t + half); } else cv.draw();
      }
    };
  };
})();
