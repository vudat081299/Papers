# Fact-check: InstructGPT (arXiv 2203.02155) vs chương 09

| Claim | Verdict | Evidence |
|---|---|---|
| 3 bước SFT → RM → PPO | OK | §3.1/3.5, Fig. 2 |
| ~13k SFT / 33k RM / 31k PPO prompt; PPO chỉ từ API | OK | §3.2 |
| ~40 labeler; agreement 72,6 ± 1,5% | OK | §3.3–3.4 |
| K = 4..9, C(K,2) cặp, cả cặp = 1 batch element | OK | §3.5 |
| Loss Eq.1 với 1/C(K,2) | OK | Eq. (1) |
| RM 6B, 175B không ổn định; bỏ unembedding; bias chuẩn hoá | OK | §3.5, App. C |
| SFT 16 epoch, cosine, dropout 0,2, overfit sau 1 epoch nhưng RM score tăng | OK | §3.5 |
| Eq.2 PPO-ptx (β, γ; PPO thường γ=0); bandit; value init từ RM; KL per-token | OK | §3.5 |
| 1,3B được ưa hơn 175B GPT-3 (>100× nhỏ hơn) | OK | §1 |
| 85 ± 3% vs GPT-3; 71 ± 4% vs few-shot | OK | §1, §4.1 |
| TruthfulQA ~2×; hallucination 21% vs 41% | OK (đã thêm "closed-domain") | §1 |
| Toxic ~25% ít hơn khi prompt "respectful"; không cải thiện bias | OK | §1 |
| Alignment tax: SQuAD, DROP, HellaSwag, WMT15 Fr→En | OK | §1 |
| PPO-ptx "giảm phần lớn" tax | fixed — vẫn tụt trên DROP, SQuAD v2, dịch; vượt HellaSwag | §5.2, Fig. 29 |
| FLAN/T0 73,4 vs 26,8/29,8 | fixed — đó là win rate so với baseline SFT, không phải đối đầu trực tiếp; thêm 78%/79% head-to-head | §1, §4.2 |
| Công thức π* ∝ π_SFT·exp(r/β) | fixed — nay ghi rõ là kết quả chuẩn, không từ bài; bài dùng PPO xấp xỉ | (không có trong bài) |
| Bảng toy β=1, D = 0,014 | fixed → 0,013 (tính lại bằng Python; các hàng khác khớp) | tính toán |
| Quiz 5 "so sánh nhất quán hơn" | fixed — gắn nhãn là nhận định chung (Stiennon 2020) | — |
| PPO clip, 4 mô hình, LoRA, GPT-1 | flagged — ngoài bài này; để checker bài tương ứng | — |

## Đề xuất cập nhật sources.md
- InstructGPT: thêm "FLAN/T0 73,4/26,8/29,8% = win rate vs SFT baseline (§1); head-to-head 78/79% (§4.2)".
- InstructGPT: thêm "PPO-ptx vẫn tụt DROP/SQuAD v2/translation (§5.2)".
- Đánh dấu π* ∝ π_ref·e^{r/β} là "derivation chuẩn, không thuộc bài".
