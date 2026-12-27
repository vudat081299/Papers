/* cooking/js/recipes-view.js — popup một công thức: khẩu phần, danh sách nguyên liệu có ô tích, sốt ăn kèm, các bước, hẹn giờ.
   Xuất: window.Cooking.view = { init(Kit, data, go), open(id), close(), id() }. go(id): sang công thức khác (recipes.js đổi địa chỉ).
   Nhớ theo từng công thức (localStorage "cooking:<id>"): ô đã tích, bước đang làm, khẩu phần. */
(function () {
  'use strict';
  var C = window.Cooking = window.Cooking || {}, Kit, D, L, by = {}, uses = {}, go, dlg, body, foot, cur = null, st, pane = 'ing', prefer = 0, quiet = false;
  var h;

  /* ---------- số ---------- */
  function group(n) { return n.toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function frac(n) {
    var q = Math.max(1, Math.round(n * 4)), w = Math.floor(q / 4), f = ['', '\u00bc', '\u00bd', '\u00be'][q % 4];
    return w ? w + f : f;
  }
  function amount(q, u, k) {
    if (u === 'g' || u === 'ml') {
      if (k !== 1) q = q >= 100 ? Math.round(q / 10) * 10 : q >= 20 ? Math.round(q / 5) * 5 : Math.max(1, Math.round(q));
      return q >= 1000 ? group(q / 1000) + (u === 'g' ? ' kg' : ' l\u00edt') : group(q) + ' ' + u;
    }
    return frac(q) + ' ' + u;
  }
  function qty(i) { var k = i.fix ? 1 : st.n / cur.serves; return amount(i.q * k, i.u, k); }
  function about(i) {
    if (!i.per) return '';
    var n = i.q * st.n / cur.serves / i.per[0];
    if (n < .2) return '';
    return '\u2248 ' + (n >= 4 ? Math.round(n) : n >= 1 ? frac(Math.round(n * 2) / 2) : frac(n)) + ' ' + i.per[1];
  }
  function span(m) {
    if (m < 60) return m + ' ' + L.minute;
    if (m >= 2880) return group(Math.round(m / 1440 * 2) / 2) + ' ' + L.day;
    var a = Math.floor(m / 60), b = m % 60;
    return a + ' ' + L.hour + (b ? ' ' + b + ' ' + L.minute : '');
  }
  function sum(r, k) { return r.steps.reduce(function (a, s) { return a + (s[k] || 0); }, 0); }
  function time(r) { var w = sum(r, 'r'); return span(sum(r, 'm')) + (w ? ' + ' + L.wait + ' ' + span(w) : ''); }
  function name(list, k) { return (list.filter(function (x) { return x[0] === k; })[0] || ['', ''])[1]; }

  /* ---------- nhớ ---------- */
  function load() {
    var s = {};
    try { s = JSON.parse(Kit.store.get('cooking:' + cur.id) || '{}'); } catch (e) { /* hỏng: bỏ */ }
    var n = servings().indexOf(prefer) >= 0 ? prefer : cur.serves;
    st = { n: s.n || n, got: s.got || [], at: Math.min(s.at || 0, cur.steps.length) };
  }
  function save() {
    if (!st.got.length && !st.at && st.n === cur.serves) Kit.store.remove('cooking:' + cur.id);
    else Kit.store.set('cooking:' + cur.id, JSON.stringify(st));
  }
  function servings() { return L.servings.concat(L.servings.indexOf(cur.serves) < 0 ? [cur.serves] : []).sort(function (a, b) { return a - b; }); }

  function link(id, text) {
    return h('a', { class: 'ck-link', href: '#' + id, onclick: function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(id); } }, text);
  }
  function head(text) { return h('h3', { class: 'ck-h', lang: 'en' }, text); }

  /* ---------- nguyên liệu ---------- */
  function ingredients() {
    var box = h('section', { class: 'ck-ing', 'data-pane': 'ing', 'aria-label': 'Ingredients' });
    var pick = h('div', { class: 'k-btn-group', role: 'group', 'aria-label': 'Servings' }, servings().map(function (n) {
      return h('button', { class: 'k-btn', type: 'button', 'aria-pressed': String(n === st.n), onclick: function () {
        st.n = prefer = n; save();
        Kit.$$('button', pick).forEach(function (b, i) { b.setAttribute('aria-pressed', String(servings()[i] === n)); });
        numbers();
      } }, n + ' ' + L.unit);
    }));
    var rows = [], scaled = h('p', { class: 'ck-note' });
    var count = h('span', { class: 'ck-count', 'aria-live': 'polite' });
    function tally() { count.textContent = st.got.length + ' / ' + cur.ing.length; }
    function numbers() {
      rows.forEach(function (r) { r.q.textContent = qty(r.i); r.a.textContent = [about(r.i), r.i.note].filter(Boolean).join(' \u00b7 '); });
      scaled.textContent = st.n === cur.serves ? '\u00a0' : L.scaled.replace('{n}', cur.serves).replace('{unit}', L.unit) + (L.mold ? ' ' + L.mold : '');
    }
    var lists = D.groups.map(function (g) {
      var mine = cur.ing.map(function (i, n) { return { i: i, n: n }; }).filter(function (x) { return x.i.g === g[0]; });
      if (!mine.length) return null;
      return h('div', { class: 'ck-group' }, [h('p', { class: 'k-label' }, g[1]), h('ul', { class: 'ck-items' }, mine.map(function (x) {
        var tick = h('input', { type: 'checkbox', onchange: function () {
          st.got = st.got.filter(function (n) { return n !== x.n; }).concat(tick.checked ? [x.n] : []);
          save(); tally();
        } });
        tick.checked = st.got.indexOf(x.n) >= 0;
        var r = { i: x.i, q: h('b', { class: 'ck-q' }), a: h('small') };
        rows.push(r);
        return h('li', null, h('label', { class: 'k-choice k-check--hand ck-item' }, [tick, h('span', null, [h('span', { class: 'ck-item__top' }, [h('span', null, x.i.n), r.q]), r.a])]));
      }))]);
    });
    var clear = h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button', onclick: function () {
      st.got = []; save(); Kit.$$('input', box).forEach(function (i) { i.checked = false; }); tally();
    } }, 'Clear ticks');
    var copy = Kit.codeBlock.copyButton(function () {
      return cur.name + ' (' + st.n + ' ' + L.unit + ')\n' + cur.ing.filter(function (i, n) { return st.got.indexOf(n) < 0; }).map(function (i) { return '- ' + i.n + ': ' + qty(i); }).join('\n');
    });
    copy.title = 'Copy what is still missing';
    box.append(head('Ingredients'), pick, scaled);
    lists.forEach(function (x) { if (x) box.append(x); });
    box.append(h('div', { class: 'ck-tools' }, [count, clear, copy]), h('p', { class: 'ck-note' }, L.ticks), pairs());
    numbers(); tally();
    return box;
  }
  /* Món: chấm gì. Sốt: đi với món nào. */
  function pairs() {
    var sauce = cur.cat === L.sauce, list = sauce ? uses[cur.id] || [] : cur.dips || [];
    return h('div', { class: 'ck-pairs' }, [h('p', { class: 'k-label' }, sauce ? L.uses : L.dip),
      list.length ? h('ul', null, list.map(function (x) { return h('li', null, [link(x[0], by[x[0]].name), x[1] ? h('span', null, x[1]) : null]); }))
        : h('p', { class: 'ck-note' }, sauce ? L.usesNone : L.noDip)]);
  }

  /* ---------- các bước ---------- */
  function key(n) { return cur.id + '/' + n; }
  function steps() {
    var box = h('section', { class: 'ck-steps', 'data-pane': 'steps', 'aria-label': 'Steps' });
    var list = h('ol', { class: 'ck-list' }, cur.steps.map(function (s, n) {
      var min = s.r || s.m, id = cur.id, label = s.t + ' \u00b7 ' + cur.name;
      var timer = min < 1 || min > 180 ? null : h('button', { class: 'k-btn k-btn--sm ck-timer', type: 'button', 'data-key': key(n), 'data-min': min, onclick: function () {
        var k = id + '/' + n;
        if (C.timer.has(k)) C.timer.stop(k); else C.timer.start(k, label, min);
      } });
      return h('li', { class: 'ck-step', 'data-n': n }, [
        h('button', { class: 'ck-step__n', type: 'button', 'aria-label': 'Go to step ' + (n + 1), onclick: function () { at(n); } }, String(n + 1)),
        h('div', { class: 'ck-step__body' }, [
          h('h4', { class: 'ck-step__t' }, s.t),
          h('p', { class: 'ck-step__meta' }, [s.m ? span(s.m) : null, s.r ? (s.m ? ' + ' : '') + L.wait + ' ' + span(s.r) : null, s.heat ? h('span', { class: 'k-chip' }, s.heat) : null]),
          h('p', { class: 'ck-step__d' }, s.d),
          h('p', { class: 'ck-cue' }, [h('b', { lang: 'en' }, 'Done when'), ' ' + s.cue]),
          timer])]);
    }));
    box.append(head('Steps'), list);
    if (cur.tips) box.append(head('Tips'), h('ul', { class: 'ck-tips' }, cur.tips.map(function (t) { return h('li', null, t); })));
    if (cur.with) box.append(head('Serve with'), h('p', { class: 'ck-with' }, cur.with));
    return box;
  }
  function timers() {
    if (!cur) return;
    Kit.$$('.ck-timer', body).forEach(function (b) {
      var on = C.timer.has(b.dataset.key);
      b.setAttribute('aria-pressed', String(on));
      b.textContent = on ? 'Stop timer' : 'Timer ' + b.dataset.min + ' min';
    });
  }
  function at(n) {
    if (n > st.at) for (var k = st.at; k < n; k++) C.timer.stop(key(k));     // xong bước thì tắt đồng hồ của bước ấy
    st.at = Kit.clamp(n, 0, cur.steps.length); save();
    show('steps'); progress(true);
  }
  function progress(scroll) {
    var total = cur.steps.length, end = st.at >= total;
    Kit.$$('.ck-step', body).forEach(function (li, n) {
      li.dataset.state = n < st.at ? 'done' : n === st.at ? 'now' : 'next';
      if (n === st.at) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      if (scroll && n === Math.min(st.at, total - 1)) li.scrollIntoView({ block: end ? 'end' : 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
    foot.say.replaceChildren(h('b', { lang: 'en' }, end ? 'All steps done' : 'Step ' + (st.at + 1) + ' / ' + total), h('span', null, end ? cur.name : cur.steps[st.at].t));
    foot.bar.style.setProperty('--at', st.at / total);
    foot.back.disabled = !st.at;
    foot.next.textContent = end ? 'Start over' : st.at === total - 1 ? 'Finish' : 'Next step';
  }
  function show(p) {
    pane = p; body.dataset.show = p;
    Kit.$$('.ck-switch button', body).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.p === p)); });
  }

  function build() {
    foot = { say: h('p', { class: 'ck-foot__say', 'aria-live': 'polite' }), bar: h('span', { class: 'ck-foot__bar', 'aria-hidden': 'true' }),
      back: h('button', { class: 'k-btn', type: 'button', onclick: function () { at(st.at - 1); } }, 'Back'),
      next: h('button', { class: 'k-btn k-btn--primary ck-next', type: 'button', onclick: function () { at(st.at >= cur.steps.length ? 0 : st.at + 1); } }, 'Next step') };
    dlg = Kit.modal.create({ title: ' ', sheet: true, wide: true, fixed: true, foot: [foot.bar, foot.say, foot.back, foot.next] });
    dlg.classList.add('ck-modal');
    body = Kit.$('.k-modal__body', dlg);
    body.tabIndex = -1;
    dlg.addEventListener('close', function () { C.timer.host(null); cur = null; if (!quiet) go(null); quiet = false; });
    dlg.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, select, textarea, .k-btn-group')) return;
      if (e.key === 'ArrowRight' || e.key === 'j') { e.preventDefault(); at(Math.min(st.at + 1, cur.steps.length)); }
      if (e.key === 'ArrowLeft' || e.key === 'k') { e.preventDefault(); at(st.at - 1); }
    });
    Kit.on('cooking-timer', timers);
  }
  C.view = {
    span: span, time: time, sum: sum, label: name,
    id: function () { return cur && cur.id; },
    init: function (K, data, move) {
      Kit = K; h = Kit.h; D = data; L = data.labels; go = move;
      D.recipes.forEach(function (r) { by[r.id] = r; });
      D.recipes.forEach(function (r) { (r.dips || []).forEach(function (x) { (uses[x[0]] = uses[x[0]] || []).push([r.id, x[1]]); }); });
      C.uses = uses; build();
    },
    open: function (id) {
      cur = by[id]; load();
      Kit.$('.k-modal__title', dlg).textContent = cur.name;
      var sw = h('div', { class: 'ck-switch' }, h('div', { class: 'k-btn-group', role: 'group', 'aria-label': 'View' }, [['ing', 'Ingredients'], ['steps', 'Steps']].map(function (p) {
        return h('button', { class: 'k-btn', type: 'button', 'data-p': p[0], onclick: function () { show(p[0]); body.scrollTop = 0; } }, p[1]);
      })));
      body.replaceChildren(
        h('div', { class: 'ck-top' }, [cur.alt ? h('p', { class: 'ck-alt' }, cur.alt) : null, h('p', { class: 'ck-why' }, cur.why),
          h('ul', { class: 'k-chips' }, [time(cur), name(D.levels, cur.level), name(D.regions, cur.region), name(D.cats, cur.cat)].map(function (t, n) { return h('li', { class: 'k-chip' + (n ? '' : ' k-chip--accent') }, t); }))]),
        sw, h('div', { class: 'ck-cols' }, [ingredients(), steps()]));
      show(st.at ? 'steps' : 'ing');
      quiet = false;
      if (dlg.open) body.focus(); else Kit.modal.open(dlg);        // đang mở mà đổi món: phần tử giữ focus vừa mất, đưa focus về thân popup để phím mũi tên còn chạy
      C.timer.host(Kit.$('.k-modal__panel', dlg), Kit.$('.k-modal__foot', dlg));
      timers(); progress(false);
      body.scrollTop = 0;
      if (st.at && st.at < cur.steps.length) progress(true);
    },
    close: function () { if (dlg && dlg.open) { quiet = true; Kit.modal.close(dlg); } }
  };
})();
