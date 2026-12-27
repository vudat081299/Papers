#!/usr/bin/env node
/* common/ui/tools/kit-catalog.cjs — sinh bảng chọn component trong CATALOG.md (component chung giữa hai dấu catalog, bộ ngành giữa hai dấu fields).
   Nguồn: các <template id> trong kit.html và kits/<ngành>.html (tên, câu "dùng khi nào", data-files), số neo của README.md, CONTENT-SCHEMA.md.
   Chạy:  node common/ui/tools/kit-catalog.cjs           # ghi lại bảng
          node common/ui/tools/kit-catalog.cjs --check   # chỉ kiểm: bảng cũ, file, hình mini hay số neo không có,
                                                   component thiếu mục trong kit.html, module thiếu dòng ở bảng loader của README → thoát mã 1 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), UI = ROOT;                     // mọi đường dưới đây tính từ thư mục của kit
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const problems = [];

/* Ô trong kit.html khác tên khối JSON tương ứng (null: ô trùng tên mà không phải khối ấy). */
const BLOCK = { callouts: 'callout', blocks: 'compare', definitions: 'defs', expand: 'details', codeblock: 'code', multi: 'quiz', labelled: 'data-figure', 'data-check': 'data-figure', footnotes: 'refs', sheet: 'table', slider: null, tokens: null, 'demo-tokens': 'tokens' };
/* CSS nền, không phải thứ để chọn: không đòi có mục trong kit.html. */
const BASE = new Set(['data-figure', 'field-switch', 'nav', 'preview', 'scroll-hint', 'scroll-progress', 'sidenav', 'specimen', 'theme-toggle', 'token-sheet']);

const text = s => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
/* Câu đầu; dài quá thì cắt ở dấu câu cuối cùng còn vừa. */
function need(html) {
  let s = text(html).split(/(?<=[^.…]{12}\.)\s+(?=\S)/)[0].replace(/[.:]$/, '');
  if (s.length > 120) s = s.slice(0, 120).replace(/[,;:(][^,;:(]*$/, '').trim();
  return s.replace(/\|/g, '\\|');
}
function templates(file) {
  const html = read(file), out = [], re = /<h2 lang="en">([^<]*)<\/h2>\s*<\/div>|<template id="([^"]+)"([^>]*)>/g;
  let m, group = '';
  while ((m = re.exec(html))) {
    if (!m[2]) { group = text(m[1]); continue; }
    const tag = /<(\/?)template\b/g; tag.lastIndex = re.lastIndex;
    let depth = 1, e;
    while (depth && (e = tag.exec(html))) depth += e[1] ? -1 : 1;
    const body = html.slice(re.lastIndex, e.index);
    re.lastIndex = e.index;
    out.push({ id: m[2], group, thumb: /<svg[^>]*data-thumb/.test(body) ? null : (m[3].match(/data-thumb="([^"]*)"/) || [])[1] || '', title: text((m[3].match(/data-title="([^"]*)"/) || [])[1] || m[2]), need: need((body.match(/<p[^>]*>([\s\S]*?)<\/p>/) || [])[1] || ''),
      uses: ((text((body.match(/<p[^>]*>([\s\S]*?)<\/p>/) || [])[1] || '').match(/Dựng bằng (.*)\.$/) || [])[1] || '').replace(/[\w.][\w.-]*[\w-]/g, x => /[.-]/.test(x) ? '`' + x + '`' : x),
      files: [...new Set([...body.matchAll(/data-files="([^"]*)"/g)].flatMap(x => x[1].split('·').map(s => s.trim())))],
      ref: (body.match(/kit-reference\.html(?:\?[^"#]*)?#([\w-]+)"[^>]*>\s*(?:Full )?API/i) || body.match(/kit-reference\.html(?:\?[^"#]*)?#([\w-]+)/) || [])[1] });
  }
  return out;
}
/* Tên hình mini có thật: chạy chính các file vẽ. */
function thumbs(extra) {
  const Kit = { define(n, f) { this[n.replace(/-(.)/g, (_, c) => c.toUpperCase())] = f(this); } };
  for (const f of ['js/components/gallery-thumbs.js', 'js/components/ui-thumbs.js', ...extra]) if (fs.existsSync(path.join(UI, f))) new Function('Kit', fs.readFileSync(path.join(UI, f), 'utf8'))(Kit);
  return new Set([...Kit.thumbs.names(), ...Kit.uiThumbs.names()]);
}
const drawn = (where, list, names) => list.forEach(t => { if (t.thumb !== null && !names.has(t.thumb)) problems.push(`${where}#${t.id}: ${t.thumb ? 'chưa có hình mini "' + t.thumb + '"' : 'thiếu data-thumb'}`); });
/* MANIFEST của loader.js và bảng ở README, mục loader, phải cùng danh sách module. */
function loader() {
  const js = read('js/core/loader.js'), md = read('README.md').split('<!-- #loader -->')[1].split('\n## ')[0];
  const code = new Set([...js.matchAll(/^    \{ name: '([\w-]+)', files/gm)].map(m => m[1])), doc = new Set([...md.matchAll(/^\| ([\w, -]+?) \|/gm)].flatMap(m => m[1].split(',').map(x => x.trim())).filter(x => x !== 'Module' && !/^-+$/.test(x)));
  code.forEach(n => { if (!doc.has(n)) problems.push(`README.md, bảng ở mục #loader: thiếu module ${n}`); });
  doc.forEach(n => { if (!code.has(n)) problems.push(`README.md, bảng ở mục #loader: module ${n} không có trong MANIFEST`); });
}
const anchors = p => new Set([...read(p).matchAll(/<!--\s*((?:#[\w-]+\s*)+)-->/g)].flatMap(m => m[1].trim().split(/\s+/).map(s => s.slice(1))));

function general() {
  const readme = anchors('README.md'), schema = anchors('CONTENT-SCHEMA.md'), seen = new Set(), rows = [];
  let group, lastFiles;
  const all = templates('kit.html');
  drawn('kit.html', all, thumbs([]));
  loader();
  for (const t of all) {
    if (t.group !== group) { group = t.group; rows.push('', `**${group}**`, '', '| Component (`kit.html#…`) | Là gì, dùng khi nào | Khối JSON | README, hàm | File |', '|---|---|---|---|---|'); }
    t.files.forEach(f => {
      if (/\*/.test(f)) return;
      const dir = f.includes('/') ? '' : (t.files.map(x => x.replace(/[^/]*$/, '')).filter(d => fs.existsSync(path.join(UI, d, f)))[0] || '');
      if (!fs.existsSync(path.join(UI, dir, f))) problems.push(`kit.html#${t.id}: data-files không có thật: ${f}`);
      const c = f.match(/([\w-]+)\.css$/); if (c) seen.add(c[1]);
    });
    if (t.ref && !readme.has(t.ref)) problems.push(`kit.html#${t.id}: README không có neo #${t.ref}`);
    const demo = t.id.startsWith('demo-'), snip = demo && 'demo/snippets/' + t.id.slice(5) + '.html';
    const block = t.id in BLOCK ? BLOCK[t.id] : schema.has(t.id) && t.id !== 'content' ? t.id : null;
    if (block && !schema.has(block)) problems.push(`CONTENT-SCHEMA.md không có neo #${block}`);
    const json = block ? '`' + block + '`' : demo ? (t.id.startsWith('demo-chart') ? '`chart`' : '`viz`') : '';
    const doc = t.ref ? '#' + t.ref : t.id.startsWith('demo-chart') ? '#chart' : demo ? '#viz-helpers' : readme.has(t.id) ? '#' + t.id : '';
    if (!doc) problems.push(`kit.html#${t.id}: không có mục README nào ứng với nó`);
    const file = demo && fs.existsSync(path.join(UI, snip)) ? snip : t.files.filter(f => !/\*/.test(f))[0] || '';
    rows.push(`| ${t.title} \`#${t.id}\` | ${t.need} | ${json} | ${t.uses && !t.ref ? t.uses : '`' + doc + '`'} | ${file ? '`' + file.replace(/^css\/components\/(.*)\.css$/, '$1.css') + '`' : ''} |`);
  }
  for (const f of fs.readdirSync(path.join(UI, 'css/components'))) {
    const n = f.replace(/\.css$/, '');
    if (!seen.has(n) && !BASE.has(n)) problems.push(`css/components/${f}: chưa có mục nào trong kit.html ghi file này ở data-files`);
  }
  return rows.slice(1).join('\n');
}

function fields() {
  const list = [...read('js/components/field-switch.js').matchAll(/\{ id: '([\w-]+)',( soon: true,)? title: '([^']+)'/g)].filter(m => m[1] !== 'general' && !m[2]);
  const rows = ['| Ngành | Tiền tố | Component (`kits/<ngành>.html#…`) |', '|---|---|---|'];
  for (const [, id] of list) {
    const page = `kits/${id}.html`, dir = `fields/${id}`;
    if (!fs.existsSync(path.join(ROOT, page)) || !fs.existsSync(path.join(ROOT, dir, 'kit.js'))) { problems.push(`field-switch.js mở ngành ${id} nhưng thiếu ${page} hoặc ${dir}/kit.js`); continue; }
    const known = fs.existsSync(path.join(ROOT, dir, 'README.md')) ? anchors(dir + '/README.md') : new Set();
    const items = templates(page);
    drawn(page, items, thumbs([`fields/${id}/js/thumbs.js`]));
    items.forEach(t => { if (!known.has(t.id)) problems.push(`${dir}/README.md: thiếu neo #${t.id}`); });
    rows.push(`| \`${id}\` | \`${(read(dir + '/kit.js').match(/prefix:\s*'([\w-]+)'/) || [])[1]}\` | ${items.map(t => `${t.title} \`#${t.id}\``).join(' · ')} |`);
  }
  return rows.join('\n');
}

const check = process.argv.includes('--check');
for (const [mark, make] of [['catalog', general], ['fields', fields]]) {
  const file = 'CATALOG.md', old = read(file), re = new RegExp(`(<!-- ${mark}:start[^>]*-->\\n)[\\s\\S]*?(\\n<!-- ${mark}:end -->)`);
  if (!re.test(old)) { problems.push(`${file}: thiếu dấu ${mark}:start / ${mark}:end`); continue; }
  const body = make(), now = old.replace(re, (_, a, b) => a + body + b);
  if (now === old) continue;
  if (check) problems.push(`${file}: bảng đã cũ, chạy: node common/ui/tools/kit-catalog.cjs`);
  else { fs.writeFileSync(path.join(ROOT, file), now); console.log('ghi ' + file); }
}
problems.forEach(p => console.log('✗ ' + p));
console.log(problems.length ? problems.length + ' problems' : 'catalog ok');
process.exit(problems.length ? 1 : 0);
