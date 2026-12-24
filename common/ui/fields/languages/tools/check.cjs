#!/usr/bin/env node
/* Bài tự kiểm phần đọc cú pháp của bộ Languages. Chạy: node common/ui/fields/languages/tools/check.cjs */
'use strict';
let P; global.Kit = { define: (_, f) => { P = f(); } };
require('../js/parse.js');
let n = 0, wrong = 0;
const eq = (name, got, want) => { n++; const a = JSON.stringify(got), b = JSON.stringify(want); if (a !== b) { wrong++; console.log('SAI  ' + name + '\n  ra       ' + a + '\n  phải là  ' + b); } };
const fails = (name, fn, re) => { n++; try { fn(); } catch (e) { if (e && re.test(e.bad)) return; wrong++; console.log('SAI  ' + name + ': báo "' + (e.bad || e) + '"'); return; } wrong++; console.log('SAI  ' + name + ': phải báo lỗi'); };

/* Cây: viết ngược lại thành ngoặc phải ra đúng cây ban đầu */
const back = (t) => t.word != null ? t.word + (t.wordSub ? '_' + t.wordSub : '') : '[' + t.label + (t.sub ? '_' + t.sub : '') + ' ' + t.kids.map(back).join(' ') + ']';
const SAW = '[S [NP [Pron I]] [VP [V saw] [NP [Det the] [N man] [PP [P with] [NP the telescope]]]]]';
const WH = "[CP [DP_1 What] [C' [C_2 did] [TP [DP Mary] [T' [T t_2] [VP [V buy] [DP t_1]]]]]]";
[SAW, WH, '[NP a [N b] c]', '[S\n  [NP   x ]\t[VP y]]'].forEach((s) => eq('cây ' + s.slice(0, 12), back(P.tree(s)), s.replace(/\s+/g, ' ').replace(/ \]/g, ']')));
const saw = P.tree(SAW), wh = P.tree(WH);
eq('chữ của cây', P.text(saw), 'I saw the man with the telescope');
eq('từ của gốc', saw.words, [0, 6]); eq('từ của VP', saw.kids[1].words, [1, 6]);
eq('chỉ số nút', [wh.kids[0].label, wh.kids[0].sub], ['DP', '1']); eq('dấu vết', P.leaves(wh).filter((l) => l.word === 't').map((l) => l.wordSub), ['2', '1']);
eq('mái: cụm nhiều từ', P.tree('[NP the telescope]').roof, true); eq('không mái: từ ghép', P.tree('[N học sinh]').roof, false); eq('mái theo ^', [P.tree('[NP^ Mary]').roof, P.tree('[NP^ Mary]').label], [true, 'NP']);
fails('thiếu ]', () => P.tree('[S [NP a] [VP b]'), /thiếu dấu \]/); fails('thừa ]', () => P.tree('[S a]]'), /thừa/); fails('hai gốc', () => P.tree('[S a] [S b]'), /một gốc/);
fails('nút không tên', () => P.tree('[[NP a]]'), /tên nút/); fails('nút rỗng', () => P.tree('[S [NP]]'), /chưa có/); fails('không ngoặc', () => P.tree('S NP'), /bắt đầu/);
/* Đặt chỗ: lá không chồng nhau, cha ở giữa con đầu và con cuối, không lòi ra ngoài */
[SAW, WH, '[AVeryLongLabel [N a] [N b]]', '[S [AVeryLongLabel a] [AnotherVeryLongLabel b]]'].forEach((s) => {
  const size = (k) => (k.word != null ? k.word : k.label).length * 8, t = P.tree(s), box = P.place(t, size, 10), lv = P.leaves(t), all = [];
  (function go(k) { all.push(k); k.kids.forEach(go); })(t);
  eq('lá không chồng ' + s.slice(0, 9), lv.every((l, i) => !i || l.x - size(l) / 2 - (lv[i - 1].x + size(lv[i - 1]) / 2) >= 10 - 1e-9), true);
  eq('trong khung ' + s.slice(0, 9), all.every((k) => k.x - size(k) / 2 >= -1e-9 && k.x + size(k) / 2 <= box.w + 1e-9), true);
  eq('cha ở giữa ' + s.slice(0, 9), all.every((k) => !k.kids.length || Math.abs(k.x - (k.kids[0].x + k.kids[k.kids.length - 1].x) / 2) < 1e-9), true);
  const byDepth = {}; all.forEach((k) => (byDepth[k.depth] = byDepth[k.depth] || []).push(k));
  eq('cùng tầng không chồng ' + s.slice(0, 9), Object.values(byDepth).every((r) => r.every((k, i) => !i || k.x - size(k) / 2 >= r[i - 1].x + size(r[i - 1]) / 2 - 1e-9)), true);
});

/* Gloss */
const tr = P.align('ev-ler-imiz-de  kal-ıyor-lar', 'house-PL-1PL.POSS-LOC stay-PROG-3PL');
eq('gloss Thổ Nhĩ Kỳ', tr.map((w) => w.map((s) => s.sep + s.m + '/' + s.g)), [['ev/house', '-ler/PL', '-imiz/1PL.POSS', '-de/LOC'], ['kal/stay', '-ıyor/PROG', '-lar/3PL']]);
eq('gloss có =', P.align('hon=o yon-da', 'book=ACC read-PST')[0], [{ sep: '', m: 'hon', g: 'book' }, { sep: '=', m: 'o', g: 'ACC' }]);
fails('lệch số từ', () => P.align('a b c', 'x y'), /3 từ.*2 từ/); fails('lệch hình vị', () => P.align('a-b c', 'x y'), /Từ 1/); fails('lệch loại dấu', () => P.align('a-b', 'x=y'), /cùng thứ tự/);
eq('ký hiệu', P.abbr('1PL.POSS'), ['ngôi một', 'số nhiều', 'sở hữu']); eq('nghĩa từ vựng thì bỏ', P.abbr('house'), []); eq('ký hiệu riêng', P.abbr('HON.PST', { HON: 'kính ngữ' }), ['kính ngữ', 'quá khứ']); eq('ngôi và giống', P.abbr('3SG.F'), ['ngôi ba', 'số ít', 'giống cái']);

/* Thơ */
const S18 = ['Shall *I | com-*pare | thee *to | a *sum-|mer\'s *day?', 'Thou *art | more *love-|ly *and | more *tem-|per-*ate:', '*Rough *winds | do *shake | the *dar-|ling *buds | of *May,', 'And *sum-|mer\'s *lease | hath *all | too *short | a *date:'].map(P.feet);
eq('Sonnet 18: năm chân mỗi dòng', S18.map((l) => l.length), [5, 5, 5, 5]); eq('nhịp', P.metre(S18), { foot: 'iamb', counts: [5], name: 'iambic pentameter' });
const DEATH = ['Be-*cause | I *could | not *stop | for *Death,', 'He *kind-|ly *stopped | for *me;', 'The *car-|riage *held | but *just | our-*selves', 'And *Im-|mor-*tal-|i-*ty.'].map(P.feet);
eq('khổ dài ngắn xen kẽ', P.metre(DEATH).name, 'iambic tetrameter and trimeter');
eq('chân thay', S18[2].map(P.foot), ['spondee', 'iamb', 'iamb', 'iamb', 'iamb']); eq('âm tiết liền từ', S18[0][4].map((s) => [s.t, s.glue]), [["mer's", true], ['day?', false]]);
eq('thanh', ['ma', 'mà', 'má', 'mả', 'mã', 'mạ', 'người', 'thoi', 'chữ', 'mệnh', 'ghét', 'ươ'].map((w) => P.tone(w).name), ['ngang', 'huyền', 'sắc', 'hỏi', 'ngã', 'nặng', 'huyền', 'ngang', 'ngã', 'nặng', 'sắc', 'ngang']);
const KIEU = ['Trăm năm trong cõi người ta', 'Chữ tài chữ mệnh khéo là ghét nhau', 'Trải qua một cuộc bể dâu', 'Những điều trông thấy mà đau đớn lòng'].map((l) => l.split(' '));
const lb = P.couplets(KIEU); eq('Kiều: đúng luật', lb.odd, []);
eq('Kiều: vần', lb.rhymes.map((g) => g.map((p) => KIEU[p[0]][p[1]])), [['ta', 'là'], ['nhau', 'dâu', 'đau']]);
const flat = (s) => P.feet(s).map((f) => f.map((x) => x.t)); eq('gạch ngang không phải một tiếng', [flat('năm – trong - cõi'), flat('*bright — ')], [[['năm –', 'trong –', 'cõi']], [['bright —']]]);
fails('lục bát thiếu tiếng', () => P.couplets([['a', 'b']]), /cần 6/);

/* Dạng từ, ruby, chỗ đánh dấu, thanh điệu */
eq('dạng từ', P.form('d*ue*rm|o'), [{ t: 'd', end: false, odd: false }, { t: 'ue', end: false, odd: true }, { t: 'rm', end: false, odd: false }, { t: 'o', end: true, odd: false }]);
fails('thiếu *', () => P.form('d*uermo'), /\*/);
eq('ruby', P.ruby('{你|nǐ}{好|hǎo}!'), [{ t: '你', r: 'nǐ' }, { t: '好', r: 'hǎo' }, { t: '!' }]); eq('chữ trơn', P.plain('{食|た}べる [x y](2) **z**'), '食べる x y z');
eq('đánh dấu', P.marks('a [b c](2), d'), ['a ', { t: 'b c', i: 1 }, ', d']);
fails('chỗ đánh dấu lồng nhau', () => P.marks('a [b [c](1) d](2)'), /lồng nhau/);
eq('thanh nhập 5ʔ', P.contour('5ʔ'), { levels: [5, 5], breaks: [], stop: true });
eq('thanh 214', P.contour('214'), { levels: [2, 1, 4], breaks: [], stop: false }); eq('ngã', P.contour('3ˀ5'), { levels: [3, 5], breaks: [0], stop: false }); eq('nặng', P.contour('32ʔ'), { levels: [3, 2], breaks: [], stop: true }); fails('số sai', () => P.contour('36'), /1 đến 5/);

console.log(wrong ? wrong + ' / ' + n + ' sai' : n + ' phép kiểm, đúng hết'); process.exit(wrong ? 1 : 0);
