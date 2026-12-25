# Verify: ch.10 (KV cache, Quantization, MoE) + ch.09 LoRA/PPO-clip

Số liệu tính lại bằng Python (script: scratchpad chk.py). Verdict: OK / fixed / flagged.

## Shazeer 2017 (1701.06538)
- 137B param, >1000× capacity, LSTM, noisy top-k: OK. Loss importance CV²: OK nhưng thiếu loss load (w_load·CV(Load)²) → fixed.
- EN-DE 26.03 BLEU MoE: OK (có trong bảng Transformer 2017 và bài này).

## Switch (2101.03961)
- top-1, capacity = tokens/expert × factor, token tràn đi qua residual, α=10⁻², loss αNΣfᵢPᵢ (min = α khi đều): OK. Ví dụ f,P → 1,84: OK.
- "~7× so với T5 cùng FLOPs": paper nói "up to 7x ... T5-Base/Large, same computational resources" → fixed. 1,6T: OK.

## Mixtral (2401.04088)
- 8 expert SwiGLU, top-2, softmax trên top-2 logit, 47B tổng/13B active: OK. Expert chọn theo cú pháp hơn chủ đề: OK (§5, Hình 7–8). Ví dụ router softmax (0,638;0,235;0,095;0,032) → gate (0,731;0,269): OK. Viz: tải (4,3,4,5), capacity 5 OK.

## GQA (2305.13245) / MQA
- GQA nhóm trung gian, uptrain từ MHA (mean-pool KV head), ~5% compute pre-train, chất lượng≈MHA tốc độ≈MQA: OK; thêm con số 5% → fixed (bổ sung).
- MQA (Shazeer 2019): không tải bản gốc; gắn nhãn "theo kiến thức / mô tả trong GQA" → fixed. Cache giảm H lần: OK (64→8 = 8×).

## LLM.int8() (2208.07339)
- outlier xuất hiện hệ thống từ ~6,7B, vector-wise + mixed-precision decomposition, ≈0,1% chiều outlier, 175B không suy giảm, bộ nhớ giảm nửa: OK. "chưa tới 0,1%" → "khoảng 0,1%" fixed.
- Phân loại weight-only/AWQ/SmoothQuant: ngoài bộ nguồn → gắn nhãn, flagged.

## GPTQ (2210.17323)
- one-shot PTQ, bậc hai (OBQ-based), 3–4 bit, 175B ~4 GPU-giờ, 175B trên 1 GPU, 3,25× A100 / 4,5× A6000: OK.

## KV cache & Quantization (tính lại)
- GPT-3 (96L,12288,96×128, ctx 2048 — khớp bảng GPT-3 paper): 4.718.592 B/token; 2048 tok = 9,66 GB (10⁹ byte; =9,0 GiB) → thêm chú thích đơn vị. 4096 → 19,3 GB OK.
- 80L×64h×128: 2,62 MB/token; 5,37/10,74 GB OK. 80L×8×128: 0,328 MB; 0,67/1,34 GB OK (cấu hình kiểu Llama 2 70B – đã nêu).
- Bảng đếm 145/19; 14.950/199; 1.499.500/1.999 OK. Thêm lưu ý attention vẫn O(n)/bước.
- Quiz: 13B INT4=6,5 GB; 524.288 B/token, 2,15 GB; 4-bit s=0,1, q=2; MoE 42B/12B: OK.
- absmax: scale 8b 0,003937 (max err 0,0019), 4b 0,0714 (0,0271), 2b 0,5 (0,24; MSE 0,0191); outlier 4b q=[0,0,0,7,0,0,0,0], 8b q=[2,−8,5,127,−3,8,−1,4]: tất cả OK. Bảng bộ nhớ 7B/70B/175B OK.
- Câu "giảm 1 bit thì s gần gấp đôi" chỉ đúng xấp xỉ → fixed.

## ch09
- LoRA: W0+BA, B=0, A Gauss, r≪min(d,k), 10.000× (checkpoint 350GB→35MB), 3× GPU mem: OK; "tới 10.000×", thêm α/r → fixed. Ví dụ 12288², r=8: 196.608 vs 150.994.944 = 768×: OK.
- PPO-clip: gắn nhãn "theo kiến thức", thêm ρ và ε≈0,2 → fixed.
- Popup LoRA (2106.09685v2: Table 4, 6, §4.1–4.2) và PPO (1707.06347v2: Eq. 7, Table 1, 2): mọi số đối chiếu PDF: OK. Phần kẹp nằm trong hàm mục tiêu, không chặn cứng tỉ lệ → fixed chữ ở Deep dive.

## Đề xuất cập nhật sources.md
- Thêm dòng: Shazeer 2019 MQA (arXiv 1911.02150) — chưa đọc, nguồn gián tiếp qua GQA §2; Schulman 2017 PPO (arXiv 1707.06347) — theo kiến thức; AWQ/SmoothQuant — theo kiến thức.
- Switch 7× = vs T5-Base/Large; GPTQ 3,25×/4,5×; LLM.int8 ≈0,1%, 6,7B; Mixtral 47B/13B; GQA 5% uptrain; LoRA 10.000×/3×/350GB→35MB.
