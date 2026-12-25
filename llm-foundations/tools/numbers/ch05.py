"""Chương 05: BPE (Algorithm 1 của Sennrich et al. 2016), cosine, kích thước ma trận embedding."""
import math
import re


def row(c, name, values, find):
    """So lần lượt mọi số trong đoạn chữ `find` với `values`."""
    shown = re.findall(r'[-−]?\d+(?:,\d{3})*(?:\.\d+)?', find.replace('{,}', ','))
    assert len(shown) == len(values), (name, shown, values)
    for i, (v, s) in enumerate(zip(values, shown), 1):
        c(f'{name} [{i}]', v, s, find)


EOW = '</w>'


def pairs(vocab):
    out = {}
    for sym, freq in vocab:
        for p in zip(sym, sym[1:]):
            out[p] = out.get(p, 0) + freq
    return out


def merge(sym, pair):
    out, i = [], 0
    while i < len(sym):
        if tuple(sym[i:i + 2]) == pair:
            out.append(sym[i] + sym[i + 1])
            i += 2
        else:
            out.append(sym[i])
            i += 1
    return out


def learn(corpus, n):
    """Trả (ký hiệu gốc, [(cặp, số lần, từ điển sau khi gộp)]). Hoà thì lấy cặp gặp trước, như max() trên dict."""
    vocab = [(list(w) + [EOW], f) for w, f in corpus]
    base = {s for sym, _ in vocab for s in sym}
    steps = []
    while len(steps) < n and pairs(vocab):
        count = pairs(vocab)
        best = max(count, key=count.get)
        vocab = [(merge(sym, best), f) for sym, f in vocab]
        steps.append((best, count[best], vocab))
    return base, steps


def segment(word, steps):
    sym = list(word) + [EOW]
    for best, _, _ in steps:
        sym = merge(sym, best)
    return sym


def dot(u, v):
    return sum(a * b for a, b in zip(u, v))


def cos(u, v):
    return dot(u, v) / math.sqrt(dot(u, u) * dot(v, v))


# Số không tính lại được: chép từ nguồn hoặc cho sẵn (verify-numbers.py đòi mọi số khác phải có phép kiểm)
GIVEN = {
    'Transformer §5.1': '37,000 32,000',
    'GPT-1 §4.1': '40,000',
}


def checks(c):
    corpus = [('low', 5), ('lower', 2), ('newest', 6), ('widest', 3)]
    base, steps = learn(corpus, 10)

    # bảng 10 lần gộp: thứ tự, cặp, số lần, các từ vừa đổi
    shown = ['9 (6 + 3)', '9', '9', '7 (5 + 2)', '7', '6', '6', '6', '5', '3']
    code = lambda s: '`' + s + '`' if s == EOW else s.replace(EOW, '`' + EOW + '`')
    before = [list(w) + [EOW] for w, _ in corpus]
    for k, ((a, b), count, vocab) in enumerate(steps, 1):
        words = [sym for sym, _ in vocab]
        changed = ', '.join('`' + ' '.join(n) + '`' for o, n in zip(before, words) if o != n)
        text = f'{k} {code(a)} + {code(b)} → `{a + b}` {shown[k - 1]} {changed}'
        c(f'BPE lần {k}', count, shown[k - 1], text)
        before = words
    c('ký hiệu gốc', len(base), '11', 'theo ký tự = 11 ký hiệu')
    c('từ điển BPE', len(base) + len(steps), '21', 'BPE = 11 + 10 luật gộp = 21')
    row(c, 'từ điển stepper', [len(base), len(base) + len(steps)], 'từ điển tăng từ 11 lên 21')
    c('lower sau 10 lần', len(segment('lower', steps)), '4', ' · '.join(segment('lower', steps)))
    seq = ', '.join(f'{a + b} ({n})' for (a, b), n, _ in steps)
    c('chuỗi lần gộp', len(steps), '10', seq)
    first = pairs([(list(w) + [EOW], f) for w, f in corpus])
    for p in ('es', 'st', ('t', EOW)):
        c('quiz 1: số lần của ' + ''.join(p), first[tuple(p)], '9', 'nó xuất hiện 9 lần')

    freq = dict(corpus)
    row(c, 'e + s', [freq['newest'] + freq['widest'], freq['newest'], freq['widest']], '9 (6 + 3)')
    row(c, 'l + o', [freq['low'] + freq['lower'], freq['low'], freq['lower']], '7 (5 + 2)')

    # kho tiếng Việt đồ chơi
    vbase, vsteps = learn([('nha', 4), ('nhanh', 3), ('nhan', 2)], 99)
    want = ['n+h (12)', 'nh+a (9)', 'nha+</w> (4)', 'nha+nh (3, hoà với nh+</w>)', 'nhanh+</w> (3)', 'nha+n (2, hoà với n+</w>)', 'nhan+</w> (2)']
    for ((a, b), n, _), text in zip(vsteps, want):
        c(f'tiếng Việt {a}+{b}', n if text.startswith(f'{a}+{b} (') else math.nan, text[text.index('('):], text)
    c('tiếng Việt: ký hiệu gốc', len(vbase), '4', '4 ký hiệu gốc')
    c('tiếng Việt: số lần gộp', len(vsteps), '7', 'sau 7 lần gộp mỗi từ là một ký hiệu')

    # ba cách cắt "low lowest wider"
    words = 'low lowest wider'.split()
    chars, cuts = [len(w) + 1 for w in words], [segment(w, steps) for w in words]
    row(c, 'cắt theo ký tự', chars + [sum(chars)], '4 + 7 + 6 = 17 token')
    row(c, 'cắt BPE', [len(x) for x in cuts] + [sum(map(len, cuts))], '1 + 2 + 5 = 8 token')
    c('BPE chữ', sum(map(len, cuts)), '8', ' · '.join(' '.join(x) for x in cuts))
    c('OOV', sum(w not in dict(corpus) for w in words), '2', '3 token nhưng 2 là [[OOV]]')
    c('chú thích: ký tự', sum(chars), '17', 'cắt theo ký tự dài 17 token')
    c('chú thích: BPE', sum(map(len, cuts)), '8', 'BPE không mất gì mà chỉ 8 token')

    # vector đặt tay
    king, queen, man, woman, apple = (3, 3), (3, 1), (1, 3), (1, 1), (-2, -1)
    star = [a - b + d for a, b, d in zip(king, man, woman)]
    row(c, 'vua − đàn ông + phụ nữ', star, '★ = (3, 1)')
    row(c, 'cosine trong bài', [cos(king, queen)], '\\text{nữ hoàng})=0.894')
    row(c, 'cosine trong bài', [cos(king, apple)], '\\text{táo})=-0.949')
    row(c, 'cosine vua, phụ nữ', [cos(king, woman)], '\\text{phụ nữ})=1')
    c('vua · nữ hoàng', dot(king, queen), '12', '3\\cdot3+3\\cdot1=12')
    c('vua · táo', dot(king, apple), '-9', '3\\cdot(-2)+3\\cdot(-1)=-9')
    c('|vua|', math.hypot(*king), '4.243', '\\sqrt{18}\\approx4.243')
    c('|nữ hoàng|', math.hypot(*queen), '3.162', '\\sqrt{10}\\approx3.162')
    c('|táo|', math.hypot(*apple), '2.236', '\\sqrt5\\approx2.236')
    c('chia: vua, nữ hoàng', dot(king, queen) / math.hypot(*king) / math.hypot(*queen), '0.894', '12/(4.243\\cdot3.162)\\approx0.894')
    c('chia: vua, táo', dot(king, apple) / math.hypot(*king) / math.hypot(*apple), '-0.949', '-9/(4.243\\cdot2.236)\\approx-0.949')
    row(c, 'cosine của ★', [cos(star, w) for w in (queen, king, woman, man, apple)],
        'nữ hoàng 1.000 · vua 0.894 · phụ nữ 0.894 · đàn ông 0.600 · quả táo −0.990')
    rivals = {n: cos(star, w) for n, w in dict(vua=king, nu=(3, -0.5), man=man, woman=woman, apple=apple).items()}
    c('kéo nữ hoàng tới (3, −0.5): cosine cao nhất', max(rivals.values()), '0.894', 'bằng điểm với "phụ nữ", 0.894')
    assert rivals['nu'] < rivals['vua'], 'nữ hoàng không được là từ gần nhất'
    c('quiz 4', cos((1, 0), (0, 2)), '0', '1\\cdot0+0\\cdot2=0')

    # kích thước ma trận embedding
    vocab_gpt2 = 256 + 50000 + 1
    c('vocabulary GPT-2', vocab_gpt2, '50,257', '50,257 token = 256 byte + 50,000 lần gộp + 1 token đặc biệt')
    gpt3 = vocab_gpt2 * 12288
    c('E của GPT-3', gpt3, '617,558,016', '50,257 × 12,288 = 617,558,016')
    c('E của GPT-3, triệu', gpt3 / 1e6, '617.6', '50,257\\times12,288\\approx617.6$ triệu')
    c('phần của tổng, %', gpt3 / 175e9 * 100, '0.35', '~0.35% tổng')
    c('E của quiz 2', 50000 * 768, '38,400,000', '50,000\\times768=38,400,000')
    c('E của quiz 2, triệu', 50000 * 768 / 1e6, '38.4', '38.4 triệu')
    c('quiz 2: cộng', 50000 + 768, '50,768')
    c('quiz 2: thiếu một số 0', 50000 * 768 / 10, '3,840,000')
    c('quiz 2: hai ma trận', 2 * 50000 * 768, '76,800,000')
    c('E đồ chơi', 5 * 2, '10', '5 × 2 = 10')
