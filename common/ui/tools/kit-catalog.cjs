#!/usr/bin/env node
/* common/ui/tools/kit-catalog.cjs — sinh bảng chọn component trong CATALOG.md (component chung giữa hai dấu catalog, bộ ngành giữa hai dấu fields),
   và kits/index.json: tên, từ khoá mọi ô của mọi bộ, cho ô tìm chỉ sang bộ khác (js/components/gallery-find.js).
   Nguồn: các <template id> trong kit.html và kits/<ngành>.html (tên, câu "dùng khi nào", data-keywords, data-files), số neo của README.md, CONTENT-SCHEMA.md.
   Chạy:  node common/ui/tools/kit-catalog.cjs           # ghi lại hai file
          node common/ui/tools/kit-catalog.cjs --find 'bắt tay'   # tìm component: có dấu hay không đều được
          node common/ui/tools/kit-catalog.cjs --check   # chỉ kiểm: file sinh đã cũ, file, hình mini hay số neo không có,
                                                   component thiếu mục trong kit.html, module thiếu dòng ở bảng loader của README → thoát mã 1 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), UI = ROOT;                     // mọi đường dưới đây tính từ thư mục của kit
const { figures } = require('./root.cjs');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const problems = [], index = [], more = new Map();                       // index: các dòng của kits/index.json; more: khối, mô tả cho --find
const FIGS = figures();                                                    // tên khối data-figure → ngành
/* Như Kit.search.fold: chữ thường, bỏ dấu. */
const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/* Ô trong kit.html khác tên khối JSON tương ứng (null: ô trùng tên mà không phải khối ấy). */
const BLOCK = { callouts: 'callout', blocks: 'compare', definitions: 'defs', expand: 'details', codeblock: 'code', multi: 'quiz', labelled: 'data-figure', 'data-check': 'data-figure', 'uml-map': 'data-figure', 'uml-usecase': 'data-figure', 'uml-sequence': 'data-figure', 'uml-activity': 'data-figure', 'uml-decision': 'data-figure', 'uml-state': 'data-figure', 'uml-class': 'data-figure', 'uml-layers': 'data-figure', contract: 'data-figure', footnotes: 'refs', sheet: 'table', slider: null, tokens: null, 'demo-tokens': 'tokens' };
/* CSS nền, không phải thứ để chọn: không đòi có mục trong kit.html. */
const BASE = new Set(['data-figure', 'field-switch', 'nav', 'preview', 'scroll-hint', 'scroll-progress', 'sidenav', 'specimen', 'theme-toggle', 'token-sheet']);

const text = s => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
/* Câu đầu, thêm câu hai khi câu đầu quá ngắn; dài quá thì cắt ở dấu câu cuối cùng còn vừa. */
function need(html) {
  const all = text(html).split(/(?<=[^.…]{12}\.)\s+(?=\S)/);
  let s = (all[0].length < 45 && all[1] && !/^Dựng bằng/.test(all[1]) ? all[0] + ' ' + all[1] : all[0]).replace(/[.:]$/, '');
  if (s.length > 120) s = s.slice(0, 120).replace(/([,;:(]|\.(?=\s))[^,;:(.]*$/, '').trim();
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
    out.push({ id: m[2], group, thumb: /<svg[^>]*data-thumb/.test(body) ? null : (m[3].match(/data-thumb="([^"]*)"/) || [])[1] || '', title: text((m[3].match(/data-title="([^"]*)"/) || [])[1] || m[2]), words: fold((m[3].match(/data-keywords="([^"]*)"/) || [])[1] || ''),
      name: [...body.matchAll(/<figure[^>]*\sclass="k-viz k-([\w-]+)/g)].map(x => x[1]).find(n => FIGS.has(n)) || '', need: need((body.match(/<p[^>]*>([\s\S]*?)<\/p>/) || [])[1] || ''),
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
    if (t.group !== group) { group = t.group; rows.push('', `**${group}**`, '', '| Component (`kit.html#…`) | Là gì, dùng khi nào | Khối JSON | README, hàm | File | Từ khoá |', '|---|---|---|---|---|---|'); }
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
    const json = block === 'data-figure' && t.name ? '`' + t.name + '`' : block ? '`' + block + '`' : demo ? (t.id.startsWith('demo-chart') ? '`chart`' : '`viz`') : '';
    const doc = t.ref ? '#' + t.ref : t.id.startsWith('demo-chart') ? '#chart' : demo ? '#viz-helpers' : readme.has(t.id) ? '#' + t.id : '';
    if (!doc) problems.push(`kit.html#${t.id}: không có mục README nào ứng với nó`);
    const file = demo && fs.existsSync(path.join(UI, snip)) ? snip : t.files.filter(f => !/\*/.test(f))[0] || '';
    rows.push(`| ${t.title} \`#${t.id}\` | ${t.need} | ${json} | ${t.uses && !t.ref ? t.uses : '`' + doc + '`'} | ${file ? '`' + file.replace(/^css\/components\/(.*)\.css$/, '$1.css') + '`' : ''} | ${t.words} |`);
    index.push(['general', t.id, t.title, t.words]);
    more.set('general#' + t.id, [json, t.need]);
  }
  for (const f of fs.readdirSync(path.join(UI, 'css/components'))) {
    const n = f.replace(/\.css$/, '');
    if (!seen.has(n) && !BASE.has(n)) problems.push(`css/components/${f}: chưa có mục nào trong kit.html ghi file này ở data-files`);
  }
  return rows.slice(1).join('\n');
}

function fields() {
  const list = [...read('js/components/field-switch.js').matchAll(/\{ id: '([\w-]+)',( soon: true,)? title: '([^']+)'/g)].filter(m => m[1] !== 'general' && !m[2]);
  const rows = [];
  for (const [, id, , title] of list) {
    const page = `kits/${id}.html`, dir = `fields/${id}`;
    if (!fs.existsSync(path.join(ROOT, page)) || !fs.existsSync(path.join(ROOT, dir, 'kit.js'))) { problems.push(`field-switch.js mở ngành ${id} nhưng thiếu ${page} hoặc ${dir}/kit.js`); continue; }
    const known = fs.existsSync(path.join(ROOT, dir, 'README.md')) ? anchors(dir + '/README.md') : new Set();
    const items = templates(page);
    drawn(page, items, thumbs([`fields/${id}/js/thumbs.js`]));
    items.forEach(t => { if (!known.has(t.id)) problems.push(`${dir}/README.md: thiếu neo #${t.id}`); });
    rows.push('', `**${title}**: \`kits/${id}.html\`, \`fields/${id}/\``, '', '| Component | Là gì, dùng khi nào | `name` | Từ khoá |', '|---|---|---|---|');
    for (const t of items) {
      if (!t.name) problems.push(`${page}#${t.id}: không có figure.k-viz.k-<tên> nào ứng với một component của kit`);
      rows.push(`| ${t.title} \`${id}.html#${t.id}\` | ${t.need} | \`${t.name}\` | ${t.words} |`);
      index.push([id, t.id, t.title, t.words]);
      more.set(id + '#' + t.id, ['`' + t.name + '`, gắn thêm bộ ' + id, t.need]);
    }
  }
  return rows.slice(1).join('\n');
}

const find = process.argv.indexOf('--find');
if (find > 0) {
  general(); fields();
  const Q = fold(process.argv.slice(find + 1).join(' ')).split(' ').filter(Boolean), got = r => Q.filter(w => (' ' + fold(r[2]) + ' ' + r[3]).includes(' ' + w)).length;
  const top = Math.max(0, ...index.map(got)), whole = r => (' ' + r[3] + ' ').includes(' ' + Q.join(' ') + ' '), hit = top ? index.filter(r => got(r) === top).sort((a, b) => whole(b) - whole(a)) : [];   // ô có nguyên cụm đứng trước
  if (hit.length && top < Q.length) console.log(`không ô nào có đủ ${Q.length} từ; gần nhất (${top} từ):`);
  hit.forEach(([kit, id, title]) => console.log(`${title}  ${kit === 'general' ? 'kit.html' : 'kits/' + kit + '.html'}#${id}\n    ${more.get(kit + '#' + id).filter(Boolean).join(' · ')}`));
  if (!hit.length) console.log('không có component nào: thử từ đồng nghĩa');
  process.exit(hit.length ? 0 : 1);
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
const INDEX = 'kits/index.json', json = '[\n' + index.map(r => JSON.stringify(r)).join(',\n') + '\n]\n';
if (!fs.existsSync(path.join(ROOT, INDEX)) || read(INDEX) !== json) {
  if (check) problems.push(`${INDEX}: đã cũ, chạy: node common/ui/tools/kit-catalog.cjs`);
  else { fs.writeFileSync(path.join(ROOT, INDEX), json); console.log('ghi ' + INDEX); }
}
problems.forEach(p => console.log('✗ ' + p));
console.log(problems.length ? problems.length + ' problems' : 'catalog ok');
process.exit(problems.length ? 1 : 0);
