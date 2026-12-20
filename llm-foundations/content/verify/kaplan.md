# Fact-check: Kaplan et al. 2020 (arXiv 2001.08361v1) ↔ chương 08

| # | Claim trong chương | Verdict | Evidence |
|---|---|---|---|
| 1 | L(N)=(N_c/N)^α_N, α_N≈0,076, N_c≈8,8e13 | OK | Eq.(1.1) |
| 2 | L(D), α_D≈0,095, D_c≈5,4e13 | OK | Eq.(1.2) (early stopping, model lớn) |
| 3 | L(C_min), α≈0,050, C_c^min≈3,1e8 PF-day | OK | Eq.(1.3) |
| 4 | L(N,D)=[(N_c/N)^{α_N/α_D}+D_c/D]^{α_D} | OK | Eq.(1.5); thêm ghi chú: fit chung cho α_D=0,103, N_c=6,4e13, D_c=1,8e13 (Table 2 §4.2) |
| 5 | N không tính embedding | OK | §1.3, §2.1, Fig.6 |
| 6 | C≈6N/token, forward 2N, backward ~2× forward; 1 PF-day=8,64e19 | OK | §1.3, §2.1 (C≈6NBS) |
| 7 | N∝C_min^0,73, B∝C^0,24, S∝C^0,03, D∼C^0,27 | OK | Eq.(1.7)-(6.2), §1.1 |
| 8 | 10× compute → ×5,5 N / ×1,8 D | OK (flag nhẹ) | 10^0,73=5,37; 10^0,27=1,86; Kaplan Fig.14 tự nói "5x … 2x". Con số 5,5/1,8 là của Chinchilla — đã chú thích |
| 9 | Nhân đôi N → loss ×0,95 | OK | §1.2: 2^−0,076=0,95 (tính lại 0,9487) |
| 10 | Bảng L(N): 4,02/2,83/2,38/1,99/1,67; ×10→×0,839 | OK | Python: 4,016/2,830/2,376/1,994/1,674; 0,8395 |
| 11 | Dải đo: N 768→1,5B, D 22M→23B token, C_min 8 bậc | OK / fixed | §3. Bảng có 1e10, 1e11 là ngoại suy → **fixed**: thêm ghi chú + §6.3 (L*≈1,7, N*~1e12) |
| 12 | "đo hàng trăm mô hình" | fixed | Bài không nêu số lượng → đổi thành "rất nhiều mô hình (768–1,5B param)" |
| 13 | "hơn 6–8 bậc độ lớn" cho N, D, C | fixed | §1.2: 8 bậc C_min, 6 bậc N, chỉ "over two orders" D. Abstract nói "hơn 7", §1.1 "hơn 6" |
| 14 | Hình dạng (depth/width/head) ít ảnh hưởng | OK | §3.1, Fig.5 (vài %; aspect ratio ×40) — lưu ý chỉ khi N cố định, loại trừ <2 layer |
| 15 | Overfit theo N^0,74/D; 8×N → ~5×D | OK | §1.1, Eq.(4.4): 8^0,74=4,66 |
| 16 | Mô hình lớn hiệu quả mẫu hơn; dừng sớm trước hội tụ | OK | Abstract, §1.1 |
| 17 | Batch tối ưu ~luỹ thừa của loss, 1–2M token | OK | §1.1, Eq.(1.4) |
| 18 | Hằng số N_c, D_c không có ý nghĩa cơ bản | OK | §1.2, §4.1 |
| 19 | "Kaplan: GPT-3 ~1,7 token/param" | OK (suy ra) | 300B/175B |
| 20 | "là cơ sở cho quyết định train GPT-3" | fixed | Bài không nói; làm mềm thành "khớp với cách GPT-3 được train" |
| 21 | α_C (không ghi min) trong mục Bài báo gốc | fixed | Đổi thành α_C^min |
| 22 | Nguyên nhân khác Chinchilla (LR schedule) | flagged (ngoài phạm vi) | Chinchilla-specific; lưu ý Kaplan §2.2/App.D.6: 2,5e5 bước, cosine→0, nói kết quả "largely independent" của schedule khi hội tụ |

Edits chỉ trong 08-scaling-laws.md: TL;DR, ghi chú ngoại suy dưới bảng L(N), chú thích ×5/×2, 2 gạch đầu dòng deep-dive (fit chung, giới hạn §6.3), mục Bài báo gốc.

## Đề xuất sửa sources.md
- Dòng 137: "Xu hướng kéo dài >7 bậc (abstract) / 6 bậc cho N, 8 bậc cho C" → thêm "chỉ ~2 bậc cho D (§1.2)".
- Dòng 134: ghi thêm "khớp chung L(N,D): α_D=0,103, D_c=1,8e13 (§4.2 Table 2)".
- Thêm dòng: "N đo 768→1,5B, D 22M→23B token (§3); luật dự đoán chững lại ~N*1e12, L*≈1,7 (§6.3, Eq.6.8)"; "~5× N và ~2× D cho mỗi 10× compute (Fig.14)".
- Dòng 139: Kaplan Eq.(1.7)-(1.8), (6.1)-(6.2).
