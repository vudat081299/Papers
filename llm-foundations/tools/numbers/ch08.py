"""Chương 08: luật luỹ thừa của Kaplan, mô hình loss của Chinchilla (Eq. 10), 6ND, quy tắc 20 token mỗi parameter."""
from math import log10, sqrt

NC, AN = 8.8e13, 0.076                                        # Kaplan Eq. 1.1
E, A, B, AL, BE = 1.69, 406.4, 410.7, 0.34, 0.28              # Chinchilla Eq. 10, hệ số in trong bài
RAW = (406.40, 410.72, 0.33917, 0.28491)                      # A, B, α, β chưa làm tròn (nguồn TeX của bài, arXiv v1)
GOPHER = 5.76e23                                              # ngân sách Gopher theo bài Chinchilla
MODELS = {'GPT-3': (175e9, 300e9), 'Gopher': (280e9, 300e9), 'Chinchilla': (70e9, 1.4e12)}


def kaplan(n):
    return (NC / n) ** AN


def loss(n, d):
    return E + A / n ** AL + B / d ** BE


def iso(n, c):
    return loss(n, c / (6 * n))


def scan(f, lo=1e7, hi=1e13):
    """Cực tiểu theo log N bằng chia ba khoảng: không dùng công thức dạng đóng, để kiểm chính công thức ấy."""
    lo, hi = log10(lo), log10(hi)
    for _ in range(200):
        a, b = lo + (hi - lo) / 3, hi - (hi - lo) / 3
        lo, hi = (lo, b) if f(10 ** a) < f(10 ** b) else (a, hi)
    return 10 ** lo


def closed(c, a=A, b=B, al=AL, be=BE):
    g = (al * a / (be * b)) ** (1 / (al + be))
    return g * (c / 6) ** (be / (al + be))


# Số không tính lại được: chép từ nguồn hoặc cho sẵn (verify-numbers.py đòi mọi số khác phải có phép kiểm)
GIVEN = {
    'Kaplan Eq. 1.1–1.8, §4.2': '0.73 0.27 0.24 0.03 0.74 0.095',
    'Chinchilla Table 2': '0.50 0.488 0.502 0.501 0.512 0.49 0.462 0.534 0.51 0.483 0.529 0.454 0.455 0.542 0.543',
    'Chinchilla Table 3 (FLOPs)': '1.92 1.21 1.23 3.85 9.90 3.43 1.27 1.30 22,515.9',
    'Chinchilla Eq. 10': '1.69 0.34 0.28',
    'số token của Chinchilla, tỉ': '1,400',
    'GPT-3 Table D.1; Gopher': '3.14 6.31',
    'Pearce & Song 2024': '0.74 0.78 0.51',
}


def checks(c):
    # Luật luỹ thừa
    for n, shown, row in ((1e6, '4.02', '($10^6$) 4.02'), (1e8, '2.83', '($10^8$) 2.83'), (1e9, '2.38', '($10^9$) 2.38'),
                          (1e10, '1.99', '($10^{10}$) 1.99'), (1e11, '1.67', '($10^{11}$) 1.67')):
        c(f'Kaplan L({n:.0e})', kaplan(n), shown, row)
    c('Kaplan L(1e7)', kaplan(1e7), '3.37', '$L(10^7)=3.37$')
    c('N ×10', 10 ** -AN, '0.84', r'$10^{-0.076}\approx0.84$')
    c('N ×10, ba chữ số', 10 ** -AN, '0.839', 'mỗi cột bằng 0.839 lần cột trước')
    c('N ×10, phần trăm giảm', 100 * (1 - 10 ** -AN), '16', '(giảm ~16%)')
    c('N ×2', 2 ** -AN, '0.95', r'$2^{-0.076}\approx0.95$')
    c('N ×2, phần trăm giảm', 100 * (1 - 2 ** -AN), '5', 'giảm khoảng 5%')
    c('PF-day', 1e15 * 86400 / 1e19, '8.64', r'$=8.64\cdot10^{19}$ FLOPs')
    c('N ×8 → D', 8 ** 0.74, '5', 'tăng mô hình 8× chỉ cần ~5× dữ liệu')
    c('Kaplan ×10 → N', 10 ** 0.73, '5.4', 'thì là ×5.4 và ×1.9')
    c('Kaplan ×10 → D', 10 ** 0.27, '1.9', '×1.9')
    c('Chinchilla ×10', 10 ** 0.5, '3.2', 'thì $N$ ×3.2 và $D$ ×3.2')

    # 6ND
    six = {k: 6 * n * d for k, (n, d) in MODELS.items()}
    c('6ND GPT-3', six['GPT-3'] / 1e23, '3.15', r'\approx3.15\cdot10^{23}')
    c('6ND Gopher', six['Gopher'] / 1e23, '5.04', r'$5.04\cdot10^{23}$')
    c('6ND Chinchilla', six['Chinchilla'] / 1e23, '5.88', r'$5.88\cdot10^{23}$')
    c('6ND Chinchilla, một chữ số', six['Chinchilla'] / 1e23, '5.9', r'\approx5.9\cdot10^{23}$')
    for k, shown, find in (('GPT-3', '1.7', 'GPT-3: ~1.7 token/parameter'), ('Gopher', '1.1', 'Tokens / parameter 1.1 **20**'), ('Chinchilla', '20', '(= 20 token/param)')):
        c('token/parameter ' + k, MODELS[k][1] / MODELS[k][0], shown, find)
    for name, n, d, shown in (('LaMDA', 137e9, 168e9, '1.2'), ('Jurassic', 178e9, 300e9, '1.7'), ('MT-NLG 530B', 530e9, 270e9, '0.5')):
        c('Table 1 ' + name, d / n, shown, f'{name} {n / 1e9:.0f}e9 {n / 1e9:.0f}B {d / 1e9:.0f}e9 {d / 1e9:.0f}B {shown} {shown}')
    t3 = ((400e6, 8.0e9), (1e9, 20.2e9), (10e9, 205.1e9), (67e9, 1.5e12), (175e9, 3.7e12), (280e9, 5.9e12), (520e9, 11e12), (1e12, 21.2e12), (10e12, 216.2e12))
    c('Table 3 token/parameter nhỏ nhất', min(d / n for n, d in t3), '20', 'Tokens / parameter ≈ 20–22')
    c('Table 3 token/parameter lớn nhất', max(d / n for n, d in t3), '22', '22 trên mọi dòng')

    for unit, shown, frac in ((29968, '0.00003337', '1/29,968'), (4761, '0.00021004', '1/4,761'), (46, '0.02174', '1/46')):
        c('Table 3, bội số Gopher ' + frac, 1 / unit, shown, f'{shown} {frac}')

    # Quy tắc 20
    n20 = sqrt(1e21 / 120)
    c('20 token, 1e21, N', n20 / 1e9, '2.9', r'\approx2.9$B parameter')
    c('20 token, 1e21, D', 20 * n20 / 1e9, '58', r'20N\approx58$B')
    c('20 token, 1e21, loss', iso(n20, 1e21), '2.335', r'\hat L\approx2.335')
    n20 = sqrt(GOPHER / 120)
    c('20 token, Gopher, N', n20 / 1e9, '69', r'$N\approx69$B')
    c('20 token, Gopher, N một số lẻ', n20 / 1e9, '69.3', r'$N\approx69.3$B')
    c('20 token, Gopher, D', 20 * n20 / 1e12, '1.39', r'$D\approx1.39$T')
    c('20 token, Gopher, loss', iso(n20, GOPHER), '1.937', r'\hat L\approx1.937')
    c('quiz 2, N', sqrt(1.2e22 / 120) / 1e9, '10', '10^{10}=10$B')
    c('quiz 2, D', 20 * sqrt(1.2e22 / 120) / 1e9, '200', 'D=20N=200$B')
    c('quiz 2, 100B / 20B', 6 * 100e9 * 20e9 / 1e22, '1.2', r'$6ND\approx1.2\cdot10^{22}$')
    c('quiz 2, 2B / 1T', 6 * 2e9 * 1e12 / 1e22, '1.2', r'$6ND\approx1.2\cdot10^{22}$')
    c('quiz 2, 1T / 2B', 1e12 / 2e9, '500', '2B / 1T là 500 token/param')

    # Eq. 10 trên đường cùng ngân sách
    best = scan(lambda n: iso(n, GOPHER))
    c('đáy Gopher, N', best / 1e9, '32.2', r'$N_{opt}\approx32.2$B')
    c('đáy Gopher, dạng đóng', closed(GOPHER) / 1e9, '32.2', r'$N_{opt}\approx32.2$B')
    c('đáy Gopher, D', GOPHER / 6 / best / 1e12, '2.98', r'$D\approx2.98$T')
    c('đáy Gopher, loss', iso(best, GOPHER), '1.931', r'$\hat L\approx1.931$')
    c('đáy Gopher, D/N', GOPHER / 6 / best ** 2, '93', r'≈93 ở $5.76\cdot10^{23}$')
    c('đáy 1e19, D/N', 1e19 / 6 / scan(lambda n: iso(n, 1e19)) ** 2, '32', r'(≈32 ở $10^{19}$')
    b21 = scan(lambda n: iso(n, 1e21))
    c('đáy 1e21, N', b21 / 1e9, '1.8', r'$N_{opt}\approx1.8$B')
    c('đáy 1e21, D/N', 1e21 / 6 / b21 ** 2, '50', r'($D/N\approx50$)')
    for n, shown in ((10, '1.947'), (40, '1.931'), (70, '1.938'), (175, '1.963'), (280, '1.984'), (530, '2.021')):
        c(f'đường Gopher, {n}B', iso(n * 1e9, GOPHER), shown, f'{n}B → {shown}')
    c('đáy phẳng 30–70B', max(iso(n * 1e9, GOPHER) for n in range(30, 71)) - iso(best, GOPHER), '0.007', 'loss chỉ khác ~0.007')
    for k, shown in (('GPT-3', '2.002'), ('Gopher', '1.993'), ('Chinchilla', '1.937')):
        c('loss ' + k, loss(*MODELS[k]), shown, rf'$\hat L={shown}$')
    c('a', BE / (AL + BE), '0.452', '$a=0.452$')
    c('a, hai chữ số chưa làm tròn', RAW[3] / (RAW[2] + RAW[3]), '0.46', r'(\alpha+\beta)\approx0.46$')
    c('b', RAW[2] / (RAW[2] + RAW[3]), '0.54', r'$b\approx0.54$')
    c('G', (AL * A / (BE * B)) ** (1 / (AL + BE)), '1.345', r'$G\approx1.345$')
    raw = closed(GOPHER, *RAW)
    c('đáy với hệ số chưa làm tròn', raw / 1e9, '40', 'thay vào thì ra ~40B')
    c('D/N với hệ số chưa làm tròn', GOPHER / 6 / raw ** 2, '59', 'hệ số chưa làm tròn cho ≈59')
