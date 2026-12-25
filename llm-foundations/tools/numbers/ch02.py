"""Chương 02: MSE, gradient descent, khớp đường thẳng, backprop một và hai layer."""
from math import exp

X, Y = (1, 2, 3, 4), (2.1, 3.9, 6.2, 7.8)


def sig(z): return 1 / (1 + exp(-z))
def mean(v): v = list(v); return sum(v) / len(v)
def mse(w, b): return mean((w * x + b - y) ** 2 for x, y in zip(X, Y))
def diff(f, x, h=1e-5): return (f(x + h) - f(x - h)) / (2 * h)


def descend(eta, n, w=0.0):
    out = [w]
    for _ in range(n):
        out.append(out[-1] - eta * 2 * (out[-1] - 3))
    return out


def fit(eta, n):
    w = b = 0.0
    for _ in range(n):
        gw = mean(2 * (w * x + b - y) * x for x, y in zip(X, Y))
        gb = mean(2 * (w * x + b - y) for x, y in zip(X, Y))
        w, b = w - eta * gw, b - eta * gb
    return w, b


def neuron(x, w, b, y):
    """Xuôi rồi ngược qua z = wx + b, a = σ(z), L = ½(a − y)²."""
    z = w * x + b
    a = sig(z)
    da, local = a - y, a * (1 - a)
    d = da * local
    assert abs(diff(lambda v: 0.5 * (sig(v * x + b) - y) ** 2, w) - d * x) < 1e-9
    assert abs(diff(lambda v: 0.5 * (sig(w * v + b) - y) ** 2, x) - d * w) < 1e-9
    return dict(z=z, a=a, L=0.5 * (a - y) ** 2, da=da, local=local, dz=d, dw=d * x, dx=d * w)


# Số không tính lại được: chép từ nguồn hoặc cho sẵn (verify-numbers.py đòi mọi số khác phải có phép kiểm)
GIVEN = {
    'RHW86 Fig. 1': '1,425',
    'learning rate của hình và bảng': '0.05',
    'AlexNet §5': '0.0005 0.01',
    'Transformer §5.3; Adam mặc định': '0.98 0.999',
}


def checks(c):
    # bảng MSE với w = b = 0
    for y, e, s in zip(Y, ('-2.1', '-3.9', '-6.2', '-7.8'), ('4.41', '15.21', '38.44', '60.84')):
        c(f'sai số y={y}', 0 - y, e)
        c(f'bình phương y={y}', y * y, s)
    c('loss ban đầu', mse(0, 0), '29.73', '≈ 29.73')
    c('loss ban đầu, 3 chữ số', mse(0, 0), '29.725')
    # độ dốc của (w − 3)²
    L = lambda w: (w - 3) ** 2
    c('L(0)', L(0), '9', '$L(0)=9$')
    c('L(0.001)', L(0.001), '8.994')
    c('L giảm', L(0) - L(0.001), '0.006', '$0.006$')
    c('độ dốc tại 0', (L(0.001) - L(0)) / 0.001, '-6', '0.001=-6$')
    c('độ dốc tại 5', diff(L, 5), '4', 'Độ dốc $=+4$')
    # bảng learning rate
    for eta, k, steps in [(0.05, '0.9', ('0.3', '0.57')), (0.4, '0.2', ('2.4', '2.88', '2.976')),
                          (0.9, '-0.8', ('5.4', '1.08', '4.54')), (1.1, '-1.2', ('6.6', '-1.32', '8.18'))]:
        w = descend(eta, 8)
        c(f'hệ số η={eta}', 1 - 2 * eta, k)
        for i, s in enumerate(steps, 1):
            c(f'η={eta}, bước {i}', w[i], s, ' → '.join(steps))
    for eta, s in ((0.05, '1.71'), (0.4, '3.000'), (0.9, '2.50'), (1.1, '-9.90')):
        c(f'η={eta}, 8 bước', descend(eta, 8)[8], s, '… → ' + s)
    c('η=1 nhảy tới', descend(1, 1)[1], '6', 'nhảy mãi giữa 0 và 6')
    c('η=1 rồi về', descend(1, 2)[2], '0', 'nhảy mãi giữa 0 và 6')
    for i, s in enumerate(('1.2', '1.92', '2.352'), 1):
        c(f'hình: η=0.2, bước {i}', descend(0.2, 3)[i], s, '1.2; 1.92; 2.352')
    c('η=0.5, 1 bước', descend(0.5, 1)[1], '3', 'tới đúng 3 sau 1 bước')
    # khớp đường thẳng, η = 0.05
    for n, two, three in ((1, '0.86', '0.862'), (2, '0.075', '0.075'), (10, '0.046', '0.046'), (200, '0.021', '0.021')):
        c(f'loss sau {n} bước', mse(*fit(0.05, n)), two)
        c(f'loss sau {n} bước (hình)', mse(*fit(0.05, n)), three)
    c('w sau 200 bước', fit(0.05, 200)[0], '1.93')
    c('b sau 200 bước', fit(0.05, 200)[1], '0.17')
    mx, my = mean(X), mean(Y)
    w = sum((x - mx) * (y - my) for x, y in zip(X, Y)) / sum((x - mx) ** 2 for x in X)
    c('w tốt nhất', w, '1.94')
    c('b tốt nhất', my - w * mx, '0.15')
    assert mse(*fit(0.1, 300)) < mse(w, my - w * mx) + 1e-3                         # "η = 0.1 vẫn hội tụ"
    # backprop một neuron
    n = neuron(1, 0.8, -0.2, 1)
    c('wx', 0.8 * 1, '0.8', '$wx=0.8$')
    for name, k, s in (('z', 'z', '0.6'), ('a', 'a', '0.6457'), ('L', 'L', '0.0628'), ('∂L/∂a', 'da', '-0.3543'), ('a(1−a)', 'local', '0.2288'),
                       ('∂L/∂z', 'dz', '-0.0811'), ('∂L/∂w', 'dw', '-0.0811'), ('∂L/∂x', 'dx', '-0.0649')):
        c(name, n[k], s)
    w2, b2 = 0.8 - n['dw'], -0.2 - n['dz']
    u = neuron(1, w2, b2, 1)
    c('w mới', w2, '0.881', '$w=0.881$')
    c('w mới (hình)', w2, '0.8811')
    c('b mới', b2, '-0.119', '$b=-0.119$')
    c('b mới (hình)', b2, '-0.1189')
    c('a mới', u['a'], '0.682')
    c('loss mới', u['L'], '0.0506')
    # hai layer ReLU: x=2, w1=0.5, w2=−1, y=1
    f = lambda w1, w2: (w2 * max(0, w1 * 2) - 1) ** 2
    h = max(0, 0.5 * 2)
    c('h', h, '1', r'\mathrm{ReLU}(w_1x)=1')
    c('ŷ', -h, '-1', r'\hat y=w_2h=-1')
    c('L', f(0.5, -1), '4', '$L=4$')
    c('∂L/∂ŷ', 2 * (-h - 1), '-4', r'2(\hat y-y)=-4')
    c('∂L/∂w₂', diff(lambda v: f(0.5, v), -1), '-4', r'-4\cdot h=-4')
    c('∂L/∂h', diff(lambda v: (-v - 1) ** 2, h), '4', r'-4\cdot w_2=4')
    c('∂L/∂w₁', diff(lambda v: f(v, -1), 0.5), '8', r'\cdot x=8')
    # quiz
    c('quiz 1', 5 - 0.25 * diff(L, 5), '4', r'$5-0.25\cdot2\cdot(5-3)=4$')
    c('quiz 1: cùng dấu', 5 + 0.25 * diff(L, 5), '6', 'Ra 6 là')
    c('quiz 1: quên hệ số 2', 5 - 0.25 * (5 - 3), '4.5', '4.5 là quên hệ số 2')
    q = neuron(2, 0.8, -0.2, 1)
    for name, k, s in (('z', 'z', '1.4'), ('a', 'a', '0.802'), ('∂L/∂a', 'da', '-0.198'), ('a(1−a)', 'local', '0.159'), ('δ', 'dz', '-0.0314'), ('∂L/∂w', 'dw', '-0.0628')):
        c('quiz 3: ' + name, q[k], s)
    c('quiz 3: gấp đôi', 2 * abs(n['dw']), '0.162', 'Gấp đôi: 0.162')
