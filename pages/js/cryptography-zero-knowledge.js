/* Hình lab-zk: chứng minh biết cách tô ba màu, mỗi vòng mở một cạnh. Màu đổi chỗ ngẫu nhiên mỗi vòng; người gian có đúng một cạnh hỏng. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('lab-zk');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), say = function (k) { return V.ui.text(fig, k).textContent; };
  var EDGES = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 2], [2, 4], [4, 0]], HONEST = [0, 2, 1, 0, 2, 1], CHEAT = [0, 0, 1, 0, 2, 1];
  var TONE = ['c1', 'c2', 'c3'], cheat = false, perm, open, rounds, caught, msg;
  function roll(n) { return Math.floor(Math.random() * n); }
  function play(e) {
    perm = [0, 1, 2]; for (var i = 2; i; i--) { var j = roll(i + 1), t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
    open = e; rounds++;
    var same = colour(EDGES[e][0]) === colour(EDGES[e][1]);
    if (same) caught++;
    msg = say('edge') + ' ' + (EDGES[e][0] + 1) + '–' + (EDGES[e][1] + 1) + ': ' + say(same ? 'bad' : 'ok');
  }
  function colour(v) { return perm[(cheat ? CHEAT : HONEST)[v]]; }
  function reset() { open = null; rounds = caught = 0; msg = say('start'); }
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Cheating prover', act: 'cheat', pressed: false }, { label: 'Run 30 rounds', act: 'many' }, { label: 'Reset', act: 'reset', ghost: true }]),
    ui: V.ui.readouts([['msg', 'This round'], ['n', 'Rounds'], ['caught', 'Caught cheating'], ['p', 'Chance a cheater gets this far']])
  });
  function draw() {
    var focus = document.activeElement && stage.contains(document.activeElement) ? document.activeElement.getAttribute('data-e') : null;
    V.clear(stage);
    var W = V.innerW(stage), HGT = 300, r = Math.min(122, W / 2 - 28), svg = V.svg(stage, { w: W, h: HGT, label: fig.querySelector('.k-viz__title').lastChild.textContent });
    svg.setAttribute('role', 'group');
    var at = V.range(6).map(function (i) { var t = (i - 1.5) * Math.PI / 3; return [W / 2 + r * Math.cos(t), HGT / 2 + r * Math.sin(t)]; });
    EDGES.forEach(function (e, i) {
      var p = at[e[0]], q = at[e[1]], on = i === open, d = 'M' + p.join(',') + 'L' + q.join(',');
      V.el('path', { d: d, fill: 'none', stroke: V.css(on ? 'viz-ink' : 'viz-axis'), 'stroke-width': on ? 3.5 : 1.75 }, svg);
      var g = V.el('path', { d: d, fill: 'none', stroke: 'transparent', 'stroke-width': 26, tabindex: 0, role: 'button', 'data-e': i, 'aria-label': 'Open edge ' + (e[0] + 1) + '–' + (e[1] + 1), style: 'cursor:pointer' }, svg);
      g.addEventListener('click', function () { play(i); draw(); });
      g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); play(i); draw(); } });
    });
    at.forEach(function (p, i) {
      var shown = open !== null && EDGES[open].indexOf(i) >= 0, c = shown ? colour(i) : 0;
      V.el('circle', { cx: p[0], cy: p[1], r: 19, fill: shown ? V.css(TONE[c]) : V.css('viz-card'), stroke: V.css(shown ? TONE[c] : 'viz-axis'), 'stroke-width': 1.75, 'pointer-events': 'none' }, svg);
      if (shown) V.el('circle', { cx: p[0], cy: p[1], r: 11, fill: V.css('viz-card'), 'pointer-events': 'none' }, svg);
      V.text(svg, p[0], p[1] + 4.5, shown ? 'ABC'[c] : String(i + 1), { class: shown ? 'k-t-strong' : 'k-t-muted', 'text-anchor': 'middle', 'pointer-events': 'none' });
    });
    if (focus !== null) stage.querySelector('[data-e="' + focus + '"]').focus();
    var put = function (k, v) { fig.querySelector('[data-k=' + k + ']').textContent = v; }, p = Math.pow(8 / 9, rounds) * 100;
    put('msg', msg); put('n', rounds); put('caught', caught); put('p', p < .001 ? '< 0.001%' : V.fmt(p, p < 1 ? 3 : 1) + '%');
  }
  reset();
  V.onResize(stage, draw);
  V.hold(fig.querySelector('.k-readouts'), { msg: say('edge') + ' 1–2: ' + say('bad') + ' ' + say('many') });
  fig.querySelector('[data-act=cheat]').addEventListener('click', function (e) { cheat = !cheat; e.currentTarget.setAttribute('aria-pressed', String(cheat)); reset(); draw(); });
  fig.querySelector('[data-act=many]').addEventListener('click', function () { var b = caught; for (var i = 0; i < 30; i++) play(roll(9)); msg = say('many') + ' ' + say('seen') + ' ' + (caught - b) + '.'; draw(); });
  fig.querySelector('[data-act=reset]').addEventListener('click', function () { reset(); draw(); });
});
