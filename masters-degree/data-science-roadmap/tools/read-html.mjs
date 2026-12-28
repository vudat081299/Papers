#!/usr/bin/env node
/* ============================================================================
   read-html.mjs — đọc trang và nội dung của nó: data-science-roadmap.html + data/

   Mọi công cụ trong tools/ đọc qua file này (gate, plan, session, learn, build-roadmap,
   viz-check). Mỗi bên tự đọc thì có nhiều bản luật đọc, và chúng sẽ lệch nhau.

   Chữ ở data/ (course.json, lessons/<id>.json, asides.json, popups.json, figures.json, ui.json, quiz.json); HTML
   chỉ giữ khung, CSS và JS. Không dựng DOM, không dùng thư viện ngoài.
   ========================================================================== */

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

/* Khoá viết hai lần trong một object: JSON.parse im lặng lấy cái sau, nên bài hay popup
   khai trước biến mất mà không ai báo. Quét chuỗi để bắt. Chạy sau khi JSON.parse đã qua. */
export function dupKeys(text) {
  const out = [], stack = [];
  const re = /"(?:[^"\\]|\\.)*"(\s*:)?|[{}[\]]/g;
  for (let m; (m = re.exec(text));) {
    const c = m[0][0];
    if (c === '{' || c === '[') stack.push(new Set());
    else if (c === '}' || c === ']') stack.pop();
    else if (m[1]) {
      const k = JSON.parse(m[0].slice(0, -m[1].length)), seen = stack[stack.length - 1];
      if (seen.has(k)) out.push(k); else seen.add(k);
    }
  }
  return out;
}

/* Một khối nội dung: bài (node), ngăn phải (aside), popup (mathdef).
     body      HTML đã nối dòng, đúng thứ trang dựng ra
     file      đường dẫn tính từ thư mục trang
     from, to  dải dòng của `html` trong file ấy (mỗi phần tử của mảng là một dòng)
     start, end  dải dòng của cả khối, kể cả title và sub */
function makeTpl(kind, key, d, file, lines, start, end) {
  if (!d || !Array.isArray(d.html) || d.html.some(l => typeof l !== 'string'))
    throw new Error(`${file}: "${key}" phải có "html" là mảng các dòng chữ`);
  let from = start;
  while (from < end && !/^\s*"html": \[/.test(lines[from - 1])) from++;
  return { kind, key, title: d.title ?? null, sub: d.sub ?? null, body: d.html.join('\n'),
           file, from: from + 1, to: from + d.html.length, start, end };
}

/* Câu hỏi trắc nghiệm KHÔNG nằm trong HTML — chúng ở data/quiz.json, cạnh trang.
   Trang tự fetch file đó lúc chạy; tools/ đọc thẳng từ đĩa. Một nguồn, hai đường
   vào. Thiếu file thì trả object rỗng (G-QUIZ-COV sẽ kêu đủ to), nhưng file HỎNG
   thì ném — im lặng nuốt lỗi cú pháp nghĩa là cả 475 câu biến mất mà cổng vẫn xanh. */
export function readQuiz(htmlPath) {
  const p = join(dirname(htmlPath), 'data', 'quiz.json');
  if (!existsSync(p)) return {};
  try { return JSON.parse(readFileSync(p, 'utf8')); }
  catch (e) { throw new Error(`data/quiz.json không phải JSON hợp lệ: ${e.message}`); }
}

/* Khoá chữ mà code dùng nhưng JSON thiếu, và khoá JSON có mà code không dùng.
     hình    hai chiều tên hình (VIZ.ten ↔ figures.json), rồi hai chiều khoá bậc một (t.khoá)
     lớp vỏ  UI.a.b và data-ui="a.b" ↔ ui.json, tới tận lá
   Khoá tính lúc chạy (t.modes[k]) thì chỉ thấy bậc một, nên không dò sâu hơn. Hình nào đưa
   nguyên `t` cho hàm khác thì không dò khoá thừa của nó; hình nào đặt lại tên `t` cho biến khác thì
   không dò khoá thiếu. */
export function textKeys(src, FIGURES, UI) {
  const bad = [];
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/(^|\s)\/\/ .*$/gm, '$1');
  const figs = {};
  for (const m of code.matchAll(/^VIZ\.(\w+) = ([\s\S]*?)\n\};/gm)) figs[m[1]] = m[2];
  for (const n of Object.keys(FIGURES)) if (!figs[n]) bad.push(`data/figures.json: "${n}" không có hình VIZ.${n} trong code`);
  for (const [n, body] of Object.entries(figs)) {
    const t = FIGURES[n];
    if (!t) { bad.push(`data/figures.json: thiếu mục "${n}" cho hình VIZ.${n}`); continue; }
    const used = new Set([...body.matchAll(/(?<![\w$.])t\.(\w+)/g)].map(m => m[1]));
    for (const m of body.matchAll(/\{([^{}]*)\} = t;/g)) m[1].split(',').forEach(k => used.add(k.split(':')[0].trim()));
    const shadow = /(?<![\w$.])t =>|\([^()]*(?<![\w$.])t\b[^()]*\) =>|\b(?:const|let|of) t\b|, t = /.test(body.replace(/^\(el, t\) =>/, ''));
    if (!shadow) for (const k of used) if (k && !(k in t)) bad.push(`data/figures.json: VIZ.${n} dùng t.${k} mà mục "${n}" không có`);
    if (/[(,]\s*t\s*[,)]|\.\.\.t\b|\bt\[/.test(body.replace(/^\(el, t\) =>/, ''))) continue;
    for (const k of Object.keys(t)) if (!used.has(k)) bad.push(`data/figures.json: "${n}.${k}" không hình nào dùng`);
  }
  const paths = new Set([...code.matchAll(/\bUI((?:\.\w+)+)|data-ui(?:-placeholder)?="([\w.]+)"/g)].map(m => m[2] || m[1].slice(1)));
  const at = p => p.split('.').reduce((o, k) => (o && typeof o === 'object' && !Array.isArray(o) && Object.hasOwn(o, k) ? o[k] : undefined), UI);
  /* `.map` là hàm của mảng, không phải khoá */
  const real = [...paths].map(p => p.replace(/\.map$/, ''));
  for (const p of real) if (at(p) === undefined) bad.push(`data/ui.json: code dùng "${p}" mà file không có`);
  const walk = (o, p) => {
    if (real.includes(p)) return;
    if (o && typeof o === 'object' && !Array.isArray(o)) for (const k of Object.keys(o)) walk(o[k], p ? `${p}.${k}` : k);
    else bad.push(`data/ui.json: "${p}" không chỗ nào dùng`);
  };
  walk(UI, '');
  return bad;
}

/* Đọc cả trang ra một object. Mọi công cụ trong tools/ đều bắt đầu từ đây. */
export function readPage(htmlPath) {
  const root = dirname(htmlPath);
  const src = readFileSync(htmlPath, 'utf8');
  const lines = src.split('\n');

  const dups = [];                       // khoá trùng, cho G-NODE
  const readData = file => {
    let text;
    try { text = readFileSync(join(root, file), 'utf8'); }
    catch { throw new Error(`thiếu ${file}`); }
    let data;
    try { data = JSON.parse(text); }
    catch (e) { throw new Error(`${file} không phải JSON hợp lệ: ${e.message}`); }
    /* `\nabla`, `\times` quên nhân đôi `\` vẫn là JSON hợp lệ nhưng thành xuống dòng, tab: công thức hỏng im lặng. */
    const esc = /\\[bfnrt]\w*/.exec(text.replace(/\\\\/g, '  '));
    if (esc) throw new Error(`${file}: "${esc[0]}" phải viết "\\${esc[0]}"`);
    for (const k of dupKeys(text)) dups.push(`${file}: khoá "${k}" khai hai lần`);
    return { data, lines: text.trimEnd().split('\n') };
  };

  const course = readData('data/course.json').data;
  const need = ['TREE', 'PHASE_OUTCOME', 'DAYS', 'WEEKS', 'PAYOFF', 'SCOPE', 'SCOPE_LABEL', 'ACCEPT', 'COMPS',
                'COMP_PHASE', 'PORTFOLIO', 'SYN', 'DELIV_MIN', 'READONLY_OK'].filter(k => !course[k]);
  if (need.length) throw new Error(`data/course.json thiếu khối ${need.join(', ')}`);
  const { TREE, WEEKS, DAYS, PAYOFF, COMPS, ACCEPT, SCOPE, PORTFOLIO,
          PHASE_OUTCOME, COMP_PHASE, DELIV_MIN } = course;
  const READONLY_OK = new Set(course.READONLY_OK);
  const FIGURES = readData('data/figures.json').data;   // lời của hình, theo tên hình
  const UI = readData('data/ui.json').data;             // câu chữ của lớp vỏ
  const QUIZ = readQuiz(htmlPath);

  /* Bài xếp theo TREE; file không có trong TREE đứng cuối, G-NODE sẽ báo. */
  const TPL = [];
  const branch = (kind, file) => {
    const { data, lines: L } = readData(file);
    for (const [k, d] of Object.entries(data)) {
      const start = L.indexOf(`  ${JSON.stringify(k)}: {`) + 1;
      let end = start; while (end < L.length && !/^  \}/.test(L[end - 1])) end++;
      TPL.push(makeTpl(kind, k, d, file, L, start || 1, end));
    }
  };
  branch('mathdef', 'data/popups.json');
  branch('aside', 'data/asides.json');
  const want = ['home', ...TREE.flatMap(p => p.kids.map(k => k.id))];
  const have = readdirSync(join(root, 'data', 'lessons')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
  for (const id of [...want.filter(id => have.includes(id)), ...have.filter(id => !want.includes(id)).sort()]) {
    const file = `data/lessons/${id}.json`;
    const { data, lines: L } = readData(file);
    TPL.push(makeTpl('node', id, data, file, L, 1, L.length));
  }

  const tplBy = kind => TPL.filter(t => t.kind === kind);
  const nodeTpl = Object.fromEntries(tplBy('node').map(t => [t.key, t]));

  const LEAVES  = TREE.flatMap(p => p.kids.map(k => ({ ...k, phase: p })));
  const byId    = Object.fromEntries(LEAVES.map(l => [l.id, l]));
  const orderOf = Object.fromEntries(LEAVES.map((l, i) => [l.id, i]));
  const FAST    = new Set(DAYS.flatMap(d => d.ids));

  const weekOf = {}; WEEKS.forEach(w => w.ids.forEach(id => { weekOf[id] = w.n; }));
  const dayOf  = {}; DAYS.forEach(d => d.ids.forEach(id => { dayOf[id] = d.n; }));

  const mins    = l => l.r + l.x + l.d;
  const dayMins = d => d.ids.reduce((s, id) => s + (byId[id] ? mins(byId[id]) : 0), 0);
  const sumMins = ls => ls.reduce((s, l) => s + mins(l), 0);

  const compByN     = Object.fromEntries(COMPS.map(c => [c.n, c]));
  const compIdsFor  = l => COMP_PHASE[l.phase.id] || [];

  const refsIn = (body, attr) =>
    [...body.matchAll(new RegExp(`data-${attr}="([^"${'$'}{}]+)"`, 'g'))].map(m => m[1]);

  /* Bài sau của mỗi bài, theo thứ tự học. Dùng cho cổng nhắc đọc lại
     PAYOFF[id][1] — câu "bài sau dùng nó để…" — khi bài sau đã đổi. */
  const nextOf = {};
  LEAVES.forEach((l, i) => { if (i + 1 < LEAVES.length) nextOf[l.id] = LEAVES[i + 1].id; });

  return {
    src, lines, htmlPath, dups,
    TREE, WEEKS, DAYS, PAYOFF, COMPS, ACCEPT, QUIZ, SCOPE, PORTFOLIO, FIGURES, UI,
    PHASE_OUTCOME, COMP_PHASE, DELIV_MIN, READONLY_OK,
    TPL, tplBy, nodeTpl, refsIn,
    LEAVES, byId, orderOf, FAST, weekOf, dayOf, nextOf,
    mins, dayMins, sumMins, compByN, compIdsFor,
  };
}
