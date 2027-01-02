/* pages/js/tennis-dashboard-cloud-sync.js — giữ bản chép của các buổi trong tài khoản khớp với máy chủ: hỏi (session_id, hash) mỗi 20 giây khi trang đang mở, chỉ tải buổi mới, buổi đổi, buổi do bộ đọc cũ đọc (TD.READER); bỏ buổi đã xoá. Tải nhiều buổi thì báo changed một lần ở cuối, vì mỗi lần báo là tính lại mọi hình.
   TD.sync({changed(tin), state()}) → {box: {sessions, answers}, at (lần khớp gần nhất), left (số buổi còn phải tải), error, unread, restart(), remove(mã buổi) → Promise, hurry(có?)}: hurry hỏi 3 giây một lần khi đang đợi buổi vừa đánh. tin: {added, updated, removed, first}; first: lần nạp đầu sau khi mở trang hay đăng nhập. */
(function () {
  'use strict';
  var TD = window.TD, EVERY = 20e3, SOON = 3e3, PAGE = 1000, MANY = 8, HEAVY = 120e3, LONG = 20e3, QUICK = 5e3;   // PAGE: máy chủ trả nhiều nhất chừng ấy dòng một lần. HEAVY: chờ một lượt tải buổi tối đa chừng ấy; lượt lâu quá LONG thì lượt sau xin nửa số buổi, nhanh dưới QUICK thì gấp đôi

  TD.sync = function (o) {
    var me = { box: empty(), at: 0, left: 0, error: null, unread: 0, restart: restart, remove: remove, hurry: function (yes) { if (soon === yes) return; soon = yes; if (yes) tick(); } }, soon = false, many = MANY, user = null, turn = 0, busy = false, timer = 0, first = true, broken = new Map();
    function empty() { return { sessions: new Map(), answers: null }; }
    function log(e) { console.info('Tennis Dashboard: account copy not kept,', e && e.message); }

    function restart() {
      var now = TD.cloud.user(), mine = ++turn;
      user = now; me.box = empty(); me.at = me.left = me.unread = 0; me.error = null; first = true; busy = false; broken.clear(); clearTimeout(timer);
      if (!now) { TD.kept.clear().catch(log); return Promise.resolve(); }
      return TD.kept.load().catch(function () { return null; }).then(function (old) {
        if (mine !== turn) return;
        var ours = old && Array.from(old.sessions.values()).every(function (s) { return s.user === now.id; });
        if (ours) { me.box = { sessions: old.sessions, answers: old.answers && old.answers.user === now.id ? old.answers : null }; o.changed({ added: old.sessions.size, updated: 0, removed: 0, first: true }); }
        return (old && !ours ? TD.kept.clear().catch(log) : Promise.resolve()).then(tick);
      });
    }
    /** Xoá một buổi trên máy chủ rồi bỏ khỏi bản chép. */
    function remove(id) {
      var mine = turn;
      return TD.cloud.drop('sessions?session_id=eq.' + encodeURIComponent(id)).then(function () {
        if (mine !== turn || !me.box.sessions.delete(id)) return;
        TD.kept.drop([id]).catch(log); o.changed({ added: 0, updated: 0, removed: 1, first: false });
      });
    }
    function tick() {
      clearTimeout(timer);
      if (!user || busy || document.hidden) return;
      var mine = turn;
      busy = true;
      return pull(mine).then(function () { if (mine === turn) { me.at = Date.now(); me.error = null; first = false; } }, function (e) { if (mine === turn) { me.error = e.code || 'other'; if (!e.code) console.error(e); } }).then(function () {
        if (mine !== turn) return;
        busy = false; me.left = 0; o.state();
        timer = setTimeout(tick, soon ? SOON : EVERY);
      });
    }
    function hashes(from, got) {
      return TD.cloud.get('sessions?select=session_id,hash&order=session_id&limit=' + PAGE + '&offset=' + from).then(function (rows) { got = got.concat(rows); return rows.length < PAGE ? got : hashes(from + PAGE, got); });
    }
    function pull(mine) {
      return hashes(0, []).then(function (rows) {
        if (mine !== turn) return;
        var there = new Set(rows.map(function (r) { return r.session_id; })), gone = Array.from(me.box.sessions.keys()).filter(function (id) { return !there.has(id); });
        var want = rows.filter(function (r) { var old = me.box.sessions.get(r.session_id); return !(old && old.hash === r.hash && old.reader === TD.READER) && broken.get(r.session_id) !== r.hash; }).map(function (r) { return r.session_id; });
        gone.forEach(function (id) { me.box.sessions.delete(id); });
        Array.from(broken.keys()).forEach(function (id) { if (!there.has(id)) broken.delete(id); });
        if (gone.length) { TD.kept.drop(gone).catch(log); o.changed({ added: 0, updated: 0, removed: gone.length, first: first }); }
        me.left = want.length;
        if (want.length) o.state();
        var news = { added: 0, updated: 0, removed: 0, first: first };
        function tell() { if (mine === turn && news.added + news.updated) o.changed(news); }
        return fetchSome(mine, want, news).then(tell, function (e) { tell(); throw e; }).then(function () { return answers(mine); }).then(function () { me.unread = broken.size; });
      });
    }
    function fetchSome(mine, want, news) {
      if (!want.length || mine !== turn) return Promise.resolve();
      var lot = want.slice(0, many), began = Date.now();
      function less() { many = Math.max(1, Math.floor(lot.length / 2)); }
      return TD.cloud.get('sessions?select=session_id,hash,updated_at,data&session_id=in.(' + lot.join(',') + ')', HEAVY).catch(function (e) { less(); throw e; }).then(function (rows) {
        if (mine !== turn) return;
        var put = [], took = Date.now() - began;
        if (took > LONG) less(); else if (took < QUICK) many = Math.min(MANY, many * 2);
        rows.forEach(function (r) {
          var s = TD.row(r.data, Date.parse(r.updated_at));
          if (!s) { broken.set(r.session_id, r.hash); return; }
          broken.delete(r.session_id);
          s.id = r.session_id; s.hash = r.hash; s.user = user.id;
          if (me.box.sessions.has(s.id)) news.updated++; else news.added++;
          me.box.sessions.set(s.id, s); put.push(s);
        });
        me.left = want.length - lot.length;
        if (put.length) TD.kept.save(put, me.box.answers).catch(log);
        o.state();
        return fetchSome(mine, want.slice(lot.length), news);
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
