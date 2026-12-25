"""Chương 10: số lần tính k,v, bộ nhớ KV cache và weight, lượng tử hoá absmax, router MoE."""
from math import ceil, exp

W = (0.12, -0.50, 0.33, 0.05, -0.21, 0.48, -0.07, 0.26)
OUT = W[:3] + (8.0,) + W[4:]
# Logit đặt tay của hình router, 8 token × 4 expert (js/ch10-moe-router.js)
LOGITS = ((2.0, 1.0, 0.1, -1.0), (1.5, 0.2, 1.1, -0.5), (0.1, 2.2, 0.3, 0.0), (-0.3, 0.4, 1.8, 0.9),
          (0.2, -0.1, 1.6, 1.2), (0.0, 2.0, -0.2, 0.5), (1.9, 0.3, 0.0, 1.0), (1.2, 0.1, 0.2, 1.4))


def simulate(p, t):
    """Đếm từng bước: không cache thì tính lại cả chuỗi, có cache thì chỉ token chưa có trong cache."""
    plain = cached = have = 0
    for step in range(t):
        n = p + step
        plain += n
        cached += n - have
        have = n
    return plain, cached, have


def kv(layers, heads, dim, tokens=1, batch=1, byte=2):
    return 2 * layers * heads * dim * tokens * batch * byte


def quant(w, bits):
    top = 2 ** (bits - 1) - 1
    s = max(map(abs, w)) / top
    q = [max(-top, min(top, round(x / s))) for x in w]
    back = [k * s for k in q]
    err = [abs(x - y) for x, y in zip(w, back)]
    return s, q, back, max(err), sum(e * e for e in err) / len(w)


def softmax(v):
    e = [exp(x - max(v)) for x in v]
    return [x / sum(e) for x in e]


def route(bias, k=2):
    load, prob = [0] * 4, [0.0] * 4
    for row in LOGITS:
        p = softmax([x + b for x, b in zip(row, bias)])
        prob = [a + x / len(LOGITS) for a, x in zip(prob, p)]
        for i in sorted(range(4), key=lambda i: -p[i])[:k]:
            load[i] += 1
    return load, 4 * sum(l / (len(LOGITS) * k) * p for l, p in zip(load, prob))


# Số không tính lại được: chép từ nguồn hoặc cho sẵn (verify-numbers.py đòi mọi số khác phải có phép kiểm)
GIVEN = {
    '8 weight đặt tay (W)': '0.12 0.50 0.33 0.05 0.21 0.48 0.07',
    'logit, P đặt tay; capacity factor': '0.15 1.25',
    'đề quiz 4': '0.23',
    'LLM.int8() §4': '150,000',
    'GPTQ abstract': '3.25',
    'Transformer Table 2': '26.03',
    'phương án sai của quiz 1': '3.25 0.25',
    'GPT-3 Table 2.1': '12,288',
}


def checks(c):
    # Số lần tính k,v
    for p, plain, cached in ((10, '145', '19'), (100, '14,950', '199'), (1000, '1,499,500', '1,999')):
        a, b, _ = simulate(p, p)
        row = f'{p:,} {p:,} {plain} {cached}'
        c(f'không cache, P = T = {p}', a, plain, row)
        c(f'có cache, P = T = {p}', b, cached, row)

    # KV cache
    gpt3 = kv(96, 96, 128)
    c('GPT-3, byte/token', gpt3, '4,718,592')
    c('GPT-3, MB/token', gpt3 / 1e6, '4.72', r'\approx4.72\ \text{MB/token}')
    c('GPT-3, 2048 token', kv(96, 96, 128, 2048) / 1e9, '9.66', '4718592 4.72 MB 9.66 9.66 GB 19.3 19.3 GB')
    c('GPT-3, 4096 token', kv(96, 96, 128, 4096) / 1e9, '19.3', '4718592 4.72 MB 9.66 9.66 GB 19.3 19.3 GB')
    tokens = simulate(4, 20)[2]
    c('hình: token trong cache, P = 4, T = 20', tokens, '23', '23 × 4.72 MB')
    c('hình: MB cache, P = 4, T = 20', tokens * gpt3 / 1e6, '108.5', '≈ 108.5 MB')
    for heads, row, shown in ((64, '2621440 2.62 MB 5.37 5.37 GB 10.7 10.7 GB', ('2.62', '5.37', '10.7')), (8, '327680 0.328 MB 0.67 0.67 GB 1.34 1.34 GB', ('0.328', '0.67', '1.34'))):
        c(f'80 layer, {heads} head, MB/token', kv(80, heads, 128) / 1e6, shown[0], row)
        c(f'80 layer, {heads} head, 2048', kv(80, heads, 128, 2048) / 1e9, shown[1], row)
        c(f'80 layer, {heads} head, 4096', kv(80, heads, 128, 4096) / 1e9, shown[2], row)
    c('8 KV head, byte/token', kv(80, 8, 128), '327,680', '327,680 byte/token')
    c('MHA / GQA', kv(80, 64, 128) / kv(80, 8, 128), '8', '(giảm 8 lần)')
    c('quiz 2, byte/token', kv(32, 32, 128), '524,288', '=524,288$ byte/token')
    c('quiz 2, MB/token', kv(32, 32, 128) / 1e6, '0.52', 'byte/token ≈ 0.52 MB')
    c('quiz 2, GB', kv(32, 32, 128, 4096) / 1e9, '2.15', '≈ 2.15 GB')
    c('quiz 2, quên hệ số 2', kv(32, 32, 128, 4096) / 2e9, '1.07', '1.07 GB là quên hệ số 2')
    c('quiz 2, FP32', kv(32, 32, 128, 4096, byte=4) / 1e9, '4.29', '4.29 GB là dùng 4 byte')

    # Weight
    for size, row in ((7, ('28', '14', '7', '3.5')), (70, ('280', '140', '70', '35')), (175, ('700', '350', '175', '87.5'))):
        for bits, shown in zip((32, 16, 8, 4), row):
            c(f'{size}B, {bits} bit', size * 1e9 * bits / 8 / 1e9, shown, f'{size}B ' + ' '.join(x + ' GB' for x in row))
    c('quiz 1, 13B INT4', 13 * 4 / 8, '6.5', r'$13\times0.5=6.5$ GB')
    cache = kv(80, 8, 128, 4096) / 1e9
    for bits, shown, find in ((8, '71.3', 'INT8 (71.3 GB)'), (4, '36.3', 'INT4 (36.3 GB)'), (32, '281', 'FP32 (281 GB)'), (16, '141', 'FP16 (141 GB)')):
        c(f'máy tính: 70B {bits} bit + cache', 70 * bits / 8 + cache, shown, find)

    # Lượng tử hoá absmax
    back = {8: '0.118 −0.500 0.331 0.051 −0.209 0.480 −0.071 0.260', 4: '0.143 −0.500 0.357 0.071 −0.214 0.500 −0.071 0.286', 2: '0 −0.5 0.5 0 0 0.5 0 0.5'}
    for bits, row in back.items():
        for i, (x, shown) in enumerate(zip(quant(W, bits)[2], row.split())):
            c(f'{bits} bit, ŵ{i + 1}', x, shown, row)
    for bits, scale, err, mse in ((8, '0.003937', '0.0019', None), (4, '0.07143', '0.0271', '0.00035'), (3, '0.166667', '0.0733', '0.00216'), (2, '0.5', '0.24', '0.0191')):
        s, _, _, e, m = quant(W, bits)
        c(f'{bits} bit, scale', s, scale, f'scale {scale}')
        c(f'{bits} bit, sai số lớn nhất', e, err, f'sai số lớn nhất {err}')
        if mse:
            c(f'{bits} bit, MSE', m, mse, f'MSE {mse}')
    c('8 bit, MSE theo 1e−6', quant(W, 8)[4] * 1e6, '1', 'MSE ≈ $10^{-6}$')
    c('4 bit, sai số ghi gọn', quant(W, 4)[3], '0.027', '**0.027**')
    c('scale từ 4 xuống 2 bit', quant(W, 2)[0] / quant(W, 4)[0], '7', '$s$ tăng 7 lần')
    c('outlier, scale 4 bit', quant(OUT, 4)[0], '1.14', r'$=8/7\approx1.14$')
    for bits, row in ((4, (0, 0, 0, 7, 0, 0, 0, 0)), (8, (2, -8, 5, 127, -3, 8, -1, 4))):
        for i, (x, want) in enumerate(zip(quant(OUT, bits)[1], row)):
            c(f'outlier {bits} bit, q{i + 1}', x, str(want), 'q=(' + ', '.join(map(str, row)) + ')')
    c('hai nhóm, nhóm sau', quant(OUT[4:], 4)[3], '0.014', 'chỉ 0.014')
    c('hai nhóm, nhóm có outlier', quant(OUT[:4], 4)[3], '0.5', '*Max error* vẫn là 0.5')
    c('4 bit, scale trong bài', quant(W, 4)[0], '0.0714', r'0.5/7\approx0.0714$')
    s = 0.7 / 7
    c('quiz 4, q', round(0.23 / s), '2', 'làm tròn $q=2$')
    c('quiz 4, ŵ', round(0.23 / s) * s, '0.2', r'$\hat w=0.2$')
    c('quiz 4, sai số', 0.23 - round(0.23 / s) * s, '0.03', '(sai số 0.03)')
    c('quiz 4, s/2', s / 2, '0.05', '$s/2=0.05$')
    c('quiz 4, chia cho 8', 3 * 0.7 / 8, '0.26', r'$\hat w\approx0.26$')

    # Router
    p = softmax(LOGITS[0])
    for i, shown in enumerate(('0.638', '0.235', '0.095', '0.032')):
        c(f'router "Hà", E{i + 1}', p[i], shown, 'Softmax 0.638 0.235 0.095 0.032')
    c('gate, mẫu số', p[0] + p[1], '0.873', '$0.235/0.873=0.269$')
    c('gate E1', p[0] / (p[0] + p[1]), '0.731', '=0.731$')
    c('gate E2', p[1] / (p[0] + p[1]), '0.269', '=0.269$')
    even, aux = route([0] * 4)
    for x, want in zip(even, (4, 3, 4, 5)):
        c('tải mặc định', x, str(want), 'tải E1–E4 = 4, 3, 4, 5')
    c('aux mặc định', aux, '0.978', 'mặc định: 0.978')
    cap = ceil(8 * 2 / 4 * 1.25)
    c('capacity', cap, '5', r'\rceil=5$')
    skew = route([3, 0, 0, 0])[0]
    c('λ = 3, tải E1', skew[0], '8', 'E1 nhận cả 8 token')
    c('λ = 3, lượt bị drop', sum(max(0, x - cap) for x in skew), '3', 'nên 3 lượt bị drop')
    bias = [3, 0, 0, 0]
    for _ in range(5):
        bias = [b - 0.5 * (l / 4 - 1) for b, l in zip(bias, route(bias)[0])]
    for x, want in zip(route(bias)[0], (5, 3, 3, 5)):
        c('λ = 3 có áp lực cân bằng', x, str(want), 'tải về 5, 3, 3, 5')
    f, pr = (0.7, 0.1, 0.1, 0.1), (0.6, 0.15, 0.15, 0.1)
    c('loss cân bằng, ví dụ', 4 * sum(a * b for a, b in zip(f, pr)), '1.84', r'f_iP_i=1.84$')

    # Mixtral, từ Bảng 1 của bài: dim 4096, 32 layer, FFN 14336, 32 head × 128, 8 KV head, từ điển 32000
    ffn, shared = 32 * 3 * 4096 * 14336, 32 * 2 * 4096 * (32 + 8) * 128 + 2 * 32000 * 4096
    c('Mixtral, tổng', (8 * ffn + shared) / 1e9, '47', 'tổng **47B** parameter')
    c('Mixtral, active', (2 * ffn + shared) / 1e9, '13', 'chỉ dùng **13B**')
    c('quiz 5, tổng', 2 + 8 * 5, '42', r'$2+8\cdot5=42$B')
    c('quiz 5, hoạt động', 2 + 2 * 5, '12', r'$2+2\cdot5=12$B')

    # Tỉ lệ từ số của bài MQA (Bảng 2)
    c('MQA, decode nhanh hơn', 46 / 3.8, '12', '(khoảng 12 lần)')
