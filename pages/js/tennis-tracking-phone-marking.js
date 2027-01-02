/* pages/js/tennis-tracking-phone-marking.js — viz-phone-app: vạch cũ còn khớp không, và kéo nửa sân của người chơi vào vạch thật (chấm được ra ngoài hình; nửa sân đối thủ là tuỳ chọn).
   Bản thử coi lần “Dùng vạch này” nào sau khi kéo cũng kéo được vạch vào sơn. Vẽ theo tennis-tracking/app/Phone/Features/Common/Lines/CalibrationView và Features/Capture/Marking/OldLinesView. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, T = window.TENNIS, D = T.device, P = T.phone, btn = D.btn;
  if (!P) return;
  var st = P.st, SCREEN = P.SCREEN, L = T.L, W = T.W;
  var NAMES = ['near-base-left', 'near-base-right', 'near-service-left', 'near-service-right', 'far-base-left', 'far-base-right'];
  var SLIP = [[120, 70], [95, 40], [-60, 25], [-70, -20]], VIEW = '-420 -160 2520 1420', STEP = 12;
  /* Chỗ đúng trong hình: bốn chấm của nửa sân người chơi, rồi hai góc xa. Một chấm nằm ngoài hình. */
  P.corners = P.CORNERS.map(function (c) { return T.apply(T.CAMERA, c); });
  var drawn = null, picked = 0;

  function done() { P.go(st.from === 'filming' ? 'filming' : 'film', { marked: true, moved: false, from: null }); }
  function fresh() { drawn = P.corners.slice(0, 4).map(function (p, i) { return [p[0] + SLIP[i][0], p[1] + SLIP[i][1]]; }); picked = 0; }

  SCREEN.marking = function () {
    if (!drawn) fresh();
    var pulled = !!st.pulled, view = P.view('The court picture on black, with the ends of the yellow lines to drag', { view: VIEW, fit: 'meet' }), svg = view.svg;
    view.lines(pulled ? P.corners : drawn);
    var title = h('b', null, pulled ? 'Vạch sân' : P.say(NAMES[picked])), dots = [];
    function place() { view.lines(drawn); dots.forEach(function (d, i) { d.setAttribute('cx', drawn[i][0]); d.setAttribute('cy', drawn[i][1]); d.classList.toggle('is-on', i === picked); }); title.textContent = P.say(NAMES[picked]); }
    function nudge(icon, label, dx, dy) { return btn('tt-btn tt-btn--glass tt-btn--icon', h('span', { 'aria-hidden': 'true' }, icon), function () { drawn[picked] = [drawn[picked][0] + dx, drawn[picked][1] + dy]; place(); }, 'nudge-' + label, { 'aria-label': label }); }
    if (!pulled) {
      var held = false;
      dots = drawn.map(function () { return V.el('circle', { r: 46, class: 'tt-handle' }, svg); });
      svg.addEventListener('pointerdown', function (e) {
        var q = V.point(svg, e);
        picked = drawn.map(function (p, i) { return [Math.hypot(p[0] - q.x, p[1] - q.y), i]; }).sort(function (a, b) { return a[0] - b[0]; })[0][1];
        held = true; svg.setPointerCapture(e.pointerId); place();
      });
      svg.addEventListener('pointermove', function (e) { if (!held) return; var q = V.point(svg, e); drawn[picked] = [q.x, q.y]; place(); });
      svg.addEventListener('pointerup', function () { held = false; });
      place();
    }
    return [h('div', { class: 'tt-p__body tt-night', tabindex: '0', role: 'region', 'aria-label': 'Đánh dấu vạch sân', 'data-home': '' }, [
      h('div', { class: 'tt-side' }, [btn('tt-link', 'Huỷ', function () { drawn = null; P.go(st.from === 'filming' ? 'filming' : 'film', { from: null }); }, 'back'),
        h('div', { class: 'tt-head' }, [!pulled && h('p', { class: 'tt-faded' }, 'Kéo vào vạch thật'), title]), h('span')]),
      view.box,
      !pulled && h('div', { class: 'tt-keyrow' }, [nudge('←', 'Sang trái', -STEP, 0), nudge('↑', 'Lên', 0, -STEP), nudge('↓', 'Xuống', 0, STEP), nudge('→', 'Sang phải', STEP, 0)]),
      !pulled && btn('tt-link', drawn.length > 4 ? 'Bỏ nửa sân đối thủ' : 'Thêm nửa sân đối thủ', function () {
        if (drawn.length > 4) { drawn = drawn.slice(0, 4); picked = 0; } else { drawn = drawn.concat(view.far(drawn)); picked = 4; }
        P.go('marking', {});
      }, 'far'),
      pulled && h('span', { class: 'tt-pill' }, 'Tốt · app đã kéo vào vạch sơn'),
      h('p', null, P.say(pulled ? 'lines-pulled' : drawn.length > 4 ? 'lines-far' : 'lines-drag')), h('div', { class: 'tt-grow' }),
      pulled ? btn('tt-btn tt-btn--white', 'Dùng vạch này', function () { drawn = null; done(); }, 'main') : btn('tt-btn tt-btn--white', 'Dùng vạch này', function () { P.go('marking', { pulled: true }); }, 'main'),
      pulled && btn('tt-link', 'Kéo lại', function () { P.go('marking', { pulled: false }); }, 'again')])];
  };
  SCREEN.oldlines = function () {
    var view = P.view('Picture of the court with the lines marked last time');
    view.lines(P.corners);
    return [h('div', { class: 'tt-p__body tt-night', tabindex: '0', role: 'region', 'aria-label': 'Vạch cũ', 'data-home': '' }, [view.box,
      h('h4', { class: 'tt-big' }, 'Vạch cũ còn khớp không?'), h('span', { class: 'tt-pill' }, P.say('lines-old')), h('p', { class: 'tt-faded' }, 'Đánh dấu 2 ngày trước'), h('div', { class: 'tt-grow' }),
      btn('tt-btn tt-btn--white', 'Vẫn khớp', done, 'main'),
      btn('tt-btn tt-btn--glass', 'Chỉnh lại', function () { fresh(); P.go('marking', { pulled: false }); }, 'correct'),
      btn('tt-link', 'Huỷ', function () { P.go('film'); }, 'back')])];
  };
});
