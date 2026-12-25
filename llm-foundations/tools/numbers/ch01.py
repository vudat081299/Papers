"""Chương 01: neuron, XOR, softmax, đếm parameter, activation."""
from math import erf, exp, pi, sqrt, tanh

W, B = (0.6, 0.4, -0.9), -0.2


def sig(z): return 1 / (1 + exp(-z))
def relu(z): return max(0.0, z)
def softmax(v): m = max(v); e = [exp(x - m) for x in v]; return [x / sum(e) for x in e]
def neuron(x, w=W, b=B): return sum(p * q for p, q in zip(w, x)) + b
def slope(f, x, h=1e-5): return (f(x + h) - f(x - h)) / (2 * h)
def gelu(z): return z * 0.5 * (1 + erf(z / sqrt(2)))
def params(sizes): return sum(n * m + m for n, m in zip(sizes, sizes[1:]))


XOR = [((0, 0), 0), ((1, 0), 1), ((0, 1), 1), ((1, 1), 0)]


def score(f): return sum((f(*x) > 0.5) == (y == 1) for x, y in XOR)


# Số không tính lại được: chép từ nguồn hoặc cho sẵn (verify-numbers.py đòi mọi số khác phải có phép kiểm)
GIVEN = {
    'GPT-1 §4.1': '0.02',
}


def checks(c):
    # neuron "đi chơi"
    c('z (1,1,1)', neuron((1, 1, 1)), '-0.1', '+ (-0.2) = -0.1')
    c('σ(−0.1)', sig(neuron((1, 1, 1))), '0.475', r'\approx 0.475')
    c('số mũ của σ', -neuron((1, 1, 1)), '0.1', 'e^{0.1}')
    for x, z, s in [((1, 1, 0), '0.8', '0.690'), ((1, 0, 0), '0.4', '0.599'), ((0, 1, 1), '-0.7', '0.332')]:
        c(f'z {x}', neuron(x), z, z)
        c(f'σ {x}', sig(neuron(x)), s)
    c('hình: tắt x₃', neuron((1, 1, 0)), '0.80', '{z=0.80}')
    c('b = −0.7, chỉ nắng', neuron((1, 0, 0), b=-0.7), '-0.10', '($z=-0.10$)')
    c('b = −0.7, nắng và bạn', neuron((1, 1, 0), b=-0.7), '0.30', '$z=0.30$')
    c('σ(0.3)', sig(neuron((1, 1, 0), b=-0.7)), '0.574')
    best = max(sig(neuron((i, j, k), b=-1.5)) for i in (0, 1) for j in (0, 1) for k in (0, 1))
    c('b = −1.5: số tổ hợp vượt 0.5', float(best > 0.5), '0', 'Xuống −1.5 thì không tổ hợp nào vượt 0.5')
    # XOR
    net = lambda a, b: relu(a + b) - 2 * relu(a + b - 1)
    flat = lambda a, b: (a + b) - 2 * (a + b - 1)
    for (a, b), y in XOR:
        c(f'mạng XOR ({a},{b})', net(a, b), str(y))
    c('h₁ ở (1,1)', relu(2), '2', '$h_1=2$')
    c('h₂ ở (1,1)', relu(1), '1', '$h_2=1$')
    c('mạng ReLU đúng mấy điểm', score(net), '4', 'cho 0, 1, 1, 0 — đúng cả 4')
    c('bỏ ReLU đúng mấy điểm', score(flat), '3', 'cho 2, 1, 1, 0 — sai ở (0,0), còn 3/4')
    c('bỏ ReLU, y(0,0)', flat(0, 0), '2', 'cho 2, 1, 1, 0')
    grid = [i / 10 for i in range(-20, 21)]
    top = max(score(lambda a, b: w * a + v * b + d > 0) for w in grid[::2] for v in grid[::2] for d in grid)
    c('một neuron: nhiều nhất', top, '3', 'tối đa 3/4 điểm đúng')
    c('OR (mặc định) đúng mấy điểm', score(lambda a, b: a + b - 0.5 > 0), '3', 'là phép OR, sai ở (1,1)')
    c('quiz 4: h₁ − h₂ ở (1,1)', relu(2) - relu(1), '1', '$y=2-1=1$')
    # softmax, parameter
    for v, s in zip(softmax((2, 1, 0.1)), ('0.659', '0.242', '0.099')):
        c('softmax(2, 1, 0.1)', v, s)
    assert all(abs(p - 1 / 3) < 1e-12 for p in softmax((1, 1, 1)))                  # quiz 5
    c('MLP 784→128→10', params((784, 128, 10)), '101,770')
    # activation
    zs = [i / 1000 for i in range(-6000, 6001)]
    c('GELU nhỏ nhất', min(map(gelu, zs)), '-0.17', '-0.17')
    c('σ′ lớn nhất', max(slope(sig, z) for z in zs[::10]), '0.25', 'tối đa 0.25')
    assert all(abs(slope(tanh, z) - (1 - tanh(z) ** 2)) < 1e-8 for z in (-2, 0.3, 1.7))
    assert all(abs(slope(gelu, z) - (gelu(z) / z + z * exp(-z * z / 2) / sqrt(2 * pi))) < 1e-8 for z in (-2, 0.3, 1.7))
    # quiz
    z1 = neuron((3, 1), (1, -2), 0.5)
    c('quiz 1: z', z1, '1.5', r'1\cdot3+(-2)\cdot1+0.5=1.5')
    c('quiz 1: quên bias', z1 - 0.5, '1', '$z=1$ là quên bias')
    c('quiz 1: bỏ dấu trừ', neuron((3, 1), (1, 2), 0.5), '5.5', '$5.5$ là bỏ dấu trừ')
    z2 = neuron((1, 1, 1), b=0.5)
    c('quiz 2: z', z2, '0.6', '0.6+0.4-0.9+0.5=0.6')
    c('quiz 2: σ', sig(z2), '0.646')
    c('quiz 2: 1 − σ', 1 - sig(z2), '0.354')
