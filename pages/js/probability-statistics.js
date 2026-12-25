/* Probability & Statistics — một trang, 73 bài. data/probability-statistics.json: {chapters: [{name, vi, goal, lessons: […]}], texts: chữ dài trong hình, references: [[tên, url]]}.
   Địa chỉ: #<id bài>, hoặc #<id bài>--<mục> để mở đúng một mục. Kit dựng bài đầu qua KIT_SHAPES.lesson; đổi bài thì file này dựng lại <article>.
   Mô phỏng: js/probability-statistics-labs.js. */
(function () {
  'use strict';
  let labs, graphics;
  const all = [];
  let refs = [], now = -1;
  const list = v => [].concat(v == null ? [] : v).filter(Boolean);
  const two = n => String(n).padStart(2, '0');

  /* ---------- một bài → khối của kit ---------- */
  function shape(index) {
    const { lesson, chapter, n } = all[index], id = lesson.id, to = (i, cls, label) => all[i] &&
      { type: 'el', tag: 'a', class: cls, attrs: { href: '#' + all[i].lesson.id }, blocks: [{ type: 'el', tag: 'span', text: label }, { type: 'el', tag: 'b', attrs: { lang: 'en' }, text: all[i].lesson.name }] };
    const section = (key, title, toc, blocks) => blocks.length ? { type: 'section', id: id + '--' + key, title, toc, blocks } : null;
    return [
      { type: 'hero', eyebrow: ['Chapter ' + two(n), '{tip=' + chapter.vi + '. ' + chapter.goal + '|' + chapter.name + '}'], title: lesson.name, vi: lesson.vi, lead: lesson.brief,
        meta: { items: ['Lesson ' + (index + 1) + ' of ' + all.length].concat(lesson.focus ? ['{.k-chip.k-chip--accent|Core for DS / ML}'] : []) } },
      { type: 'viz', id: 'lab', label: 'Interactive', title: 'Try it on the chart', caption: [
        { type: 'details', summary: 'How to read this chart', blocks: [{ type: 'ul', items: list(lesson.read) }] },
        { type: 'details', summary: 'Things to try', blocks: [{ type: 'ol', items: list(lesson.try) }] }] },
      { type: 'tldr', label: 'Key idea', big: lesson.line },
      list(lesson.formula).length && { type: 'formula', label: 'Formula', tex: list(lesson.formula) },
      section('problem', 'The problem', '', list(lesson.problem)),
      section('terms', 'Key terms', '', lesson.concepts.length ? [{ type: 'defs', items: lesson.concepts.map(c => [c.term, list(c.text).join('\n')]) }] : []),
      section('why', 'Why it works', '', list(lesson.explain)),
      section('symbols', 'Formulas, symbol by symbol', 'Formulas', lesson.formulas.map(f => ({ type: 'formula', tex: f.tex, say: f.text }))),
      section('example', 'Worked example', '', [{ type: 'ol', items: list(lesson.example) }]),
      section('use', 'In data science and ML', 'In DS and ML', list(lesson.use)),
      section('check', 'Self-check', '', [{ type: 'callout', kind: 'tip', title: 'Question', blocks: [lesson.question] },
        { type: 'details', summary: 'Show answer', attrs: { 'data-k-expand-skip': '' }, blocks: list(lesson.answer) }]),
      { type: 'details', summary: 'References for the whole course', blocks: [{ type: 'ul', items: refs.map(([name, url]) => '[' + name + '](' + url + ')') }] },
      { type: 'el', tag: 'nav', class: 'k-pager', attrs: { 'aria-label': 'Lessons' }, blocks: [to(index - 1, 'k-pager__prev', '← Previous'), to(index + 1, 'k-pager__next', 'Next →')].filter(Boolean) }
    ].filter(Boolean);
  }
  /* Ẩn phần dưới hero tới khi hình đầu tiên dựng xong: nút, chú giải chen vào làm trang nhảy. */
  const wait = on => document.querySelector('.k-article').classList.toggle('k-wait', on);
  const fromHash = () => all.findIndex(x => x.lesson.id === location.hash.slice(1).split('--')[0]);
  window.KIT_SHAPES = {
    lesson(data) {
      ({ labs, graphics } = window.PROB_LABS(data.texts));
      refs = data.references;
      data.chapters.forEach((chapter, i) => chapter.lessons.forEach(lesson => all.push({ lesson, chapter, n: i + 1 })));
      column(data.chapters);
      now = Math.max(0, fromHash());
      mark(window.Kit);
      wait(true);
      setTimeout(wait, 6000, false);           // JS hỏng: vẫn hiện bài
      return shape(now);
    }
  };

  /* ---------- cột trái ---------- */
  function column(chapters) {
    window.Kit.sidenav.fill(document.querySelector('#k-side .k-sidebar__body'), chapters.map((c, i) => ({ title: c.name, n: two(i + 1), find: c.vi,
      children: c.lessons.map(l => ({ title: l.name, href: '#' + l.id, find: l.vi + ' ' + l.tags, key: l.focus })) })));
  }
  function mark(Kit) {
    const { lesson } = all[now], side = document.getElementById('k-side');
    Kit.sidenav.current(Kit.$('.k-sidebar__body', side), Kit.$$('.k-sidenav a', side).find(a => a.hash === '#' + lesson.id));
    Kit.sidenav.reveal(side);
    document.title = lesson.name + ' — Probability & Statistics';
  }

  /* ---------- hình của bài đang mở ---------- */
  const KIND = { box: 'fill', soft: 'band' };
  const TOKEN = { ink: 'ink', 'ink-2': 'ink-3', green: 'c1', 'green-hi': 'viz-3', accent: 'viz-hot', blue: 'viz-alt', line: 'viz-mute', grid: 'viz-grid', surface: 'viz-card', bg: 'viz-bg' };
  function paint(V, el) {
    const fill = {}, text = {}, css = getComputedStyle(el);
    Object.entries(TOKEN).forEach(([name, token]) => {
      fill[name] = V.resolve(token, el);
      text[name] = /^(green|green-hi|accent|blue)$/.test(name) ? V.resolve(V.textColor(token), el) : fill[name];
    });
    return { fill, text, font: css.getPropertyValue('--mono').trim(), words: css.getPropertyValue('--sans').trim() };
  }
  function lab(Kit) {
    const V = Kit.viz, { lesson } = all[now], spec = labs[lesson.id], fig = document.getElementById('lab');
    const stage = Kit.$('[data-stage]', fig), first = Object.fromEntries(spec.controls.map(c => [c.key, c.value]));
    let state = { ...first };
    const canvas = Kit.h('canvas', { role: 'img', 'aria-label': 'Biểu đồ mô phỏng: ' + lesson.vi });
    stage.append(canvas);
    const legend = V.legend(stage, []), out = Kit.h('dl', { class: 'k-readouts' }), inputs = {};
    const actions = spec.controls.filter(c => c.type === 'action'), fields = spec.controls.filter(c => c.type !== 'action');
    V.ui(fig, {
      head: V.ui.btns(actions.map(c => ({ label: c.label, act: c.key })).concat({ label: 'Reset', act: 'reset', ghost: true })),
      ui: [fields.length ? V.ui.controls(fields.map(c => c.type === 'slider'
        ? V.ui.range({ label: c.label, output: c.format(c.value), min: c.min, max: c.max, step: c.step, value: c.value, attrs: { 'data-in': c.key, 'data-k-range': 'off' } })
        : ['label.k-control', ['span.k-control__label', c.label], ['select.k-select', { 'data-in': c.key }, ...Object.entries(c.choices).map(([v, name]) => ['option', { value: v, selected: v === c.value }, name])]])) : null, out]
    });
    fields.forEach(c => {
      const el = inputs[c.key] = Kit.$('[data-in="' + c.key + '"]', fig);
      el.addEventListener(c.type === 'slider' ? 'input' : 'change', () => { state[c.key] = c.type === 'slider' ? el.valueAsNumber : el.value; sync(); });
    });
    actions.forEach(c => Kit.$('[data-act="' + c.key + '"]', fig).addEventListener('click', () => { state[c.key] = (state[c.key] + 2789) >>> 0; sync(); }));
    Kit.$('[data-act=reset]', fig).addEventListener('click', () => { state = { ...first }; sync(); });

    /* Điều khiển phụ thuộc nhau ở ba bài. */
    function limit(key, max) { inputs[key].max = max; state[key] = Math.min(state[key], max); }
    function sync() {
      if (lesson.id === 'combinatorics') limit('k', Math.min(4, state.n));
      if (lesson.id === 'validation-resampling') limit('fold', state.mode === 'kfold' ? 4 : 3);
      if (lesson.id === 'scatter-correlation') inputs.strength.disabled = state.shape === 'curve';
      fields.forEach(c => {
        const el = inputs[c.key];
        if (String(el.value) !== String(state[c.key])) { el.value = state[c.key]; if (c.type === 'select' && Kit.dropdown) Kit.dropdown.sync(el); }
        if (c.type === 'slider') { el.style.setProperty('--k-fill', (el.value - el.min) / ((el.max - el.min) || 1) * 100 + '%'); Kit.$('output', el.closest('.k-control')).textContent = c.format(state[c.key]); el.setAttribute('aria-valuetext', c.format(state[c.key])); }
      });
      draw();
    }
    let tone = null;
    function draw() {
      const w = stage.clientWidth;
      if (!w) return;
      canvas.style.height = (w < 480 ? 330 : Math.round(Math.max(320, Math.min(400, w * .52)))) + 'px';
      const g = graphics(canvas, tone = tone || paint(V, stage)), rows = spec.render(g, state);
      legend.update(g.legendItems.map(x => ({ label: x.label, kind: KIND[x.kind] || x.kind, color: TOKEN[x.color] })));
      out.replaceChildren(...rows.map(([name, value]) => Kit.h('div', null, [Kit.h('dt', null, name), Kit.h('dd', null, String(value))])));
    }
    /* Chú giải, readout dài ngắn theo trạng thái: đo ở hai đầu mỗi thanh trượt và mọi lựa chọn, giữ chỗ cho trạng thái cao nhất. */
    function extremes(snap) {
      const keep = state;
      fields.forEach(c => (c.type === 'slider' ? [c.min, c.max] : Object.keys(c.choices)).forEach(v => {
        state = { ...first, [c.key]: v };
        if (lesson.id === 'combinatorics') state.k = Math.min(state.k, state.n);
        draw(); snap();
      }));
      state = keep; draw(); snap();
    }
    V.onResize(stage, draw);
    V.hold([legend.el, out], extremes);
    V.onTheme(() => { if (fig.isConnected) { tone = null; draw(); } });
    document.fonts.ready.then(draw);
    sync();
  }

  /* ---------- đổi bài ---------- */
  function show(Kit, index) {
    const art = Kit.$('.k-article');
    now = index;
    art.replaceChildren(Kit.content.blocks(shape(now)));
    mark(Kit);
    scrollTo({ top: 0, behavior: 'instant' });
    return Kit.mount(art).then(() => { 
      lab(Kit); Kit.toc.rebuild();
      const h1 = Kit.$('h1', art);             // trình đọc màn hình đọc tên bài mới
      h1.tabIndex = -1; h1.focus({ preventScroll: true });
      if (location.hash.includes('--')) Kit.anchor.start(1500);
    });
  }
  window.KIT_READY = window.KIT_READY || [];
  window.KIT_READY.push(Kit => {
    if (now < 0) return;                       // không tải được JSON: kit đã báo trên trang
    try { lab(Kit); } finally { requestAnimationFrame(() => requestAnimationFrame(() => wait(false))); }   // hiện ở khung hình sau lúc dựng, để trang không bị tính là nhảy
    addEventListener('hashchange', () => {
      const i = location.hash ? fromHash() : 0;
      if (i >= 0 && i !== now) show(Kit, i);
    });
  });
})();
