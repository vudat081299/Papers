/* pages/js/tennis-dashboard-main.js — khung của Tennis Dashboard: nhận file (thả, chọn), nhớ dữ liệu, bộ lọc chung, đổi trang con, cú đang chọn, và chọn nguồn: file, tài khoản hay dữ liệu mẫu. Ba nguồn không bao giờ trộn vào nhau.
   TD.app: {sel, pick(cú), step(±1), open(buổi, cú), go(trang con, chọn sẵn), ask(câu), empty(các buổi)}; empty: lời khi không còn cú nào để vẽ, do bộ lọc hay do buổi chưa có cú. Lời: texts trong pages/data/tennis-dashboard.json. Trang không gửi buổi nào đi đâu. */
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

  var VIEWS = [['overview', 'Overview'], ['session', 'Session'], ['questions', 'Questions'], ['swing', 'Swing'], ['table', 'Strokes']];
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
    var U = TD.ui, S = TD.stats, h = Kit.h, mine = saved || { sessions: new Map(), answers: null }, sample = null, source = 'files', news = '', newsTimer = 0,
      view = 'overview', wanted = viewOf(location.hash.slice(1)), sid = null, st = null, views = {}, deep = 0;
    var F = { period: 'all', fromDay: '', toDay: '', drill: 'all', kinds: [], outcomes: [] };
    var app = TD.app = {
      sel: null, pick: pick, step: step, open: open, go: go, ask: function (id) { go('questions'); if (id) views.questions.ask(id); },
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
        return h('button', { class: cls, type: 'button', onclick: function (e) { demo(e, a); } }, a.button);
      });
    }
    function cite(a) { return h('a', { href: a.href, rel: 'noopener' }, a.text); }

    /* ---------- lời báo ---------- */
    var says = h('div', { class: 'td-says', 'aria-live': 'polite' });
    function tell(list) {                                                                     // [[loại, chữ]]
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
      quit = U.btn('Close sample', function () { sample = null; fresh(); }), other = h('span', { class: 'td-other' }), notice = h('div', { class: 'td-banner' }),
      left = h('div', { class: 'td-banner td-banner--act' });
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
    var stage = h('div', { class: 'td-stage' }), page = h('div', { hidden: true }, [top, notice, left, bar, stage]);

    /* ---------- tài khoản ---------- */
    var account = TD.account({ pick: function (v) { sample = null; source = v; fresh(); }, said: function (kind, text) { tell([[kind, text]]); } }), online = false,
      waits = h('div', { class: 'k-empty td-zone' }, [
        h('p', { class: 'k-empty__title', lang: 'en' }, 'No sessions yet'), h('p', null, T.account.waiting), h('div', { class: 'k-btns' }, tries('k-btn'))
      ]);
    zone.prepend(waits);
    var cloud = TD.sync({ state: showAccount, changed: function (r) {
      if (!r.first) say(r);
      link(cloud.box);
      if (r.first && !sample && source === 'files' && !mine.sessions.size) source = 'account';
      if (sample || source !== 'account') { showAccount(); live.check(); return; }
      if (page.hidden || !cloud.box.sessions.size) { fresh(); live.check(); return; }
      if (app.sel) { var s = cloud.box.sessions.get(app.sel.s.id), id = app.sel.id; app.sel = s && s.strokes.filter(function (q) { return q.id === id; })[0] || null; }
      sync(); showAccount(); live.check();
    } });
    var live = TD.live({
      quiet: function () { return !!sample || !!document.querySelector('dialog[open]') || scrollY > 200 || !page.hidden && (view !== 'overview' || source === 'files'); },
      has: function (id) { return cloud.box.sessions.has(id); }, waiting: function (yes) { cloud.hurry(yes); }, layout: function () {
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
    function showAccount() { account.show({ open: online, sync: cloud, source: sample ? '' : source, files: mine.sessions.size, fresh: news }); }
    TD.cloud.ready().then(function (yes) {
      online = yes; showAccount();
      if (!yes) return;
      TD.cloud.on(changedUser); changedUser();
      if (TD.cloud.arrived) account.landed(TD.cloud.arrived);
    });
    function changedUser() { source = TD.cloud.user() ? 'account' : 'files'; news = ''; if (TD.cloud.user()) sample = null; cloud.restart(); live.restart(); fresh(); }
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
    function range() { var all = TD.sorted(box()); F.fromDay = ymd(all[0].start); F.toDay = ymd(all[all.length - 1].start); }

    /* ---------- tính lại theo bộ lọc rồi vẽ trang con đang mở ---------- */
    function sync() {
      var all = TD.sorted(box()), newest = all[all.length - 1], f, rows, has = { kinds: {}, outs: {} }, names = {};
      // dữ liệu mẫu: tính "7 ngày qua" từ buổi mới nhất, để hình không trống dần theo năm tháng
      var now = sample || all.every(function (s) { return s.synthetic; }) ? newest.start : Date.now();
      f = { from: null, to: null, drill: F.drill === 'all' ? null : F.drill.slice(2), kinds: F.kinds, outcomes: F.outcomes };
      if (F.period === 'custom') {
        if (F.fromDay) f.from = midnight(F.fromDay); if (F.toDay) f.to = midnight(F.toDay, 1);
      } else if (F.period !== 'all') f.from = now - F.period * DAY;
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
        rows: rows, strokes: strokes, filter: f, all: all, key: all.map(function (s) { return s.id + s.at; }).join(), answers: box().answers, now: now,
        live: !sample && source === 'account', newest: Math.max.apply(null, all.map(function (s) { return s.at; })), one: null
      };
      st.one = one();
      sid = st.one ? st.one.session.id : sid;

      period.fill([['all', 'All dates'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last 12 months'], ['custom', 'Choose dates…']], F.period);
      dates.hidden = F.period !== 'custom'; from.value = F.fromDay; to.value = F.toDay;
      drill.fill(
        [['all', 'All drills']].concat(Object.keys(names).sort().map(function (n) { return ['d:' + n, n || 'No name', U.count(names[n], 'session')]; })), F.drill
      );
      kindBox.sync(has.kinds); outBox.sync(has.outs);
      var on = (F.period !== 'all') + (F.drill !== 'all') + F.kinds.length + F.outcomes.length;
      reset.hidden = !on; more.textContent = on ? 'Filters (' + on + ')' : 'Filters';
      count.textContent = U.int(strokes.length) + (
        strokes.length === total && rows.length === all.length ? '' : ' of ' + U.int(all.reduce(function (n, s) { return n + s.strokes.length; }, 0))
      ) + ' strokes · ' + U.count(rows.length, 'session');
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
        var source = h(
          'button',
          {
            class: 'td-cite', type: 'button', lang: 'en', 'aria-expanded': 'false',
            onclick: function () { whole.hidden = !whole.hidden; source.setAttribute('aria-expanded', String(!whole.hidden)); }
          },
          'Source and licence'
        );
        if (noted !== sample) notice.replaceChildren(
          h('span', { class: 'k-chip k-chip--' + (made ? 'warn' : 'accent'), lang: 'en' }, sample.about.chip), h('span', null, sample.about.note), source, whole
        );
      } else notice.replaceChildren(h('span', { class: 'k-chip k-chip--warn', lang: 'en' }, 'Made-up data'),
        made === all.length ? T.madeUpAll : U.say(T.madeUp, { n: made, all: all.length }));
      noted = sample;
      other.replaceChildren.apply(other, sample ? tries('k-btn k-btn--sm', sample.about.id) : []);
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
    /** to: chọn sẵn cho trang con, nay chỉ Swing nhận: {hand, kind, letter} của một nhóm cú. */
    function go(v, to) {
      view = v; tabs.set(v); paint();
      if (to && views[v] && views[v].show) views[v].show(to);
      history.replaceState(history.state, '', '#' + v); show();
      var edge = page.getBoundingClientRect().top + scrollY;
      if (scrollY > edge) scrollTo({ top: Math.max(0, bar.offsetTop + host.offsetTop - 64), behavior: 'instant' });
    }

    /* ---------- cú đang chọn ---------- */
    function pick(s) { if (app.sel === s) return; app.sel = s; if (views[view] && views[view].draw) views[view].draw(); }
    function step(d) {
      var list = view === 'session' && st.one ? st.one.strokes : app.sel ? st.strokes.filter(function (s) { return s.s === app.sel.s; }) : [], i = list.indexOf(app.sel);
      if (list.length) pick(list[i < 0 ? (d > 0 ? 0 : list.length - 1) : Kit.clamp(i + d, 0, list.length - 1)]);
    }
    function open(id, s) { sid = id; app.sel = s || null; st.one = one(); go('session'); if (s) views.session.draw(); }

    /* ---------- mở file ---------- */
    function fresh() {
      var some = box().sessions.size > 0, wait = !some && !sample && source === 'account';
      app.sel = null; sid = null; F.period = 'all'; F.fromDay = F.toDay = ''; F.drill = 'all'; F.kinds = []; F.outcomes = [];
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
          var r = TD.merge(mine, d);
          good++; changed = changed.concat(r.put);
          out.push(['ok', U.say(T.readOk, { name: f.name, added: r.added, updated: r.updated, same: r.same })]);
          if (d.skipped.sessions) out.push(['warn', U.say(T.skippedSessions, { n: d.skipped.sessions })]);
          if (d.skipped.strokes) out.push(['warn', U.say(T.skippedStrokes, { n: d.skipped.strokes })]);
        }, function (e) {
          if (!e.code) console.error(e);
          out.push(['bad', U.say(T.errors[e.code] || T.errors.other, Object.assign({ name: f.name }, e.info))]);
        });
      }, Promise.resolve()).then(function () {
        host.setAttribute('aria-busy', 'false'); tell(out);
        if (!good) return;
        link(mine); sample = null; source = 'files'; fresh();
        return TD.store.save(changed, mine.answers).catch(function (e) {
          console.info('Tennis Dashboard: not saved,', e && e.message); out.push(['warn', T.notSaved]); tell(out);
        });
      });
    }
    function demo(e, about) {
      var b = e.currentTarget;
      b.disabled = true; b.setAttribute('aria-busy', 'true');
      fetch(new URL('../data/' + about.file, HERE).href).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).then(function (s) {
        var d = TD.read(s, 'sample');
        sample = { sessions: new Map(), answers: null, about: about }; TD.merge(sample, d); link(sample); tell([]); fresh();
      }).catch(function (x) { console.info('Tennis Dashboard:', x.message); tell([['bad', T.sampleFail]]); }).then(function () { b.disabled = false; b.removeAttribute('aria-busy'); });
    }
    function sure(title, text, act) {
      var yes = h('button', { class: 'k-btn k-btn--danger k-btn--primary', type: 'button', onclick: function () { Kit.modal.close(d); act(); } }, title),
        no = h('button', { class: 'k-btn', type: 'button', onclick: function () { Kit.modal.close(d); } }, 'Keep');
      var d = Kit.modal.create({ title: title, body: h('p', null, text), center: true, foot: h('div', { class: 'k-btns' }, [yes, no]) });
      Kit.modal.open(d);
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
    function ask() {
      sure('Clear data', U.say(T.clearAsk, { n: mine.sessions.size }), function () {
        TD.store.clear().catch(function (e) { console.info('Tennis Dashboard: not cleared,', e && e.message); }).then(function () {
          mine = { sessions: new Map(), answers: null }; fresh(); tell([['ok', T.cleared]]); Kit.$('.td-zone .k-btn', zone).focus();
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
  }
})();
