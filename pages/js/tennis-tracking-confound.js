/* pages/js/tennis-tracking-confound.js — hình viz-confound: so thẳng hai tỷ lệ với cách của app (so trong từng buổi, trừ phần do đứng sâu, rồi gộp các buổi) trên dữ liệu dựng sẵn.
   Mỗi người giả đánh sáu buổi, mỗi buổi 100 cú, 30% lúc đang chạy; người đang chạy đứng sâu hơn `gap` mét. Đáp án biết trước: `truth`. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, T = window.TENNIS, fig = document.getElementById('viz-confound');
  if (!fig) return;
  var N = 100, SESSIONS = 6, PLAYERS = 1000, BASE = Math.log(0.2 / 0.8), DEPTH = 0.52, RUN = Math.log(0.4 / 0.6) - BASE;
  var TRUTH = [['Only depth matters', DEPTH, 0], ['Nothing matters', 0, 0], ['Running matters', 0, RUN]], st = { truth: 0, gap: 1, seed: 3 };
  V.ui(fig, {
    head: V.ui.btns([{ label: 'New session', act: 'new' }]),
    ui: [V.ui.controls([V.ui.range({ label: 'Runners stand deeper by', output: '1.0 m', min: 0, max: 1.6, step: 0.2, value: 1, attrs: { 'data-gap': '' } }),
      ['div.k-btns', { role: 'group', 'aria-label': 'What is really true' }].concat(TRUTH.map(function (t, i) { return ['button.k-btn.k-btn--sm', { type: 'button', 'data-truth': i, 'aria-pressed': String(!i) }, t[0]]; }))]),
      V.ui.readouts([['raw', 'Direct comparison blames running'], ['fit', 'App method blames running']])]
  });
  var stage = fig.querySelector('[data-stage]'), box = Kit.h('div'), note = Kit.h('p', { class: 'k-muted', 'aria-live': 'polite', style: 'margin: var(--s2) 0 0' });
  stage.appendChild(box);
  V.legend(stage, [{ label: 'Went in', kind: 'ring', color: 'viz-4' }, { label: 'Missed', kind: 'dot', color: 'c2' }]);
  stage.appendChild(note);

  function session(r, truth, gap) {
    var t = TRUTH[truth], out = [];
    for (var i = 0; i < N; i++) {
      var run = r() < 0.3 ? 1 : 0, d = T.gauss(r) + gap * run, p = 1 / (1 + Math.exp(-(BASE + t[1] * d + t[2] * run)));
      out.push({ run: run, d: d, miss: r() < p ? 1 : 0, j: r() });
    }
    return out;
  }
  function rates(S) { var a = [0, 0, 0, 0]; S.forEach(function (s) { a[s.run * 2] += s.miss; a[s.run * 2 + 1]++; }); return { p0: a[0] / a[1], p1: a[2] / a[3], n0: a[1], n1: a[3] }; }
  function rawBlames(S) { var q = rates(S), se = Math.sqrt(q.p1 * (1 - q.p1) / q.n1 + q.p0 * (1 - q.p0) / q.n0); return q.p1 - q.p0 - 1.96 * se > 0; }
  /* Một buổi: độ dốc của hỏng theo chạy, sau khi cả hai đã trừ trung bình và phần đi theo độ sâu. w: buổi ấy nói được nhiều hay ít. */
  function slope(S) {
    function mean(k) { return S.reduce(function (a, s) { return a + s[k]; }, 0) / S.length; }
    var md = mean('d'), mr = mean('run'), mm = mean('miss'), dd = 0, dr = 0, dm = 0, w = 0, rm = 0;
    S.forEach(function (s) { var d = s.d - md; dd += d * d; dr += d * (s.run - mr); dm += d * (s.miss - mm); });
    S.forEach(function (s) { var d = s.d - md, x = s.run - mr - dr / dd * d; w += x * x; rm += x * (s.miss - mm - dm / dd * d); });
    return { d: rm / w, w: w };
  }
  /* Xác suất hai phía của Student: diện tích dưới cos^(df − 1) từ góc atan(t / √df) trở đi. */
  function student(t, df) {
    function area(from) { var n = 60, h = (Math.PI / 2 - from) / n, sum = 0; for (var i = 0; i <= n; i++) sum += (i % n ? i % 2 ? 4 : 2 : 1) * Math.pow(Math.max(0, Math.cos(from + i * h)), df - 1); return sum * h / 3; }
    return area(Math.atan(Math.abs(t) / Math.sqrt(df))) / area(0);
  }
  function appBlames(parts) {
    var W = 0, D = 0, W2 = 0, E = 0, S = parts.length;
    parts.forEach(function (p) { W += p.w; D += p.w * p.d; W2 += p.w * p.w; }); D /= W;
    parts.forEach(function (p) { E += p.w * p.w * (p.d - D) * (p.d - D); });
    return D > 0 && student(D / Math.sqrt(E * S / (S - 1) / (W * W)), W * W / W2 - 1) < 0.05;
  }
  var cache = {};
  function share(truth, gap) {
    var key = truth + '|' + gap; if (cache[key]) return cache[key];
    var r = T.rng(2026), a = 0, b = 0;
    function one() { return session(r, truth, gap); }
    for (var i = 0; i < PLAYERS; i++) { var all = V.range(SESSIONS).map(one); a += rawBlames([].concat.apply([], all)); b += appBlames(all.map(slope)); }
    return cache[key] = [a / PLAYERS, b / PLAYERS];
  }
  window.TENNIS.confound = share;

  function draw() {
    var w = V.innerW(stage, 280, 760), H = 292, S = session(T.rng(st.seed), st.truth, st.gap), q = rates(S), z = share(st.truth, st.gap), real = st.truth === 2;
    V.clear(box);
    var svg = V.svg(box, { w: w, h: H, label: V.ui.text(fig, 'label').textContent });
    var x = V.linear([-2.8, 4], [86, w - 58]);
    V.text(svg, 2, 14, 'One of six sessions, 100 strokes', { class: 'k-t-muted' });
    [['Running', 1, 26], ['Standing', 0, 84]].forEach(function (row) {
      V.el('rect', { x: 80, y: row[2], width: w - 134, height: 50, rx: 6, fill: 'var(--viz-card)' }, svg);
      V.text(svg, 2, row[2] + 29, row[0], { class: 'k-t-strong' });
      S.forEach(function (s) { if (s.run === row[1]) V.marker(svg, s.miss ? 'dot' : 'ring', x(Kit.clamp(s.d, -2.7, 3.9)), row[2] + 8 + s.j * 34, { r: s.miss ? 3.6 : 3, color: s.miss ? 'c2' : 'viz-4' }); });
      V.text(svg, w - 2, row[2] + 22, Math.round((row[1] ? q.p1 : q.p0) * 100) + '%', { class: 'k-t-strong', 'text-anchor': 'end' });
      V.text(svg, w - 2, row[2] + 38, 'missed', { class: 'k-t-muted', 'text-anchor': 'end' });
    });
    V.text(svg, 84, 151, 'Near the baseline', { class: 'k-t-muted' });
    V.text(svg, w - 58, 151, 'Deeper →', { class: 'k-t-muted', 'text-anchor': 'end' });
    V.text(svg, 2, 186, PLAYERS.toLocaleString('en-US') + ' players: how often running is ' + (real ? 'found' : 'blamed'), { class: 'k-t-muted' });
    [['Direct comparison', z[0]], ['App method', z[1]]].forEach(function (b, i) {
      var y = 208 + i * 42;
      V.text(svg, 2, y, b[0], {}); V.text(svg, w - 2, y, (b[1] * 100).toFixed(1) + '%', { class: 'k-t-strong', 'text-anchor': 'end' });
      V.meter(svg, 2, y + 8, w - 4, 12, b[1], { color: real || b[1] < 0.05 ? 'c1' : 'c2' });
    });
    fig.querySelector('[data-k=raw]').textContent = (z[0] * 100).toFixed(1) + '%'; fig.querySelector('[data-k=fit]').textContent = (z[1] * 100).toFixed(1) + '%';
    note.replaceChildren(V.ui.text(fig, 't' + st.truth));
  }
  fig.querySelectorAll('[data-truth]').forEach(function (b) {
    b.addEventListener('click', function () { st.truth = +b.getAttribute('data-truth'); fig.querySelectorAll('[data-truth]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); }); draw(); });
  });
  fig.querySelector('[data-act=new]').addEventListener('click', function () { st.seed++; draw(); });
  V.bind(fig.querySelector('[data-gap]'), function (v) { st.gap = v; draw(); }, { fmt: function (v) { return v.toFixed(1) + ' m'; } });
  V.onResize(stage, draw);
  V.hold(note, [0, 1, 2].map(function (i) { return V.ui.text(fig, 't' + i).textContent; }));
});
