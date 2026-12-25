"""Chương 06: attention 3 token, heatmap đặt tay, LayerNorm, positional encoding, đếm parameter."""
import math
import re


def row(c, name, values, find):
    """So lần lượt mọi số trong đoạn chữ `find` với `values`."""
    shown = re.findall(r'[-−]?\d+(?:,\d{3})*(?:\.\d+)?', find.replace('{,}', ','))
    assert len(shown) == len(values), (name, shown, values)
    for i, (v, s) in enumerate(zip(values, shown), 1):
        c(f'{name} [{i}]', v, s, find)


def softmax(z):
    e = [math.exp(x - max(z)) for x in z]
    return [x / sum(e) for x in e]


def attention(Q, K, V, mask=False, c=1):
    d = len(K[0])
    S = [[c * sum(a * b for a, b in zip(q, k)) / math.sqrt(d) if not (mask and j > i) else -math.inf
          for j, k in enumerate(K)] for i, q in enumerate(Q)]
    A = [softmax(r) for r in S]
    return S, A, [[sum(w * v[k] for w, v in zip(a, V)) for k in range(len(V[0]))] for a in A]


# Số không tính lại được: chép từ nguồn hoặc cho sẵn (verify-numbers.py đòi mọi số khác phải có phép kiểm)
GIVEN = {
    'Transformer Table 2': '25.16 40.46 26.03 40.56 26.36 41.29 39.92',
    'Transformer §5.2, §5.3': '100,000 0.98',
    'GPT-3 Table 2.1': '12,288',
}


def checks(c):
    Q, K, V = [(1, 0), (0, 1), (1, 1)], [(1, 0), (0, 2), (1, 1)], [(1, 0), (0, 1), (0.5, 0.5)]
    S, A, O = attention(Q, K, V)
    con, meo, ngu = range(3)
    c('√2', math.sqrt(2), '1.414', '\\sqrt2\\approx1.414')
    c('điểm mèo → mèo', S[meo][meo], '1.414', '(0\\cdot0+1\\cdot2)/1.414=1.414')
    row(c, 'điểm con', S[con], '**con** 0.707 0 0.707')
    row(c, 'điểm mèo', S[meo], '**mèo** 0 1.414 0.707')
    row(c, 'điểm ngủ', S[ngu], '**ngủ** 0.707 1.414 1.414')
    row(c, 'weight con', A[con], '**con** 0.401 0.198 0.401')
    row(c, 'weight mèo', A[meo], '**mèo** 0.140 **0.576** 0.284')
    row(c, 'weight ngủ', A[ngu], '**ngủ** 0.198 0.401 0.401')
    row(c, 'output mèo', O[meo], '(0.282,\\ 0.718)')
    row(c, 'output mèo, %', [100 * w for w in A[meo]][:1], 'lấy 14% thông tin')
    row(c, 'output mèo, %', [100 * w for w in A[meo]][1:], '57.6% của chính "mèo", 28.4% của "ngủ"')
    row(c, 'output con, ngủ', O[con] + O[ngu], 'con → (0.602, 0.398), ngủ → (0.398, 0.602)')
    row(c, 'alt: A', A[con] + A[meo] + A[ngu], '(0.401, 0.198, 0.401), (0.140, 0.576, 0.284), (0.198, 0.401, 0.401)')
    row(c, 'alt: output', O[con] + O[meo] + O[ngu], '(0.602, 0.398), (0.282, 0.718), (0.398, 0.602)')

    _, M, P = attention(Q, K, V, mask=True)
    row(c, 'mask con', M[con], '**con** 1 0 0')
    row(c, 'mask mèo', M[meo], '**mèo** 0.196 0.804 0')
    row(c, 'mask ngủ', M[ngu], '**ngủ** 0.198 0.401 0.401')
    row(c, 'mask: output', P[con] + P[meo], '(1, 0). "mèo" → (0.196, 0.804)')
    row(c, 'mask, alt: A', M[con] + M[meo] + M[ngu], '(1, 0, 0), (0.196, 0.804, 0), (0.198, 0.401, 0.401)')
    row(c, 'mask, alt: output', P[con] + P[meo] + P[ngu], '(1, 0), (0.196, 0.804), (0.398, 0.602)')

    _, B, _ = attention(Q, K, V, c=8)
    c('c = 8: hàng mèo, %', 100 * max(B[meo]), '99.7', 'hàng "mèo" dồn 99.7% vào một ô')
    for name, a in (('con', B[con]), ('ngủ', B[ngu])):
        row(c, 'c = 8: hàng ' + name, [100 * w for w in sorted(a)[1:]], '50/50')

    # heatmap: điểm đặt tay đúng như chú thích của hình
    tok = 'Con mèo ngồi trên thảm vì nó mệt'.split()
    hand = {('mèo', 'Con'): 1.5, ('ngồi', 'mèo'): 2, ('trên', 'ngồi'): 1.5, ('thảm', 'trên'): 2, ('vì', 'ngồi'): 1,
            ('nó', 'mèo'): 3, ('nó', 'thảm'): 1.5, ('mệt', 'nó'): 2.5, ('mệt', 'mèo'): 1.5}
    for (a, b), v in hand.items():
        c(f'điểm đặt tay {a} → {b}', v, f'{v:g}', f'{a}→{b} {v:g}')
    heat = lambda i: softmax([hand.get((tok[i], tok[j]), 1 if i == j else 0) for j in range(i + 1)])
    row(c, 'heatmap nó', heat(6), 'Con 0.032 · mèo 0.642 · ngồi 0.032 · trên 0.032 · thảm 0.143 · vì 0.032 · nó 0.087')
    row(c, 'heatmap mệt', heat(7), '0.041 · 0.184 · 0.041 · 0.041 · 0.041 · 0.041 · nó 0.500 · mệt 0.111')
    c('heatmap nó → mèo, %', 100 * heat(6)[1], '64', 'dồn 64% vào "mèo"')

    # LayerNorm
    x = (1, 2, 3, 6)
    mu = sum(x) / 4
    var = sum((v - mu) ** 2 for v in x) / 4
    ln = [(v - mu) / math.sqrt(var) for v in x]
    c('LayerNorm: trung bình', mu, '3', '(1, 2, 3, 6) có trung bình 3')
    c('LayerNorm: độ lệch chuẩn', math.sqrt(var), '1.871', 'độ lệch chuẩn ≈ 1.871')
    row(c, 'LayerNorm: kết quả', ln, '(−1.069, −0.535, 0, 1.604)')
    c('LayerNorm: phương sai', var, '3.5', '\\sigma^2=3.5')
    row(c, 'LayerNorm: kết quả, công thức', ln, '(-1.069,\\ -0.535,\\ 0,\\ 1.604)')

    # positional encoding, d_model = 4, vị trí 1
    pe = [f(1 / 10000 ** (2 * i / 4)) for i in range(2) for f in (math.sin, math.cos)]
    row(c, 'PE(1)', pe, '(0.841,\\ 0.540,\\ 0.010,\\ 1.000)')

    # phương sai của q·k, d_k = 64: phân phối chính xác khi mỗi tích q_i k_i bằng ±1 đều nhau
    dist = {0: 1.0}
    for _ in range(64):
        nxt = {}
        for v, p in dist.items():
            for s in (-1, 1):
                nxt[v + s] = nxt.get(v + s, 0) + p / 2
        dist = nxt
    c('phương sai q·k', sum(p * v * v for v, p in dist.items()), '64', 'cho phương sai ≈ 64')
    c('d_k mỗi head', 512 / 8, '64', '$d_k=512/8=64$')

    # xác suất minh hoạ ở bước 8
    row(c, 'softmax(4, 2, 1, 0.5)', softmax((4, 2, 1, 0.5)), 'đô 0.823 · phố 0.111 · nhà 0.041 · sông 0.025')

    # đếm parameter: 4d² (attention) + 2·d·d_ff (FFN)
    block = lambda d, ff=None: 4 * d * d + 2 * d * (ff or 4 * d)
    c('1 encoder layer, M', block(512, 2048) / 1e6, '3.15', '3.15M')
    c('24 block, M', 24 * block(1024) / 1e6, '302', '≈302M')
    c('quiz 5, M', 24 * block(1024) / 1e6, '302', '12\\cdot24\\cdot1024^2\\approx302$M')
    c('embedding d = 1024, M', 50257 * 1024 / 1e6, '51', '50,257\\cdot1024\\approx51$M')
    gpt3, tok_emb, pos_emb = 96 * block(12288), 50257 * 12288, 2048 * 12288
    c('GPT-3: các block, tỉ', gpt3 / 1e9, '173.9', '≈173.9B')
    c('GPT-3: embedding token, tỉ', tok_emb / 1e9, '0.62', 'embedding token 0.62B')
    c('GPT-3: embedding vị trí, tỉ', pos_emb / 1e9, '0.03', 'vị trí 0.03B')
    c('GPT-3: tổng, tỉ', (gpt3 + tok_emb + pos_emb) / 1e9, '174.6', '≈ 174.6B')
    c('quiz 5: một block, M', block(1024) / 1e6, '12.6', '≈12.6M là chỉ đếm một block')
    c('quiz 5: quên hệ số 12, M', 24 * 1024 ** 2 / 1e6, '25', '≈25M là')
    c('quiz 5: quên FFN, chục M', round(24 * 4 * 1024 ** 2 / 1e6, -1), '100', '≈100M là quên phần FFN')
    c('phần của FFN, 3 phần', 3 * 2 * 512 * 2048 / block(512, 2048), '2', 'Khoảng 2/3 parameter mỗi block nằm ở FFN')
    c('FFN cỡ GPT-1', 4 * 768, '3072', '768 → 3072 → 768')
    c('big: 300,000 bước × 1.0 s, ngày', 300000 * 1.0 / 86400, '3.5', 'big 300,000 bước ≈ 3.5 ngày')

    c('quiz 1', 16 / math.sqrt(64), '2', '$16/8=2$')
    c('quiz 1: quên căn', 16 / 64, '0.25', 'Đáp án 0.25 là chia cho 64')
    c('quiz 1: căn nhầm số', math.sqrt(16), '4', '4 là $\\sqrt{16}$')
