/* pages/js/tennis-dashboard-store.js — nhớ dữ liệu trong IndexedDB của trình duyệt. TD.store: buổi mở từ file; TD.kept: bản chép của buổi trong tài khoản, để lần sau khỏi tải lại.
   Mỗi kho: load() → {sessions: Map, answers, same: mã các người chơi đã nhận là một người} hoặc null; save(các buổi, answers, same), drop(các id), edits(các bản sửa đang chờ iPhone), clear(). Trình duyệt chặn IndexedDB (cửa sổ riêng tư, hết chỗ) thì mọi hàm trả Promise bị từ chối; trang vẫn chạy trong bộ nhớ. */
(function () {
  'use strict';
  var TD = window.TD;
  function shelf(name) {
    var opened = null;
    function open() {
      if (opened) return opened;
      opened = new Promise(function (ok, no) {
        var r = indexedDB.open(name, 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('sessions', { keyPath: 'id' }); r.result.createObjectStore('meta'); };
        r.onsuccess = function () { var db = r.result; db.onversionchange = function () { db.close(); opened = null; }; ok(db); };
        r.onerror = function () { no(r.error); };
        r.onblocked = function () { no(new Error('blocked')); };
      });
      opened.catch(function () { opened = null; });
      return opened;
    }
    function run(mode, fn) {
      return open().then(function (db) {
        return new Promise(function (ok, no) {
          var tx = db.transaction(['sessions', 'meta'], mode), out = fn(tx.objectStore('sessions'), tx.objectStore('meta'));
          tx.oncomplete = function () { ok(out); };
          tx.onerror = tx.onabort = function () { no(tx.error || new Error('aborted')); };
        });
      });
    }
    return {
      load: function () {
        return run('readonly', function (s, m) { return [s.getAll(), m.get('answers'), m.get('same'), m.get('edits')]; }).then(function (q) {
          return q[0].result.length ? { sessions: new Map(q[0].result.map(function (x) { return [x.id, x]; })), answers: q[1].result || null, same: q[2].result || [], edits: q[3].result || [] } : null;
        });
      },
      save: function (sessions, answers, same) { return run('readwrite', function (s, m) { sessions.forEach(function (x) { s.put(x); }); m.put(answers, 'answers'); m.put(same || [], 'same'); }); },
      drop: function (ids) { return run('readwrite', function (s) { ids.forEach(function (id) { s.delete(id); }); }); },
      edits: function (rows) { return run('readwrite', function (s, m) { m.put(rows, 'edits'); }); },
      clear: function () { return run('readwrite', function (s, m) { s.clear(); m.clear(); }); }
    };
  }
  TD.store = shelf('tennis-dashboard');
  TD.kept = shelf('tennis-dashboard-account');
})();
