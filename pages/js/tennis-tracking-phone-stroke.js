/* pages/js/tennis-tracking-phone-stroke.js — hai màn có hình của viz-phone-app: xem một cú (sửa kết quả, sửa loại) và chấm kết quả lần lượt.
   Vẽ theo tennis-tracking/app/Phone/Features/Review (StrokeDetailView, OutcomeWalkView). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, D = window.TENNIS.device, P = window.TENNIS.phone, btn = D.btn, PAUSE = V.reduced ? 0 : 150;
  if (!P) return;
  var st = P.st, S = P.S, SCREEN = P.SCREEN;
  function stage(top, page, foot) { return [h('div', { class: 'tt-stage' }, top), h('div', { class: 'tt-page tt-page--fill' }, page), foot]; }
  /* Nút vừa bấm sáng một lát, rồi mới sang cú kế. */
  function later(button, id, fn) {
    button.setAttribute('aria-pressed', 'true');
    setTimeout(function () { if (st.id === id && button.isConnected) fn(); }, PAUSE);
  }

  /* ---------- Xem một cú ---------- */
  /** Mở một cú trong một danh sách đã chốt; from: màn để quay về. */
  P.openStroke = function (s, list, from) {
    var one = list[0].kind, same = list.every(function (x) { return x.kind === one; });
    P.go('stroke', { id: s.id, ids: list.map(function (x) { return x.id; }), from: from, name: list.every(P.isMiss) ? 'Cú hỏng' : same && one !== 'unknown' ? P.SHORT[one] : 'Cú' });
  };
  function rename(s, kind) { s.kind = kind; s.by = 'bạn đã chọn loại'; P.show(); }
  function facts(s) {
    var alike = P.forehands().length, near = s.deep <= 0;
    var rows = [['Tốc độ chạy', s.out ? s.run.toFixed(1) : '?', s.out ? 'm/s' : '', s.out ? '' : 'hiện sau khi chấm'], [near ? 'Trong sân' : 'Sau vạch cuối', Math.abs(s.deep).toFixed(1), 'm'], ['Tốc độ vung', D.count(s.dps), '°/s'], ['Nhịp tim', P.bpm(s.t), '/phút']];
    if (s.kind !== 'forehand') alike = S.filter(function (x) { return x.kind === s.kind; }).length;
    return h('div', { class: 'tt-facts tt-num' }, rows.map(function (r) { return h('div', null, [h('span', null, [h('b', null, r[0]), r[3]]), h('span', null, [h('strong', null, r[1]), ' ' + r[2]])]); })
      .concat(P.small(s.kind === 'unknown' ? P.say('no-kind') : P.say('no-band', P.KIND[s.kind].toLowerCase(), alike))));      // buổi ví dụ chưa có loại nào đủ 30 cú, nên app chưa vẽ khoảng hay gặp
  }
  function company(n) { return h('div', { class: 'tt-company' }, [h('span', { style: '--c: var(--tt-jade)' }, 'cú này'), n ? h('span', { style: '--c: var(--tt-faint)' }, n + ' cú cùng loại trước') : null]); }
  function strip(ids, now) {
    var box = h('div', { class: 'tt-thumbs', role: 'group', 'aria-label': 'Các cú cùng danh sách' }, ids.map(function (id) {
      var s = S[id], o = P.OUT.filter(function (x) { return x[0] === s.out; })[0];
      return btn('', [P.still(s), o && h('em', { class: P.isMiss(s) ? 'is-miss' : '' }, D.icon(o[2], 12, 3.4))], function () { P.go('stroke', { id: id }); }, 'thumb-' + id, { 'aria-label': P.spoken(s), 'aria-pressed': String(id === now) });
    }));
    requestAnimationFrame(function () { var on = box.querySelector('[aria-pressed=true]'); if (on) box.scrollLeft = on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2; });
    return box;
  }
  function choose(s, out, button) {
    if (s.out) { s.out = out; P.show(); return; }      // sửa kết quả thì ở lại để thấy thay đổi
    later(button, s.id, function () {
      s.out = out;
      var at = st.ids.indexOf(s.id);
      if (at + 1 < st.ids.length) P.go('stroke', { id: st.ids[at + 1] }); else P.go(st.from);
    });
  }
  function editor(s) {
    function change(fn) { return function (v) { fn(v); st.editing = false; P.show(); }; }
    var sheet = h('div', { class: 'tt-sheet', role: 'dialog', 'aria-label': 'Sửa cú này' }, [
      h('div', { class: 'tt-side' }, [h('b', null, 'Sửa cú này'), btn('tt-link', 'Đóng', change(function () {}), 'close')]),
      h('b', null, 'Kết quả'), P.outcomes('', s.out, change(function (v) { s.out = v; })), btn('tt-link', 'Bỏ kết quả này', change(function () { s.out = null; }), 'clear'),
      h('b', null, 'Loại cú'), P.kindChips(s.kind, change(function (v) { s.kind = v; s.by = 'bạn đã chọn loại'; }))]);
    sheet.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); change(function () {})(); } });
    return h('div', { class: 'tt-shade' }, sheet);
  }
  SCREEN.stroke = function () {
    var s = S[st.id], clip = P.clip(s, { tall: true }), named = s.kind !== 'unknown', side = null;
    if (s.out) side = btn('tt-result tt-result--' + (P.isMiss(s) ? 'miss' : s.out), P.NAME[s.out] + ' · Sửa', function () { st.editing = true; P.show(); P.focus('close'); }, 'edit');
    else if (named) side = P.pick('tt-pick', 'Sai loại cú', [['', 'Sai loại cú']].concat(P.kindOptions()), '', function (k) { rename(s, k); }, 'kind');
    var kids = stage([clip.picture, h('div', { class: 'tt-fade' }), clip.controls, clip.moment()], h('div', { class: 'tt-p__body', tabindex: '0', role: 'region', 'aria-label': 'Về cú này', 'data-home': '' }, [
      h('div', { class: 'tt-side' }, [h('div', null, [h('h4', { class: 'tt-h2' }, [P.KIND[s.kind], s.flag && D.icon('flag', 15, 2.6)]), h('p', { class: 'tt-small tt-num' }, 'phút ' + D.clock(s.t) + ', ' + s.by)]), side]),
      !named && h('div', null, [h('b', null, 'Cú này là loại gì?'), P.kindChips(null, function (k) { rename(s, k); })]),
      !s.out && P.outcomes('', null, function (v, b) { choose(s, v, b); }),
      facts(s), P.part([clip.curve(), company(P.earlier(s).length)], 'Cổ tay xoay nhanh cỡ nào', P.say('wrist'))
    ]), st.ids.length > 1 && strip(st.ids, s.id));
    if (st.editing) kids.slice(0, 3).forEach(function (k) { if (k) k.inert = true; });
    var nav = P.nav(st.name + ' ' + (st.ids.indexOf(s.id) + 1) + ' trên ' + st.ids.length, function () { P.go(st.from); }, 'Quay lại');
    nav.inert = !!st.editing;
    return kids.concat(nav, st.editing && editor(s));
  };

  /* ---------- Chấm kết quả ---------- */
  P.record = function (others) {
    var list = others === true ? S.filter(function (s) { return !s.out; }) : P.open();
    P.go('walk', { ids: list.map(function (s) { return s.id; }), at: 0, others: others === true, id: list[0].id, from: st.screen === 'done' ? st.from : st.screen });
  };
  function step(by) { st.at += by; if (st.at < st.ids.length) P.go('walk', { id: st.ids[st.at] }); else P.go('done'); }
  SCREEN.walk = function () {
    var s = S[st.id], clip = P.clip(s, {}), about = st.others ? st.ids.map(function (id) { return S[id]; }) : P.forehands(), t = P.tally(about);
    var kind = { unknown: 'Cú', overhead: 'Cú giao, đập' }[s.kind] || P.KIND[s.kind];
    return stage([P.nav('Còn ' + (st.ids.length - st.at) + ' cú', function () { P.go(st.from); }, 'Đóng', 'close'), h('div', { class: 'tt-progress', role: 'img', 'aria-label': 'Đã chấm ' + t.done + ' trên ' + t.all + ' cú' }, D.bar(t.done / t.all)), clip.picture, clip.controls], h('div', { class: 'tt-walk', 'data-home': '', tabindex: '-1' }, [
      h('div', { class: 'tt-side' }, [h('h4', { class: 'tt-h2' }, kind + ' này vào hay hỏng?'), h('span', { class: 'tt-small tt-num' }, D.clock(s.t))]),
      P.outcomes('tt-outs--grid', s.out, function (v, b) { later(b, s.id, function () { s.out = v; step(1); }); }),
      h('div', { class: 'tt-side' }, [btn('tt-link', [D.icon('back', 15, 3), 'Cú trước'], function () { step(-1); }, 'prev', { disabled: st.at < 1 }), h('span', { class: 'tt-small' }, P.say('rule')),
        P.pick('tt-pick', 'Sai loại cú', [['', 'Sai loại cú']].concat(P.kindOptions()), '', function (k) { s.kind = k; s.by = 'bạn đã chọn loại'; if (!st.others && k !== 'forehand') step(1); else P.show(); }, 'kind')])
    ]));
  };
  /* Câu “còn thiếu bao nhiêu” sau khi chấm, và thanh tới lần tính sau. */
  function progress() {
    var u = P.report(), next = st.many ? P.LONG.next : 240, have = (st.many ? P.LONG.n : 0) + u.n + u.unfinished;
    if (st.others) return [h('p', null, P.say('saved'))];
    if (!st.many && u.tooUnsure) return [h('p', null, P.say('walk-unsure', u.unsure, u.done))];
    return [h('p', null, P.say(st.many ? 'walk-next' : 'walk-first', next - have)), h('div', { class: 'tt-side tt-num' }, ['Tới lần tính sau', h('b', null, have + '/' + next)]), D.bar(have / next)];
  }
  SCREEN.done = function () {
    var list = st.others ? st.ids.map(function (id) { return S[id]; }) : P.forehands(), t = P.tally(list), misses = list.filter(P.isMiss), rest = S.filter(function (s) { return !s.out; }).length;
    function close() { P.go(st.from); }
    return P.heroPage({ label: 'Đã chấm xong', hero: [P.title(st.others ? 'Các cú còn lại' : 'Cú thuận tay', t.known >= 30 ? Math.round(t.in / t.known * 100) + '% vào sân' : 'Đã chấm ' + t.done + ' cú')], page: [
      P.part([P.split(t), h('div', { class: 'tt-counts tt-num' }, P.OUT.filter(function (o) { return t[o[0]]; }).map(function (o) { return h('div', null, [h('strong', null, String(t[o[0]])), o[1].toLowerCase()]); }))]),
      P.part(progress().concat(misses.length ? P.main('Xem lại ' + misses.length + ' cú hỏng', function () { P.openStroke(misses[0], misses, 'done'); }, 'misses', 'play') : P.main('Đóng', close),
        !st.others && rest ? btn('tt-btn tt-btn--soft', 'Chấm ' + rest + ' cú khác', function () { P.record(true); }, 'others') : null), 'Tiếp theo')
    ] }).concat(P.nav('', close, 'Đóng', 'close'));
  };
});
