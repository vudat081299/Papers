/* pages/js/tennis-dashboard-cloud.js — nối trang với máy chủ (dự án Supabase; địa chỉ và khoá công khai: pages/data/tennis-cloud.json). Gọi thẳng REST, không SDK, không đụng DOM.
   TD.cloud: ready() → Promise<có máy chủ?>, user() → {id, email} | null, arrived: {type, error} khi trang mở từ link trong email;
   signUp, signIn(email, mật khẩu), forget(email), setPassword(mật khẩu), signOut(), remove() (xoá tài khoản), get(đường dẫn), put(bảng, khoá, dòng), drop(đường dẫn), on(fn) gọi mỗi khi đăng nhập, đăng xuất; fn('signed_out') khi phiên mất mà không phải do bấm ở tab này.
   Hỏng thì ném Error có .code: mã của Supabase, hoặc offline, server, signed_out. Token ở localStorage; mật khẩu không được lưu. */
(function () {
  'use strict';
  var TD = window.TD, KEY = 'tennis-dashboard-account', HERE = document.currentScript.src, EARLY = 60e3, WAIT = 30e3;
  var conf = { url: '', key: '' }, ses = read(), heard = [], renewing = null, page = location.origin + location.pathname, arrived = landing();

  function fail(code, status) { var e = new Error('tennis-dashboard cloud: ' + code); e.code = code; e.status = status; return e; }
  function read() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
  function write(v) {
    ses = v;
    try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch (e) { /* bị chặn: chỉ nhớ tới khi đóng trang */ }
  }
  function tell(why) { heard.forEach(function (fn) { fn(why); }); }
  function keep(r, quiet) {
    write({ access: r.access_token, refresh: r.refresh_token, until: Date.now() + r.expires_in * 1000, id: r.user.id, email: r.user.email });
    if (!quiet) tell();
  }
  /** Link trong email đưa về đây với token, hoặc lỗi, nằm sau dấu #. Lấy xong thì xoá khỏi thanh địa chỉ. */
  function landing() {
    if (!/[#&](access_token|error_code|error)=/.test(location.hash)) return null;
    var p = new URLSearchParams(location.hash.slice(1));
    history.replaceState(null, '', location.pathname);
    return { type: p.get('type'), error: p.get('error_code') || p.get('error'), tokens: p.get('access_token') ? { access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: +p.get('expires_in') || 3600 } : null };
  }

  function call(method, path, body, access, wait, prefer) {
    var stop = new AbortController(), late = setTimeout(function () { stop.abort(); }, wait || WAIT), head = { apikey: conf.key };
    if (access) head.Authorization = 'Bearer ' + access;
    if (prefer) head.Prefer = prefer;
    if (body) head['Content-Type'] = 'application/json';
    return fetch(conf.url + path, { method: method, headers: head, body: body ? JSON.stringify(body) : undefined, signal: stop.signal, cache: 'no-store' }).then(function (r) {
      return r.text().then(function (s) {
        var j = null;
        try { j = s ? JSON.parse(s) : null; } catch (e) { if (r.ok) throw fail('server', r.status); }
        if (r.ok) return j;
        throw fail(r.status >= 500 ? 'server' : j && (j.error_code || typeof j.code === 'string' && j.code) || 'http_' + r.status, r.status);
      });
    }, function () { throw fail('offline'); }).catch(function (e) { throw e.code && typeof e.code === 'string' ? e : fail('offline'); }).finally(function () { clearTimeout(late); });
  }
  /** Mỗi mã làm mới chỉ dùng được một lần, nên các tab phải xếp hàng, và tab sau dùng token tab trước vừa lấy. */
  function renew(old) {
    if (renewing) return renewing;
    function work() {
      var now = read() || ses;
      if (!now) throw fail('signed_out');
      if (now.access !== old) { ses = now; return now.access; }
      return call('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: now.refresh }).then(function (r) { if (!ses || ses.id !== r.user.id) throw fail('signed_out'); keep(r, true); return r.access_token; }, function (e) {
        if ([400, 401, 403].indexOf(e.status) < 0) throw e;                                  // mất mạng, quá tải: vẫn đang đăng nhập
        write(null); tell('signed_out'); throw fail('signed_out');
      });
    }
    renewing = Promise.resolve().then(function () { return navigator.locks ? navigator.locks.request(KEY, work) : work(); }).finally(function () { renewing = null; });
    return renewing;
  }
  function authed(method, path, body, wait, prefer) {
    if (!ses) return Promise.reject(fail('signed_out'));
    var fresh = ses.until - EARLY > Date.now() ? Promise.resolve(ses.access) : renew(ses.access);
    return fresh.then(function (access) {
      return call(method, path, body, access, wait, prefer).catch(function (e) {
        if (e.status !== 401) throw e;
        return renew(access).then(function (next) { return call(method, path, body, next, wait, prefer); });
      });
    });
  }
  function leave() { write(null); tell(); }
  function back(path) { return path + '?redirect_to=' + encodeURIComponent(page); }

  var ready = fetch(new URL('../data/tennis-cloud.json', HERE).href).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }).then(function (c) {
    conf = { url: String(c.url || '').replace(/\/+$/, ''), key: c.key || '' };
    if (!conf.url || !arrived || !arrived.tokens) return !!conf.url;
    return call('GET', '/auth/v1/user', null, arrived.tokens.access_token).then(function (u) {
      if (ses && ses.id !== u.id) { arrived.error = 'other_account'; return true; }            // link do người khác gửi không được đổi tài khoản đang mở
      keep(Object.assign({ user: u }, arrived.tokens)); return true;
    }, function (e) { arrived.error = e.code; return true; });
  });
  addEventListener('storage', function (e) { if (e.key !== KEY && e.key !== null) return; var was = ses && ses.id; ses = read(); if (was !== (ses && ses.id)) tell(ses ? undefined : 'signed_out'); });

  TD.cloud = {
    arrived: arrived, ready: function () { return ready; }, on: function (fn) { heard.push(fn); },
    user: function () { return conf.url && ses ? { id: ses.id, email: ses.email } : null; },
    signIn: function (email, password) { return call('POST', '/auth/v1/token?grant_type=password', { email: email, password: password }).then(function (r) { keep(r); }); },
    /** → true khi vào được ngay, false khi phải bấm link trong email trước. */
    signUp: function (email, password) { return call('POST', back('/auth/v1/signup'), { email: email, password: password }).then(function (r) { if (r.access_token) keep(r); return !!r.access_token; }); },
    forget: function (email) { return call('POST', back('/auth/v1/recover'), { email: email }); },
    setPassword: function (password) { return authed('PUT', '/auth/v1/user', { password: password }); },
    signOut: function () { var p = authed('POST', '/auth/v1/logout?scope=local').catch(function () { /* mất mạng: token ở máy này vẫn được xoá */ }); leave(); return p; },
    remove: function () { return authed('POST', '/rest/v1/rpc/delete_account', {}).then(leave); },
    /** wait: chờ tối đa bao nhiêu ms rồi coi là mất mạng. */
    get: function (path, wait) { return authed('GET', '/rest/v1/' + path, null, wait); },
    /** Thêm dòng, hay ghi đè dòng cùng khoá (keys: tên các cột khoá). Dashboard chỉ ghi stroke_edits; buổi và live là của trang Fake iPhone. */
    put: function (table, keys, row, wait) { return authed('POST', '/rest/v1/' + table + '?on_conflict=' + keys, row, wait, 'resolution=merge-duplicates,return=minimal'); },
    drop: function (path) { return authed('DELETE', '/rest/v1/' + path, null, 0, 'return=minimal'); }
  };
})();
