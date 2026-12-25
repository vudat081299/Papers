# Fact-check: GAN (Goodfellow et al. 2014, arXiv 1406.2661v1) vs `04-gan.md`

| # | Claim | Verdict | Evidence |
|---|---|---|---|
| 1 | Minimax V(D,G) formula | OK | Eq.(1) |
| 2 | D* = p_data/(p_data+p_g); proof via a·log y + b·log(1−y) | OK | Prop.1, Eq.(2),(3) |
| 3 | C(G)=max_D V = −log4 + KL(·‖mix)+KL(·‖mix) = −log4 + 2·JSD; min iff p_g=p_data | OK | Thm 1, Eq.(4)–(6) |
| 4 | Disjoint supports → JSD=log2 → C=0 | OK (own derivation, correct: −log4+2log2=0) | Eq.(6) |
| 5 | Algorithm 1: k D-steps ascend, 1 G-step, k=1, momentum | OK | Alg.1 |
| 6 | Step list: G "làm D(G(z)) tăng" | fixed | Alg.1 literally *descends* log(1−D(G(z))); non-saturating is only the §3 remark. Clarified, added "fresh noise minibatch" |
| 7 | "Bài báo đề xuất" maximize log D(G(z)); same equilibrium | fixed (softened) | §3: "we can train G to maximize…same fixed point of the dynamics…stronger gradients early"; paper does not state it was used in experiments |
| 8 | Early saturation of log(1−D) because D rejects poor samples | OK | §3 |
| 9 | Equilibrium D=1/2; G has no direct data access, only gradients via D | OK | Abstract, Fig.1(d), §6 |
| 10 | Theory is non-parametric/infinite capacity, D optimal each step; no guarantee for MLPs | OK | §4, end of §4.2 |
| 11 | Datasets MNIST, TFD, CIFAR-10 | OK | §5 |
| 12 | Table 1 numbers (DBN 138±2/1909±66; Stacked CAE 121±1.6/2110±50; Deep GSN 214±1.1/1890±29; Adv. nets 225±2/2057±26) | OK | Table 1 (note: on TFD Stacked CAE 2110 > GAN 2057; "cạnh tranh" is fair, paper claims only "competitive") |
| 13 | Parzen "bị phê bình" | fixed | It is the paper itself that says high variance / poor in high dim (§5). Re-attributed |
| 14 | Helvetica scenario = G collapses many z to same x | OK, refined | §6: caused by training G too much without updating D. Added; also noted "mode collapse" is later terminology |
| 15 | Viz "Thực tế" collapse "minh hoạ Helvetica scenario" | fixed (softened) | Toy collapses because of quadratic D, 1:1 updates — different cause than §6. Reworded as analogy |
| 16 | Viz ideal mode numbers (t=0 C=−0.023; t=20 μ=1.466,s=2.516; t=40 2.796/1.949; t=60 4.000/0.527 C=−1.385; t=200 s=0.509 C=−1.3861) and real mode (lrG .01→μ4.03,s.04; .05→s≈1e-4) | OK (re-ran Python) | Reproduced exactly; C→−log4=−1.3863 consistent with Thm 1. Ideal-mode caveat: gradient in (μ,s) parameter space, not p_g space (Prop.2) — already labelled "lý tưởng" |
| 17 | Authors, title, link, "NIPS 2014" | OK | Author list matches; NIPS venue not in the v1 PDF (external fact, true) |
| 18 | Problem/idea: no Markov chains/inference, backprop only | OK | Abstract, §1, §6 (dropout also used) |
| 19 | Counterfeiter/police analogy | OK | §1 |
| 20 | "Dù trên dữ liệu nhỏ GAN có thể ghi nhớ" | flagged | Not in paper (Fig.2 shows nearest training neighbours to argue no memorization). Fine as general remark, not paper-derived |
| 21 | DCGAN 2015, WGAN 2017, SN 2018, StyleGAN 2019, FID/IS, diffusion, "GAN khó train" | flagged (OK, later history) | Not from this paper; marked "về sau"/"cộng đồng" |
| 22 | Table G/D loss (practical) | OK | Alg.1 + §3 |

Totals: OK 15, fixed 5 (#6,7,13,14/15 merged as 2 edits to viz + deep-dive), flagged 2.

## Proposed sources.md updates (Ch.4 table)
- Algorithm 1 row: add "G-step trong Algorithm 1 là *giảm* log(1−D(G(z))); dạng maximize log D(G(z)) là biến thể ở §3".
- Helvetica row: add "§6: xảy ra khi train G quá nhiều mà không cập nhật D".
- Add row: "Parzen window ước lượng có phương sai cao, kém ở nhiều chiều (tác giả tự nêu) | §5 | PDF".
- Add row: "Datasets MNIST, TFD, CIFAR-10; D dùng maxout + dropout; G dùng ReLU/sigmoid | §5 | PDF".
- Add row: "Prop.2: hội tụ nếu D tối ưu mỗi bước, p_g cập nhật đủ nhỏ (non-parametric) | §4.2 | PDF".
- Source line 14: note "arXiv v1, 10 Jun 2014; NIPS 2014 là venue (ngoài PDF)".
- data/home.json timeline row 2014: OK, no change.

## Tính lại hình GAN một chiều
`tools/numbers/ch04.py` chạy lại Ideal (gradient giải tích, khác cách tính của trang) và Realistic tới vòng 24,000 (k=1), 4,000 (k=50). Chạy riêng `run_real(50, 0.01, 30000)`, khoảng 2 phút: s trong 0.29–0.79 ở vòng 4,000–8,000; 0.475–0.525 ở vòng 20,000–30,000. Khớp chữ trên trang.
