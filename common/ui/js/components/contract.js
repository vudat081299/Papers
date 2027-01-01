/* components/contract.js — bảng dữ liệu: một file JSON kể mỗi cấu trúc dữ liệu có cột gì, kiểu gì, giới hạn gì, ai chặn, và vài dòng mẫu. Một file, nhiều nơi cùng đọc.
   figure.k-viz.k-contract dựng ba kiểu, và uml-map (trường "contract") dùng chung phần xem ở dưới hình.
   JSON của hình: { "contract": đường dẫn file hoặc chính dữ liệu, và một trong ba:
                    "show": [id…]  xem vài cấu trúc, mỗi cấu trúc một tab;
                    "index": true  bảng mọi cấu trúc và đường mang nó;
                    "fields": [ { "name", "at": ["cấu trúc.cột"…] } ]  cùng một thứ nằm ở những cột nào }
   File dữ liệu: { "structures": { id: { "title", "kind": một đơn vị là gì, "fields": [ cột ], "samples": [ {…} ], "sample_origin", "limits_overall", "notes" } },
                   "paths": [ { "id", "from", "to", "use_case", "transport", "when", "structures": [id] } ] }
   Cột: { "name", "type", "unit", "nullable", "key", "limit", "enforced_by", "meaning", "source" }. Khối lồng viết bằng một trong ba cách: tên có dấu chấm ("data.strokes[].kind"),
        "fields" nằm trong cột, hoặc "type" nhắc id hay title của một cấu trúc khác.
        Thêm được: "ref" (id cấu trúc nằm trong), "values" (các giá trị được phép), "default", "offset" và "size" (byte), "unused" (true hoặc lý do: có gửi mà chưa ai đọc).
   Cấu trúc có thêm "parts": { "name": tên của cả file, "ids": [id…] }: các phần nối tiếp của cùng một file nhị phân, bảng của chúng nằm ngay dưới bảng này, chung một tab.
   Khung hẹp: các cấu trúc của một use case chọn bằng một select thay cho hàng tab.
   Cạnh "structures": "legend.enforced_by" giải thích từng nhãn ai chặn; "places": tên của mỗi máy trong "from", "to"; "checked_at_commit", "checked_on" cho dòng [data-k-as-of=file].
   Link: #data-<id> mở cấu trúc ấy, #data-<id>.<cột lồng> mở thẳng khối lồng; nơi nghe link là uml-map, không có thì hình "show" đầu tiên. In ra giấy thì mọi cấu trúc của nơi ấy hiện đủ mọi tầng.
   Xuất (Kit.contract): load(nguồn) → Promise của {list, by, paths, sources(id)}; viewer(model, {links, home}) → {el, show([{structure, path}], {title, note}, chọn?), open(hash)} */
Kit.define('contract', function (Kit) {
  'use strict';
  var h = Kit.h, t = Kit.t, cache = {}, home = null;
  function list(x) { return x == null || x === '' ? [] : Array.isArray(x) ? x : [x]; }
  function bare(n) { return n.replace(/\[\]/g, ''); }

  /* ---------- đọc ---------- */
  function model(raw) {
    var m = { by: {}, list: [], paths: raw.paths || [], legend: raw.legend, names: raw.places || {}, commit: raw.checked_at_commit, date: raw.checked_on };
    Object.keys(raw.structures || {}).forEach(function (id) { var s = m.by[id] = Object.assign({ id: id, title: id }, raw.structures[id]); m.list.push(s); });
    /** Cây cột của một cấu trúc. */
    m.tree = function (id) {
      var s = m.by[id]; if (s.tree) return s.tree;
      var root = s.tree = { name: s.title, kids: [], structure: s };
      function add(parent, f, path) {
        var parts = path.split('.'), at = parent;
        parts.forEach(function (p, i) {
          var hit = at.kids.filter(function (k) { return bare(k.name) === bare(p); })[0];
          if (!hit) { hit = { name: p, kids: [], f: { name: p, type: /\[\]$/.test(p) ? 'array' : 'object' } }; at.kids.push(hit); }
          if (/\[\]$/.test(p)) hit.name = p;
          if (i === parts.length - 1) hit.f = f;
          at = hit;
        });
        list(f.fields).forEach(function (k) { add(at, k, k.name); });
      }
      list(s.fields).forEach(function (f) { add(root, f, f.name); });
      return root;
    };
    /** Con của một cột: con viết thẳng, hoặc cột của cấu trúc mà kiểu của nó nhắc tới. */
    m.kids = function (node, own) {
      if (node.kids.length || !node.f) return node.kids;
      if (node.f.ref && m.by[node.f.ref]) { node.via = m.by[node.f.ref]; return m.tree(node.f.ref).kids; }
      var words = String(node.f.type || '').split(/[^\w]+/), s = m.list.filter(function (s) { return s.id !== own && (words.indexOf(s.id) >= 0 || words.indexOf(s.title) >= 0); })[0];
      node.via = s; return s ? m.tree(s.id).kids : node.kids;
    };
    /** Cấu trúc mà không cấu trúc nào khác trong danh sách chứa: các thứ còn lại mở ra từ đó. */
    m.roots = function (ids) {
      var held = {};
      ids.forEach(function (id) { m.inside(id).concat(rest(id)).forEach(function (x) { if (x !== id) held[x] = true; }); });
      return ids.filter(function (id) { return !held[id]; });
    };
    function rest(id) { return m.rest(id).map(function (s) { return s.id; }); }
    /** Các phần đi sau id trong cùng một file. */
    m.rest = function (id) { return list((m.by[id].parts || {}).ids).map(function (x) { return m.by[x]; }).filter(Boolean); };
    /** Mọi cấu trúc nằm trong id, kể cả qua nhiều tầng. */
    m.inside = function (id) { var out = []; (function walk(kids) { kids.forEach(function (k) { var c = m.kids(k, id); if (k.via) { if (out.indexOf(k.via.id) >= 0) return; out.push(k.via.id); } walk(c); }); })(m.tree(id).kids); return out; };
    /** Đường từ cấu trúc id tới cấu trúc want: tên các cột phải mở; không tới được thì null. */
    m.reach = function (id, want) {
      if (id === want || rest(id).indexOf(want) >= 0) return [];
      return (function walk(kids, trail, seen) {
        for (var i = 0; i < kids.length; i++) {
          var c = m.kids(kids[i], id), v = kids[i].via, t = trail.concat(bare(kids[i].name)); if (!c.length || v && seen.indexOf(v.id) >= 0) continue;
          if (v && v.id === want) return t;
          var hit = walk(c, t, v ? seen.concat(v.id) : seen); if (hit) return hit;
        }
        return null;
      })(m.tree(id).kids, [], [id]);
    };
    m.sources = function (id) { return m.paths.filter(function (p) { return list(p.structures).indexOf(id) >= 0; }); };
    return m;
  }
  function load(src) {
    if (typeof src === 'object') return Promise.resolve(model(src));
    var url = new URL(src, document.baseURI).href;
    return cache[url] = cache[url] || fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + src); return r.json(); }).then(model);
  }

  /* ---------- ô ---------- */
  function keys(k) { return list(k === true ? 'PK' : k).join(' ').split(/[\s,+]+/).filter(Boolean).map(function (x) { return /^pri/i.test(x) ? 'PK' : /^for/i.test(x) ? 'FK' : x.toUpperCase(); }).filter(function (x) { return /^(PK|FK|UNIQUE)$/.test(x); }); }
  function by(who) { return list(who).map(function (w) { return h('span', { class: 'k-contract__by' }, String(w) === 'be' ? 'BE' : String(w)); }); }
  /** Phần còn lại của "key": lời giải thích đứng sau PK, FK. */
  function keyNote(k) { return typeof k === 'string' ? k.replace(/\b(PK|FK|primary|foreign|unique)\b/gi, '').replace(/^[\s,]+/, '') : ''; }
  function unused(x) { return x ? h('span', { class: 'k-contract__unused' }, [h('b', null, t('Not used yet')), x === true ? null : ' ' + x]) : null; }
  function allowed(f) {
    var out = [limit(f.limit, f.enforced_by), list(f.values).length ? h('code', null, list(f.values).join(' | ')) : null, f.default == null ? null : h('span', null, [t('default') + ' ', h('code', null, String(f.default))])].filter(Boolean);
    return out.length ? out.reduce(function (p, x, i) { return p.concat(i ? [h('br'), x] : [x]); }, []) : h('span', { class: 'is-none' }, '–');
  }
  function may(n) { return n == null ? '–' : typeof n === 'string' ? n : t(n ? 'yes' : 'no'); }
  function place(source) { return h('span', { class: 'k-contract__src', title: source }, String(source).split('/').pop()); }
  function limit(x, who) {
    var l = list(x).map(function (v) { return v && typeof v === 'object' ? h('span', null, [String(v.limit || v.text || ''), ' '].concat(by(v.enforced_by))) : String(v); });
    return l.length ? h('span', { class: 'k-contract__limit' }, l.reduce(function (p, v, i) { return p.concat(i ? ['; ', v] : [v]); }, []).concat(' ', by(who))) : null;
  }
  function value(v) {
    if (v === undefined) return h('span', { class: 'is-none' }, '–');
    if (v === null) return h('span', { class: 'is-none' }, 'null');
    if (Array.isArray(v)) return v.length && v.every(function (x) { return x === null || typeof x !== 'object'; }) && JSON.stringify(v).length < 60 ? JSON.stringify(v) : h('span', { class: 'is-none' }, '[' + t('{n} items', { n: v.length }) + ']');
    if (typeof v === 'object') return h('span', { class: 'is-none' }, '{…}');
    v = String(v); return v.length > 120 ? v.slice(0, 117) + '…' : v.length > 24 ? v : h('span', { class: 'is-short' }, v);
  }
  /** Giá trị mẫu ở một khối lồng: đi theo đường, mảng thì lấy hai phần tử đầu. */
  function dig(rows, trail) {
    trail.forEach(function (n) { rows = [].concat.apply([], rows.map(function (r) { var v = r && r[bare(n.name)]; return v == null ? [] : Array.isArray(v) ? v.slice(0, 2) : [v]; })); });
    return rows.filter(function (r) { return r && typeof r === 'object'; }).slice(0, 2);
  }

  /* ---------- hai bảng của một tầng ---------- */
  function columns(m, own, nodes, go) {
    var head = ['Name', 'Type', 'Limit', 'Null', 'Meaning'];
    return h('table', { class: 'k-contract__table k-contract__cols' }, [
      h('thead', null, h('tr', null, head.map(function (x) { return h('th', { scope: 'col' }, t(x)); }))),
      h('tbody', null, nodes.map(function (n) {
        var f = n.f, kids = m.kids(n, own), name = h('code', null, n.name);
        return h('tr', null, [
          h('th', { scope: 'row' }, [
            keys(f.key).map(function (k) { return h('b', { class: 'k-contract__key' }, k); }),
            kids.length && go ? h('button', { class: 'k-contract__open', type: 'button', onclick: function () { go(n); }, 'aria-label': t('Open {name}, {n} columns', { name: n.name, n: kids.length }) }, [name, h('span', { 'aria-hidden': 'true' }, '{' + kids.length + '} ›')]) : name,
            keyNote(f.key) ? h('span', { class: 'k-contract__sub' }, keyNote(f.key)) : null, unused(f.unused), f.source ? place(f.source) : null]),
          h('td', { 'data-label': t('Type') }, [h('code', null, String(f.type || '–')), f.unit ? h('span', { class: 'k-contract__unit' }, String(f.unit)) : null, f.size ? h('span', { class: 'k-contract__sub' }, t('byte {from}–{to}', { from: f.offset, to: f.offset + f.size - 1 })) : null]),
          h('td', { 'data-label': t('Limit') }, allowed(f)),
          h('td', { 'data-label': t('Null') }, may(f.nullable)),
          h('td', { 'data-label': t('Meaning') }, f.meaning || '')]);
      }))]);
  }
  function samples(nodes, rows) {
    return h('div', { class: 'k-contract__rows', 'data-k-scroll-x': '', tabindex: '0', role: 'region', 'aria-label': t('Sample') }, h('table', { class: 'k-contract__table' }, [
      h('thead', null, h('tr', null, nodes.map(function (n) { return h('th', { scope: 'col', class: num(n, rows) ? 'is-num' : '' }, n.name); }))),
      h('tbody', null, rows.map(function (r) { return h('tr', null, nodes.map(function (n) { return h('td', { 'data-label': n.name, class: num(n, rows) ? 'is-num' : '' }, value(r[bare(n.name)])); })); }))]));
  }
  function num(n, rows) { return rows.some(function (r) { return typeof r[bare(n.name)] === 'number'; }); }
  function level(m, s, trail, go) {
    var last = trail[trail.length - 1], nodes = last ? m.kids(last, s.id) : m.tree(s.id).kids, via = last && last.via, rows = dig(list(s.samples), trail);
    if (!rows.length && via) rows = dig(list(via.samples), []);
    var origin = (via && !dig(list(s.samples), trail).length ? via : s).sample_origin;
    return [nodes.length ? columns(m, s.id, nodes, go) : h('p', { class: 'k-contract__none' }, t('No columns listed.')),
      rows.length ? h('p', { class: 'k-contract__h' }, [h('b', null, t('Sample')), h('span', null, [t('test data'), origin ? ': ' + origin : ''])]) : null,
      rows.length ? samples(nodes, rows) : null];
  }
  function fact(label, v) { return v == null || v === '' || Array.isArray(v) && !v.length ? null : h('div', null, [h('span', null, t(label)), h('b', null, v)]); }
  function way(m, p) { return (m.names[p.from] || p.from) + ' → ' + (m.names[p.to] || p.to); }
  function facts(m, e, links) {
    var s = m.by[e.structure], p = e.path, from = s && !p ? m.sources(s.id) : [];
    return h('div', { class: 'k-contract__facts' }, [
      p ? fact('Use case', p.use_case && (links[p.use_case] ? h('a', { href: links[p.use_case] }, p.use_case) : p.use_case)) : null,
      p && e.turned ? fact('Direction', e.turned) : null, p ? fact('How', p.transport) : null, p ? fact('When', p.when) : null,
      s ? fact('Kind', s.kind) : null, s ? fact('Whole limit', limit(s.limits_overall)) : null,
      from.length ? fact('Carried by', from.map(function (x) { return h('span', { class: 'k-contract__way' }, way(m, x) + ': ' + (from.length > 1 ? [x.use_case] : [x.use_case, x.transport, x.when]).filter(Boolean).join(', ')); })) : null]);
  }
  function notes(s, p) { return (s && s.unused ? [h('p', { class: 'k-contract__note' }, unused(s.unused))] : []).concat(list(p && p.notes).concat(list(s && s.notes)).map(function (n) { return h('p', { class: 'k-contract__note' }, String(n)); })); }
  function legend(m) { var l = (m.legend || {}).enforced_by; return l ? h('p', { class: 'k-contract__legend' }, Object.keys(l).map(function (k) { return h('span', null, [by(k), ' ' + l[k]]); })) : null; }

  /* ---------- phần xem ---------- */
  function viewer(m, o) {
    o = o || {};
    var links = o.links || {}, head = h('div', { class: 'k-contract__head' }), cases = tablist(t('Use cases on this line'), '', function (i) { pick(groups[i].from); }), tabs = tablist(t('Data on this line'), ' is-sub', function (i) { pick(group().from + i); }, true), body = h('div', { class: 'k-contract__body' });
    var anchors = o.home ? h('span', { class: 'k-contract__anchors' }, m.list.map(function (s) { return h('span', { id: 'data-' + s.id }); })) : null, el = h('div', { class: 'k-contract__view' }, [anchors, head, cases, tabs, h('div', { class: 'k-contract__pick' }, tabs.pick), body]), entries = [], groups = [], now = 0, trail = [];
    function group() { return groups.filter(function (g) { return now >= g.from && now < g.from + g.names.length; })[0]; }
    function hash() { var s = entries[now] && m.by[entries[now].structure]; if (o.home && s) history.replaceState(history.state, '', '#data-' + [s.id].concat(trail.map(function (n) { return bare(n.name); })).join('.')); }
    function crumb(s) {
      var all = [{ name: s.title }].concat(trail);
      return h('nav', { class: 'k-contract__crumb', 'aria-label': t('Where you are in the data') }, all.map(function (n, i) {
        return i === all.length - 1 ? h('b', { class: i ? '' : 'is-title', 'aria-current': 'true' }, n.name) : [h('button', { class: i ? '' : 'is-title', type: 'button', onclick: function () { move(trail.slice(0, i)); } }, n.name), h('span', { 'aria-hidden': 'true' }, '›')];
      }));
    }
    /** Sang tầng khác: bảng thay tại chỗ; đầu bảng đã trôi lên trên màn hình thì kéo nó về. */
    function move(next) {
      trail = next; paint(); hash();
      var c = Kit.$('.k-contract__crumb', body), top = c.getBoundingClientRect().top;
      if (top < 80) window.scrollBy(0, top - 120);
      var b = Kit.$('button', c) || Kit.$('.k-contract__open', body); if (b) b.focus({ preventScroll: true });
    }
    function paint() {
      var e = entries[now], s = e && m.by[e.structure];
      var g = group();
      cases.fill(groups.map(function (x) { return x.name; }), groups.indexOf(g)); tabs.fill(g ? g.names : [], g ? now - g.from : 0);
      if (!e) return void body.replaceChildren();
      var src = s && JSON.stringify(s.fields || []).indexOf('"source"') >= 0 ? h('button', { class: 'k-contract__where', type: 'button', 'aria-pressed': String(el.classList.contains('has-src')), onclick: function () { this.setAttribute('aria-pressed', String(el.classList.toggle('has-src'))); } }, t('Where in code')) : null;
      body.replaceChildren.apply(body, [facts(m, e, links)].concat(s ? [h('div', { class: 'k-contract__bar' }, [crumb(s), src])].concat(level(m, s, trail, function (n) { move(trail.concat(n)); }), trail.length ? [] : notes(s, e.path), trail.length ? [] : more(s), legend(m)) : [], list(e.note)).filter(Boolean));
      if (Kit.scrollHint && Kit.scrollHint.scan) Kit.scrollHint.scan(body);
    }
    /** Các phần đi sau của cùng một file. */
    function more(s) { return [].concat.apply([], m.rest(s.id).map(function (x) { return [h('div', { class: 'k-contract__bar is-part' }, h('b', null, x.title))].concat(level(m, x, [], null), notes(x)); })); }
    function pick(i) { now = i; trail = []; paint(); hash(); }
    function show(list, title, at) {
      entries = list; now = at || 0; trail = [];
      head.replaceChildren.apply(head, title ? [h('p', { class: 'k-viz__fact-t' }, [h('b', null, title.title), title.tag ? h('span', null, title.tag) : null]), title.note || null].filter(Boolean) : []);
      groups = [];
      list.forEach(function (e, i) {
        var u = e.path && e.path.use_case || '', g = groups[groups.length - 1], s = m.by[e.structure];
        if (!g || g.name !== u) groups.push(g = { name: u, from: i, names: [] });
        g.names.push(s ? (s.parts || {}).name || s.title : u);
      });
      paint();
    }
    /** Mở khối lồng theo tên các cột. */
    function into(names) {
      trail = [];
      names.every(function (x) { var last = trail[trail.length - 1], s = m.by[entries[now].structure], n = (last ? m.kids(last, s.id) : m.tree(s.id).kids).filter(function (k) { return bare(k.name) === bare(x); })[0]; if (n && m.kids(n, s.id).length) trail.push(n); return n; });
      paint();
    }
    /** Hình đứng riêng: đổi tab mà khung giữ chiều cao của bảng cao nhất; các bảng lệch nhau quá 400px thì thôi, để khỏi có khoảng trống lớn. */
    function steady() {
      var w = 0;
      new ResizeObserver(function () {
        if (!el.clientWidth || el.clientWidth === w) return;
        w = el.clientWidth; body.style.minHeight = '';
        var was = [now, trail], all = entries.map(function (e, i) { now = i; trail = []; paint(); return body.offsetHeight; }), max = Math.max.apply(null, all);
        now = was[0]; trail = was[1]; paint();
        if (max - Math.min.apply(null, all) <= 400) body.style.minHeight = max + 'px';
      }).observe(el);
    }
    if (o.home) printAll(el, m);
    return { el: el, show: show, into: into, steady: steady };
  }
  /** Một hàng tab; ít hơn hai thì ẩn. fill(tên, đang chọn). pick: thêm một select thay hàng tab ở khung hẹp, đặt ngay sau nó. */
  function tablist(label, cls, on, pick) {
    var el = h('div', { class: 'k-tabs__list k-contract__tabs' + cls, role: 'tablist', 'aria-label': label }), was = null, at = 0;
    el.pick = pick ? h('select', { class: 'k-select', 'aria-label': label, onchange: function () { on(this.selectedIndex); } }) : null;
    el.addEventListener('keydown', function (ev) {
      var b = Kit.$$('[role=tab]', el), n = b.length, j = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: n - 1 }[ev.key];
      if (j !== undefined) { ev.preventDefault(); on((j + n) % n); Kit.$$('[role=tab]', el)[(j + n) % n].focus(); }
    });
    el.fill = function (names, now) {
      at = now; el.hidden = names.length < 2;
      if (was !== names.join('|')) { was = names.join('|'); el.replaceChildren.apply(el, names.map(function (x, i) { return h('button', { class: 'k-tabs__tab', role: 'tab', type: 'button', onclick: function () { on(i); } }, x); })); if (el.pick) el.pick.replaceChildren.apply(el.pick, names.map(function (x) { return h('option', null, x); })); }
      if (el.pick) { el.pick.parentNode.hidden = el.hidden; if (names.length) el.pick.selectedIndex = now; }
      Kit.$$('[role=tab]', el).forEach(function (b, i) { b.setAttribute('aria-selected', String(i === now)); b.tabIndex = i === now ? 0 : -1; });
    };
    return el;
  }
  /** "#data-sessions.data.strokes" → ["sessions", "data", "strokes"]; không phải link tới dữ liệu thì null. */
  function target(m) {
    var x = ''; try { x = decodeURIComponent(location.hash); } catch (e) { /* hash hỏng */ }
    if (x.slice(0, 6) !== '#data-') return null;
    var id = m.list.map(function (s) { return s.id; }).filter(function (i) { return x.slice(6) === i || x.indexOf('#data-' + i + '.') === 0; }).sort(function (a, b) { return b.length - a.length; })[0];
    return id ? [id].concat(x.slice(7 + id.length).split('.').filter(Boolean)) : null;
  }
  /** Nghe link tới dữ liệu; open(id) tự tìm chỗ hiện cấu trúc ấy. */
  function follow(m, view, open) {
    function go() {
      var w = target(m); if (!w) return;
      if (Kit.tabs && Kit.tabs.reveal) Kit.tabs.reveal(view.el);
      view.into((open(w[0]) || []).concat(w.slice(1)));
      if (Kit.anchor && Kit.anchor.returned()) return;      // Back, Forward: chỉ khôi phục lựa chọn
      view.el.scrollIntoView();
      if (Kit.anchor) Kit.anchor.start(1500);
    }
    addEventListener('hashchange', go);
    document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href^="#data-"]'); if (a && a.hash === location.hash) go(); });
    go();
  }
  function printAll(el, m) {
    var all = null;
    function every(s, trail, seen) {
      var nodes = trail.length ? m.kids(trail[trail.length - 1], s.id) : m.tree(s.id).kids;
      var out = [h('p', { class: 'k-contract__h' }, h('b', null, [s.title].concat(trail.map(function (n) { return n.name; })).join(' › ')))].concat(trail.length ? [] : [facts(m, { structure: s.id }, {})], level(m, s, trail, null), trail.length ? [] : notes(s));
      nodes.forEach(function (n) { var k = m.kids(n, s.id); if (k.length && !n.via && seen < 6) out = out.concat(every(s, trail.concat(n), seen + 1)); });      // cấu trúc khác thì nó có mục riêng
      return out.filter(Boolean);
    }
    addEventListener('beforeprint', function () { if (!all) el.after(all = h('div', { class: 'k-contract__print' }, [].concat.apply([], m.list.map(function (s) { return every(s, [], 0); })))); });
    addEventListener('afterprint', function () { if (all) all.remove(); all = null; });
  }

  /* ---------- hình đứng riêng ---------- */
  function link(m, at) { var i = at.indexOf('.'), id = i < 0 ? at : at.slice(0, i); return h('a', { href: '#data-' + id + (i < 0 ? '' : at.slice(i).replace(/\.[^.]+$/, '')) }, h('code', null, at)); }
  function find(m, at) {
    var p = at.split('.'), id = p.shift(), nodes = m.by[id] ? m.tree(id).kids : [], n = null;
    p.forEach(function (x) { n = nodes.filter(function (k) { return bare(k.name) === bare(x); })[0]; nodes = n ? m.kids(n, id) : []; });
    return n;
  }
  function table(head, rows) { return h('table', { class: 'k-contract__table k-contract__cols is-plain' }, [h('thead', null, h('tr', null, head.map(function (x) { return h('th', { scope: 'col' }, t(x)); }))), h('tbody', null, rows.map(function (r) { return h('tr', null, r.map(function (c, i) { return h(i ? 'td' : 'th', i ? { 'data-label': t(head[i]) } : { scope: 'row' }, c); })); }))]); }
  var fig = Kit.dataFigure.module('k-contract', function (f) {
    var d = f.data;
    f.need(d.contract, 'Cần "contract": đường dẫn file dữ liệu, hoặc chính dữ liệu.');
    load(d.contract).then(function (m) {
      if (d.index) return f.stage.replaceChildren(table(['Structure', 'Kind', 'Carried by', 'Whole limit'], m.list.map(function (s) {
        return [h('a', { href: '#data-' + s.id }, s.title), s.kind || '–', m.sources(s.id).map(function (p) { return way(m, p); }).filter(function (x, i, a) { return a.indexOf(x) === i; }).join(', ') || '–', limit(s.limits_overall) || '–'];
      })));
      if (d.fields) return f.stage.replaceChildren(table(['What', 'Column', 'Type', 'Limit', 'Null'], [].concat.apply([], d.fields.map(function (x) {
        return list(x.at).map(function (at, i) { var n = find(m, at); if (!n && Kit.lint) Kit.lint('contract', 'no column "' + at + '"', f.fig); var c = n ? n.f : {}; return [i ? h('span', { class: 'is-again' }, x.name) : x.name, link(m, at), h('code', null, String(c.type || '–')), allowed(c), may(c.nullable)]; });
      }))));
      var ids = list(d.show).length ? list(d.show) : m.list.map(function (s) { return s.id; }), own = !home && !Kit.$('.k-uml-map.has-contract') && !Kit.$$('.k-uml-map > script').some(function (s) { return s.textContent.indexOf('"contract"') >= 0; }), v = viewer(m, { home: own });
      ids = ids.filter(function (id) { if (!m.by[id] && Kit.lint) Kit.lint('contract', 'no structure "' + id + '"', f.fig); return m.by[id]; });
      f.stage.replaceChildren(v.el);
      function open(id) { var k = Math.max(0, ids.findIndex(function (i) { return m.reach(i, id); })); v.show(ids.map(function (i) { return { structure: i }; }), null, k); return m.reach(ids[k], id); }
      open(ids[0]); v.steady(); if (own) { home = v; follow(m, v, open); }
    }).catch(function (e) { console.error(e); f.stage.replaceChildren(h('div', { class: 'k-callout k-callout--danger', role: 'alert' }, h('p', null, t('Could not load the data description.')))); });
  });
  /** [data-k-as-of=file]: dòng "Matches the code as of", lấy từ "checked_at_commit" và "checked_on" của file dữ liệu. */
  function stamps(root) {
    Kit.$$('[data-k-as-of]:empty', root).forEach(function (e) {
      load(e.getAttribute('data-k-as-of')).then(function (m) { if (m.commit) e.replaceChildren('Matches the code as of ', h('code', null, m.commit), m.date ? ', ' + new Date(m.date + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''); }).catch(function (x) { console.error(x); });
    });
  }
  return { init: function () { fig.init(); stamps(document); }, mount: function (root) { fig.mount(root); stamps(root); }, load: load, viewer: viewer, follow: follow, bare: bare, keys: keys };
});
