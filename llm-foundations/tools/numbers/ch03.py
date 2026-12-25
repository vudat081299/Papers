"""Chương 03: convolution tính tay, cỡ output, đếm parameter, mô hình đồ chơi của residual."""
from math import log10

IMG = [[0, 0, 0, 9, 9] for _ in range(5)]
KV = [[-1, 0, 1] for _ in range(3)]
KH = [list(r) for r in zip(*KV)]
NEG = [[-v for v in r] for r in KV]


def conv(I, K):
    k, n = len(K), len(I) - len(K) + 1
    return [[sum(I[i + u][j + v] * K[u][v] for u in range(k) for v in range(k)) for j in range(n)] for i in range(n)]


def out(H, k, p=0, s=1): return (H - k + 2 * p) / s + 1
def params(K, k, C): return K * (k * k * C + 1)
def mant(x): return x / 10 ** int(log10(x) // 1)


# Số không tính lại được: chép từ nguồn hoặc cho sẵn (verify-numbers.py đòi mọi số khác phải có phép kiểm)
GIVEN = {
    'AlexNet §1, §5': '650,000 0.0005 0.01',
    'ResNet Table 2, 3 (top-1)': '27.94 28.54 27.88 25.03 24.52 24.19',
    'ResNet Table 4, 5 (top-5)': '4.49 3.57',
    'ResNet Table 6': '6.43 6.61 0.16 7.93',
}


def checks(c):
    fm = conv(IMG, KV)
    for j, s in enumerate(('0', '27', '27')):
        assert len({r[j] for r in fm}) == 1
        c(f'feature map, cột {j + 1}', fm[0][j], s, 'cho ba hàng giống nhau (0, 27, 27)')
    c('vùng có cạnh', fm[0][1], '27', r'(1\cdot9)\cdot3 = 27')
    c('kernel ngang, ô lớn nhất', max(abs(v) for r in conv(IMG, KH) for v in r), '0', 'với kernel cạnh ngang cho toàn 0')
    for j, s in enumerate(('0', '-27', '-27')):
        c(f'kernel đảo dấu, cột {j + 1}', conv(IMG, NEG)[0][j], s, '(0, −27, −27)'.replace('−', '-'))
    c('đảo dấu + ReLU', max(max(0, v) for r in conv(IMG, NEG) for v in r), '0', 'qua ReLU thành toàn 0')
    c('cỡ feature map', len(fm), '3', '(5−3)/1+1'.replace('−', '-'))
    # fully-connected so với convolution
    n = 224 * 224 * 3
    c('số trong ảnh', n, '150,528')
    c('nối vào 4096 (triệu)', n * 4096 / 1e6, '617', r'4096\approx617$')
    c('nối vào 4096 (triệu), hình', n * 4096 / 1e6, '617', '≈ 617 triệu')
    c('weight conv1', params(96, 11, 3) - 96, '34,848')
    c('parameter conv1', params(96, 11, 3), '34,944')
    # cỡ output
    c('224, k=11, s=4', out(224, 11, s=4), '54.25')
    c('227, k=11, s=4', out(227, 11, s=4), '55', '(227, 11, 0, 4) → 55')
    c('32, k=5', out(32, 5), '28', '$(32-5)/1+1=28$')
    c('32, k=5, p=2', out(32, 5, p=2), '32', 'chỉ đúng khi có padding $p=2$')
    c('quiz 1: quên +1', out(32, 5) - 1, '27', '27 là quên')
    c('quiz 1: kernel 3', out(32, 3), '30', '30 là trừ nhầm')
    c('quiz 2', params(64, 3, 3), '1792')
    c('quiz 2: quên kênh', params(64, 3, 1), '640')
    c('quiz 2: quên bias', params(64, 3, 3) - 64, '1728')
    # mô hình đồ chơi: tích các đạo hàm
    c('0.05^20 (phần số)', mant(0.05 ** 20), '9.5', r'0.05^{20}\approx9.5\cdot10^{-27}')
    c('0.05^20 (phần số, alt)', mant(0.05 ** 20), '9.54', r'9.54\cdot10^{-27}')
    c('0.05^20 (số mũ)', log10(0.05 ** 20) // 1, '-27', '10^{-27}')
    c('1.05^20', 1.05 ** 20, '2.65', r'1.05^{20}\approx2.65$')
    c('1.05^20 (alt)', 1.05 ** 20, '2.653')
    c('1.05^5', 1.05 ** 5, '1.276')
    c('1 + 5·0.05', 1 + 5 * 0.05, '1.25', r'1+Lg=1.25')
    c('lệch (%)', 100 * (1 - 1.25 / 1.05 ** 5), '2', 'lệch 2%')
    c('0.5^20 (phần số)', mant(0.5 ** 20), '9.5', r'0.5^{20}\approx9.5\cdot10^{-7}')
    c('0.5^20 (phần số, alt)', mant(0.5 ** 20), '9.54', r'9.54\cdot10^{-7}')
    c('0.5^20 (số mũ)', log10(0.5 ** 20) // 1, '-7', '10^{-7}')
    c('1.5^20', 1.5 ** 20, '3325', r'1.5^{20}\approx3325')
    # số suy ra từ số của bài báo
    c('layer thêm vào', 56 - 20, '36', 'chỉ cần 36 layer thêm vào')
    c('ResNet-34 / VGG-19 (%)', 100 * 3.6 / 19.6, '18', '18% VGG-19')
    c('đúng trong 5 đoán đầu (%)', 100 - 15.3, '84.7')
