/* pages/js/tennis-dashboard-main.js — khung của Tennis Dashboard: nhận file (thả, chọn), nhớ dữ liệu, bộ lọc chung, đổi trang con, cú đang chọn, và chọn nguồn: file, tài khoản hay dữ liệu mẫu. Ba nguồn không bao giờ trộn vào nhau.
   TD.app: {sel, pick(cú), step(±1), open(buổi, cú), turn(mã buổi): đổi buổi đang mở mà ở nguyên trang con, go(trang con, chọn sẵn), ask(câu), canEdit(buổi), edit(cú, trường, giá trị), editing(cú): như TD.sync, say(loại, chữ): lời báo đầu trang, kéo trang về đó, empty(các buổi)}; empty: lời khi không còn cú nào để vẽ, do bộ lọc hay do buổi chưa có cú. Trang con, bộ mẫu và buổi đang mở nằm trong history.state.td, nên Back, Forward, tải lại trang đều về đúng chỗ. Lời: texts trong pages/data/tennis-dashboard.json. Trang không gửi buổi nào đi đâu; buổi trong tài khoản thì gửi chỗ người xem sửa. */
(function () {
  'use strict';
  var TD = window.TD, HERE = document.currentScript.src, DAY = 864e5;
  function json(u) { return fetch(new URL(u, HERE).href).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }
  var data = json('../data/tennis-dashboard.json');
  data.catch(function () { /* báo ở dưới, khi kit đã sẵn sàng */ });
  var kept = TD.store.load().catch(function (e) { console.info('Tennis Dashboard: no saved data,', e && e.message); return null; });

  (window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
    var host = document.getElementById('td');
    Promise.all([data, kept, Kit.use('viz'), Kit.use('tooltip'), Kit.use('dropdown'), Kit.use('modal'), Kit.use('table-sheet')]).then(
      function (a) { TD.ui.init(Kit, a[0].texts); start(Kit, host, a[0].texts, a[1]); },
      function (e) { host.textContent = 'Page data not loaded: ' + e.message; console.error(e); }
    );
  });

  var VIEWS = [['overview', 'Overview'], ['session', 'Session'], ['health', 'Health'], ['questions', 'Questions'], ['swing', 'Swing'], ['table', 'Strokes']];
  /** Trang con ghi sau dấu # của địa chỉ. compare, progress: trang cũ, nay nằm trong session. */
  function viewOf(name) {
    name = name === 'compare' || name === 'progress' ? 'session' : name;
    return VIEWS.some(function (v) { return v[0] === name && TD.views[name]; }) ? name : null;
  }

  /** Hình nhỏ trên thẻ dữ liệu mẫu, chỉ để nhận ra bên trong có gì: một pha nhìn từ trên, các đường cổ tay chồng nhau. */
  function sketch(id) {
    var V = TD.ui.V, svg = V.el('svg', { viewBox: '0 0 240 120', class: 'td-try__pic', 'aria-hidden': 'true' });
    function line(d, color, width, more) {
      V.el(
        'path', Object.assign({ d: d, fill: 'none', stroke: 'var(--' + color + ')', 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, more),
        svg
      );
    }
    function dot(x, y, r, color) { V.el('circle', { cx: x, cy: y, r: r, fill: 'var(--' + color + ')' }, svg); }
    if (id === 'made') {
      V.el('rect', { x: 34, y: 0, width: 172, height: 64, fill: 'var(--c-grid)', 'fill-opacity': .5 }, svg);
      line('M34 0V64H206V0M56 0V64M184 0V64M56 6H184M120 0V6M120 58V64', 'viz-axis', 1.4);
      line('M142 84C160 92 178 82 172 74S112 70 96 78 60 96 70 100 128 88 148 72', 'c1', 2.6);
      [[142, 84, 'c5'], [172, 74, 'c5'], [96, 78, 'c2'], [70, 100, 'c2'], [148, 72, 'c5']].forEach(function (p) { dot(p[0], p[1], 5.5, p[2]); });
    } else {
      [
        'M60 40C34 64 34 92 66 98S128 84 158 54', 'M70 32C40 52 28 88 60 104S126 92 158 54', 'M52 50C30 70 44 96 74 94S132 78 158 54'
      ].forEach(function (d) { line(d, 'c5', 1.2, { 'stroke-opacity': .35 }); });
      line('M158 54C174 34 160 18 132 16', 'c5', 3, { 'stroke-opacity': .5 }); line('M60 40C34 60 32 92 64 99', 'c5', 6); line('M64 99C92 103 130 86 158 54', 'c2', 6);
      line('M158 54 192 18', 'ink', 1.6, { 'stroke-dasharray': '5 4' }); dot(158, 54, 6.5, 'c2');
    }
    return svg;
  }

  function start(Kit, host, T, saved) {
    var U = TD.ui, S = TD.stats, h = Kit.h, mine = saved || { sessions: new Map(), answers: null, same: [] }, sample = null, opened = {}, asked = 0, source = 'files', news = '', newsTimer = 0,
      view = 'overview', wanted = viewOf(location.hash.slice(1)), sid = null, st = null, views = {}, deep = 0;
    var F = { period: 'all', fromDay: '', toDay: '', drill: 'all', kinds: [], outcomes: [] };
    var app = TD.app = {
      sel: null, pick: pick, step: step, open: open, turn: turnTo, go: go, remove: removeOne, inAccount: function () { return !sample && source === 'account'; },
      canEdit: function (s) { return app.inAccount() && cloud.canEdit && !s.synthetic; }, edit: function (s, field, value) { return cloud.edit(s, field, value); }, editing: function (s) { return cloud.editing(s); },
      say: function (kind, text) { tell([[kind, text]]); says.scrollIntoView({ block: 'center', behavior: 'instant' }); }, ask: function (id) { go('questions'); if (id) { views.questions.ask(id); mark(false); } }, note: function () { mark(false); },
      empty: function (sessions) {
        if (sessions.length && sessions.every(TD.filmOnly)) return T.flags.filmOnly;
        return sessions.some(function (s) { return s.strokes.length; }) ? T.noMatch : T.noStrokes;
      }
    };
    link(mine);

    function box() { return sample || (source === 'account' ? cloud.box : mine); }
    function link(b) { b.sessions.forEach(function (s) { s.strokes.forEach(function (q) { q.s = s; }); }); }
    var file = h('input', {
      type: 'file', accept: '.json,application/json', multiple: true, hidden: true,
      onchange: function () { var f = Array.from(file.files); file.value = ''; if (f.length) take(f); }
    });
    function choose() { file.click(); }
    function tries(cls, but) {
      return T.samples.filter(function (a) { return a.id !== but; }).map(function (a) {
        return h('button', { class: cls, type: 'button', onclick: function (e) { demo(a, e.currentTarget); } }, a.button);
      });
    }
    function cite(a) { return h('a', { href: a.href, rel: 'noopener' }, a.text); }

    /* ---------- lời báo ---------- */
    var says = h('div', { class: 'td-says', 'aria-live': 'polite' }), told = [];
    function tell(list) {                                                                     // [[loại, chữ]]
      told = list;
      says.replaceChildren.apply(says, list.map(function (m) {
        return h('p', { class: 'td-msg is-' + m[0], role: m[0] === 'bad' ? 'alert' : null }, [
          h(
            'span', { class: 'k-chip k-chip--' + ({ bad: 'danger', warn: 'warn', ok: 'ok' }[m[0]] || 'outline'), lang: 'en' },
            { bad: 'Not opened', warn: 'Note', ok: 'Done' }[m[0]] || 'Working'
          ),
          m[1]
        ]);
      }));
      if (list.length) says.append(h('button', {
        class: 'k-icbtn k-icbtn--ghost k-icbtn--sm td-says__close', type: 'button', 'aria-label': 'Close message', onclick: function () { tell([]); },
        html: Kit.icon('close')
      }));
    }

    /* ---------- chưa có dữ liệu ---------- */
    var dropBox = h('div', { class: 'td-start' }, [
      h('div', { class: 'k-empty td-zone' }, [
        h('p', { class: 'k-empty__title', lang: 'en' }, 'Drop your export here'), h('p', null, T.drop),
        h('div', { class: 'k-btns' }, h('button', { class: 'k-btn k-btn--primary', type: 'button', onclick: choose }, 'Choose files')),
        h('p', { class: 'td-fine' }, T.privacy)
      ])].concat(tries('k-btn').map(function (b, i) {
        var a = T.samples[i];
        return h('div', { class: 'td-try' }, [sketch(a.id), h('p', null, T.sampleNote[a.id]), b]);
      })));
    var steps,
      zone = h('div', { class: 'td-empty' }, [dropBox, steps = h('div', { class: 'td-steps' }, [h('h2', { lang: 'en' }, 'Get the file from your iPhone'), h(
        'ol', null,
        T.steps.map(function (s, i) {
          return h('li', null, [h('span', { class: 'k-num', 'aria-hidden': 'true' }, i + 1), h('div', null, [h('b', null, s[0]), h('p', null, s[1])])]);
        })
      )])]);

    /* ---------- thanh dữ liệu, thanh lọc ---------- */
    var what = h('p', { class: 'td-what', lang: 'en' }), noted = null, wipe = U.btn('Clear data', ask, { cls: 'k-btn--ghost' }),
      quit = U.btn('Close sample', function () { sample = null; fresh(); mark(true); scrollTo({ top: 0, behavior: 'instant' }); }), other = h('span', { class: 'td-other' }), notice = h('div', { class: 'td-banner' }),
      left = h('div', { class: 'td-banner td-banner--act' }), stale = h('div', { class: 'td-banner td-banner--act' });
    var top = h('div', { class: 'td-top' }, [what, h('div', { class: 'k-btns' }, [U.btn('Add files', choose), other, quit, wipe])]);
    var tabs = U.seg('View', VIEWS.filter(function (v) { return TD.views[v[0]]; }), view, function (v) { go(v); });
    var period = U.select('Period', function (v) { F.period = v; if (v === 'custom' && !F.fromDay) range(); sync(); }),
      drill = U.select('Drill', function (v) { F.drill = v; sync(); });
    var from = h('input', { class: 'k-input k-input--sm', type: 'date', 'aria-label': 'From date', onchange: function () { F.fromDay = from.value; sync(); } }),
      to = h('input', { class: 'k-input k-input--sm', type: 'date', 'aria-label': 'To date', onchange: function () { F.toDay = to.value; sync(); } });
    var dates = h('div', { class: 'td-dates' }, [from, h('span', { 'aria-hidden': 'true' }, '–'), to]);
    var kindBox = chips('Stroke type', TD.KINDS.map(function (k) { return [k, U.KIND[k].label, U.KIND[k].color]; }), 'kinds'),
      outBox = chips('Result', TD.OUTCOMES.map(function (o) { return [o, U.OUT[o]]; }), 'outcomes');
    var count = h('span', { class: 'td-count', role: 'status', lang: 'en' }),
      reset = U.btn(
        'Reset filters', function () { F.period = 'all'; F.fromDay = F.toDay = ''; F.drill = 'all'; F.kinds = []; F.outcomes = []; sync(); }, { cls: 'k-btn--ghost' }
      );
    var more = U.btn(
      'Filters', function () { var on = bar.classList.toggle('is-open'); more.setAttribute('aria-expanded', String(on)); },
      { cls: 'td-more', attrs: { 'aria-expanded': 'false' } }
    );
    var every = h('p', { class: 'td-every', hidden: true }, T.whole),
      bar = h('div', { class: 'td-bar-top', role: 'group', 'aria-label': 'Views and filters' }, [
        h('div', { class: 'td-bar-top__main' }, [tabs, more]), every, h('div', { class: 'td-filters' }, [period, dates, drill, reset, count]),
        h('div', { class: 'td-filters td-filters--chips' }, [kindBox, outBox])
      ]);
    var stage = h('div', { class: 'td-stage' }), page = h('div', { hidden: true }, [top, notice, stale, left, bar, stage]);

    /* ---------- tài khoản ---------- */
    var account = TD.account({ pick: function (v) { sample = null; source = v; fresh(); }, said: function (kind, text) { tell([[kind, text]]); } }), online = false,
      waitsFor = h('p', { class: 'k-empty__title', lang: 'en' }), waitsWhy = h('p'),
      waits = h('div', { class: 'k-empty td-zone' }, [waitsFor, waitsWhy, h('div', { class: 'k-btns' }, tries('k-btn'))]);
    zone.prepend(waits);
    var cloud = TD.sync({ state: showAccount, changed: function (r) {
      if (!r.first) say(r);
      var was = !sample && source === 'account' && !page.hidden && view === 'session' && r.removed && !r.mine ? st.one.session : null;
      link(cloud.box);
      if (r.first && !sample && source === 'files' && !mine.sessions.size) source = 'account';
      if (sample || source !== 'account') { showAccount(); live.check(); return; }
      if (page.hidden || !cloud.box.sessions.size) { fresh(); live.check(); vanished(was); return; }
      if (app.sel) { var s = cloud.box.sessions.get(app.sel.s.id), id = app.sel.id; app.sel = s && s.strokes.filter(function (q) { return q.id === id; })[0] || null; }
      sync(); showAccount(); live.check(); vanished(was);
    } });
    /** Buổi đang xem bị xoá ở nơi khác: trang vừa chuyển sang buổi khác, nên phải nói. */
    function vanished(s) {
      if (!s || cloud.box.sessions.has(s.id)) return;
      Kit.dropdown.close(); tell(told.concat([['warn', U.say(T.account.gone, { date: U.vnDate(s.start) })]])); says.scrollIntoView({ block: 'center', behavior: 'instant' });
      Kit.$('.td-says__close', says).focus({ preventScroll: true });
    }
    var live = TD.live({
      quiet: function () { return !!sample || !!document.querySelector('dialog[open]') || scrollY > 200 || !page.hidden && (view !== 'overview' || source === 'files'); },
      has: function (id) { var s = cloud.box.sessions.get(id); return s ? s.hash : null; }, waiting: function (yes) { cloud.hurry(yes); }, layout: function () {
        document.getElementById('main').classList.toggle('is-live', !!live && live.isOpen());
      },
      arrived: function (id) { sample = null; source = 'account'; fresh(); open(id); scrollTo({ top: 0, behavior: 'instant' }); }
    });
    function say(r) {
      var parts = [
        r.added ? U.count(r.added, 'new session') : null, r.updated ? U.int(r.updated) + ' updated' : null, r.removed ? U.int(r.removed) + ' removed' : null
      ].filter(Boolean);
      if (!parts.length) return;
      news = parts.join(', '); clearTimeout(newsTimer); newsTimer = setTimeout(function () { news = ''; showAccount(); }, 60e3);
    }
    function showAccount() {
      var A = T.account, off = cloud.error && !cloud.left;
      account.el.hidden = !!sample && !TD.cloud.user();                                      // đang xem mẫu: mời đăng nhập đã nói ở màn đầu
      account.show({ open: online, sync: cloud, source: sample ? '' : source, files: mine.sessions.size, fresh: news });
      // chưa hỏi xong máy chủ lần nào thì chưa được nói tài khoản trống
      waitsFor.textContent = cloud.at ? 'No sessions yet' : off ? 'Not connected' : 'Loading your sessions';
      waitsWhy.textContent = cloud.at ? A.waiting : off ? A.waitingOff : A.waitingLoad;
    }
    TD.cloud.ready().then(function (yes) {
      online = yes; showAccount();
      if (!yes) return;
      TD.cloud.on(function (why) { changedUser(false, why); }); changedUser(true);
      if (TD.cloud.arrived) account.landed(TD.cloud.arrived);
    });
    /** why: mất phiên mà người xem không bấm Sign out; dữ liệu biến khỏi trang nên phải nói vì sao.
        first: lúc mở trang. Giữ bộ mẫu vừa mở lại từ lịch sử; chưa đăng nhập thì trang con ghi trong địa chỉ cũng phải còn. */
    function changedUser(first, why) {
      source = TD.cloud.user() ? 'account' : 'files'; news = '';
      if (TD.cloud.user() && !first) sample = null;
      cloud.restart(); live.restart(); if (first && (sample || source === 'files')) showAccount(); else fresh();
      if (why) app.say('warn', T.account.errors[why]);
    }
    host.replaceChildren(file, account.el, live.el, says, zone, page);

    function chips(name, items, key) {
      var el = h('div', { class: 'td-chipset', role: 'group', 'aria-label': name }, items.map(function (i) {
        return h(
          'button',
          {
            class: 'k-btn k-btn--sm k-btn--pill', type: 'button', 'aria-pressed': 'false', 'data-v': i[0],
            onclick: function () { var a = F[key], at = a.indexOf(i[0]); if (at < 0) a.push(i[0]); else a.splice(at, 1); sync(); }
          },
          [i[2] ? U.dot(i[2]) : null, i[1]]
        );
      }));
      el.sync = function (has) {
        Kit.$$('button', el).forEach(function (b) {
          var v = b.dataset.v, on = F[key].indexOf(v) >= 0; b.setAttribute('aria-pressed', String(on)); b.hidden = !has[v] && !on;
        });
      };
      return el;
    }
    var ymd = TD.stats.ymd, midnight = TD.stats.midnight;
    function range() { F.fromDay = ymd(st.all[0].start); F.toDay = ymd(st.now); }

    /* ---------- tính lại theo bộ lọc rồi vẽ trang con đang mở ---------- */
    function sync() {
      var all = TD.sorted(box()), newest = all[all.length - 1], f, rows, has = { kinds: {}, outs: {} }, names = {};
      // dữ liệu mẫu: tính "7 ngày qua" từ buổi mới nhất, để hình không trống dần theo năm tháng
      var now = sample || all.every(function (s) { return s.synthetic; }) ? newest.start : Date.now();
      f = { from: null, to: null, drill: F.drill === 'all' ? null : F.drill.slice(2), kinds: F.kinds, outcomes: F.outcomes };
      if (F.period === 'custom') {
        if (F.fromDay) f.from = midnight(F.fromDay); if (F.toDay) f.to = midnight(F.toDay, 1);
      } else if (F.period === 'today') f.from = midnight(ymd(now));
      else if (F.period !== 'all') f.from = now - F.period * DAY;
      rows = all.filter(function (s) { return S.inScope(s, f); }).map(function (s) {
        var q = S.filter(s, f); return { session: s, strokes: q, res: S.results(q), kinds: S.countBy(q, 'kind') };
      });
      all.forEach(function (s) {
        names[s.drill || ''] = (names[s.drill || ''] || 0) + 1; s.strokes.forEach(function (q) { has.kinds[q.kind] = has.outs[q.outcome] = true; });
      });
      var strokes = [], total = 0;
      rows.forEach(function (r) { total += r.session.strokes.length; r.strokes.forEach(function (q) { strokes.push(q); }); });
      if (app.sel && all.indexOf(app.sel.s) < 0) app.sel = null;
      st = {
        rows: rows, strokes: strokes, filter: f, all: all, key: all.map(function (s) { return s.id + s.at + (s.rev || ''); }).join(), answers: box().answers, now: now,
        live: !sample && source === 'account', about: sample && sample.about, newest: Math.max.apply(null, all.map(function (s) { return s.at; })), one: null
      };
      st.one = one();
      sid = st.one ? st.one.session.id : sid;

      period.fill([['all', 'All dates'], ['today', 'Today'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last 12 months'], ['custom', 'Choose dates…']], F.period);
      dates.hidden = F.period !== 'custom'; from.value = F.fromDay; to.value = F.toDay;
      drill.fill(
        [['all', 'All drills']].concat(Object.keys(names).sort().map(function (n) { return ['d:' + n, n || 'No name', U.count(names[n], 'session')]; })), F.drill
      );
      kindBox.sync(has.kinds); outBox.sync(has.outs);
      var on = (F.period !== 'all') + (F.drill !== 'all') + F.kinds.length + F.outcomes.length;
      reset.hidden = !on; more.textContent = on ? 'Filters (' + on + ')' : 'Filters';
      count.textContent = U.int(strokes.length) + (
        strokes.length === total && rows.length === all.length ? '' : ' of ' + U.int(all.reduce(function (n, s) { return n + s.strokes.length; }, 0))
      ) + ' strokes · ' + U.count(F.kinds.length || F.outcomes.length ? rows.filter(function (r) { return r.strokes.length; }).length : rows.length, 'session');
      what.replaceChildren(
        h('b', null, all.length > 1 ? U.date(all[0].start) + ' – ' + U.date(newest.start) : U.date(newest.start)),
        h('span', null, U.count(all.length, 'session') + (st.live ? ', from your account' : ', exported ' + U.date(st.newest)))
      );
      var made = all.filter(function (s) { return s.synthetic; }).length;
      notice.hidden = !made && !sample;
      if (sample) {                                                                          // chỉ dựng khi đổi bộ mẫu: đổi bộ lọc thì phần đang mở vẫn mở
        var whole = h('p', { class: 'td-cite__all', hidden: true }, [
          sample.about.credit.text + ' ', cite({ text: 'Paper', href: sample.about.credit.href }), ' · ', cite(sample.about.license)
        ]);
        var origin = h(
          'button',
          {
            class: 'td-cite', type: 'button', lang: 'en', 'aria-expanded': 'false',
            onclick: function () { whole.hidden = !whole.hidden; origin.setAttribute('aria-expanded', String(!whole.hidden)); }
          },
          'Source and licence'
        );
        if (noted !== sample) notice.replaceChildren(
          h('span', { class: 'k-chip k-chip--' + (made ? 'warn' : 'accent'), lang: 'en' }, sample.about.chip), h('span', null, sample.about.note), origin, whole
        );
      } else notice.replaceChildren(h('span', { class: 'k-chip k-chip--warn', lang: 'en' }, 'Made-up data'),
        made === all.length ? T.madeUpAll : U.say(T.madeUp, { n: made, all: all.length }));
      noted = sample;
      other.replaceChildren.apply(other, sample ? tries('k-btn k-btn--sm', sample.about.id) : []);
      var old = sample || source === 'account' ? 0 : all.filter(function (s) { return s.reader !== TD.READER; }).length;
      stale.hidden = !old;
      stale.replaceChildren(h('span', { class: 'k-chip k-chip--warn', lang: 'en' }, 'Open the file again'), h('p', null, U.say(T.stale, { n: old })));
      var gone = TD.gone(box());
      left.hidden = !gone.length;
      left.replaceChildren(
        h('span', { class: 'k-chip k-chip--warn', lang: 'en' }, 'Not in the export'),
        h('p', null, gone.length ? U.say(T.gone, { n: gone.length, date: U.vnDate(box().answers.at) }) : ''), U.btn('Remove them', function () { drop(gone); })
      );
      paint();
    }
    /** Buổi đang mở ở trang Session: chọn trong mọi buổi, vì trang ấy không theo bộ lọc. */
    function one() {
      var s = st.all.filter(function (q) { return q.id === sid; })[0] || st.all.filter(function (q) { return q.strokes.length; }).pop() || st.all[st.all.length - 1];
      return { session: s, strokes: s.strokes };
    }
    var none = h('div', { class: 'k-empty td-none-match' }, [h('p', { class: 'k-empty__title', lang: 'en' }, 'No sessions match'), h('p', null, T.noMatchHint)]);
    function paint() {
      var whole = view !== 'swing' && view !== 'table';                                       // chỉ hai trang này theo bộ lọc
      bar.classList.toggle('is-whole', whole); every.hidden = !whole || reset.hidden;
      if (!st.rows.length && !whole) { stage.replaceChildren(none); return; }
      var v = views[view] || (views[view] = TD.views[view]());
      if (stage.firstChild !== v.el) stage.replaceChildren(v.el);
      v.update(st);
      Kit.scrollHint && Kit.scrollHint.scan && Kit.scrollHint.scan(v.el);
    }
    /** Màn hẹp: hàng trang con cuộn ngang, kéo mục đang mở vào giữa. */
    function show() { var b = Kit.$('[aria-pressed=true]', tabs); if (b) tabs.scrollLeft = b.offsetLeft - (tabs.clientWidth - b.offsetWidth) / 2; }
    /** to: chọn sẵn cho trang con, Swing nhận {hand, kind, letter} của một nhóm cú, Health nhận {period}. */
    function go(v, to) {
      if (page.hidden) return;
      var other = v !== view;
      if (other) keep();
      turn(v, to); mark(other);
      // Trang con mới bắt đầu từ đầu nội dung của nó: thanh lọc dính nên che mất chừng ấy
      var css = getComputedStyle(bar), edge = stage.getBoundingClientRect().top + scrollY - (css.position === 'sticky' ? bar.offsetHeight + parseFloat(css.top) : 0) - 16;
      if (scrollY > edge) scrollTo({ top: Math.max(0, edge), behavior: 'instant' });
    }
    function turn(v, to) { view = v; tabs.set(v); paint(); if (to && views[v] && views[v].show) views[v].show(to); show(); }

    /* ---------- lịch sử của trình duyệt ---------- */
    /** more: thêm một mục để Back quay lại được; không thì sửa mục đang đứng. */
    function mark(more) {
      var here = { view: view, sample: sample ? sample.about.id : null, sid: view === 'session' || view === 'health' ? sid : null, q: view === 'questions' && views.questions ? views.questions.at() : null, y: more ? 0 : scrollY };
      history[more ? 'pushState' : 'replaceState'](Object.assign({}, history.state, { td: here }), '', page.hidden ? location.pathname + location.search : '#' + view);
    }
    /** Ghi chỗ đang cuộn vào mục đang đứng, để Back về đúng chỗ. */
    var resting = 0;
    function keep() {
      clearTimeout(resting);
      var at = history.state && history.state.td;
      if (at && !page.hidden) history.replaceState(Object.assign({}, history.state, { td: Object.assign({}, at, { y: scrollY }) }), '');
    }
    addEventListener('scroll', function () { clearTimeout(resting); resting = setTimeout(keep, 150); }, { passive: true });
    function restore(to) {
      var about = T.samples.filter(function (a) { return a.id === to.sample; })[0];
      function land() { if (page.hidden) return; if (to.sid) { sid = to.sid; st.one = one(); } turn(viewOf(to.view) || 'overview'); if (to.q && view === 'questions') views.questions.ask(to.q); back(to.y); }
      /** Hình vẽ xong thì trang mới đủ cao, và trình duyệt cũng tự cuộn một lần: đặt lại sau đó. */
      function back(y) { if (y == null) return; requestAnimationFrame(function () { scrollTo({ top: y, behavior: 'instant' }); requestAnimationFrame(function () { scrollTo({ top: y, behavior: 'instant' }); }); }); }
      asked++;
      if ((sample ? sample.about.id : null) === (about ? about.id : null)) land();
      else if (about) demo(about, null, land);
      else { sample = null; fresh(); land(); }
    }
    addEventListener('popstate', function (e) {
      clearTimeout(resting);
      var hash = location.hash.slice(1), at = e.state && e.state.td;
      if (at || !hash || viewOf(hash)) restore(at || { view: hash, sample: null });               // neo khác, như link Skip to content: không đổi gì
    });

    /* ---------- cú đang chọn ---------- */
    function pick(s) { if (app.sel === s) return; app.sel = s; if (views[view] && views[view].draw) views[view].draw(); }
    function step(d) {
      var list = view === 'session' && st.one ? st.one.strokes : app.sel ? st.strokes.filter(function (s) { return s.s === app.sel.s; }) : [], i = list.indexOf(app.sel);
      if (list.length) pick(list[i < 0 ? (d > 0 ? 0 : list.length - 1) : Kit.clamp(i + d, 0, list.length - 1)]);
    }
    function open(id, s) { sid = id; app.sel = s || null; st.one = one(); go('session'); if (s) { views.session.draw(); views.session.find(); } }

    function turnTo(id) { sid = id; st.one = one(); mark(false); paint(); }

    /* ---------- mở file ---------- */
    /** Buổi bị bỏ, gom theo lý do. */
    function badOnes(bad) {
      return ['date', 'long', 'many', 'broken'].map(function (why) {
        var list = bad.filter(function (b) { return b.why === why; });
        return list.length ? U.say(T.skippedSessions, { n: list.length, which: list.slice(0, 3).map(function (b) {
          return b.start == null || why === 'broken' ? U.say(T.nth, { n: b.n }) : U.vnDate(b.start);
        }).join(', ') + (list.length > 3 ? '…' : ''), why: T.skippedWhy[why] }) : null;
      }).filter(Boolean);
    }
    /** File có thể của người khác: hỏi, không tự gộp. Đóng hộp hỏi cũng là không gộp. */
    function whose(name, why) {
      return new Promise(function (ok) {
        var yes = false, d = Kit.modal.create({
          title: 'Whose sessions are these?', body: h('p', null, U.say(T.whose[why], { name: name })), center: true, foot: h('div', { class: 'k-btns' }, [
            h('button', { class: 'k-btn', type: 'button', onclick: function () { yes = true; Kit.modal.close(d); } }, 'Same player'),
            h('button', { class: 'k-btn k-btn--primary', type: 'button', autofocus: true, onclick: function () { Kit.modal.close(d); } }, 'Someone else')
          ])
        });
        d.addEventListener('close', function () { d.remove(); ok(yes); });
        Kit.modal.open(d);
      });
    }
    function fresh() {
      var some = box().sessions.size > 0, wait = !some && !sample && source === 'account';
      Kit.dropdown.close(); app.sel = null; sid = null; F.period = 'all'; F.fromDay = F.toDay = ''; F.drill = 'all'; F.kinds = []; F.outcomes = [];
      zone.hidden = some; dropBox.hidden = steps.hidden = wait; zone.classList.toggle('is-wait', wait); waits.hidden = !wait; page.hidden = !some; quit.hidden = !sample;
      wipe.hidden = !!sample || source === 'account';
      document.getElementById('main').classList.toggle('is-loaded', some);
      host.setAttribute('aria-busy', 'false'); host.classList.add('is-ready');
      if (some) { view = wanted || 'overview'; if (wanted) history.replaceState(history.state, '', '#' + wanted); wanted = null; tabs.set(view); sync(); show(); }
      showAccount();
    }
    function take(files) {
      var out = [], changed = [], good = 0;
      host.setAttribute('aria-busy', 'true');
      files.reduce(function (p, f) {
        return p.then(function () {
          tell(out.concat([['busy', U.say(T.reading, { name: f.name })]]));
          return new Promise(function (ok) { setTimeout(ok, 20); });
        }).then(function () { return TD.open(f); }).then(function (d) {
          var why = TD.stranger(mine, d);
          return why ? whose(f.name, why).then(function (yes) { if (yes) TD.same(mine, d); return yes ? d : null; }) : d;
        }).then(function (d) {
          if (!d) { out.push(['warn', U.say(T.notMerged, { name: f.name })]); return; }
          var r = TD.merge(mine, d);
          good++; changed = changed.concat(r.put);
          out.push(['ok', U.say(T.readOk, { name: f.name, added: r.added, updated: r.updated, same: r.same })]);
          badOnes(d.bad).forEach(function (x) { out.push(['warn', x]); });
          if (d.skipped.strokes) out.push(['warn', U.say(T.skippedStrokes, { n: d.skipped.strokes })]);
        }, function (e) {
          if (!e.code) console.error(e);
          if (e.code === 'odd') badOnes(e.info.bad).forEach(function (x) { out.push(['bad', x]); });
          else out.push(['bad', U.say(T.errors[e.code] || T.errors.other, Object.assign({ name: f.name }, e.info))]);
        });
      }, Promise.resolve()).then(function () {
        host.setAttribute('aria-busy', 'false'); tell(out);
        if (!good) return;
        link(mine); sample = null; source = 'files'; fresh(); mark(true); scrollTo({ top: 0, behavior: 'instant' });
        return TD.store.save(changed, mine.answers, mine.same).catch(function (e) {
          console.info('Tennis Dashboard: not saved,', e && e.message); out.push(['warn', T.notSaved]); tell(out);
        });
      });
    }
    /** b: nút vừa bấm, bận tới khi tải xong. back: việc làm sau khi mở lại từ lịch sử; để trống là người dùng vừa bấm mở. */
    function demo(about, b, back) {
      var mine = ++asked;
      if (b) { b.disabled = true; b.setAttribute('aria-busy', 'true'); }
      (opened[about.id] ? Promise.resolve(opened[about.id]) : fetch(new URL('../data/' + about.file, HERE).href).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status); return r.text();
      }).then(function (s) {
        var d = { sessions: new Map(), answers: null, about: about }; TD.merge(d, TD.read(s, 'sample')); link(d); return opened[about.id] = d;
      })).then(function (d) {
        if (mine !== asked) return;                                                          // đã bấm sang chỗ khác trong lúc tải
        sample = d; tell([]); fresh();
        if (back) back(); else { mark(true); scrollTo({ top: 0, behavior: 'instant' }); }
      }).catch(function (x) { console.info('Tennis Dashboard:', x.message); tell([['bad', T.sampleFail]]); })
        .then(function () { if (b) { b.disabled = false; b.removeAttribute('aria-busy'); } });
    }
    function sure(title, text, act) {
      Kit.modal.confirm({ title: title, text: text, safe: 'Keep', action: title, destructive: true }).then(function (yes) { if (yes) act(); });
    }
    function drop(gone) {
      var ids = gone.map(function (s) { return s.id; }),
        days = gone.slice(0, 6).map(function (s) { return U.vnDate(s.start); }).join(', ') + (gone.length > 6 ? '…' : '');
      sure('Remove them', U.say(T.goneAsk, { n: ids.length, days: days }), function () {
        ids.forEach(function (id) { mine.sessions.delete(id); });
        TD.store.drop(ids).catch(function (e) { console.info('Tennis Dashboard: not removed,', e && e.message); });
        sync(); tell([['ok', U.say(T.goneDone, { n: ids.length })]]); Kit.$('.k-btn', top).focus();
      });
    }
    /** Xoá một buổi của tài khoản khỏi máy chủ. Chờ máy chủ nhận rồi mới đóng hộp hỏi. */
    function removeOne(s) {
      var A = T.account;
      Kit.modal.confirm({
        title: 'Delete from web', text: U.say(A.dropAsk, { date: U.vnDate(s.start) }) + (s.edited ? ' ' + U.say(T.edit.dropAsk, { n: s.edited }) : ''), safe: 'Keep', action: 'Delete from web', destructive: true,
        run: function () { return cloud.remove(s.id); }, fail: function (e) { return A.errors[e.code] || A.errors.other; }
      }).then(function (yes) {
        if (!yes) return;
        if (sid === s.id) { sid = null; sync(); }
        tell([['ok', U.say(A.dropped, { date: U.vnDate(s.start) })]]);
      });
    }
    function ask() {
      sure('Clear data', U.say(T.clearAsk, { n: mine.sessions.size }), function () {
        TD.ownMax.set(null);
        TD.store.clear().catch(function (e) { console.info('Tennis Dashboard: not cleared,', e && e.message); }).then(function () {
          mine = { sessions: new Map(), answers: null, same: [] }; fresh(); mark(false); tell([['ok', T.cleared]]); Kit.$('.td-zone .k-btn', zone).focus();
        });
      });
    }

    /* ---------- thả file ở bất kỳ đâu trên trang ---------- */
    function files(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') >= 0; }
    addEventListener('dragenter', function (e) { if (files(e)) { e.preventDefault(); deep++; document.body.classList.add('td-drop'); } });
    addEventListener('dragleave', function (e) { if (files(e) && --deep <= 0) { deep = 0; document.body.classList.remove('td-drop'); } });
    addEventListener('dragover', function (e) { if (files(e)) e.preventDefault(); });
    addEventListener('drop', function (e) {
      if (!files(e)) return; e.preventDefault(); deep = 0; document.body.classList.remove('td-drop'); var f = Array.from(e.dataTransfer.files); if (f.length) take(f);
    });
    Kit.viz.onTheme(function () { if (st && !page.hidden) paint(); });
    fresh();
    if (history.state && history.state.td) restore(history.state.td);
  }
})();
