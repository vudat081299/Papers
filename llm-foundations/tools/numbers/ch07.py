"""Chương 07: softmax và temperature, cross-entropy, perplexity, ước lượng GPT-1 và GPT-3."""
import math
import re


def row(c, name, values, find):
    """So lần lượt mọi số trong đoạn chữ `find` với `values`."""
    shown = re.findall(r'[-−]?\d+(?:,\d{3})*(?:\.\d+)?', find.replace('{,}', ','))
    assert len(shown) == len(values), (name, shown, values)
    for i, (v, s) in enumerate(zip(values, shown), 1):
        c(f'{name} [{i}]', v, s, find)


def softmax(z, T=1):
    e = [math.exp((x - max(z)) / T) for x in z]
    return [x / sum(e) for x in e]


# Số không tính lại được: chép từ nguồn hoặc cho sẵn (verify-numbers.py đòi mọi số khác phải có phép kiểm)
GIVEN = {
    'GPT-1 §4.1': '7,000 40,000 0.02 6.25',
    'vocabulary trong mã nguồn GPT-1': '40,478',
    'vocabulary GPT-2, GPT-3 (tính ở chương 05)': '50,257',
    'GPT-3 Table 2.1 (learning rate)': '0.0006 0.0003 0.00025 0.0002 0.00016 0.00012 0.0001 0.00006',
    'GPT-3 Table 2.2, Phụ lục B': '0.43 0.95',
}


def checks(c):
    z = (4, 2, 1, 0.5)
    p, cold, hot = softmax(z), softmax(z, 0.5), softmax(z, 2)
    for tok, logit, prob, text in zip(('**đô**', 'phố', 'nhà', 'sông'), z, p, ('0.823', '0.111', '0.041', '0.025')):
        row(c, 'T = 1, ' + tok, [logit, prob], f'{tok} {logit:.1f} {text}')
    row(c, 'bảng T = 0.5', cold, '0.979 0.018 0.002 0.001')
    row(c, 'bảng T = 1', p, '0.823 0.111 0.041 0.025')
    row(c, 'bảng T = 2', hot, '0.567 0.208 0.126 0.098')
    row(c, 'alt T = 1', p, '(0.823, 0.111, 0.041, 0.025)')
    row(c, 'alt T = 0.5', cold, '(0.979, 0.018, 0.002, 0.001)')
    row(c, 'alt T = 2', hot, '(0.567, 0.208, 0.126, 0.098)')
    row(c, 'quiz 4', [p[0], cold[0]], 'Tăng (0.823 → 0.979)')
    c('mức chia đều', 1 / len(z), '0.25', 'vạch đứt ngang ở 0.25')

    loss = -math.log(p[0])
    c('loss', loss, '0.195', '-\\log 0.823 = 0.195')
    c('loss khi p = 1%', -math.log(0.01), '4.6', '-\\log0.01=4.6')
    c('perplexity', math.exp(loss), '1.22', 'Loss 0.195 ↔ [[Perplexity]] 1.22')
    c('đoán đều trên 50,257 token', math.log(50257), '10.82', '\\ln50,257=10.82')
    c('1 nat ra bit', 1 / math.log(2), '1.44', '1 nat ≈ 1.44 bit')
    c('quiz 2', -math.log(0.5), '0.693', '\\ln2\\approx0.693')
    c('quiz 2: log cơ số 10', -math.log10(0.5), '0.301', '0.301 là dùng log cơ số 10')
    c('quiz 2: log cơ số 2', -math.log2(0.5), '1', '1 là log cơ số 2')

    sent = 'Hà Nội là thủ đô'.split()
    c('bài tập trong "Hà Nội là thủ đô"', len(sent) - 1, '4', 'cho ra 4 bài tập dự đoán')
    n = len('con mèo ngủ ngon'.split())
    c('quiz 1', n - 1, '3', '3 bài: con→mèo')
    c('quiz 1: số cặp', math.comb(n, 2), '6', '6 là số cặp token')

    # GPT-1: Table 5 (điểm trung bình in trong bài), ước lượng parameter
    full, no_pre, lstm = 74.7, 59.9, 69.1
    c('bỏ pre-training', full - no_pre, '14.8', 'giảm 14.8 điểm (74.7 → 59.9')
    c('… tương đối, %', (full - no_pre) / full * 100, '19.8', 'giảm tương đối khoảng 19.8%')
    c('thay bằng LSTM', full - lstm, '5.6', 'giảm trung bình 5.6 điểm')
    params = lambda layers, d, vocab, ctx: 12 * layers * d * d + (vocab + ctx) * d
    c('GPT-1, M', params(12, 768, 40478, 512) / 1e6, '116', '\\approx116$M')

    # GPT-3: Table 2.1, 2.2, D.1, H.1
    c('6ND, 10^23', 6 * 175e9 * 300e9 / 1e23, '3.15', '=3.15\\cdot10^{23}')
    c('PF-day, làm tròn chục', round(6 * params(96, 12288, 50257, 2048) * 300e9 / 8.64e19, -1), '3640', '≈ 3640 PF-day')
    c('compute từ số parameter đầy đủ, 10^23', 6 * params(96, 12288, 50257, 2048) * 300e9 / 1e23, '3.14', '3.14\\cdot10^{23}')
    c('13B: 40 head × 128', 40 * 128, '5120', '40\\times128=5120')
    c('13B với d = 5120, chục M', round(params(40, 40 * 128, 50257, 2048) / 1e6, -1), '12,850', 'Table D.1 ghi 12,850M parameter')
    c('XL: 24 head × 128', 24 * 128, '3072', '24\\times128=3072')
    for name, heads, d_head, d in (('Small', 12, 64, 768), ('Medium', 16, 64, 1024), ('Large', 16, 96, 1536), ('2.7B', 32, 80, 2560), ('6.7B', 32, 128, 4096)):
        c(f'GPT-3 {name}: head × d_head', heads * d_head, str(d), f'{d} {heads} {d_head}')
    c('GPT-3 175B: head × d_head', 96 * 128, '12,288', '12,288 96 128')
    mix = [60, 22, 8, 8, 3]
    c('tổng tỉ lệ trộn', sum(mix), '101', 'cột tỉ lệ cộng lại 101%')
    c('epoch WebText2 nhân ra', mix[1] / 100 * 300 / 19, '3.5', '0.22\\cdot300/19\\approx3.5')
    c('epoch Common Crawl', mix[0] / 100 * 300 / 410, '0.44')
    c('TriviaQA 13B: few − zero', 57.5 - 41.8, '15.7', 'hơn zero-shot 15.7 điểm với bản 13B')
    c('TriviaQA 175B: few − zero', 71.2 - 64.3, '6.9', 'chỉ 6.9 điểm với bản 175B')
