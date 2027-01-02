/* pages/js/tennis-dashboard-edits.js — sửa loại cú và kết quả của buổi trong tài khoản. Bản sửa nằm ở bảng stroke_edits cho tới khi iPhone lấy; trong lúc chờ, trang phủ nó lên buổi máy chủ gửi. Luật: tennis-tracking/docs/SPEC.md, mục 8; app phủ cùng cách (WebSession.laying).
   TD.edits.of(các dòng) → Map mã buổi → [dòng]. TD.edits.lay(buổi, các dòng) → buổi mới, không đổi buổi gốc; cú khác buổi gốc thì có was (cú ở buổi gốc); buổi có edited (số cú khác) và rev. TD.edits.row(mã buổi, cú ở buổi gốc, trường, giá trị) → dòng để gửi. TD.edits.back(cú) → [[trường, giá trị]] để trả cú về như buổi gốc. Bốn hàm này không đụng DOM, chạy được bằng Node.
   TD.editDesk({send(dòng) → Promise, changed(mã buổi)}) → sổ các bản sửa: của máy chủ, đang gửi, và vừa gửi xong mà lần hỏi máy chủ gần nhất chưa kịp thấy.
   TD.editRow() → {el, update(cú đang chọn | null, buổi)}: hàng ô sửa dưới dòng thời gian của trang Session. Lời: texts.edit trong pages/data/tennis-dashboard.json. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {}, E = TD.edits = {}, NEAR = .25, FIELDS = ['kind', 'outcome'], rev = 0;
  E.KINDS = ['forehand', 'backhand', 'forehand_volley', 'backhand_volley', 'overhead'];
  E.OUTCOMES = ['in', 'net', 'out', 'unsure'];

  E.of = function (rows) { var by = new Map(); rows.forEach(function (r) { if (!by.has(r.session_id)) by.set(r.session_id, []); by.get(r.session_id).push(r); }); return by; };
  /** Mã cú trong bản sửa → cú: đúng mã; mã không còn thì cú gần giờ nhất mà không bản sửa nào gọi đúng mã. Cặp gần nhau nhất ghép trước, mỗi cú một lần. */
  function find(strokes, edits) {
    var got = new Map(), times = new Map(), named = new Set(), taken = new Set(), pairs = [];
    strokes.forEach(function (s) { if (!got.has(s.id)) got.set(s.id, s); });
    edits.forEach(function (e) { times.set(e.stroke_id, e.t_s); if (got.has(e.stroke_id)) named.add(got.get(e.stroke_id)); });
    times.forEach(function (t, id) { if (!got.has(id)) strokes.forEach(function (s) { var gap = Math.abs(s.t - t); if (gap < NEAR && !named.has(s)) pairs.push({ gap: gap, id: id, s: s }); }); });
    pairs.sort(function (a, b) { return a.gap - b.gap || a.s.t - b.s.t || (a.id < b.id ? -1 : 1); }).forEach(function (p) { if (!got.has(p.id) && !taken.has(p.s)) { got.set(p.id, p.s); taken.add(p.s); } });
    return got;
  }
  /** Trường hay giá trị lạ là của bản mới hơn: để yên. Cú người chơi tự thêm thì không có loại nào để về. */
  function change(s, e) {
    if (e.field === 'outcome' && (e.value == null || E.OUTCOMES.indexOf(e.value) >= 0)) s.outcome = e.value || 'missing';
    if (e.field === 'kind' && E.KINDS.indexOf(e.value) >= 0) { s.kind = e.value; s.corrected = true; }
    if (e.field === 'kind' && e.value == null && s.model && s.model !== 'none') { s.kind = TD.KINDS.indexOf(s.model) < 0 ? 'unknown' : s.model; s.corrected = false; }
  }
  E.lay = function (session, edits) {
    var at = find(session.strokes, edits), n = 0, out = Object.assign({}, session, { strokes: session.strokes.map(function (s) { return Object.assign({}, s); }) });
    edits.forEach(function (e) { var s = at.get(e.stroke_id); if (s) change(out.strokes[session.strokes.indexOf(s)], e); });
    out.strokes.forEach(function (s, i) { var old = session.strokes[i]; if (s.kind !== old.kind || s.outcome !== old.outcome || s.corrected !== old.corrected) { s.was = old; n++; } });
    out.edited = n; out.rev = ++rev;
    return out;
  };
  function outcomeOf(s) { return s.outcome === 'missing' ? null : s.outcome; }
  E.row = function (id, s, field, value) { return { session_id: id, stroke_id: s.id, field: field, value: value, was: field === 'kind' ? s.kind : outcomeOf(s), t_s: s.t }; };
  E.back = function (s) {
    var old = s.was;
    return [(s.kind !== old.kind || s.corrected !== old.corrected) && ['kind', old.corrected ? old.kind : null], s.outcome !== old.outcome && ['outcome', outcomeOf(old)]].filter(Boolean);
  };

  TD.editDesk = function (o) {
    var there = new Map(), mine = new Map(), asked = 0, lines = new Map(), me;
    function key(r) { return r.session_id + ' ' + r.stroke_id + ' ' + r.field; }
    function merged(id, saving) {
      var all = new Map((there.get(id) || []).map(function (r) { return [key(r), r]; }));
      mine.forEach(function (e, k) { var r = saving && e.want || e.saved; if (r && r.session_id === id) all.set(k, r); });
      return Array.from(all.values());
    }
    return me = {
      reset: function (rows) { there = E.of(rows || []); mine = new Map(); },
      /** Gọi ngay trước khi hỏi máy chủ; số trả về đưa lại cho take. */
      ask: function () { return ++asked; },
      /** Câu trả lời của lần hỏi thứ n. Bản sửa gửi xong sau khi hỏi thì câu trả lời ấy chưa biết tới: vẫn giữ. */
      take: function (id, rows, n) {
        there.set(id, rows);
        mine.forEach(function (e, k) { if (e.id === id && e.saved && n > e.after) { e.saved = null; if (!e.want) mine.delete(k); } });
      },
      drop: function (id) { there.delete(id); mine.forEach(function (e, k) { if (e.id === id) mine.delete(k); }); },
      list: function (id) { return merged(id, true); },
      /** Mọi bản sửa máy chủ đã nhận. */
      rows: function () { var ids = new Set(there.keys()); mine.forEach(function (e) { ids.add(e.id); }); return [].concat.apply([], Array.from(ids).map(function (id) { return merged(id, false); })); },
      busy: function (id, stroke) { return Array.from(mine.values()).some(function (e) { return e.id === id && e.want && e.want.stroke_id === stroke; }); },
      /** Hiện ngay, rồi gửi. Các lần sửa của một cú đi lần lượt, nên lần sau không bao giờ tới máy chủ trước lần trước. Hỏng thì về giá trị máy chủ đã nhận gần nhất. */
      save: function (r) {
        var k = key(r), line = r.session_id + ' ' + r.stroke_id, book = mine, e = mine.get(k) || { id: r.session_id, want: null, saved: null, after: 0 }, sent;
        e.want = r; mine.set(k, e); o.changed(r.session_id);
        sent = (lines.get(line) || Promise.resolve()).then(function () {
          if (e.want !== r) return;                                                         // đã chọn giá trị khác trong lúc chờ
          if (book !== mine) throw Object.assign(new Error('signed out'), { code: 'signed_out' });   // tài khoản đã đóng trước khi tới lượt
          return o.send(r).then(function () { e.saved = r; e.after = asked; if (e.want === r) e.want = null; o.changed(r.session_id); }, function (x) {
            if (e.want !== r) return;                                                         // giá trị chọn sau còn đang chờ gửi
            e.want = null; if (!e.saved) book.delete(k);
            o.changed(r.session_id); throw x;
          });
        });
        lines.set(line, sent.catch(function () { /* người gọi đã nhận lỗi */ }));
        return sent;
      }
    };
  };

  TD.editRow = function () {
    var U = TD.ui, h = U.h, L = U.T.edit, s = null, failed = '', hoped = [], unsaved = [], result = U.select('Result', function (v) { put([['outcome', v || null]]); }), kind = U.select('Stroke type', function (v) { put([['kind', v === 'guess' ? null : v]]); });
    var say = h('span', { class: 'td-fix__say', role: 'status' }), chip = h('span', { class: 'k-chip k-chip--warn', lang: 'en' }, 'Waiting for iPhone'),
      undo = U.btn('Undo', function () { U.Kit.$('.k-dd__btn', el).focus(); put(E.back(s)); });
    function field(label, box) { return h('div', { class: 'k-control' }, [h('span', { class: 'k-control__label', lang: 'en' }, label), box]); }
    var el = h('div', { class: 'td-fix' }, [field('Result', result), field('Stroke type', kind), h('div', { class: 'td-fix__state' }, [chip, say, undo])]);
    /** Cú đang có đúng những giá trị vừa chọn: máy chủ đã nhận, dù câu trả lời bị mất trên đường. */
    function holds(list) { return list.every(function (c) { return c[0] === 'outcome' ? outcomeOf(s) === c[1] : c[1] == null ? !s.corrected : s.corrected && s.kind === c[1]; }); }
    function put(list) {
      var of = s, id;
      if (!s) { draw(); return; }                                                            // buổi biến mất trong lúc danh sách đang mở
      id = s.s.id; failed = ''; hoped = list; unsaved = [];
      Promise.all(list.map(function (c) { return TD.app.edit(of, c[0], c[1]); })).then(draw, function (e) {
        var A = U.T.account.errors, at = U.clock(of.t), why = L.errors[e.code] || A[e.code] || A.other, here = e.code !== '23503' && e.code !== 'signed_out' && el.isConnected && s && s.s.id === id;
        if (!e.code) console.error(e);
        if (here) { hoped = list; failed = U.say(L.failed, { time: at, why: why }); draw(); return; }
        // buổi đã mất, phiên đã hết, hay đang xem buổi khác: hàng này không còn đó để nói
        if (unsaved.indexOf(at) < 0) unsaved.push(at);
        TD.app.say('warn', U.say(e.code === 'offline' || e.code === 'server' ? L.maybe : L.lost, { time: unsaved.join(', '), why: why }));
      });
    }
    function draw() {
      var busy = !!s && TD.app.editing(s), waits = !!s && !!s.was && !busy, own = s && s.corrected && s.model && s.model !== 'none';
      if (failed && s && holds(hoped)) failed = '';
      result.disabled = kind.disabled = !s;
      result.fill(E.OUTCOMES.map(function (v) { return [v, U.OUT[v]]; }).concat([['', s ? 'No result' : '–']]), s && s.outcome !== 'missing' ? s.outcome : '');
      kind.fill((s && E.KINDS.indexOf(s.kind) >= 0 ? [] : [[s ? s.kind : '', s ? U.KIND[s.kind].label : '–']]).concat(E.KINDS.map(function (k) { return [k, U.KIND[k].label]; }), own ? [['guess', 'App’s guess', U.KIND[TD.KINDS.indexOf(s.model) < 0 ? 'unknown' : s.model].label]] : []), s ? s.kind : '');
      chip.hidden = undo.hidden = !waits;
      say.textContent = failed || (busy ? L.saving : waits ? L.waiting : L.idle); say.classList.toggle('is-bad', !!failed);
    }
    return { el: el, update: function (stroke, session) {
      if (!stroke || stroke.s !== session) stroke = null;
      if (!s || !stroke || stroke.s.id !== s.s.id || stroke.id !== s.id) failed = '';
      // cú biến mất trong lúc danh sách của nó đang mở
      if (s && !stroke && el.contains(document.activeElement)) { U.Kit.dropdown.close(); U.Kit.$('.td-sel .is-next', el.parentNode).focus({ preventScroll: true }); }
      s = stroke; el.hidden = !session.strokes.length || !TD.app.canEdit(session); draw();
    } };
  };

  if (typeof module !== 'undefined') module.exports = TD;
})(typeof window === 'undefined' ? globalThis : window);
