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
    P.go('stroke', { id: s.id, ids: list.map(function (x) { return x.id; }), from: from, name: from === 'home' ? 'Nên xem' : list.every(P.isMiss) ? 'Cú hỏng' : same && one !== 'unknown' ? P.SHORT[one] : 'Cú' });
  };
  function rename(s, kind) { s.kind = kind; s.by = 'bạn đã chọn loại'; P.show(); }
  /* Mỗi số đo trên khoảng hay gặp của chính người chơi; tốc độ vung chỉ so với cú cùng kiểu. */
  function facts(s) {
    var named = s.kind !== 'unknown', name = P.KIND[s.kind].toLowerCase(), alike = named ? S.filter(function (x) { return x.kind === s.kind; }) : [], c = P.company(s) || { peers: [] };
    function fact(name, text, unit, value, list, words, remark) { return { name: name, text: text, unit: unit, remark: remark || '', usual: value == null ? null : P.usual(value, list, words) }; }
    function all(f) { return alike.map(f); }
    var rows = [
      s.out ? fact('Tốc độ chạy', s.run.toFixed(1), 'm/s', s.run, all(function (x) { return x.run; }), ['chậm hơn hay gặp', 'nhanh hơn hay gặp']) : fact('Tốc độ chạy', '?', '', null, [], [], 'hiện sau khi chấm'),
      fact(s.deep <= 0 ? 'Trong sân' : 'Sau vạch cuối', Math.abs(s.deep).toFixed(1), 'm', s.deep, all(function (x) { return x.deep; }), ['gần lưới hơn hay gặp', 'lùi xa hơn hay gặp']),
      fact('Tốc độ vung', D.count(s.dps), '°/s', s.dps, c.peers.map(function (x) { return x.dps; }), ['chậm hơn hay gặp', 'nhanh hơn hay gặp']),
      fact('Nhịp tim', String(P.bpm(s.t)), '/phút', P.bpm(s.t), all(function (x) { return P.bpm(x.t); }), ['thấp hơn hay gặp', 'cao hơn hay gặp'])];
    var banded = rows.some(function (r) { return r.usual; });
    return h('div', { class: 'tt-facts tt-num' }, rows.map(function (r) { return h('div', null, [h('span', null, [h('b', null, r.name), r.usual ? r.usual.remark : r.remark]), r.usual ? r.usual.el : h('i'), h('span', null, [h('strong', null, r.text), ' ' + r.unit])]); })
      .concat(P.small(!named ? P.say('no-kind') : banded ? P.say(c.peers.length < alike.length ? 'band-group' : 'band', name) : P.say('no-band', name, alike.length))));
  }
  function key(kind, text) { return h('span', { class: 'is-' + kind }, text); }
  /** Chú giải dưới đường tốc độ, rồi một câu: đang so với ai, bao nhiêu cú, hoặc vì sao không so. */
  function company(s) {
    var c = P.company(s), name = P.KIND[s.kind].toLowerCase(), words;
    if (!c) return [h('div', { class: 'tt-company' }, key('own', 'cú này'))];
    if (c.odd) words = P.say('odd', name);
    else {
      words = c.letter ? P.say('group', c.letter, D.count(c.count), name) : P.say('all', D.count(c.count - 1), name);
      if (!c.letter) words += c.count < 60 ? P.say('few') : P.say('one');
      words += P.say('laid');
    }
    return [h('div', { class: 'tt-company' }, [key('own', 'cú này'), c.lines.length > 0 && key('line', c.lines.length + ' cú cùng kiểu trước'), !c.odd && key('jolt', 'lúc giật'), c.peers.length >= P.ENOUGH && key('usual', 'hay gặp')]), P.small(words)];
  }
  function strip(ids, now) {
    var at = ids.indexOf(now), box = h('div', { class: 'tt-thumbs', role: 'group', 'aria-label': 'Các cú cùng danh sách' }, ids.slice(Math.max(0, at - 6), at + 7).map(function (id) {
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
      facts(s), P.part([clip.curve()].concat(company(s)), 'Cổ tay xoay nhanh cỡ nào', P.say('wrist'))
    ]), st.ids.length > 1 && strip(st.ids, s.id));
    if (st.editing) kids.slice(0, 3).forEach(function (k) { if (k) k.inert = true; });
    var nav = P.nav(st.name + ' ' + (st.ids.indexOf(s.id) + 1) + ' trên ' + st.ids.length, function () { P.go(st.from); }, 'Quay lại');
    nav.inert = !!st.editing;
    return kids.concat(nav, st.editing && editor(s));
  };

  /* ---------- Chấm kết quả ---------- */
  P.record = function (others) {
    var more = others === true, list = more ? S.filter(function (s) { return !s.out; }) : P.open(), on = ['done', 'untapped'].indexOf(st.screen) >= 0;
    P.go('walk', { ids: list.map(function (s) { return s.id; }), at: 0, others: more, each: V.reduced, held: false, passed: [], last: on ? st.last : null, id: list[0].id, from: on ? st.from : st.screen });
  };
  function untapped() { return (st.passed || []).filter(function (id) { return !S[id].out; }); }
  function finish() { P.go(untapped().length ? 'untapped' : 'done'); }
  function step(by) { st.at += by; st.held = by < 0; if (st.at < st.ids.length) P.go('walk', { id: st.ids[st.at] }); else finish(); }
  /* Việc ghi sau cùng, để hoàn tác: một cú ({id, was}), hoặc mọi cú được xác nhận là vào ({landed}). */
  function write(s, out) { st.last = { id: s.id, was: s.out }; s.out = out; st.passed = st.passed.filter(function (id) { return id !== s.id; }); }
  function undo() {
    var last = st.last, at;
    st.last = null;
    if (last.landed) { last.landed.forEach(function (id) { S[id].out = null; }); st.passed = last.landed; return P.go('untapped'); }
    S[last.id].out = last.was;
    at = st.ids.indexOf(last.id);
    if (at >= 0) P.go('walk', { at: at, id: last.id, held: true }); else P.show();
  }
  /** Dòng “đã ghi gì” kèm nút Hoàn tác. Chưa có gì thì vẫn chiếm chỗ, để các nút khác không nhảy. */
  function undoRow() {
    var last = st.last, text = !last ? '' : last.landed ? P.say('wrote-all', last.landed.length) : P.say('wrote', D.clock(S[last.id].t), P.NAME[S[last.id].out]);
    return h('div', { class: 'tt-side tt-undo' + (last ? '' : ' is-empty') }, [h('span', { class: 'tt-num', role: 'status' }, text), btn('tt-link', 'Hoàn tác', undo, 'undo', { disabled: !last })]);
  }
  /* Chỉ bấm cú hỏng: hết clip mà không bấm gì thì sang cú kế, app chưa ghi gì. Quay lại một cú thì cú ấy đứng yên tới khi bấm.
     Đầu clip, bóng của cú mới chưa đánh: nút còn ghi cho cú trước, và clip cứ chạy tiếp. */
  var FLIGHT = 0.3;
  SCREEN.walk = function () {
    var s = S[st.id], runs = !st.each && !st.others && !st.held, before = runs && st.at > 0 ? S[st.ids[st.at - 1]] : null, busy = false;
    var clip = P.clip(s, runs ? { grace: 0.9, onTime: function (t) { if (before && t >= FLIGHT) { before = null; fill(); } }, onEnd: function () { if (!s.out && st.passed.indexOf(s.id) < 0) st.passed.push(s.id); step(1); } } : {});
    var about = st.others ? st.ids.map(function (id) { return S[id]; }) : P.ground();
    var nav = P.nav('Còn ' + (st.ids.length - st.at) + ' cú', function () { if (untapped().length) P.go('untapped'); else P.go(st.from); }, 'Đóng', 'close');
    nav.lastChild.replaceWith(P.pick('tt-glass tt-more', 'Thêm', [['', '⋯'], ['each', st.each ? 'Chỉ bấm cú hỏng' : 'Bấm cho từng cú'], ['skip', 'Bỏ qua cú này']].filter(function (o) { return !st.others || o[0] !== 'each'; }), '', function (v) { if (v === 'skip') step(1); else P.go('walk', { each: !st.each }); }, 'more'));
    var bar = h('div', { class: 'tt-progress', role: 'img' }), ask = h('h4', { class: 'tt-h2' }), when = h('span', { class: 'tt-small tt-num' }), wrote = h('div');
    var outs = P.outcomes('tt-outs--grid', null, function (v, b) {
      var q = before || s, late = q !== s;
      if (busy) return;
      busy = true;
      b.setAttribute('aria-pressed', 'true');
      setTimeout(function () {
        busy = false;
        if (st.screen !== 'walk' || !b.isConnected) return;
        write(q, v);
        if (late) fill(); else step(1);
      }, PAUSE);
    });
    /* Chữ và nút theo cú đang được hỏi; không dựng lại màn, nên clip không chạy lại từ đầu. */
    function fill() {
      var q = before || s, t = P.tally(about), kind = { unknown: 'Cú', overhead: 'Cú giao, đập' }[q.kind] || P.KIND[q.kind];
      bar.setAttribute('aria-label', 'Đã chấm ' + t.done + ' trên ' + t.all + ' cú'); bar.replaceChildren(D.bar(t.done / t.all));
      ask.textContent = before ? P.say('late') : runs ? P.say('only-misses') : kind + ' này vào hay hỏng?';
      when.textContent = D.clock(q.t);
      P.OUT.forEach(function (o, i) { outs.children[i].setAttribute('aria-pressed', String(q.out === o[0])); });
      wrote.replaceChildren(undoRow());
    }
    fill();
    return stage([nav, bar, clip.picture, clip.controls], h('div', { class: 'tt-walk', 'data-home': '', tabindex: '-1' }, [
      h('div', { class: 'tt-side' }, [ask, when]), outs, wrote,
      h('div', { class: 'tt-side' }, [btn('tt-link', [D.icon('back', 15, 3), 'Cú trước'], function () { step(-1); }, 'prev', { disabled: st.at < 1 }), h('span', { class: 'tt-small' }, P.say('rule')),
        P.pick('tt-pick', 'Sai loại cú', [['', 'Sai loại cú']].concat(P.kindOptions()), '', function (k) { var q = before || s; q.kind = k; q.by = 'bạn đã chọn loại'; if (q === s && !st.others && P.GROUND.indexOf(k) < 0) step(1); else P.show(); }, 'kind')])
    ]));
  };
  SCREEN.untapped = function () {
    var ids = untapped();
    function judge(list) { P.go('walk', { ids: list, at: 0, id: list[0], each: true, held: false }); }
    return P.heroPage({ label: 'Bạn đã xem hết', hero: [P.title('Bạn đã xem hết', ids.length + ' cú không bấm gì')], page: [
      P.part([P.main('Ghi ' + ids.length + ' cú là vào', function () { ids.forEach(function (id) { S[id].out = 'in'; }); P.go('done', { last: { landed: ids } }); }, 'landed'),
        P.soft('Chấm lại từng cú', function () { judge(ids); }, 'judge'), st.last && undoRow()], 'Các cú ấy đều vào?', P.say('untapped-why')),
      P.part(h('div', { class: 'tt-doubts' }, ids.map(function (id) { return btn('tt-line', [D.icon('play', 17), h('b', { class: 'tt-num' }, D.clock(S[id].t) + ' · ' + P.KIND[S[id].kind]), D.icon('next', 15, 3)], function () { judge([id]); }, 'judge-' + id); })), ids.length + ' cú sẽ ghi là vào', P.say('doubt'))
    ] }).concat(P.nav('', function () { P.go(st.from); }, 'Đóng', 'close'));
  };
  /* Câu “còn thiếu bao nhiêu” sau khi chấm, và thanh tới lần tính sau. */
  function progress() {
    var u = P.report(), next = st.many ? 480 : 240, have = (st.many ? P.LONG.usable : 0) + u.n + u.unfinished;
    if (st.others) return [h('p', null, P.say('saved'))];
    if (!st.many && u.tooUnsure) return [h('p', null, P.say('walk-unsure', u.unsure, u.done))];
    return [h('p', null, P.say(st.many ? 'walk-next' : 'walk-first', next - have)), h('div', { class: 'tt-side tt-num' }, ['Tới lần tính sau', h('b', null, have + '/' + next)]), D.bar(have / next)];
  }
  SCREEN.done = function () {
    var list = st.others ? st.ids.map(function (id) { return S[id]; }) : P.ground(), t = P.tally(list), misses = list.filter(P.isMiss), rest = S.filter(function (s) { return !s.out; }).length;
    var rates = P.rates().filter(function (q) { return q.value != null; }).map(function (q) { return P.KIND[q.kind] + ' vào ' + P.percent(q.value); });
    function close() { P.go(st.from); }
    return P.heroPage({ label: 'Đã chấm xong', hero: [P.title(st.others ? 'Các cú còn lại' : 'Cú thuận, trái, vô-lê', rates.length ? rates.join(', ') : 'Đã chấm ' + t.done + ' cú')], page: [
      P.part([P.split(t), h('div', { class: 'tt-counts tt-num' }, P.OUT.filter(function (o) { return t[o[0]]; }).map(function (o) { return h('div', null, [h('strong', null, String(t[o[0]])), o[1].toLowerCase()]); }))]),
      st.last && P.part(undoRow()),
      P.part(progress().concat(misses.length ? P.main('Xem lại ' + misses.length + ' cú hỏng', function () { P.openStroke(misses[0], misses, 'done'); }, 'misses', 'play') : P.main('Đóng', close),
        !st.others && rest ? P.soft('Chấm ' + rest + ' cú khác', function () { P.record(true); }, 'others') : null), 'Tiếp theo')
    ] }).concat(P.nav('', close, 'Đóng', 'close'));
  };
});
