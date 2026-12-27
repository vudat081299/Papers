#!/usr/bin/env python3
"""content/sentences.md + content/sentence-notes.txt → data/sentences.json

    python3 english/tools/build-sentences.py            # dựng; câu thiếu ghi chú vẫn dựng, in số câu thiếu
    python3 english/tools/build-sentences.py --check    # không ghi; báo lỗi khi nguồn sai khuôn, thiếu ghi chú, hoặc JSON cũ hơn nguồn

sentences.md: `## NN. <cấp> – <tên> (câu XXXX–YYYY)` là chủ đề; hàng `| Việt | Anh |` là câu; `\\|` ngăn các cách nói.
  Tiến độ của người học băm theo chữ của câu: sửa một chữ là mất tiến độ câu ấy.
sentence-notes.txt, ngăn bằng TAB: `## NN` mở chủ đề; `G  công thức  giải thích  ví dụ`; `số câu  từ = nghĩa; từ = nghĩa  khuôn ngữ pháp`.

JSON: groups[[id, tên]]: nhóm ngữ pháp có câu, theo thứ tự học ORDER của grammar_groups.py;
  topics[{num, level, name, grammar[[công thức, giải thích, ví dụ]], rows[[số, vi, [en…], [[từ, nghĩa]…], khuôn, id nhóm]]}]
"""
import json
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True
from grammar_groups import GROUPS, ORDER, group

ROOT = Path(__file__).resolve().parent.parent
DECK, NOTES, OUT = ROOT / 'content/sentences.md', ROOT / 'content/sentence-notes.txt', ROOT / 'data/sentences.json'
HEAD = re.compile(r'^## (\d+)\. ([ABC][12](?:–[ABC][12])?) – (.+?) \(câu (\d+)–(\d+)\)$')
TOC = re.compile(r'^- (\d+)\. (.+?) — câu (\d+)–(\d+)$')
SUMMARY = re.compile(r'^\*\*([\d.]+) cặp câu · (\d+) chủ đề')


def clean(s):
    """Cùng phép làm sạch với js/sentences-deck.js, để khoá băm của câu không đổi."""
    s = re.sub(r'<br\s*/?>', ' ', s, flags=re.I)
    return re.sub(r'\s+', ' ', re.sub(r'\*\*|__|`', '', s)).strip()


def read_deck(err):
    topics, toc, summary, seen, n = [], [], None, {}, 0
    for no, line in enumerate(DECK.read_text('utf-8').split('\n'), 1):
        line = line.strip()
        if m := SUMMARY.match(line):
            summary = (int(m[1].replace('.', '')), int(m[2]))
        elif m := TOC.match(line):
            toc.append(m.groups())
        elif line.startswith('## ') and line != '## Mục lục':
            m = HEAD.match(line)
            if not m:
                err.append(f'sentences.md:{no}: tiêu đề chủ đề sai khuôn: {line}')
                continue
            if int(m[4]) != n + 1:
                err.append(f'sentences.md:{no}: chủ đề {m[1]} ghi bắt đầu ở câu {m[4]}, đếm được {n + 1}')
            topics.append({'num': m[1], 'level': m[2], 'name': m[3], 'grammar': [], 'rows': [], 'end': int(m[5]), 'toc': (m[1], f'{m[2]} – {m[3]}', m[4], m[5])})
        elif line.startswith('|'):
            cells = [clean(c.replace('\\|', '|')) for c in re.split(r'(?<!\\)\|', line[1:-1])]
            if all(re.fullmatch(r':?-{2,}:?', c) for c in cells) or cells == ['Tiếng Việt', 'English']:
                continue
            if len(cells) != 2 or not all(cells) or not topics:
                err.append(f'sentences.md:{no}: hàng phải có đúng hai ô, nằm trong một chủ đề')
                continue
            n += 1
            vi, en = cells
            alts = en.split(' | ')
            if any('|' in a for a in alts):
                err.append(f'sentences.md:{no}: cách nói phải ngăn bằng " \\| "')
            if (vi, en) in seen:
                err.append(f'sentences.md:{no}: trùng cặp câu với câu {seen[vi, en]}')
            seen[vi, en] = n
            topics[-1]['rows'].append([n, vi, alts, [], '', ''])
    for t in topics:
        last = t['rows'][-1][0] if t['rows'] else 0
        if last != t.pop('end'):
            err.append(f"sentences.md: chủ đề {t['num']} kết thúc ở câu {last}, khác khoảng ghi ở tiêu đề")
    if [t.pop('toc') for t in topics] != toc:
        err.append('sentences.md: mục lục không khớp tiêu đề chủ đề')
    if summary != (n, len(topics)):
        err.append(f'sentences.md: dòng tóm tắt ghi {summary}, đếm được {(n, len(topics))}')
    return topics


def add_notes(topics, err):
    """Điền ghi chú; trả về (số câu thiếu, số chủ đề thiếu điểm ngữ pháp)."""
    by_topic = {t['num']: t for t in topics}
    by_row = {r[0]: (t['num'], r) for t in topics for r in t['rows']}
    cur = None
    lines = NOTES.read_text('utf-8').split('\n') if NOTES.exists() else []
    for no, line in enumerate(lines, 1):
        bad = lambda why: err.append(f'sentence-notes.txt:{no}: {why}')
        if not line.strip():
            continue
        if line.startswith('## '):
            cur = by_topic.get(line[3:].strip().zfill(2))
            if not cur:
                bad('không có chủ đề ' + line[3:])
            continue
        f = [x.strip() for x in line.split('\t')]
        if f[0] == 'G':
            if len(f) != 4 or not all(f) or not cur:
                bad('dòng G cần đủ công thức, giải thích, ví dụ')
            else:
                cur['grammar'].append(f[1:])
            continue
        if len(f) != 3 or not all(f) or not f[0].isdigit() or int(f[0]) not in by_row:
            bad('dòng câu cần đủ số câu có thật, từ, khuôn')
            continue
        num, row = by_row[int(f[0])]
        if not cur or num != cur['num']:
            bad(f'câu {f[0]} thuộc chủ đề {num}')
        if row[4]:
            bad(f'câu {f[0]} có hai dòng ghi chú')
        words = [[p.strip() for p in w.split(' = ', 1)] for w in f[1].split('; ') if w.strip()]
        if any(len(w) != 2 or not all(w) for w in words):
            bad(f'câu {f[0]}: mỗi mục phải có dạng "từ = nghĩa"')
            words = [w for w in words if len(w) == 2]
        row[3], row[4], row[5] = words, f[2], group(f[2])
    return sum(not r[4] for t in topics for r in t['rows']), [t['num'] for t in topics if not 2 <= len(t['grammar']) <= 4]


def dump(topics):
    """Một câu một dòng, để diff đọc được."""
    j = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    out = []
    for t in topics:
        head = j({k: t[k] for k in ('num', 'level', 'name', 'grammar')})[:-1]
        out.append(head + ',"rows":[\n' + ',\n'.join(j(r) for r in t['rows']) + '\n]}')
    used = {r[5] for t in topics for r in t['rows']}
    name = {i: n for i, n, _ in GROUPS}
    groups = j([[i, name[i]] for i in ORDER if i in used])
    return '{"groups":' + groups + ',\n"topics":[\n' + ',\n'.join(out) + '\n]}\n'


def main():
    check, err = '--check' in sys.argv[1:], []
    topics = read_deck(err)
    missing, thin = add_notes(topics, err)
    text = dump(topics)
    total = sum(len(t['rows']) for t in topics)
    print(f'build-sentences: {total} câu, {len(topics)} chủ đề; thiếu ghi chú {missing} câu; {len(thin)} chủ đề không đủ 2–4 điểm ngữ pháp')
    if check:
        if missing:
            err.append(f'thiếu ghi chú {missing} câu')
        if thin:
            err.append('chủ đề không đủ 2–4 điểm ngữ pháp: ' + ', '.join(thin))
        if not OUT.exists() or OUT.read_text('utf-8') != text:
            err.append('data/sentences.json không khớp nguồn: chạy lại build-sentences.py')
    else:
        OUT.write_text(text, 'utf-8')
    if err:
        print('\n'.join(err[:60]))
        sys.exit(1)


main()
