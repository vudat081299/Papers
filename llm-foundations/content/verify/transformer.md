# Verify — Transformer (Vaswani et al. 2017, arXiv 1706.03762v7) ↔ chapters/06-transformer.md

Verdict: OK / fixed / flagged. Số liệu tính lại bằng python (numpy).

| # | Khẳng định | Verdict | Bằng chứng |
|---|---|---|---|
| 1 | Attention = softmax(QKᵀ/√d_k)V | OK | Eq.(1) §3.2.1 |
| 2 | Lý do √d_k, var(q·k)=d_k | fixed | Footnote 4 đúng; nhưng "gradient rất nhỏ" là phỏng đoán ("We suspect") → đã thêm hedge. Mô phỏng d_k=64 cho 63,77 → ghi ≈64 |
| 3 | h=8, d_k=d_v=64, d_model=512, d_ff=2048, N=6 | OK | §3.2.2, §3.3, §3.1, Table 3 |
| 4 | base 65M / big 213M; big: 1024/4096/16/P_drop 0,3, 300K | OK | Table 3 |
| 5 | Multi-head công thức, kích thước W | OK | §3.2.2 |
| 6 | PE sin/cos, bước sóng 2π→10000·2π, learned ≈ nhau | OK (bổ sung) | §3.5, Table 3(E); thêm lý do chọn sin/cos |
| 7 | Ví dụ PE d=4,pos=1 → (0,841; 0,540; 0,010; 1,000) | OK | python: 0.8415, 0.5403, 0.0100, 0.99995 |
| 8 | Post-LN LayerNorm(x+Sublayer(x)) | OK | §3.1 |
| 9 | Pre-LN của GPT-2/3, "ổn định hơn" | fixed | Không thuộc bài; đã gắn nhãn kiến thức chung |
| 10 | Mask decoder = −∞ trước softmax | OK | §3.2.3 (còn output embedding lệch 1 vị trí, §3.1) |
| 11 | Dropout 0,1 (base) | fixed | Thêm: cũng áp lên embedding+PE (§5.4) |
| 12 | Label smoothing 0,1 hại perplexity, tốt BLEU | OK (bổ sung) | §5.4: "improves accuracy and BLEU" |
| 13 | Warmup 4000, công thức lr, Adam β | OK | Eq.(3), §5.3; thêm mô tả tăng tuyến tính / giảm 1/√step |
| 14 | BLEU EN-DE 28,4 (hơn >2), base 27,3 | OK | Abstract, Table 2, §6.1 |
| 15 | EN-FR 41,8 vs 41,0 | OK (đã nêu mâu thuẫn) | Abstract+Table 2 = 41,8; §6.1 = 41,0 |
| 16 | Chi phí: 8 P100, 3,5 ngày (big) | fixed | Thêm base 100K bước ≈ 12 h; ghi thêm 0,4/1,0 s/bước |
| 17 | Bảng Table 2 (số BLEU, FLOPs EN-DE) | OK | Table 2 (bản chương lược bỏ ByteNet, ensembles GNMT/Deep-Att, cột EN-FR FLOPs) |
| 18 | Complexity Table 1 | fixed | Số đúng; thêm điều kiện n<d và O(log_k n) chỉ cho dilated conv (§4) |
| 19 | Encoder–decoder vs decoder-only | fixed | Bài chỉ có encoder–decoder; đã ghi rõ decoder-only/BERT/GPT không từ bài này (3 chỗ: deep-dive, Bài báo gốc, positional) |
| 20 | Ví dụ 3 token (S, A, Out, có/không mask) | OK | python khớp mọi số trong bảng |
| 21 | Heatmap đặt tay: hàng "nó", "mệt" | OK | python: [.032,.642,.032,.032,.143,.032,.087], [.041,.184,.041,.041,.041,.041,.500,.111] |
| 22 | Đếm param: 3,15M/encoder layer; GPT-3 ≈174,6B; 24×1024² ≈302M | OK | python (GPT-3 phần là Kaplan/Brown, không từ bài này) |
| 23 | Quiz 16/√64=2 | OK | |
| 24 | Embedding ×√d_model, chia sẻ weight | OK | §3.4 |

Flagged (không sửa, cần biết): chương gom "2/3 param ở FFN" chỉ đúng khi d_ff=4·d_model (đúng cho bản gốc 2048=4·512). Heatmap "nó→mèo" là số đặt tay, đã gắn nhãn.

## Đề xuất cập nhật sources.md (Ch.6)
- `| Base: 100K bước ≈ 12 giờ (0,4 s/bước); big: 300K bước ≈ 3,5 ngày (1,0 s/bước), 8 P100 | §5.2 | PDF |`
- `| EN-FR big: 41,8 (abstract, Table 2) vs 41,0 (§6.1) — mâu thuẫn nội bộ; big EN-FR dùng P_drop=0,1 | §6.1 | PDF |`
- `| Residual dropout lên output sub-layer và tổng embedding+PE; label smoothing 0,1; warmup 4000; Adam β2=0,98 | §5.3–5.4 | PDF |`
- `| Post-LN: LayerNorm(x+Sublayer(x)); decoder mask −∞; output embedding lệch 1 vị trí | §3.1, §3.2.3 | PDF |`
- `| Self-attention nhanh hơn recurrent khi n<d; O(log_k n) cho dilated conv | §4, Table 1 | PDF |`
- `| Pre-LN (GPT-2/3), decoder-only, learned positions (GPT) | không thuộc bài 2017 | Kiến thức chung |`
- `| Lý do √d_k "gradient rất nhỏ" là phỏng đoán của tác giả | §3.2.1 | PDF |`
