/* Lịch 12 tháng: mỗi hàng một tuần, ba cột: bài A, bài B, luận văn. Đổi kết quả phản biện (nhận, từ chối) thì đoạn sau của bài ấy đổi theo.
   Khối: [cột 1–3, từ ngày, đến ngày, kind, khoá lời]. kind: work (làm), short (làm đúng một tuần), wait (chờ phản biện), key (hạn, cổng: đúng một tuần), rest (nghỉ).
   Lời của khối ở trường texts của khối viz. Hạn 2027 đã công bố: SMC (nộp 8/4, báo 30/5, bản cuối 15/7, họp 6–10/10). KSE, RIVF, SOICT: theo kỳ 2026. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById('viz-plan');
  if (!fig) return;
  var DAY = 864e5, START = Date.UTC(2026, 11, 28), WEEKS = 53, ROW = 16, st = { a: true, b: true };
  var ALWAYS = [
    [1, '2026-12-28', '2027-01-24', 'work', 'a1'], [1, '2027-01-25', '2027-01-31', 'key', 'gateA'],
    [1, '2027-02-15', '2027-03-14', 'work', 'a2'], [1, '2027-03-15', '2027-04-04', 'work', 'a3'], [1, '2027-04-05', '2027-04-11', 'key', 'sendA'], [1, '2027-04-12', '2027-05-30', 'wait', 'waitA'],
    [2, '2026-12-28', '2027-01-10', 'work', 'b1'], [2, '2027-04-12', '2027-04-18', 'short', 'b2'], [2, '2027-04-19', '2027-04-25', 'key', 'gateB'],
    [2, '2027-04-26', '2027-07-11', 'work', 'b3'], [2, '2027-07-12', '2027-07-18', 'key', 'sendB'], [2, '2027-07-19', '2027-09-05', 'wait', 'waitB'],
    [3, '2026-12-28', '2027-01-03', 'key', 'ask'], [3, '2027-07-05', '2027-08-29', 'work', 't1'], [3, '2027-08-30', '2027-10-31', 'work', 't2'], [3, '2027-11-01', '2027-11-28', 'work', 't3'], [3, '2027-11-29', '2027-12-26', 'work', 'defend'],
    [1, '2027-02-01', '2027-02-14', 'rest', 'tet'], [2, '2027-02-01', '2027-02-14', 'rest', 'tet'], [3, '2027-02-01', '2027-02-14', 'rest', 'tet']
  ];
  var A = {
    yes: [[1, '2027-06-28', '2027-07-11', 'work', 'aYes'], [1, '2027-07-12', '2027-07-18', 'key', 'aFinal'], [1, '2027-10-04', '2027-10-10', 'key', 'aMeet']],
    no: [[1, '2027-05-31', '2027-06-13', 'work', 'aNo'], [1, '2027-06-14', '2027-09-05', 'wait', 'aNext'], [1, '2027-09-06', '2027-09-19', 'work', 'aLast'], [1, '2027-09-20', '2027-10-17', 'wait', 'waitLast']]
  };
  var B = {
    yes: [[2, '2027-09-06', '2027-09-26', 'work', 'bYes']],
    no: [[2, '2027-09-06', '2027-09-19', 'work', 'bNo'], [2, '2027-09-20', '2027-10-17', 'wait', 'bWait']]
  };
  function choice(label, key) {
    return ['div.k-control', { role: 'group', 'aria-label': label }, ['span.k-control__label', label], ['div.k-btn-group'].concat([['Nhận', true], ['Từ chối', false]].map(function (o) {
      return ['button.k-btn.k-btn--sm', { type: 'button', 'data-set': key, 'data-v': String(o[1]), 'aria-pressed': String(st[key] === o[1]) }, o[0]];
    }))];
  }
  V.ui(fig, { ui: [V.ui.controls([choice('SMC trả lời bài A', 'a'), choice('KSE trả lời bài B', 'b')])] });
  var stage = fig.querySelector('[data-stage]'), grid = stage.appendChild(h('div'));
  /* Thứ Hai → tuần bắt đầu; Chủ nhật → làm tròn lên tuần kế, nên dùng thẳng làm mép dưới của khối. */
  function week(s) { var p = s.split('-'); return Math.round((Date.UTC(+p[0], +p[1] - 1, +p[2]) - START) / DAY / 7); }
  var LOOK = {
    work: 'padding:3px 7px;background:' + V.tint('c1', 15),
    short: 'padding:0 7px;line-height:' + (ROW - 2) + 'px;font-size:11.5px;white-space:nowrap;background:' + V.tint('c1', 15),
    wait: 'padding:3px 7px;background:var(--viz-card);outline:1.5px dashed var(--viz-axis);outline-offset:-1.5px',
    key: 'padding:0 7px;line-height:' + (ROW - 2) + 'px;font-size:11.5px;font-weight:650;white-space:nowrap;background:' + V.tint('c2', 24),
    rest: 'padding:3px 7px;background:var(--chip);color:var(--ink-3)'
  };
  function draw() {
    V.clear(grid);
    grid.setAttribute('style', 'display:grid;grid-template-columns:28px repeat(3,minmax(0,1fr));column-gap:6px;grid-template-rows:auto repeat(' + WEEKS + ',' + ROW + 'px);font-size:12.5px;line-height:1.25');
    ['', 'colA', 'colB', 'colT'].forEach(function (k, i) { grid.appendChild(h('div', { style: 'grid-row:1;grid-column:' + (i + 1) + ';padding:0 0 6px;font-weight:650' }, k ? V.ui.text(fig, k) : null)); });
    for (var m = 0; m < 12; m++) {
      var r = Math.floor((Date.UTC(2027, m, 1) - START) / DAY / 7) + 2;
      grid.appendChild(h('div', { 'aria-hidden': 'true', style: 'grid-row:' + r + ';grid-column:1/-1;border-top:1px solid var(--line-2)' }));
      grid.appendChild(h('div', { style: 'grid-row:' + r + '/span 2;grid-column:1;padding-top:3px;color:var(--ink-3);font-size:12px' }, 'T' + (m + 1)));
    }
    ALWAYS.concat(A[st.a ? 'yes' : 'no'], B[st.b ? 'yes' : 'no']).sort(function (p, q) { return p[0] - q[0] || (p[1] < q[1] ? -1 : 1); }).forEach(function (b) {
      grid.appendChild(h('div', { style: 'grid-column:' + (b[0] + 1) + ';grid-row:' + (week(b[1]) + 2) + '/' + (week(b[2]) + 2) + ';margin:1px 0;border-radius:var(--r-sm);overflow:hidden;' + LOOK[b[3]] }, V.ui.text(fig, b[4])));
    });
  }
  fig.querySelectorAll('[data-set]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var key = btn.getAttribute('data-set');
      st[key] = btn.getAttribute('data-v') === 'true';
      fig.querySelectorAll('[data-set=' + key + ']').forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
      draw();
    });
  });
  draw();
});
