"""Chương 04: D tối ưu, giá trị trò chơi, độ dốc hai loss của G, và chạy lại cả hai chế độ của hình GAN một chiều.

Ideal: gradient giải tích dưới dấu tích phân (hình trong trang dùng sai phân số), nên là một phép tính độc lập.
"""
from math import exp, log, pi, sqrt
from statistics import NormalDist

DX = 0.01
XS = [-3 + i * DX for i in range(1201)]


def sig(v): return 1 / (1 + exp(-v)) if v > -700 else 0.0
def pdf(x, m, s): return exp(-0.5 * ((x - m) / s) ** 2) / (s * sqrt(2 * pi))


PD = [pdf(x, 4, 0.5) for x in XS]


def ideal(mu, s):
    """C(μ, s) và gradient: dC/dθ = ∫ ∂p_g/∂θ · log(1 − D*) dx (định lý bao, D* tối ưu)."""
    C = gm = gs = 0.0
    for x, pd in zip(XS, PD):
        pg = pdf(x, mu, s)
        if pd + pg == 0:
            continue
        ld = log(pd / (pd + pg)) if pd > 0 else 0.0
        lf = log(pg / (pd + pg)) if pg > 0 else 0.0
        C += (pd * ld + pg * lf) * DX
        u = (x - mu) / s
        gm += pg * u / s * lf * DX
        gs += pg * (u * u - 1) / s * lf * DX
    return C, gm, gs


def run_ideal(marks):
    mu, s, out = 0.0, 1.0, {}
    for t in range(max(marks) + 1):
        C, gm, gs = ideal(mu, s)
        if t in marks:
            out[t] = (mu, s, C)
        mu, s = mu - 0.5 * gm, max(0.05, s - 0.5 * gs)
    return out


def run_real(k, lr, rounds, seen=None):
    """D = σ(w0 + w1x + w2x²): mỗi vòng k bước D rồi một bước G non-saturating, 64 điểm z cố định."""
    Z = [NormalDist().inv_cdf((i + 0.5) / 64) for i in range(64)]
    real = [4 + 0.5 * z for z in Z]
    w0 = w1 = w2 = mu = 0.0
    s, n = 1.0, len(Z)
    for t in range(1, rounds + 1):
        fake = [mu + s * z for z in Z]
        for _ in range(k):
            g0 = g1 = g2 = 0.0
            for xr, xf in zip(real, fake):
                kr = 1 - sig(w0 + (w1 + w2 * xr) * xr)
                kf = sig(w0 + (w1 + w2 * xf) * xf)
                g0 += kr - kf
                g1 += kr * xr - kf * xf
                g2 += kr * xr * xr - kf * xf * xf
            w0 += 0.1 * g0 / n
            w1 += 0.01 * g1 / n
            w2 += 0.001 * g2 / n
        dm = ds = 0.0
        for z, x in zip(Z, fake):
            d = (1 - sig(w0 + (w1 + w2 * x) * x)) * (w1 + 2 * w2 * x)
            dm += d
            ds += d * z
        mu += lr * dm / n
        s += lr * ds / n
        if seen is not None:
            seen.append(s)
    return mu, s


# Số không tính lại được: chép từ nguồn hoặc cho sẵn (verify-numbers.py đòi mọi số khác phải có phép kiểm)
GIVEN = {
    'chạy riêng 30,000 vòng, content/verify/gan.md': '0.47 0.53',
    'chặn dưới của s, learning rate của G': '0.05',
}


def checks(c):
    # D tối ưu, giá trị trò chơi
    c('D*(0.3, 0.1)', 0.3 / (0.3 + 0.1), '0.75', '$0.3/(0.3+0.1)=0.75$')
    c('tỉ lệ giả', 0.1 / (0.3 + 0.1), '0.25', '0.25 là lấy $p_g$ làm tử số')
    c('p_data / p_g', 0.3 / 0.1, '3', '3 là $p_{data}/p_g$')
    c('−log 4', 2 * log(0.5), '-1.386', r'$-\log4\approx-1.386$')
    c('−log 4, 4 chữ số', -log(4), '-1.3863')
    c('−log 2', -log(2), '-0.693', r'$-\log2\approx-0.693$')
    c('hai phân phối tách rời', -log(4) + 2 * log(2), '0', '$C=0$')
    # hai loss của G
    D = sig(-4.6)
    c('D tại a = −4.6', D, '0.01', r'$D\approx0.01$')
    h = 1e-5
    c('độ dốc log(1−D)', (log(1 - sig(-4.6 + h)) - log(1 - sig(-4.6 - h))) / (2 * h), '-0.01', '(độ dốc −0.01)')
    c('độ dốc −log D', (log(sig(-4.6 - h)) - log(sig(-4.6 + h))) / (2 * h), '-0.99', '(−0.99)')
    # Ideal D
    r = run_ideal({0, 20, 40, 60, 200})
    c('Ideal t=0, C', r[0][2], '-0.023', 't=0: C=−0.023')
    c('Ideal t=20, μ', r[20][0], '1.466')
    c('Ideal t=20, s', r[20][1], '2.516')
    c('Ideal t=40, μ', r[40][0], '2.796')
    c('Ideal t=40, s', r[40][1], '1.949')
    c('Ideal t=60, μ', r[60][0], '4.000', 't=60: μ=4.000')
    c('Ideal t=60, s', r[60][1], '0.527')
    c('Ideal t=60, C', r[60][2], '-1.385', 'C=−1.385')
    c('Ideal t=200, s', r[200][1], '0.509')
    c('Ideal t=200, C', r[200][2], '-1.3861')
    c('chữ: μ sau 60 bước', r[60][0], '4.00', r'$\mu\approx4.00$')
    c('chữ: s sau 60 bước', r[60][1], '0.53', r'$s\approx0.53$')
    c('chữ: s sau 200 bước', r[200][1], '0.51', r'$s\approx0.51$')
    # Realistic, k = 1
    trace = []
    run_real(1, 0.01, 24000, trace)
    mu, s = run_real(1, 0.01, 4000)
    c('k=1, lr 0.01, vòng 4000: μ', mu, '4.03', 'μ≈4.03')
    c('k=1, lr 0.01, vòng 4000: s', s, '0.04', 's≈0.04')
    mu, s = run_real(1, 0.05, 4000)
    c('k=1, lr 0.05, vòng 4000: μ', mu, '4.04', 'μ≈4.04')
    c('k=1, lr 0.05, vòng 4000: s', s, '0.0001', 's≈0.0001')
    low = min(trace[4000:20000])
    c('k=1: s thấp nhất trước khi bung', low, '0.001', '$s$ xuống khoảng 0.001')
    c('k=1: s bung quá 1 ở vòng 20,000–24,000', float(max(trace[20000:24000]) > 1 > max(trace[4000:20000])), '1', 'bung lên trên 1 ở quãng vòng 20,000–24,000')
    # Realistic, k = 50: chạy tới vòng 4000 (vòng 20,000 trở đi mất khoảng 2 phút: chạy riêng, xem content/verify/gan.md)
    trace = []
    mu, s = run_real(50, 0.01, 4000, trace)
    c('k=50, vòng 4000: μ', mu, '3.99', 'μ≈3.99')
    c('k=50, vòng 4000: s', s, '0.62', 's≈0.62')
    c('k=50, vòng 1000–4000: s thấp nhất', min(trace[1000:]), '0.1', 'dao động 0.1–0.9')
    c('k=50, vòng 1000–4000: s cao nhất', max(trace[1000:]), '0.9', '0.9 ở vòng 1000–4000')
