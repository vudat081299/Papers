/* pages/js/tennis-dashboard-cloud-sync.js — giữ bản chép của các buổi trong tài khoản khớp với máy chủ: hỏi (session_id, hash) mỗi 20 giây khi trang đang mở, chỉ tải buổi mới, buổi đổi, buổi do bộ đọc cũ đọc (TD.READER); bỏ buổi đã xoá. Tải nhiều buổi thì báo changed một lần ở cuối, vì mỗi lần báo là tính lại mọi hình. Bản sửa đang chờ iPhone (TD.editDesk) được phủ lên: box.sessions là buổi đã phủ, buổi như máy chủ gửi giữ riêng.
   TD.sync({changed(tin), state()}) → {box: {sessions, answers}, at (lần khớp gần nhất), left (số buổi còn phải tải), error, unread, restart(), remove(mã buổi) → Promise, hurry(có?), edit(cú, trường, giá trị) → Promise, editing(cú), canEdit}: canEdit: máy chủ có bảng stroke_edits. hurry hỏi 3 giây một lần khi đang đợi buổi vừa đánh. tin: {added, updated, removed, first, mine}; first: lần nạp đầu sau khi mở trang hay đăng nhập; mine: người xem vừa bấm xoá ở đây. */
(function () {
  'use strict';
  var TD = window.TD, EVERY = 20e3, SOON = 3e3, PAGE = 1000, MANY = 8, HEAVY = 120e3, LONG = 20e3, QUICK = 5e3, AGAIN = 6e5;   // PAGE: máy chủ trả nhiều nhất chừng ấy dòng một lần. HEAVY: chờ một lượt tải buổi tối đa chừng ấy; lượt lâu quá LONG thì lượt sau xin nửa số buổi, nhanh dưới QUICK thì gấp đôi. AGAIN: máy chủ chưa có bảng stroke_edits thì chừng ấy mới hỏi lại

  TD.sync = function (o) {
    var me = { box: empty(), at: 0, left: 0, error: null, unread: 0, restart: restart, remove: remove, hurry: function (yes) { if (soon === yes) return; soon = yes; if (yes) tick(); },
      canEdit: false, edit: function (s, field, value) { return desk.save(TD.edits.row(s.s.id, s.was || s, field, value)); }, editing: function (s) { return desk.busy(s.s.id, s.id) || !!s.was && desk.busy(s.s.id, s.was.id); } }, soon = false, many = MANY, user = null, turn = 0, busy = false, again = false, timer = 0, first = true, broken = new Map(), base = new Map(), laid = new Map(), noTable = 0;
    var desk = TD.editDesk({ send: send, changed: function (id) { if (lay(id)) { o.changed({ added: 0, updated: 0, removed: 0, first: false }); } } });
    function empty() { return { sessions: new Map(), answers: null }; }
    function log(e) { console.info('Tennis Dashboard: account copy not kept,', e && e.message); }

    function restart() {
      var now = TD.cloud.user(), mine = ++turn;
      user = now; me.box = empty(); me.at = me.left = me.unread = 0; me.error = null; first = true; busy = false; me.canEdit = false; noTable = 0; broken.clear(); base.clear(); laid.clear(); desk.reset(); clearTimeout(timer);
      if (!now) { TD.kept.clear().catch(log); return Promise.resolve(); }
      return TD.kept.load().catch(function () { return null; }).then(function (old) {
        if (mine !== turn) return;
        var ours = old && Array.from(old.sessions.values()).every(function (s) { return s.user === now.id; });
        if (ours) { desk.reset(old.edits); old.sessions.forEach(put); me.box = { sessions: me.box.sessions, answers: old.answers && old.answers.user === now.id ? old.answers : null }; o.changed({ added: old.sessions.size, updated: 0, removed: 0, first: true }); }
        return (old && !ours ? TD.kept.clear().catch(log) : Promise.resolve()).then(tick);
      });
    }
    /** Xoá một buổi trên máy chủ rồi bỏ khỏi bản chép. */
    function remove(id) {
      var mine = turn;
      return TD.cloud.drop('sessions?session_id=eq.' + encodeURIComponent(id)).then(function () {
        if (mine !== turn || !forget(id)) return;
        TD.kept.drop([id]).catch(log); o.changed({ added: 0, updated: 0, removed: 1, first: false, mine: true });
      });
    }
    function put(s) { base.set(s.id, s); lay(s.id); }
    function forget(id) { base.delete(id); laid.delete(id); desk.drop(id); return me.box.sessions.delete(id); }
    /** Phủ các bản sửa lên buổi; → có gì đổi không. */
    function lay(id) {
      var s = base.get(id), list, sign, old = laid.get(id);
      if (!s) return false;
      list = desk.list(id); sign = list.map(function (r) { return [r.stroke_id, r.field, r.value].join(' '); }).sort().join('|');
      if (old && old.s === s && old.sign === sign) return false;
      laid.set(id, { s: s, sign: sign }); me.box.sessions.set(id, list.length ? TD.edits.lay(s, list) : s);
      return true;
    }
    function lacks(e) { return e.code === 'PGRST205' || e.code === '42P01' || e.code === '42501'; }
    function send(row) {
      var mine = turn;
      return TD.cloud.put('stroke_edits', 'user_id,session_id,stroke_id,field', row).then(function () { if (mine === turn) setTimeout(keep); }, function (e) {
        // 23503: buổi vừa bị xoá ở nơi khác. offline, server: có thể máy chủ đã nhận mà câu trả lời bị mất
        if (mine === turn && ['23503', 'offline', 'server'].indexOf(e.code) >= 0) setTimeout(tick);
        throw e;
      });
    }
    function keep() { TD.kept.edits(desk.rows()).catch(log); }
    /** Hỏi bản sửa TRƯỚC khi hỏi buổi: iPhone gửi buổi rồi mới đánh dấu đã lấy, nên hỏi ngược lại thì giá trị cũ nháy lên. → {n, by} */
    function edits(from, got, n) {
      if (noTable && Date.now() - noTable < AGAIN) return Promise.resolve({ n: n, by: new Map() });
      return TD.cloud.get('stroke_edits?select=session_id,stroke_id,field,value,was,t_s&taken_at=is.null&order=session_id,stroke_id,field&limit=' + PAGE + '&offset=' + from).then(function (rows) {
        got = got.concat(rows); noTable = 0;
        return rows.length < PAGE ? { n: n, by: TD.edits.of(got), on: true } : edits(from + PAGE, got, n);
      }, function (e) { if (!lacks(e)) throw e; noTable = Date.now(); return { n: n, by: new Map() }; });
    }
    function tick() {
      clearTimeout(timer);
      again = busy;                                                         // lượt đang dở có thể đã hỏi trước khi có điều mới: xong thì hỏi lại ngay
      if (!user || busy || document.hidden) return;
      var mine = turn;
      busy = true;
      return pull(mine).then(function () { if (mine === turn) { me.at = Date.now(); me.error = null; first = false; } }, function (e) { if (mine === turn) { me.error = e.code || 'other'; if (!e.code) console.error(e); } }).then(function () {
        if (mine !== turn) return;
        busy = false; me.left = 0; o.state();
        timer = setTimeout(tick, again ? 0 : soon ? SOON : EVERY);
      });
    }
    function hashes(from, got) {
      return TD.cloud.get('sessions?select=session_id,hash&order=session_id&limit=' + PAGE + '&offset=' + from).then(function (rows) { got = got.concat(rows); return rows.length < PAGE ? got : hashes(from + PAGE, got); });
    }
    function pull(mine) {
      var asked;
      return edits(0, [], desk.ask()).then(function (r) { asked = r; if (mine === turn) return hashes(0, []); }).then(function (rows) {
        if (mine !== turn) return;
        var there = new Set(rows.map(function (r) { return r.session_id; })), gone = Array.from(base.keys()).filter(function (id) { return !there.has(id); });
        var want = rows.filter(function (r) { var old = base.get(r.session_id); return !(old && old.hash === r.hash && old.reader === TD.READER) && broken.get(r.session_id) !== r.hash; }).map(function (r) { return r.session_id; });
        gone.forEach(forget);
        Array.from(broken.keys()).forEach(function (id) { if (!there.has(id)) broken.delete(id); });
        if (gone.length) { TD.kept.drop(gone).catch(log); o.changed({ added: 0, updated: 0, removed: gone.length, first: first }); }
        // Buổi sắp tải lại thì đợi: bỏ bản sửa đã lấy trước khi có buổi mới là thấy giá trị cũ
        var other = me.canEdit !== !!asked.on;
        me.canEdit = !!asked.on;
        base.forEach(function (s, id) { if (want.indexOf(id) < 0) { desk.take(id, asked.by.get(id) || [], asked.n); other = lay(id) || other; } });
        if (other) { keep(); if (base.size) o.changed({ added: 0, updated: 0, removed: 0, first: first }); }
        me.left = want.length;
        if (want.length) o.state();
        var news = { added: 0, updated: 0, removed: 0, first: first };
        function tell() { if (mine === turn && news.added + news.updated) o.changed(news); }
        return fetchSome(mine, want, news, asked).then(tell, function (e) { tell(); throw e; }).then(function () { return answers(mine); }).then(function () { me.unread = broken.size; });
      });
    }
    function fetchSome(mine, want, news, asked) {
      if (!want.length || mine !== turn) return Promise.resolve();
      var lot = want.slice(0, many), began = Date.now();
      function less() { many = Math.max(1, Math.floor(lot.length / 2)); }
      return TD.cloud.get('sessions?select=session_id,hash,updated_at,data&session_id=in.(' + lot.join(',') + ')', HEAVY).catch(function (e) { less(); throw e; }).then(function (rows) {
        if (mine !== turn) return;
        var some = [], took = Date.now() - began;
        if (took > LONG) less(); else if (took < QUICK) many = Math.min(MANY, many * 2);
        rows.forEach(function (r) {
          var s = TD.row(r.data, Date.parse(r.updated_at));
          if (!s) { broken.set(r.session_id, r.hash); return; }
          broken.delete(r.session_id);
          s.id = r.session_id; s.hash = r.hash; s.user = user.id;
          if (base.has(s.id)) news.updated++; else news.added++;
          desk.take(s.id, asked.by.get(s.id) || [], asked.n); put(s); some.push(s);
        });
        me.left = want.length - lot.length;
        if (some.length) { TD.kept.save(some, me.box.answers).catch(log); keep(); }
        o.state();
        return fetchSome(mine, want.slice(lot.length), news, asked);
      });
    }
    function answers(mine) {
      if (mine !== turn) return;
      return TD.cloud.get('answers?select=hash').then(function (rows) {
        var had = me.box.answers, hash = rows.length ? rows[0].hash : null;
        if (mine !== turn || (had ? had.hash : null) === hash) return;
        return (hash ? TD.cloud.get('answers?select=hash,updated_at,data') : Promise.resolve([])).then(function (full) {
          if (mine !== turn) return;
          var r = full[0], a = r ? TD.answers(r.data, Date.parse(r.updated_at), null) : null;
          if (a) { a.hash = r.hash; a.user = user.id; a.live = true; }
          me.box.answers = a;
          TD.kept.save([], a).catch(log);
          if (me.box.sessions.size) o.changed({ added: 0, updated: 0, removed: 0, first: first });
        });
      });
    }
    document.addEventListener('visibilitychange', tick);
    addEventListener('online', tick);
    return me;
  };
})();
