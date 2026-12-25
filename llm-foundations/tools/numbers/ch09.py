"""Chương 09: loss của reward model, nghiệm KL-regularized, LoRA, vài phép tính từ bảng của các bài báo."""
from math import comb, exp, log

SFT = (0.4, 0.3, 0.2, 0.1)
REWARD = (0, 1, 2, -1)


def sig(z):
    return 1 / (1 + exp(-z))


def policy(beta, r=REWARD):
    w = [p * exp(x / beta) for p, x in zip(SFT, r)]
    return [x / sum(w) for x in w]


def mean(pi, r=REWARD):
    return sum(p * x for p, x in zip(pi, r))


def kl(pi):
    return sum(p * log(p / q) for p, q in zip(pi, SFT) if p > 0)


# Số không tính lại được: chép từ nguồn hoặc cho sẵn (verify-numbers.py đòi mọi số khác phải có phép kiểm)
GIVEN = {
    'InstructGPT Phụ lục C': '9.65 5.03 1.04 2.45 2.55 0.95 0.992 0.01',
    'InstructGPT §5.1': '3,640',
    'PPO Table 1': '0.82 0.74 0.39',
    'GPT-1 §4.1': '6.25',
    'cỡ ma trận GPT-3': '12,288',
    'đầu thanh trượt β': '0.05',
}


def checks(c):
    # Reward model
    for w, l, s, loss, row in ((1.2, 0.4, '0.690', '0.371', '1.2 0.4 0.690 0.371'), (2.0, -1.0, '0.953', '0.049', '2.0 −1.0 0.953 0.049'),
                               (0.4, 1.2, '0.310', '1.171', '0.4 1.2 0.310 1.171')):
        c(f'σ({w} − {l})', sig(w - l), s, row)
        c(f'loss({w}, {l})', -log(sig(w - l)), loss, row)
    c('quiz 2, loss khi bằng điểm', -log(sig(0)), '0.693', r'\ln2\approx0.693')
    c('cặp, K = 4', comb(4, 2), '6', '(K = 4 → 6 cặp')
    c('cặp, K = 9', comb(9, 2), '36', 'K = 9 → 36 cặp)')
    c('quiz 1, K = 5', comb(5, 2), '10', r'$\binom52=5\cdot4/2=10$')
    c('cặp tối đa một batch', 64 * comb(9, 2), '2,304', r'2{,}304$ cặp')

    # Dây buộc β: π* ∝ π_SFT · exp(r/β)
    rows = {0.1: ('0.000', '0.000', '1.000', '0.000', '2.00', '1.61'), 0.5: ('0.030', '0.164', '0.806', '0.001', '1.77', '0.94'),
            1: ('0.147', '0.299', '0.541', '0.013', '1.37', '0.36'), 5: ('0.349', '0.320', '0.260', '0.071', '0.77', '0.02')}
    for beta, shown in rows.items():
        pi = policy(beta)
        row = ' '.join(shown).replace('1.000', '**1.000**')
        for name, value, s in zip(('A', 'B', 'C', 'D', 'E[r]', 'KL'), (*pi, mean(pi), kl(pi)), shown):
            c(f'β = {beta}, {name}', value, s, row)
    for beta, er, k in ((0.5, '1.774', '0.942'), (1, '1.368', '0.364'), (5, '0.769', '0.017')):
        c(f'hình, β = {beta}, E[r]', mean(policy(beta)), er, rf'E\[r\] = {er}, KL = {k}')
        c(f'hình, β = {beta}, KL', kl(policy(beta)), k, rf'E\[r\] = {er}, KL = {k}')
    c('hình, β = 0.1, B', policy(0.1)[1], '0.0001', '(0; 0.0001; 0.9999; 0)')
    c('hình, β = 0.1, KL', kl(policy(0.1)), '1.609')
    c('E[r] của SFT', mean(SFT), '0.60', 'SFT ban đầu 0.4 0.3 0.2 0.1 0.60 0')

    # LoRA; 350 GB, 35 MB là số của bài (§4.2)
    d, r = 12288, 8
    c('fine-tune đủ một ma trận, triệu', d * d / 1e6, '151', '151 triệu')
    c('LoRA r = 8', 2 * d * r, '196,608')
    c('ít hơn mấy lần', d * d / (2 * d * r), '768', '(ít hơn 768 lần)')
    c('checkpoint 350 GB → 35 MB', 350e9 / 35e6, '10,000', 'từ 350 GB xuống 35 MB, khoảng 10,000 lần')
    c('100 bản LoRA, GB', 350 + 100 * 0.035, '354', 'tốn khoảng 354 GB')
    c('100 bản đầy đủ, TB', 100 * 350 / 1000, '35', 'thay vì 35 TB')

    # Compute của RLHF so với pre-train: "chưa tới 2%"
    c('PPO-ptx / pre-train, %', 100 * 60 / 3640, '2', 'chưa tới 2%')
