#!/usr/bin/env node
/* tools/lint.cjs — kiểm tĩnh cả repo trong vài giây, không cần server hay trình duyệt.
     node common/ui/tools/lint.cjs [--quiet]      # --quiet: sạch thì không in gì
   Cú pháp: .js .cjs .json .py .sh, ngoặc trong .css.
   Mọi trang phải gắn kit. Trang gắn kit:
     content ở JSON: có mount data-k-content và file có thật; trong <main> không có chữ; không chữ tiếng Việt ở phần còn lại của <body>;
       không <style>, style="…", script viết tại chỗ, on…="…"; JS của trang không có câu tiếng Việt (chữ dài từ PROSE từ);
     [[Term]], data-term phải có trong glossary/common-terms.js hoặc file glossary trang ấy gắn;
     link và script trong repo phải có thật, không bắt đầu bằng '/', không gọi CDN; kit.js không defer; id không trùng; không sót chữ của khuôn.
   Trang mẫu trong thư mục của kit được viết chữ trong HTML. File dữ liệu gán window.COURSE, GLOSSARY, HUB được có câu.
   Cấu hình của repo, không bắt buộc: tools/lint.json ở gốc:
     { "standalone": ["trang/không-gắn-kit.html"] }
   Thoát mã 1 khi có lỗi. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), { execFileSync, spawnSync } = require('child_process');
const { KIT, ROOT, UI, usesKit, pages } = require('./root.cjs');
const PROSE = 9, VI = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;
const LEFT = /\bTODO\b|\bPAGE\b|\bFIELD\b|NN-slug|chNN|KHUÔN |Dùng khi nào, một câu|prefix-name|>Component name</;
const has = p => fs.existsSync(path.join(ROOT, p)), read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const conf = Object.assign({ standalone: [] }, has('tools/lint.json') ? JSON.parse(read('tools/lint.json')) : {});
const errors = [], err = (file, msg) => errors.push(`${file}: ${msg}`), lineOf = (s, i) => s.slice(0, i).split('\n').length;
const short = s => { s = s.replace(/\s+/g, ' ').trim(); return '"' + (s.length > 60 ? s.slice(0, 60) + '…' : s) + '"'; };

let files;
try { files = execFileSync('git', ['-c', 'core.quotePath=false', 'ls-files', '-co', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(f => f && has(f)); }
catch (e) { files = fs.readdirSync(ROOT, { recursive: true }).map(f => f.split(path.sep).join('/')).filter(f => !/(^|\/)(node_modules|\.git)\//.test(f)); }
files = [...new Set(files)];
const ext = e => files.filter(f => f.endsWith(e));

/* ---- Cú pháp ---- */
for (const f of [...ext('.js'), ...ext('.cjs')]) {
  const src = read(f).replace(/^#!.*/, '');
  if (/^\s*(import|export)\s[^(]/m.test(src)) continue;                 // ES module: ngoài phạm vi của kit
  try { vm.compileFunction(src, ['require', 'module', 'exports', '__dirname', '__filename'], { filename: f }); }
  catch (e) { err(((e.stack || '').match(/^.*:\d+/) || [f])[0], e.message); }
}
for (const f of ext('.json')) try { JSON.parse(read(f)); } catch (e) { err(f, 'JSON hỏng: ' + e.message); }
for (const f of ext('.css')) {
  let deep = 0, low = 0;
  for (const c of read(f).replace(/\/\*[\s\S]*?\*\/|"(?:[^"\\\n]|\\[\s\S])*"|'(?:[^'\\\n]|\\[\s\S])*'|url\([^)"']*\)/g, '')) { if (c === '{') deep++; else if (c === '}') low = Math.min(low, --deep); }
  if (deep || low) err(f, 'ngoặc { } không khớp');
}
const outside = (cmd, args, list, input) => {
  if (!list.length) return;
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', input });
  if (!r.error) (r.stdout + r.stderr).split('\n').filter(Boolean).forEach(l => errors.push(l));
};
outside('python3', ['-c', 'import ast,sys\nfor f in sys.stdin.read().split("\\n"):\n    try: ast.parse(open(f,encoding="utf8").read())\n    except SyntaxError as e: print(f"{f}:{e.lineno}: {e.msg}")'], ext('.py'), ext('.py').join('\n'));
ext('.sh').forEach(f => outside('bash', ['-n', f], [f]));

/* ---- Trang ---- */
const blank = (s, re) => s.replace(re, m => m.replace(/[^\n]/g, ' '));   // xoá mà giữ số dòng
function refs(page, html) {
  const own = [];
  for (const m of html.matchAll(/<(script|link|a|img|iframe)\b[^>]*?\s(?:src|href)="([^"]*)"/g)) {
    const [, tag, url] = m, at = `${page}:${lineOf(html, m.index)}`, p = url.replace(/[?#].*/, '');
    if (/^(https?:)?\/\//.test(url)) { if (tag === 'script' || tag === 'link') err(at, 'gọi thẳng ra ngoài: ' + url + ' (khai báo trong js/core/libs.js, nạp bằng Kit.lib)'); continue; }
    if (!p || /^[a-z]+:/.test(url)) continue;
    if (p[0] === '/') { err(at, 'đường dẫn tuyệt đối: ' + url); continue; }
    const to = path.posix.join(path.posix.dirname(page), decodeURIComponent(p));
    if (!to.startsWith('..') && !has(to)) err(at, 'không có file ' + url);
    else if (tag === 'script') own.push(to);
  }
  return own;
}
/* Thuật ngữ: chuẩn hoá khoá như Kit.slug, bỏ phần trong ngoặc. */
const slug = s => String(s || '').replace(/\(.*?\)/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const keys = new Map();
function known(f) {                                                     // file glossary → các khoá, tên, alias
  if (keys.has(f)) return keys.get(f);
  const out = new Set(), box = { window: {}, Kit: { glossary: { addBase: add } }, URL, document: { currentScript: { src: 'http://x/' + f } } };
  function add(o) { for (const [k, e] of Object.entries(o || {})) [k, e.en, ...(e.aliases || [])].forEach(a => a && out.add(slug(a))); }
  if (/GLOSSARY|addBase/.test(read(f))) try { vm.runInNewContext(read(f), box); add(box.window.GLOSSARY); } catch (e) { err(f, e.message); }
  keys.set(f, out);
  return out;
}
/* Mọi chuỗi trong JSON → [[Term]], [[key|chữ]]; "\\[" là dấu [ thường. */
function inJson(v, out) {
  if (typeof v === 'string') for (const m of v.matchAll(/\\[\s\S]|\[\[((?:(?!\]\])[\s\S])*)\]\]/g)) { if (m[1] != null) out.push(m[1].split('|')[0]); }
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (k === 'data-term' && typeof x === 'string') out.push(x); else inJson(x, out);
  return out;
}
let termCount = 0;
function terms(page, html, js) {
  const sets = [UI + 'glossary/common-terms.js', ...js].filter(has).map(known), look = (file, text, t, mark) => {
    termCount++;
    if (sets.some(s => s.has(slug(t)))) return;
    const i = text.indexOf(mark + t);
    err(file + (i < 0 ? '' : ':' + lineOf(text, i)), `thuật ngữ chưa có trong glossary: "${t}"`);
  };
  for (const m of html.matchAll(/data-term="([^"]*)"|<span class="term"(?![^>]*data-term)[^>]*>([^<]*)</g)) look(page, html, m[1] || m[2], '');
  for (const m of html.matchAll(/\sdata-k-content="([^"]*)"/g)) {
    const f = path.posix.join(path.posix.dirname(page), m[1]);
    if (!has(f)) { err(page, 'không có file nội dung ' + m[1]); continue; }
    let data; try { data = JSON.parse(read(f)); } catch (e) { continue; }   // đã báo ở phần cú pháp
    inJson(data, []).forEach(t => look(f, read(f), t, '[['));
    (function files(v) {                                                 // ảnh, link trong JSON: đường dẫn tính từ trang
      if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) {
        if (/^(src|image|poster|href)$/.test(k) && typeof x === 'string' && !/^([a-z]+:|#|$)/i.test(x) && !has(path.posix.join(path.posix.dirname(page), x.replace(/[?#].*/, '')))) err(f, 'không có file ' + x);
        else files(x);
      }
    })(data);
  }
}
function leftovers(f) { read(f).split('\n').forEach((l, i) => { const m = l.match(LEFT); if (m) err(`${f}:${i + 1}`, 'chữ của khuôn còn sót: ' + m[0].trim()); }); }
const seen = new Set();
function pageJs(f) {
  if (seen.has(f)) return; seen.add(f);
  const src = read(f);
  if (/^\s*window\.(COURSE|GLOSSARY|HUB)\s*=/m.test(src)) return;
  const code = blank(src, /\/\*[\s\S]*?\*\/|(?<![:'"\w\\])\/\/[^\n]*/g);
  for (const m of code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\[\s\S])*)`/g)) {
    const s = m[1] || m[2] || m[3] || '';
    if (VI.test(s) && s.replace(/<[^>]*>|\$\{[^}]*\}/g, ' ').split(/\s+/).filter(w => /\p{L}/u.test(w)).length >= PROSE) err(`${f}:${lineOf(code, m.index)}`, 'câu văn nằm trong JS, đưa vào JSON (trường texts của khối viz): ' + short(s));
  }
}
function separated(page, html) {
  const bare = blank(html, /<!--[\s\S]*?-->|<noscript>[\s\S]*?<\/noscript>/g), bad = (i, msg) => err(`${page}:${lineOf(bare, i)}`, msg);
  const mounts = [...bare.matchAll(/\sdata-k-content="([^"]*)"/g)];
  if (!mounts.length) err(page, 'không có mount data-k-content: chữ của trang phải ở file JSON');
  for (const m of mounts) { const f = path.posix.join(path.posix.dirname(page), m[1]); if (has(f)) leftovers(f); }
  for (const m of bare.matchAll(/<style\b|\sstyle="|\son[a-z]+="|<script(?![^>]*\ssrc=)/g)) bad(m.index, 'CSS hoặc JS viết tại chỗ trong HTML: ' + m[0].trim());
  const a = bare.search(/<body\b/), body = blank(bare, /<script[\s\S]*?<\/script>/g), m0 = body.search(/<main\b/), m1 = body.indexOf('</main>');
  for (const m of body.matchAll(/>([^<>]+)</g)) {
    if (m.index < a || !m[1].trim()) continue;
    if (m.index >= m0 && m.index < m1) bad(m.index, 'chữ nằm trong <main> của HTML, đưa vào JSON: ' + short(m[1]));
    else if (VI.test(m[1])) bad(m.index, 'chữ nội dung nằm trong HTML, đưa vào JSON: ' + short(m[1]));
  }
}
let n = 0;
for (const page of pages()) {
  if (conf.standalone.includes(page)) continue;
  n++;
  const html = read(page);
  if (!usesKit(page)) { err(page, `không gắn ${UI}kit.js: mọi trang mới dùng kit`); continue; }
  const demo = UI ? page.startsWith(UI) : true, clean = blank(html, /<!--[\s\S]*?-->|<template[\s\S]*?<\/template>|<pre[\s\S]*?<\/pre>|<script type="application\/json">[\s\S]*?<\/script>/g);
  const js = refs(page, clean), ids = new Set();
  if (/<script[^>]*\bkit\.js"[^>]*\b(defer|async)\b/.test(clean)) err(page, 'kit.js không được defer hay async');
  for (const m of clean.matchAll(/\sid="([^"]+)"/g)) { if (ids.has(m[1])) err(`${page}:${lineOf(clean, m.index)}`, 'id trùng: ' + m[1]); ids.add(m[1]); }
  leftovers(page);
  terms(page, clean, js);
  if (!demo) { separated(page, html); js.filter(f => !f.startsWith(UI)).forEach(pageJs); }
}
for (const p of conf.standalone) if (!has(p)) err('tools/lint.json', 'không có trang ' + p);

/* ---- Bảng component ---- */
const cat = spawnSync(process.execPath, [path.join(KIT, 'tools/kit-catalog.cjs'), '--check'], { encoding: 'utf8' });
if (cat.status) errors.push('CATALOG.md:', ...(cat.stdout + cat.stderr).trim().split('\n').slice(0, 20).map(s => '  ' + s));
errors.forEach(e => console.log('✗ ' + e));
if (errors.length || !process.argv.includes('--quiet')) console.log(errors.length ? `lint: ${errors.length} dòng lỗi` : `lint sạch: ${files.length} file, ${n} trang gắn kit, ${termCount} thuật ngữ`);
process.exit(errors.length ? 1 : 0);
