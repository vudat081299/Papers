"""Kiểm số liệu Fake iPhone gửi lên: mỗi cú đúng là một dòng của bộ dữ liệu thật, buổi có nhãn dựng sẵn và Tennis Dashboard đọc được. Cần Node. Thoát mã 1 khi có phép kiểm sai."""
import subprocess
import sys
from pathlib import Path

PAGES = Path(__file__).resolve().parents[1]
CHECK = r"""
const P = process.argv[1] + '/', TD = require(P + 'js/tennis-dashboard-wrist.js') && require(P + 'js/tennis-dashboard-parse.js'), F = require(P + 'js/tennis-fake-iphone-data.js').fake;
const file = JSON.parse(require('fs').readFileSync(P + 'data/tennis-dashboard-real.json', 'utf8')), pool = F.pool(file);
let bad = 0; function is(name, ok) { if (!ok) { bad++; console.log('SAI', name); } }
const bare = s => JSON.stringify(Object.assign({}, s, { id: 0, t: 0 })), real = new Set(file.sessions.flatMap(s => s.strokes.map(bare)));
const now = Date.now(), past = pool.past(12, now), rows = past.map(s => TD.row(s, now));
is('trang ghi 774 cú', pool.count === 774 && require('fs').readFileSync(P + 'data/tennis-fake-iphone.json', 'utf8').includes('774 cú'));
is('mọi cú là một dòng thật', past.every(s => s.strokes.every(k => real.has(bare(k)))));
is('buổi có nhãn và dấu để xoá', past.every(s => s.synthetic === true && s.phone_model === F.MARK));
is('dashboard đọc đủ cú, có đường cổ tay', rows.every((r, i) => r && r.synthetic && r.strokes.length === past[i].strokes.length && r.curves && r.wrists));
is('mã cú không trùng, giờ tăng dần', past.every(s => new Set(s.strokes.map(k => k.id)).size === s.strokes.length && s.strokes.every((k, i) => !i || k.t > s.strokes[i - 1].t)));
is('các buổi đều ở quá khứ', past.every(s => Date.parse(s.started_at) < now));
is('chọn loại nào ra loại ấy', Array.from({ length: 200 }, () => pool.pick(['backhand'])).every(s => s.row.kind === 'backhand'));
const speed = F.speed(pool), row = pool.pick().row; speed.add(row, 2);
let same = true; for (let i = 0; i < 100; i++) { const t = i * .04, v = speed.at(t); if (t > 1.01 && t < 2.99 && Math.abs(v - row.curve[Math.round((t - 1) / .02)]) > 1) same = false; is('tốc độ là số', Number.isInteger(v) && v >= 0); }
is('quanh cú là đúng đường cong của cú', same);
console.log(bad ? bad + ' phép kiểm sai' : 'mọi phép kiểm đúng'); process.exit(bad ? 1 : 0);
"""
sys.exit(subprocess.run(["node", "-e", CHECK, str(PAGES)]).returncode)
