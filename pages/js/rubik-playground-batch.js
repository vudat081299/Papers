/* rubik-playground-batch.js — khu vực Batch experiment: đọc cấu hình, chia cho vài luồng rubik-playground-worker.js, hiện thống kê, xuất CSV, JSON.
   Lời: khối viz "batch" trong data/rubik-playground.json. */
(window.KIT_READY = window.KIT_READY || []).push((function () {
  'use strict';
  var WORKER = new URL('rubik-playground-worker.js', document.currentScript.src).href;
  return function (Kit) {
    var Lab = window.RubikLab, V = Kit.viz, h = Kit.h, fig = document.getElementById('batch');
    if (!fig) return;
    var pool = null, result = null;
    function input(key, label, value, max) { return { key: key, el: h('input', max ? { class: 'k-input', type: 'number', min: 1, max: max, value: value } : { class: 'k-input', type: 'text', value: value, autocomplete: 'off' }), label: label }; }
    var fields = [input('trials', 'Runs', 1000, 100000), input('shuffleSteps', 'Shuffle steps', 25, 1000), input('maxSteps', 'Max steps per run', 100, 10000), input('seed', 'Seed', '1')];
    function btn(act, label, cls) { return h('button', { class: 'k-btn k-btn--sm' + (cls || ''), type: 'button', 'data-act': act }, label); }
    var go = btn('batch-run', 'Run batch', ' k-btn--primary'), cancel = btn('batch-cancel', 'Cancel'), csv = btn('csv', 'Export CSV'), json = btn('json', 'Export JSON'), said = h('span', { class: 'rk-status__text', role: 'status' }), out = h('div', { class: 'rk-batch' });
    V.ui(fig, { head: h('div', { class: 'k-btns', lang: 'en' }, [said, go, cancel, csv, json]) });
    var stage = fig.querySelector('[data-stage]');
    fig.insertBefore(h('div', { class: 'k-controls', lang: 'en' }, fields.map(function (f) { return h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, f.label), f.el]); })), stage);
    stage.appendChild(out); out.appendChild(h('p', null, V.ui.text(fig, 'idle')));

    function buttons() { go.disabled = !!pool; cancel.disabled = !pool; csv.disabled = json.disabled = !!pool || !result; }
    function config() {
      var c = { rules: Object.assign({}, Lab.app.exp.rules) };
      fields.forEach(function (f) { if (f.el.type === 'number') f.el.value = Kit.clamp(Math.round(+f.el.value) || 1, +f.el.min, +f.el.max); else f.el.value = f.el.value.trim() || '1'; c[f.key] = f.el.type === 'number' ? +f.el.value : f.el.value; });
      return c;
    }
    function count(n) { return n.toLocaleString('en-US'); }
    function end(text) { if (pool) pool.forEach(function (w) { w.terminate(); }); pool = null; said.textContent = text; buttons(); }
    go.addEventListener('click', function () {
      if (pool) return;
      var cfg = config(), t = performance.now(), all = Lab.batch.collector(cfg), size = Kit.clamp(Math.ceil(2000 / cfg.maxSteps), 1, 50), next = 1, added = 0, waiting = {};
      function feed(w) { if (next > cfg.trials) return; var from = next; next = Math.min(cfg.trials, from + size - 1) + 1; w.postMessage({ cfg: cfg, from: from, to: next - 1 }); }
      pool = [];
      for (var i = Kit.clamp((navigator.hardwareConcurrency || 2) - 1, 1, 4); i > 0; i--) pool.push(new Worker(WORKER));
      said.textContent = '0 / ' + count(cfg.trials); buttons();
      pool.forEach(function (w) {
        w.onmessage = function (e) {
          waiting[e.data.from] = e.data.trials; feed(w);
          while (waiting[added + 1]) { var at = added + 1; waiting[at].forEach(all.add); added += waiting[at].length; delete waiting[at]; }     // cộng theo thứ tự lần thử: kết quả không phụ thuộc luồng nào xong trước
          said.textContent = count(added) + ' / ' + count(cfg.trials);
          if (added < cfg.trials) return;
          result = all.result(); end(count(cfg.trials) + ' runs in ' + ((performance.now() - t) / 1000).toFixed(1) + ' s'); show();
        };
        w.onerror = function (e) { end('Batch failed: ' + (e.message || 'worker not loaded')); };
        feed(w);
      });
    });
    cancel.addEventListener('click', function () { end('Cancelled'); });

    function describe(c) {
      var r = c.rules, parts = ['look ahead ' + r.depth + (r.depth > 1 && r.commit === 'path' ? ', play the whole path' : ''), r.tie === 'first' ? 'first in fixed order' : 'random ties'];
      if (r.diagonal) parts.push('diagonals included'); if (!r.allowSameFace) parts.push('no same face twice'); if (!r.allowRepeat) parts.push('no repeated state'); if (!r.allowDecrease) parts.push('no score decrease');
      return count(c.trials) + ' runs · ' + c.shuffleSteps + ' shuffle steps · at most ' + count(c.maxSteps) + ' steps · seed ' + c.seed + ' · ' + parts.join(', ') + ' · stop: ' + { 'all-faces': '6 faces full', 'any-face': '1 face full' }[r.stop];
    }
    var charts = null;
    function show() {
      var s = result.summary, pct = function (v) { return V.fmt(100 * v, 1) + '%'; }, avg = function (v) { return v == null ? '—' : V.fmt(v, 2); };
      var a = h('div'), b = h('div');
      out.replaceChildren(h('p', { class: 'rk-status__text', lang: 'en' }, describe(result.config)),
        V.ui.readouts([['full', 'All 6 faces full', pct(s.fullRate)], ['peak', 'Hit a strict local maximum', pct(s.localMaxRate)], ['blind', 'Saw no gain ahead', pct(s.noGainRate)], ['repeat', 'Repeated a state', pct(s.repeatedRate)], ['initial', 'Mean initial score', avg(s.meanInitial)], ['final', 'Mean final score', avg(s.meanFinal)], ['best', 'Mean best score', avg(s.meanBest)], ['steps', 'Mean steps when full', avg(s.meanStepsFull)]]),
        h('div', { class: 'rk-batch__charts', lang: 'en' }, [h('div', null, [h('p', { class: 'k-label' }, 'Final score distribution'), a]), h('div', null, [h('p', { class: 'k-label' }, 'Mean score by step'), b])]));
      charts = function () { Lab.charts.histogram(V, a, result.histogram); Lab.charts.curve(V, b, result.meanCurve, result.maxScore); };
      charts();
    }
    V.onResize(out, function () { if (charts) charts(); });
    function save(name, type, text) { var a = h('a', { href: URL.createObjectURL(new Blob([text], { type: type })), download: name }); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); }
    function file(ext) { return 'rubik-batch-' + Kit.slug(String(result.config.seed)) + '-' + result.config.trials + '.' + ext; }
    csv.addEventListener('click', function () { save(file('csv'), 'text/csv', Lab.batch.toCsv(result.rows)); });
    json.addEventListener('click', function () { save(file('json'), 'application/json', JSON.stringify(result, null, 1)); });
    buttons();
  };
})());
