#!/usr/bin/env node
/* tools/lint.cjs — kiểm tĩnh trong vài giây, không cần server hay trình duyệt.
     node common/ui/tools/lint.cjs                       # cả repo
     node common/ui/tools/lint.cjs --changed             # chỉ code mới hoặc vừa đổi; hook của agent dùng lệnh này
       --since <mốc>   so với mốc này thay cho origin/main        --quiet   sạch thì không in gì
   File đổi: khác merge-base với origin/main (đã commit, đã stage, chưa stage, chưa theo dõi). Không có origin/main thì lùi về nhánh theo dõi, main, rồi HEAD, và in ra mốc đã dùng.
   --changed báo lỗi của file đổi, cộng lỗi do thay đổi gây ra ở file khác (xoá, đổi tên file làm hỏng link; bỏ một thuật ngữ còn trang dùng). Lỗi có sẵn ở file không đụng tới thì bỏ qua.
   Cú pháp: .js .cjs .json .py .sh, ngoặc trong .css.
   Mọi trang phải gắn kit. Trang gắn kit:
     content ở JSON: có mount data-k-content và file có thật; trong <main> không có chữ; không chữ tiếng Việt ở phần còn lại của <body>;
       không <style>, style="…", script viết tại chỗ, on…="…"; JS của trang không có câu tiếng Việt (chữ dài từ PROSE từ, kể cả câu cắt bằng +),
       không chứa dữ liệu (một mảng, object thuần chữ có từ DATA từ tiếng Việt; cả file JS mới có từ DATA_FILE từ);
     [[Term]], data-term phải có trong glossary/common-terms.js hoặc file glossary trang ấy gắn;
     khối data-figure: name có thật, trang gắn kit.js và kit.css của ngành ấy; khối chart: tên loại, tên trường có thật;
     link và script trong repo phải có thật, cả [chữ](url) trong JSON, không bắt đầu bằng '/', không gọi CDN; kit.js không defer; id không trùng; không sót chữ của khuôn.
     trang nhiều ngôn ngữ (html data-k-langs="en vi", mount data/x-{lang}.json): kiểm file của từng ngôn ngữ; thuật ngữ phải có ở glossary của trang, đủ mỗi bản;
       các bản cùng thứ tự khối, cùng id. Chữ trong [data-k-in], [data-k-lang-to] được viết bằng ngôn ngữ của nó.
   Trang mẫu trong thư mục của kit được viết chữ trong HTML. File dữ liệu gán window.COURSE, GLOSSARY, HUB được có câu.
   Trang mới (chưa có ở mốc), khi repo có data/collection.js: đúng chỗ, đúng tên, đủ file, có trong danh mục; xem mục Kiến trúc của trang mới.
   data/collection.js: section có thật, đủ trường bắt buộc, key không trùng, thumb có hình.
   Mỗi lỗi một dòng: file:dòng: sai gì. Sửa: … Đọc: file, mục.
   Cấu hình của repo, không bắt buộc: tools/lint.json ở gốc:
     { "standalone": ["trang/không-gắn-kit.html"] }          # trang cũ; thêm trang vào đây là lỗi
   Thoát mã 1 khi có lỗi. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), { execFileSync, spawnSync } = require('child_process');
const { KIT, ROOT, UI, usesKit, pages, figures } = require('./root.cjs');
/* Đo trên JS đang có: mảng nhiều chữ nhất 35 từ, file một hình nhiều chữ nhất 22 từ. */
const PROSE = 9, DATA = 80, DATA_FILE = 200, VI = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;
const LEFT = /\bTODO\b|\bPAGE\b|\bFIELD\b|NN-slug|chNN|KHUÔN |Dùng khi nào, một câu|prefix-name|>Component name</;
const has = p => fs.existsSync(path.join(ROOT, p)), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const lineOf = (s, i) => { let n = 1; for (let k = s.indexOf('\n'); k >= 0 && k < i; k = s.indexOf('\n', k + 1)) n++; return n; }, lineWith = (s, t) => Math.max(1, lineOf(s, Math.max(0, s.indexOf(t))));
const short = s => { s = s.replace(/\s+/g, ' ').trim(); return '"' + (s.length > 60 ? s.slice(0, 60) + '…' : s) + '"'; };
const wipe = m => m.replace(/[^\n]+/g, x => ' '.repeat(x.length));       // xoá mà giữ số dòng
const argv = process.argv.slice(2), QUIET = argv.includes('--quiet'), since = argv.includes('--since') ? argv[argv.indexOf('--since') + 1] || '' : '';
let CHANGED = argv.includes('--changed');

/* ---- Mốc so sánh ---- */
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
const list = (...a) => git(...a).split('\0').filter(Boolean);
let files, base = '', baseName = '', inBase = new Set(), changed = new Set(), loose = new Set(), moved = new Map();     // loose: chưa theo dõi; moved: tên mới → tên cũ
try { files = list('ls-files', '-coz', '--exclude-standard').filter(has); }
catch (e) { files = fs.readdirSync(ROOT, { recursive: true }).map(f => f.split(path.sep).join('/')).filter(f => !/(^|\/)(node_modules|\.git)\//.test(f)); }
files = [...new Set(files)];
for (const ref of since ? [since] : ['origin/main', '@{upstream}', 'main', 'HEAD']) try { base = git('merge-base', 'HEAD', ref).trim(); baseName = ref; break; } catch (e) { /* thử mốc sau */ }
if (base) {
  inBase = new Set(list('ls-tree', '-rz', '--name-only', base));
  loose = new Set(list('ls-files', '-oz', '--exclude-standard'));
  changed = new Set(loose);
  const r = list('diff', '-M', '--name-status', '-z', base);
  for (let i = 0; i < r.length; i += 2) {
    changed.add(r[i + 1]);
    if (/^[RC]/.test(r[i])) { changed.add(r[i + 2]); if (r[i][0] === 'R') moved.set(r[i + 2], r[i + 1]); i++; }
  }
  if (!since && baseName !== 'origin/main') console.error(`lint: không có origin/main, so với ${baseName}` + (base === git('rev-parse', 'HEAD').trim() ? ': chỉ thấy phần chưa commit' : ''));
} else if (CHANGED) { console.error(`lint: không tìm được mốc ${since || 'origin/main'}, kiểm cả repo`); CHANGED = false; }
const baseHas = p => inBase.has(p = p.replace(/\/$/, '')) || [...inBase].some(f => f.startsWith(p + '/'));
const baseRead = p => inBase.has(p) ? git('show', base + ':' + p) : '';
const added = p => !!base && !inBase.has(p);

/* ---- Báo lỗi ----
   caused: lỗi ở file không đổi nhưng do thay đổi này gây ra. */
const errors = [];
function err(file, line, msg, fix, doc, caused) {
  if (CHANGED && !changed.has(file) && !caused) return;
  errors.push(`${file}:${line || 1}: ${msg}` + (fix ? `. Sửa: ${fix}` : '') + (doc ? `. Đọc: ${doc}` : '') + (loose.has(file) ? '. (File chưa được theo dõi: là nháp thì xoá hoặc thêm vào .gitignore)' : ''));
}
const D = { split: '.claude/skills/build-page/SKILL.md, mục Content tách khỏi code', look: UI + 'CLAUDE.md, mục Giao diện', terms: UI + 'README.md, mục Glossary', page: '.claude/skills/build-page/SKILL.md, mục Page mới', alone: 'CLAUDE.md, mục Phần độc lập' };

const parse = (s, d) => { try { return Object.assign({ standalone: [] }, JSON.parse(s)); } catch (e) { return d; } };
const conf0 = parse(baseRead('tools/lint.json'), null), conf = parse(has('tools/lint.json') ? read('tools/lint.json') : '{}', conf0 || { standalone: [] });
const todo = CHANGED ? files.filter(f => changed.has(f)) : files;
const ext = e => todo.filter(f => f.endsWith(e));

/* ---- Cú pháp ---- */
for (const f of [...ext('.js'), ...ext('.cjs')]) {
  const src = read(f).replace(/^#!.*/, '');
  if (/^\s*(import|export)\s[^(]/m.test(src)) continue;                 // ES module: ngoài phạm vi của kit
  try { vm.compileFunction(src, ['require', 'module', 'exports', '__dirname', '__filename'], { filename: f }); }
  catch (e) { err(f, +((e.stack || '').match(/^.*:(\d+)/) || [])[1], e.message, 'cú pháp JS ở dòng này'); }
}
for (const f of ext('.json')) try { JSON.parse(read(f)); } catch (e) { const at = e.message.match(/position (\d+)/); err(f, lineOf(read(f), at ? +at[1] : Infinity), 'JSON hỏng: ' + e.message, 'dấu phẩy, ngoặc, dấu nháy ở quanh dòng này'); }
for (const f of ext('.css')) {
  const css = read(f).replace(/\/\*[\s\S]*?\*\/|"(?:[^"\\\n]|\\[\s\S])*"|'(?:[^'\\\n]|\\[\s\S])*'|url\([^)"']*\)/g, wipe), open = [];
  let bad = 0;
  for (let i = 0; i < css.length && !bad; i++) if (css[i] === '{') open.push(i); else if (css[i] === '}' && open.pop() === undefined) bad = lineOf(css, i);
  if (bad || open.length) err(f, bad || lineOf(css, open.pop()), 'ngoặc { } không khớp', bad ? 'thừa một }' : 'khối mở ở đây chưa đóng');
}
const outside = (cmd, args, on, input) => {
  if (!on.length) return;
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', input });
  if (!r.error) (r.stdout + r.stderr).split('\n').filter(Boolean).forEach(l => errors.push(l.replace(/^(.*?): line (\d+): /, '$1:$2: ')));
};
outside('python3', ['-c', 'import ast,sys\nfor f in sys.stdin.read().split("\\n"):\n    try: ast.parse(open(f,encoding="utf8").read())\n    except SyntaxError as e: print(f"{f}:{e.lineno}: {e.msg}. Sửa: cú pháp Python ở dòng này")'], ext('.py'), ext('.py').join('\n'));
ext('.sh').forEach(f => outside('bash', ['-n', f], [f]));

/* ---- Trang ---- */
const blank = (s, re) => s.replace(re, wipe);
const quoted = html => html.replace(/(\s[\w:-]+=)'([^']*)'/g, (m, a, v) => a + '"' + v.replace(/"/g, ' ') + '"');      // thuộc tính nháy đơn → nháy kép, giữ vị trí
const plain = url => { const p = url.replace(/[?#].*/, ''); try { return decodeURIComponent(p); } catch (e) { return p; } };     // % lẻ: giữ nguyên chữ
const beside = (page, url) => path.posix.join(path.posix.dirname(page), plain(url));
function refs(page, html, alone) {                                       // alone: trang độc lập, chỉ xét file có thật hay không
  const own = [];
  for (const m of html.matchAll(/<(script|link|a|img|iframe)\b[^>]*?\s(?:src|href)="([^"]*)"/g)) {
    const [, tag, url] = m, at = lineOf(html, m.index), p = plain(url);
    if (/^(https?:)?\/\//.test(url)) { if (!alone && (tag === 'script' || tag === 'link')) err(page, at, 'gọi thẳng ra ngoài: ' + url, `khai báo trong ${UI}js/core/libs.js, nạp bằng Kit.lib`, UI + 'README.md, mục External libraries'); continue; }
    if (!p || /^[a-z]+:/.test(url)) continue;
    if (p[0] === '/') { if (!alone) err(page, at, 'đường dẫn tuyệt đối: ' + url, 'viết đường tương đối, tính từ trang', D.look); continue; }
    const to = beside(page, url);
    if (!to.startsWith('..') && !has(to)) gone(page, at, to, url);
    else if (tag === 'script') own.push(to);
  }
  return own;
}
function gone(file, line, to, url, what) {
  const was = !!base && baseHas(to), now = [...moved].find(m => m[1] === to);
  err(file, line, `không có ${what || 'file'} ${url}`, now ? `file đã đổi tên thành ${now[0]}: trỏ link sang đó` : was ? `file vừa bị xoá: bỏ link này, hoặc trả lại ${to}` : `tạo ${to}, hoặc sửa đường dẫn`, '', was);
}
/* Thuật ngữ: chuẩn hoá khoá như Kit.slug, bỏ phần trong ngoặc. */
const slug = s => String(s || '').replace(/\(.*?\)/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const keys = new Map();
/* Trang nhiều ngôn ngữ: <html data-k-langs="en vi">, {lang} trong data-k-content là một file cho mỗi ngôn ngữ. */
const langsOf = html => ((html.match(/<html\b[^>]*\sdata-k-langs="([^"]*)"/) || [])[1] || '').split(/\s+/).filter(Boolean);
const mountsOf = html => [...html.matchAll(/\sdata-k-content="([^"]*)"/g)].flatMap(m => (m[1].includes('{lang}') ? langsOf(html) : ['']).map(lang => ({ url: m[1].replace('{lang}', lang), index: m.index, lang })));
function keysOf(text, f, fail, lang) {                                         // chữ của file glossary → các khoá, tên, alias
  const out = new Set(), box = { window: {}, Kit: { lang, langs: lang && [lang], glossary: { addBase: add } }, URL, document: { currentScript: { src: 'http://x/' + f } } };
  function add(o) {
    for (let [k, e] of Object.entries(o || {})) {
      if (lang && [e.en, e.vi].some(x => x && typeof x === 'object')) e = e[lang];   // mục đủ các bản; thiếu bản này thì coi như chưa có
      if (e) [k, e.en, ...(e.aliases || [])].forEach(a => typeof a === 'string' && a && out.add(slug(a)));
    }
  }
  if (/GLOSSARY|addBase/.test(text)) try { vm.runInNewContext(text, box); add(box.window.GLOSSARY); } catch (e) { if (fail) fail(e); }
  return out;
}
function known(f, lang) {
  const k = f + ' ' + (lang || '');
  if (!keys.has(k)) keys.set(k, keysOf(read(f), f, e => err(f, 1, e.message, 'chạy file này phải ra window.GLOSSARY', D.terms), lang));
  return keys.get(k);
}
/* Các khoá trang này thấy được ở mốc: thuật ngữ có trong đó mà nay thiếu là do thay đổi này. */
const before = new Map();
function knewBefore(page, t) {
  if (!base) return false;
  if (!before.has(page)) {
    const js = [...baseRead(page).matchAll(/<script[^>]*?\ssrc="([^":]*)"/g)].map(m => path.posix.join(path.posix.dirname(page), m[1]));
    before.set(page, [UI + 'glossary/common-terms.js', ...js].map(f => keysOf(baseRead(f), f)));
  }
  return before.get(page).some(s => s.has(slug(t)));
}
/* Mọi chuỗi trong JSON → [[Term]], [[key|chữ]]; "\\[" là dấu [ thường. */
function inJson(v, out) {
  if (typeof v === 'string') for (const m of v.matchAll(/\\[\s\S]|\[\[((?:(?!\]\])[\s\S])*)\]\]/g)) { if (m[1] != null) out.push(m[1].split('|')[0]); }
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (k === 'data-term' && typeof x === 'string') out.push(x); else inJson(x, out);
  return out;
}
/* Chuỗi → các url của [chữ](url); bỏ `code`, $công thức$, ký tự thoát. */
function inline(s) {
  const out = [];
  if (s.includes('](')) for (const m of s.matchAll(/\\[\s\S]|`[^`]*`|\$\$[\s\S]*?\$\$|\$(?=\S)[^$\n]*?\S\$(?!\d)|\]\(((?:\\\)|[^)])*)\)/g)) if (m[1] != null && s.lastIndexOf('[', m.index) >= 0) out.push(m[1].replace(/\\\)/g, ')'));
  return out;
}
/* Khung của một file nội dung: loại và id của từng khối, theo thứ tự đọc. Hai bản dịch phải giống nhau: chuyển ngôn ngữ giữ chỗ đang đọc theo id. */
function outline(v, out = []) {
  if (Array.isArray(v)) v.forEach(x => outline(x, out));
  else if (v && typeof v === 'object') { if (v.type || v.id) out.push((v.type || 'mục') + (v.id ? '#' + v.id : '')); Object.values(v).forEach(x => outline(x, out)); }
  return out;
}
function same(a, b) {
  const i = Array.from({ length: Math.max(a.o.length, b.o.length) }, (_, k) => k).find(k => a.o[k] !== b.o[k]);
  if (i === undefined) return;
  const id = (b.o[i] || '').split('#')[1], text = read(b.f);
  err(b.f, id ? lineWith(text, `"${id}"`) : 1, `khác khung với ${path.posix.basename(a.f)} ở khối thứ ${i + 1}: ${b.o[i] || 'hết'}, bản kia là ${a.o[i] || 'hết'}` + (i ? ` (ngay sau ${b.o[i - 1]})` : ''), 'hai bản dịch dùng cùng thứ tự khối, cùng id', UI + 'README.md, mục Language switch');
}
/* ---- Hình dựng từ JSON: sai tên, thiếu bộ ngành, sai trường thì trang chỉ ra khung trống ---- */
const FIGS = figures();
const near = (s, all) => {                                              // tên gần nhất: ít lần sửa chữ nhất, không kể hoa thường
  const far = (a, b) => { let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; } return p[b.length]; };
  const best = [...all].map(n => [n.endsWith('-' + s) ? .5 : far(s.toLowerCase(), n.toLowerCase()), n]).sort((a, b) => a[0] - b[0])[0];
  return best && best[0] <= Math.max(1, s.length / 3) && best[1].length > 2 ? best[1] : '';
};
/* Trường của khối chart: hai danh sách trong chart.js, cộng phần content.js đọc. */
const chartJs = read(UI + 'js/components/chart.js'), words = re => [...((chartJs.match(re) || [])[1] || '').matchAll(/'([\w]+)'|(\w+):/g)].map(m => m[1] || m[2]);
const CHART = { kinds: [...((chartJs.match(/\bKIND = \{([^}]*)\}/) || [])[1] || '').matchAll(/(\w+):/g)].map(m => m[1]), fields: ['type', 'chart', 'id', 'class', 'attrs', 'caption', 'src', 'columns', 'rows', 'labels', 'series', 'x', ...words(/\bFLAGS = \[([^\]]*)\]/), ...words(/\bOPTS = \[([^\]]*)\]/)] };
function drawnFrom(page, html, js, f, data) {
  const text = read(f), caused = changed.has(page), doc = UI + 'CONTENT-SCHEMA.md, mục ', bad = (mark, msg, fix, d) => err(f, lineWith(text, mark), msg, fix, d, caused), told = new Set();
  (function walk(v) {
    if (!v || typeof v !== 'object') return;
    if (v.type === 'data-figure' && typeof v.name === 'string') {
      const field = FIGS.get(v.name), at = JSON.stringify(v.name);
      if (field === undefined) { const n = near(v.name, FIGS.keys()); bad(at, `hình "${v.name}" không có, trang sẽ ra khung trống`, (n ? `đổi name thành "${n}"` : 'chọn name') + `; tra ở ${UI}CATALOG.md, cột name`, doc + 'data-figure'); }
      else if (field && !told.has(field)) {
        told.add(field);
        const dir = `${UI}fields/${field}/`, up = path.posix.relative(path.posix.dirname(page), dir) + '/', miss = [];
        if (![...html.matchAll(/<link\b[^>]*?\shref="([^"]*)"/g)].some(m => beside(page, m[1]) === dir + 'kit.css')) miss.push(`<link rel="stylesheet" href="${up}kit.css">`);
        if (!js.includes(dir + 'kit.js')) miss.push(`<script src="${up}kit.js"></script>`);
        if (miss.length) bad(at, `hình "${v.name}" thuộc bộ ${field} mà ${page} chưa gắn bộ ấy, trang sẽ ra khung trống`, `thêm vào <head> của ${page}, dưới kit.css và kit.js: ${miss.join(' ')}`, UI + 'README.md, mục Field kits');
      }
      return;
    }
    if (v.type === 'chart') {
      const mark = v.title && text.includes(JSON.stringify(v.title)) ? JSON.stringify(v.title) : '"chart"', name = v.title ? ` ${short(v.title)}` : '';
      if (v.chart && !CHART.kinds.includes(v.chart)) bad(mark, `biểu đồ${name}: không có loại "${v.chart}"`, 'dùng một trong: ' + CHART.kinds.join(', '), doc + 'chart');
      for (const k of Object.keys(v)) if (!CHART.fields.includes(k)) { const n = near(k, CHART.fields); bad(mark, `biểu đồ${name}: không có tuỳ chọn "${k}", kit bỏ qua`, n ? `đổi thành "${n}", hoặc bỏ` : 'bỏ trường này; các tuỳ chọn có thật: ' + UI + 'README.md, mục Chart from data', doc + 'chart'); }
    }
    Object.values(v).forEach(walk);
  })(data);
}
let termCount = 0;
function terms(page, html, js) {
  const base = [UI + 'glossary/common-terms.js', ...js].filter(has).map(f => known(f)), look = (file, text, t, mark, lang) => {
    termCount++;
    const sets = lang ? js.filter(has).map(f => known(f, lang)) : base;    // glossary chung viết tiếng Việt: trang nhiều ngôn ngữ không dựa vào nó
    if (sets.some(s => s.has(slug(t)))) return;
    const i = text.indexOf(mark + t);
    err(file, i < 0 ? 1 : lineOf(text, i), `thuật ngữ chưa có trong glossary${lang ? ' của trang, bản ' + lang : ''}: "${t}"`, lang ? `thêm mục có đủ các bản ngôn ngữ vào file glossary của trang; viết nhầm tên thì sửa [[…]]` : `thêm vào file glossary của trang, hoặc ${UI}glossary/common-terms.js khi nhiều trang dùng; viết nhầm tên thì sửa [[…]]`, D.terms, CHANGED && !changed.has(file) && knewBefore(page, t));
  };
  for (const m of html.matchAll(/data-term="([^"]*)"|<span class="term"(?![^>]*data-term)[^>]*>([^<]*)</g)) look(page, html, m[1] || m[2], '');
  let first = null;
  for (const m of mountsOf(html)) {
    const f = path.posix.join(path.posix.dirname(page), m.url);
    if (!has(f)) { gone(page, lineOf(html, m.index + 1), f, m.url, 'file nội dung'); continue; }
    let data; try { data = JSON.parse(read(f)); } catch (e) { continue; }   // đã báo ở phần cú pháp
    inJson(data, []).forEach(t => look(f, read(f), t, '[[', m.lang));
    if (m.lang) { const o = outline(data); if (first && first.index === m.index) same(first, { f, o }); else first = { index: m.index, f, o }; }
    drawnFrom(page, html, js, f, data);
    const text = read(f), link = (x, mark) => {
      if (/^([a-z][a-z0-9+.-]*:|#|$|\/\/)/i.test(x) || has(beside(page, x))) return;
      gone(f, lineWith(text, mark), beside(page, x), x);
    };
    (function files(v) {                                                 // ảnh, link, [chữ](url) trong JSON: đường dẫn tính từ trang
      if (typeof v === 'string') { inline(v).forEach(x => link(x, '](' + JSON.stringify(x).slice(1, -1))); return; }
      if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) {
        if (/^(tex|raw|code)$/.test(k) || (k === 'text' && v.type === 'code') || (k === 'data' && v.type === 'data-figure')) continue;   // data-figure: [chữ](1) là nhãn của hình, không phải link
        if (/^(src|image|poster|href)$/.test(k) && typeof x === 'string') link(x, JSON.stringify(x));
        else files(x);
      }
    })(data);
  }
}
function leftovers(f) { read(f).split('\n').forEach((l, i) => { const m = l.match(LEFT); if (m) err(f, i + 1, 'chữ của khuôn còn sót: ' + m[0].trim(), 'thay bằng chữ thật, xoá ghi chú của khuôn', '.claude/skills/build-page/SKILL.md, mục Các bước'); }); }
const seen = new Set();
const count = s => s.replace(/<[^>]*>|\$\{[^}]*\}/g, ' ').split(/\s+/).filter(w => /\p{L}/u.test(w)).length;
const TOKEN = /\/\*[\s\S]*?\*\/|(?<![:'"\w\\])\/\/[^\n]*|'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\[\s\S])*)`|[[\]{}();]|=>/g;
function pageJs(f) {
  if (seen.has(f)) return; seen.add(f);
  const src = read(f), move = 'đưa vào trường texts của khối viz trong JSON, lấy bằng Kit.viz.ui.text(fig, key)';
  src.split('\n').forEach((l, i) => { const m = l.match(/\bTODO\b|KHUÔN |NN-slug|chNN/); if (m) err(f, i + 1, 'chữ của khuôn còn sót: ' + m[0].trim(), 'thay bằng chữ thật, xoá ghi chú của khuôn', '.claude/skills/build-page/SKILL.md, mục Các bước'); });
  if (/^\s*window\.(COURSE|GLOSSARY|HUB)\s*=/m.test(src)) return;
  /* open: ngoặc đang mở, kèm số từ tiếng Việt bên trong; pure: chỉ có dữ liệu, không lời gọi hàm. run: câu đang ghép bằng +. */
  const open = [];
  let total = 0, end = -1, run = null;
  const flush = () => { if (run && run.vi && run.n >= PROSE) err(f, lineOf(src, run.at), 'câu văn nằm trong JS: ' + short(run.text), move, D.split); run = null; };
  for (const m of src.matchAll(TOKEN)) {
    const c = m[0], s = m[1] || m[2] || m[3] || '';
    if (/^\/[/*]/.test(c)) continue;
    if (/^['"`]/.test(c)) {
      const n = count(s), vi = VI.test(s);
      if (!run || !/^\s*\+\s*(?:[\w.$]+(?:\([^()'"`]*\))?\s*\+\s*)?$/.test(src.slice(end, m.index).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ' '))) { flush(); run = { at: m.index, n: 0, vi: false, text: '' }; }
      run.n += n; run.vi = run.vi || vi; run.text += s; end = m.index + c.length;
      if (vi) { total += n; if (open.length) open[open.length - 1].n += n; }
    } else if (c === '[' || c === '{') open.push({ at: m.index, n: 0, pure: true });
    else if (c === ']' || c === '}') {
      const g = open.pop(), up = open[open.length - 1];
      if (!g) continue;
      if (up) { up.n += g.n; up.pure = up.pure && g.pure; }
      if (g.pure && g.n >= DATA && !(up && up.pure)) { err(f, lineOf(src, g.at), `dữ liệu nằm trong JS: ${g.n} từ tiếng Việt trong một mảng hoặc object`, 'chuyển sang file JSON trong data/ của trang (khối của kit, hoặc file số liệu riêng nạp bằng fetch)', D.split); total = 0; }
    } else open.forEach(g => { g.pure = false; });
  }
  flush();
  if (added(f) && !moved.has(f) && total >= DATA_FILE) err(f, 1, `quá nhiều chữ trong JS: ${total} từ tiếng Việt`, 'JS chỉ giữ nhãn của nút, thanh trượt, readout; lời và dữ liệu chuyển sang JSON; mỗi hình một file', D.split);
}
function separated(page, html) {
  const bare = blank(html, /<!--[\s\S]*?-->|<noscript>[\s\S]*?<\/noscript>|<(button|span|a|b|p)\b[^>]*\sdata-k-(?:in|lang-to)="[^"]*"[^>]*>[\s\S]*?<\/\1>/g), bad = (i, msg, fix) => err(page, lineOf(bare, i), msg, fix, D.split), at = m => m.index + 1 + m[1].search(/\S/);
  const mounts = mountsOf(bare);
  if (!mounts.length) err(page, lineWith(bare, '<main'), 'không có mount data-k-content: chữ của trang phải ở file JSON', 'đặt <article class="k-article" data-k-content="data/<trang>.json"></article> trong <main>', D.split);
  for (const m of mounts) { const f = path.posix.join(path.posix.dirname(page), m.url); if (has(f)) leftovers(f); }
  for (const m of bare.matchAll(/<style\b|\sstyle\s*=|\son[a-z]+\s*=|<script(?![^>]*\ssrc=)/gi)) bad(m.index + 1, 'CSS hoặc JS viết tại chỗ trong HTML: ' + m[0].trim(), 'dùng component của kit; JS đưa vào file js/ của trang, CSS riêng vào file css/');
  const a = bare.search(/<body\b/), body = blank(bare, /<script[\s\S]*?<\/script>/g), m0 = body.search(/<main\b/), m1 = body.indexOf('</main>');
  for (const m of body.matchAll(/>([^<>]+)</g)) {
    if (m.index < a || !m[1].trim()) continue;
    if (m.index >= m0 && m.index < m1) bad(at(m), 'chữ nằm trong <main> của HTML: ' + short(m[1]), 'đưa vào file JSON của mount data-k-content');
    else if (VI.test(m[1])) bad(at(m), 'chữ nội dung nằm trong HTML: ' + short(m[1]), 'đưa vào file JSON; chữ điều hướng thì viết tiếng Anh');
  }
}

/* ---- Kiến trúc của trang mới ----
   Chỉ báo điều chắc chắn sai theo .claude/skills/build-page/SKILL.md, mục Page mới. Trang của kit, trang có sẵn ở mốc: không xét. */
const HUB = 'data/collection.js', NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const oldAlone = p => !conf0 || conf0.standalone.includes(p) || (moved.has(p) && conf0.standalone.includes(moved.get(p)));    // đổi tên trang độc lập cũ thì vẫn là trang cũ
const alone = p => conf.standalone.includes(p) && oldAlone(p);
const target = h => { const p = h.replace(/[?#].*/, ''); return !p || p.endsWith('/') ? p + 'index.html' : p; };
function thumbNames() {                                                 // tên hình nhỏ của kit; không đọc được thì null, không kiểm
  const Kit = { define(n, f) { this[n.replace(/-(.)/g, (_, c) => c.toUpperCase())] = f(this); } };
  try {
    for (const f of ['gallery-thumbs', 'ui-thumbs']) new Function('Kit', read(`${UI}js/components/${f}.js`))(Kit);
    return new Set([...Kit.thumbs.names(), ...Kit.uiThumbs.names()]);
  } catch (e) { return null; }
}
let hub = null;                                                         // null: repo không có danh mục, hoặc file hỏng cú pháp (đã báo ở trên)
if (has(HUB)) try {
  const box = { window: {}, URL, document: { currentScript: { src: 'http://x/' + HUB } } };
  vm.runInNewContext(read(HUB), box);
  const H = box.window.HUB, all = [...H.pages, ...((H.hold || {}).pages || [])];
  hub = new Set(all.filter(p => p.href).map(p => target(p.href)));
  const bad = (p, msg, fix) => err(HUB, lineWith(read(HUB), p.href ? `'${p.href}'` : p.title || 'pages:'), `mục ${p.href || p.title || '?'}: ${msg}`, fix, HUB + ', ghi chú đầu file');
  const ids = (H.sections || []).map(s => s.id), used = new Map(), held = (H.hold || {}).pages || [], pics = held.some(p => p.thumb) ? thumbNames() : null;
  for (const p of all) {
    const hold = held.includes(p), miss = (hold ? ['href', 'title', 'hint', 'thumb'] : ['section', 'href', 'title', 'kind', 'desc', 'hint']).filter(k => !p[k]);
    if (miss.length) bad(p, 'thiếu ' + miss.join(', '), 'điền đủ trường bắt buộc');
    if (!hold && p.section && !ids.includes(p.section)) bad(p, `section "${p.section}" không có`, 'dùng một trong: ' + ids.join(', '));
    if (hold && p.thumb && pics && !pics.has(p.thumb)) bad(p, `không có hình "${p.thumb}"`, `chọn một tên trong ${UI}js/components/ui-thumbs.js hoặc gallery-thumbs.js`);
    if (!p.key) continue;
    const k = String(p.key).toLowerCase();
    if (hold) bad(p, 'mục trong hold không có key', 'bỏ key');
    else if (!/^[a-z0-9]$/.test(k) || k === 'v') bad(p, `key "${p.key}" không dùng được`, 'một chữ hoặc số, trừ v; hoặc bỏ key');
    else if (used.has(k)) bad(p, `key "${p.key}" trùng với ${used.get(k)}`, 'đổi key của mục mới, giữ phím cũ; hoặc bỏ key');
    else used.set(k, p.href);
  }
  for (const p of all) for (const h of [p.ready === false ? '' : p.href, p.course]) if (h && !/^[a-z]+:/i.test(h) && !has(h.replace(/[?#].*/, ''))) gone(HUB, lineWith(read(HUB), h), h.replace(/[?#].*/, ''), h, 'trang');
} catch (e) { err(HUB, 1, 'không đọc được danh mục: ' + e.message, 'chạy file này phải ra window.HUB có pages', D.page); }

function placed(page, html, js) {
  const seg = page.split('/'), file = seg.pop(), name = file.slice(0, -5), top = seg[0], bad = (msg, fix, line) => err(page, line || 1, 'trang mới ' + msg, fix, D.page);
  const odd = [...seg, name].find(s => !NAME.test(s));
  if (odd) bad(`sai tên: "${odd}"`, 'đổi sang tiếng Anh, chữ thường, không dấu, nối bằng "-"');
  if (!top) bad('nằm ở gốc repo', `chuyển thành pages/${file} và pages/data/${name}.json; trang nhiều file thì đặt trong thư mục riêng ở gốc`);
  else if (top === 'pages' && seg.length > 1) bad(`nằm trong thư mục con ${seg.join('/')}/`, `chuyển thành pages/${file}; trang nhiều file thì đặt trong thư mục riêng ở gốc`);

  /* Nội dung, JS, CSS đúng chỗ. */
  const mine = (dir, x, e) => x === `${dir}${name}.${e}` || (x.startsWith(`${dir}${name}-`) && !x.slice(dir.length).includes('/') && x.endsWith('.' + e));
  const m0 = html.search(/<main\b/i), m1 = html.search(/<\/main>/i), at = html.search(/\sdata-k-content=/);
  if (m0 < 0 || m1 < 0 || (at >= 0 && (at < m0 || at > m1))) bad('không có <main> chứa mount data-k-content', `đặt mount trong <main class="k-main" id="main">…</main>, chép từ khuôn ${UI}templates/page.html`, lineWith(html, '<body'));
  const rest = blank(blank(html, /<noscript>[\s\S]*?<\/noscript>|<(header|footer|nav|aside|main|script|svg|title)\b[\s\S]*?<\/\1>/gi), /<[^>]*>/g), said = rest.search(/\S/);
  if (count(rest) >= PROSE) bad('có chữ ngoài <main>: ' + short(rest), 'đưa vào file JSON của mount data-k-content', lineOf(html, said));
  const mounts = mountsOf(html).map(m => [path.posix.join(path.posix.dirname(page), m.url), lineOf(html, m.index + 1)]);
  if (top === 'pages' && seg.length === 1) {
    for (const [f, line] of mounts) if (!mine('pages/data/', f, 'json')) bad('lấy nội dung sai chỗ: ' + f, `đặt nội dung ở pages/data/${name}.json, mount data-k-content="data/${name}.json"`, line);
    const css = [...html.matchAll(/<link\b[^>]*?\shref="([^":]+\.css)"/g)].map(m => path.posix.join('pages', m[1]));
    for (const [e, set] of [['js', js], ['css', css]]) for (const f of set) if (f.startsWith('pages/') && added(f) && !mine(`pages/${e}/`, f, e)) bad(`gắn file sai chỗ hoặc sai tên: ${f}`, `đổi thành pages/${e}/${name}.${e} hoặc pages/${e}/${name}-<phần>.${e}`, lineWith(html, f.slice(6)));
  } else for (const [f, line] of mounts) if (!/(^|\/)data\//.test(f)) bad('lấy nội dung ngoài thư mục data/: ' + f, 'chuyển file JSON vào thư mục data/ của trang', line);
  if (usesKit(page) && !new RegExp(`<link[^>]*\\shref="[^"]*${UI}kit\\.css"`).test(html)) bad(`không gắn ${UI}kit.css`, 'thêm <link rel="stylesheet" href="…/kit.css"> ngay trước kit.js trong <head>', lineWith(html, '<head'));

  /* Danh mục. Trang con của trang index.html đã có mục (chương của một khoá) thì không cần mục riêng. */
  const up = seg.map((s, i) => seg.slice(0, i + 1).join('/') + '/index.html').filter(p => p !== page);
  if (hub && !hub.has(page) && !up.some(p => hub.has(p))) bad(`chưa có mục trong ${HUB}`, `thêm vào pages (có section) hoặc hold một mục href: '${page.replace(/\/index\.html$/, '/')}'; trường bắt buộc ghi ở đầu file ấy`);
  if (seg[1] === 'chapters' && has(top + '/course.js') && !read(top + '/course.js').includes('chapters/' + file)) bad(`chưa có trong ${top}/course.js`, `thêm một mục vào chapters với href: 'chapters/${file}'`);
  return top;
}
function newFolder(top) {
  const need = ['README.md', 'CLAUDE.md', 'HANDOFF.md'].filter(f => !has(`${top}/${f}`));
  if (need.length) err(top + '/' + need[0], 1, `thư mục page mới ${top}/ thiếu ${need.join(', ')}`, 'viết đủ ba file', 'CLAUDE.md, mục Mỗi file md để làm gì', true);
  if (has('CLAUDE.md') && !new RegExp('^\\|[^|]*`' + top.replace(/[^\w-]/g, '\\$&') + '/', 'm').test(read('CLAUDE.md'))) err('CLAUDE.md', lineWith(read('CLAUDE.md'), '## Bản đồ'), `bản đồ chưa có thư mục mới ${top}/`, `thêm một dòng | \`${top}/\` | loại | là gì |`, 'CLAUDE.md, mục Bản đồ', true);
}

let n = 0, fresh = 0;
const folders = new Set();
/* Trang không đổi chỉ có thể hỏng khi: file nó gắn đổi, có file bị xoá, bộ thuật ngữ chung hay lint.json đổi. */
const wide = [...changed].some(f => !has(f) || f === 'tools/lint.json' || f === UI + 'glossary/common-terms.js'), names = [...changed].map(f => path.posix.basename(f));
for (const page of pages()) {
  const raw = read(page);
  if (CHANGED && !wide && !changed.has(page) && !names.some(x => raw.includes(x))) continue;
  const html = quoted(raw);
  const clean = blank(html, /<!--[\s\S]*?-->|<template[\s\S]*?<\/template>|<pre[\s\S]*?<\/pre>|<script type="application\/json">[\s\S]*?<\/script>/g);
  if (alone(page)) { refs(page, clean.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/g, (m, a, b, c) => a + wipe(b) + c), true); continue; }
  n++;
  const demo = UI ? page.startsWith(UI) : true, isNew = !demo && has(HUB) && added(page) && files.includes(page);
  const js = usesKit(page) ? refs(page, clean) : [];
  if (isNew) {
    fresh++;
    const top = placed(page, clean, js);
    if (top && ![...inBase].some(f => f.startsWith(top + '/'))) folders.add(top);
  }
  if (!usesKit(page)) { err(page, lineWith(html, '<head'), `không gắn ${UI}kit.js: mọi trang mới dùng kit`, `dựng lại từ khuôn ${UI}templates/page.html`, '.claude/skills/build-page/SKILL.md', !!conf0 && conf0.standalone.includes(page)); continue; }
  const ids = new Set(), late = clean.search(/<script[^>]*\bkit\.js"[^>]*\b(defer|async)\b/);
  if (late >= 0) err(page, lineOf(clean, late), 'kit.js không được defer hay async', 'bỏ defer, async', D.look);
  for (const m of clean.matchAll(/\sid="([^"]+)"/g)) { if (ids.has(m[1])) err(page, lineOf(clean, m.index + 1), 'id trùng: ' + m[1], 'đổi một trong hai id'); ids.add(m[1]); }
  leftovers(page);
  terms(page, clean, js);
  if (!demo) { separated(page, html); js.filter(f => !f.startsWith(UI)).forEach(pageJs); }
}
folders.forEach(newFolder);
for (const p of conf.standalone) {
  const line = has('tools/lint.json') ? lineWith(read('tools/lint.json'), JSON.stringify(p)) : 1;
  if (!has(p)) err('tools/lint.json', line, 'không có trang ' + p, 'bỏ dòng này khỏi standalone', '', !!base && baseHas(p));
  else if (base && !oldAlone(p)) err('tools/lint.json', line, 'thêm trang vào standalone: ' + p, 'bỏ dòng này, dựng trang bằng kit (đổi tên trang cũ thì dùng git mv)', D.alone);
}

/* ---- Bảng component ---- */
const cat = CHANGED && ![...changed].some(f => f.startsWith(UI)) ? {} : spawnSync(process.execPath, [path.join(KIT, 'tools/kit-catalog.cjs'), '--check'], { encoding: 'utf8' });
if (cat.status) errors.push(`${UI}CATALOG.md:1: bảng component lệch với kit. Sửa: node ${UI}tools/kit-catalog.cjs, rồi làm theo các dòng dưới. Đọc: ${UI}COMPONENT-GUIDE.md`, ...(cat.stdout + cat.stderr).trim().split('\n').slice(0, 20).map(s => '  ' + s));
errors.forEach(e => console.log('✗ ' + e));
const scope = CHANGED ? `${changed.size} file đổi so với ${baseName}, ${fresh} trang mới` : `${files.length} file, ${n} trang gắn kit, ${termCount} thuật ngữ`;
if (errors.length || !QUIET) console.log(errors.length ? `lint: ${errors.length} dòng lỗi (${scope})` : `lint sạch: ${scope}`);
process.exit(errors.length ? 1 : 0);
