#!/usr/bin/env python3
"""Kiểm phần tính của json-analysis.html và excel-to-table.html bằng Node: sửa JSON hỏng, giữ số lớn, tìm, so sánh, đọc và viết CSV.
   python3 pages/tools/verify-json-analysis.py     # thoát mã 1 khi có phép kiểm sai"""
import pathlib, subprocess, sys

JS = r'''
const dir = process.argv[1] + '/', JA = require(dir + 'json-analysis-parse.js');
require(dir + 'json-analysis-search.js'); require(dir + 'json-analysis-diff.js');
const ET = require(dir + 'excel-to-table-read.js'); require(dir + 'excel-to-table-export.js');
let bad = 0, n = 0;
const is = (name, got, want) => { n++; if (JSON.stringify(got) !== JSON.stringify(want)) { bad++; console.log('SAI', name, '\n  ra  ', JSON.stringify(got), '\n  cần ', JSON.stringify(want)); } };
const fix = s => { const r = JA.parse(s); return r.node && JA.stringify(r.node); };

/* Bài hỏng → JSON đúng */
[["{a:1,b:'x',}", '{"a":1,"b":"x"}'], ['id: 7, name: "M"', '{"id":7,"name":"M"}'], ['{"a":[1,2', '{"a":[1,2]}'], ['{"a":1}\n{"b":2}', '[{"a":1},{"b":2}]'],
 ['2026-01-01 10:00:00 INFO {"a":1}', '{"a":1}'], ['const x = {a:1};', '{"a":1}'], ['{d: 2026-01-31, h: 0x1F, p: +5, q: .5, s: 007, m: 1_000}', '{"d":"2026-01-31","h":31,"p":5,"q":0.5,"s":7,"m":1000}'],
 ['{u: http://x.com/a?b=1, n: 3}', '{"u":"http://x.com/a?b=1","n":3}'], ['{name: Minh Anh, age: 3}', '{"name":"Minh Anh","age":3}'], ['[{"a":1],{"b":2}]', '[[{"a":1}],{"b":2}]'],
 ['{"a":NaN,"b":True}', '{"a":null,"b":true}'], ['{"a":9007199254740993,"b":1e400,"c":1.0}', '{"a":9007199254740993,"b":1e400,"c":1.0}'], ['{"k":1,"k":2}', '{"k":1,"k":2}'], ['{"__proto__":1,"constructor":2}', '{"__proto__":1,"constructor":2}'],
 ['{t: 2026-01-31T10:20:30Z, h: 10:30, n: 1}', '{"t":"2026-01-31T10:20:30Z","h":"10:30","n":1}'], ['{"p":"C:\\Program \\d+","q":"it\\\'s"}', '{"p":"C:\\\\Program \\\\d+","q":"it\'s"}'],
 ['hello world', null], ['', null]].forEach(([s, want]) => is(s, fix(s), want));
const quick = (name, s) => { const t = Date.now(); JA.parse(s); is(name + ': dưới 3 giây', Date.now() - t < 3000, true); };
quick('log 100 nghìn dòng', 'INFO request {"id":1,"msg":"hello world padding"}\n'.repeat(1e5));
quick('chuỗi 100 nghìn dòng', '{"a":"' + 'line of text\n'.repeat(1e5) + '"}');
quick('chuỗi có 100 nghìn dòng trống', '{"a":"x' + '\n'.repeat(1e5) + 'y"}');
is('lồng quá sâu', JA.parse('['.repeat(5000)).tooDeep, true);

/* Bài đúng giữ nguyên; bài bị phá ngẫu nhiên: không treo, ra JSON đọc được, và luôn nói vì sao */
let seed = 7; const R = k => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % k;
const gen = d => { const k = R(d > 4 ? 5 : 7); return k === 0 ? R(1e6) / 100 : k === 1 ? 's' + String.fromCharCode(32 + R(500)) + '\n"q' : k === 2 ? !!R(2) : k === 3 ? null : k === 4 ? -R(1e9) * 1e6 : k === 5 ? Array.from({ length: R(5) }, () => gen(d + 1)) : Object.fromEntries(Array.from({ length: R(5) }, (_, i) => ['k' + i + (R(3) ? '' : 'é"'), gen(d + 1)])); };
for (let k = 0; k < 20000 && bad < 5; k++) {
  const v = gen(0); let s = JSON.stringify(v, null, R(2) * 2), r = JA.parse(s);
  is('bài đúng', [r.strict, JSON.parse(JA.stringify(r.node))], [true, v]);
  for (let m = 0; m < 1 + R(3); m++) { const p = R(s.length + 1), c = '{}[]:,"\'/*\n\\ab1-.'[R(18)]; s = R(2) ? s.slice(0, p) + s.slice(p + 1) : s.slice(0, p) + c + s.slice(p); }
  r = JA.parse(s);
  if (r.node) { let ok = true; try { JSON.parse(JA.stringify(r.node, true)); } catch (e) { ok = false; } is('ra JSON đọc được: ' + s, ok, true); is('nói vì sao: ' + s, r.strict || (r.notes.length > 0 && !r.notes.some(a => a.key === 'other')), true); }
}

/* Tìm */
const doc = JA.parse('{"user":{"code":1,"city":"Đà Nẵng"},"items":[{"sku":"A"},{"sku":"B"}],"a.b":{"id":3}}').node;
[['user.co', 'path', 1], ['items.*.sku', 'path', 2], ['items[1].sku', 'path', 1], ['**.sku', 'path', 2], ['$.items', 'path', 1], ['["a.b"].id', 'path', 1], ['đà', 'text', 1], ['a.b', 'text', 1], ['^s', 'regex', 2]].forEach(([q, m, want]) => is('tìm ' + q, JA.find(doc, JA.query(q, m)).count, want));
is('regex sai', !!JA.query('(', 'regex').error, true);

/* So sánh */
const diff = (a, b) => JA.diff(JA.parse(a).node, JA.parse(b).node).stats;
is('thứ tự khoá', diff('{"a":1,"b":2.0}', '{"b":2,"a":1e0}'), { onlyA: 0, onlyB: 0, changed: 0 });
is('số lớn khác nhau', diff('[9007199254740993]', '[9007199254740992]').changed, 1);
is('khoá trùng', diff('{"k":1,"k":2}', '{"k":1,"k":3}').changed, 1);
is('chuỗi khác số', diff('["1"]', '[1]').changed, 1);
is('ví dụ của trang', diff('{"user":{"id":1,"name":"An","roles":["admin","editor"]},"active":true,"score":42}', "{user:{id:1,name:'Anh',roles:['admin']},active:true,tags:['vip'],score:42}"), { onlyA: 1, onlyB: 1, changed: 1 });

/* CSV, HTML */
is('csv', ET.parseCsv('mã;tên\r\n007;"a;""b""\nc"\r\n'), [['mã', 'tên'], ['007', 'a;"b"\nc']]);
is('csv phẩy thập phân', ET.sheet('x', 'a;b\n1.234,5;2,5\n-10,25;7').table().rows.slice(1).map(r => r.c.map(x => x.v)), [[1234.5, 2.5], [-10.25, 7]]);
is('csv phẩy trong tiêu đề', ET.sheet('x', 'Báo cáo, 2026\na;b\n007;1,234').table().rows[2].c.map(x => x.v), ['007', 1.234 * 1000]);
const c = s => ({ t: 's', v: s, w: s, raw: s });
is('viết csv', ET.csv({ head: ['a', 'b'], rows: [[c('x,"y"'), null]] }, true), 'a,b\r\n"x,""y""",\r\n');
is('html thoát ký tự', ET.html({ head: ['a'], rows: [[c('<b>&')]] }, true).includes('<td>&lt;b&gt;&amp;</td>'), true);
is('tên cột', [0, 25, 26, 701, 702].map(ET.colName), ['A', 'Z', 'AA', 'ZZ', 'AAA']);
console.log(bad ? bad + ' phép kiểm sai' : n.toLocaleString('en-US') + ' phép kiểm đúng');
process.exit(bad ? 1 : 0);
'''
root = pathlib.Path(__file__).resolve().parents[2]
sys.exit(subprocess.run(["node", "-e", JS, str(root / "pages" / "js")]).returncode)
