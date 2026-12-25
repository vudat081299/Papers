# Fact-check: GPT-3 (Brown et al. 2020, arXiv 2005.14165v4) — ch.07

| Claim | Verdict | Evidence |
|---|---|---|
| 8 sizes, n_layers/d_model/n_heads/d_head/batch/LR (all 8 rows) | OK | Table 2.1, every cell matches |
| 13B d_model=5140 | OK + noted | Printed 5140 in paper; 40×128=5120 → likely typo; Table D.1 (12,850M) matches 5120. Footnote added |
| 175B: 96 layers, 12288, 96 heads, d_head 128, batch 3.2M, lr 0.6e-4 | OK | Table 2.1 |
| n_ctx = 2048; K typically 10–100 | OK | §2, §2.4 |
| 300B training tokens (all models) | OK | Table 2.1 caption |
| Mix: CC 60% (410B, 0.44 ep), WebText2 22% (19B, 2.9), Books1 8% (12B, 1.9), Books2 8% (55B, 0.43), Wiki 3% (3B, 3.4) | OK | Table 2.2 |
| Sampling not proportional to size | OK | §2.2 |
| 175B, 10× any previous non-sparse LM; no gradient updates | OK | Abstract |
| Alternating dense + locally banded sparse attention; GPT-2 arch, pre-norm, reversible tokenization | OK | §2.1 |
| Compute 3.14e23 FLOPs ≈ 3640 PF-days; 6ND=3.15e23 | OK | Table D.1; python: 6·175e9·300e9 = 3.15e23 |
| 0S/1S/FS definitions, FT not used, no weight updates; Fig 2.1 four panels | OK | §2 bullets, Fig 2.1 caption ("only forward passes") |
| Viz spec shots-vs-size faithful (∇ per FT example, frozen weights otherwise) | OK | Fig 2.1; source ref corrected to §3.1.2/Table 3.3 (fixed) |
| TriviaQA 64.3/68.0/71.2 | OK | §3.1.2, Table 3.3 |
| "gap 0S–FS grows with size" | fixed | Only "often grows" (§1) — softened, cited Fig 1.2 |
| 3-digit add 80.2%, 2-digit 100% (few-shot) | OK | §3.9.1 |
| Humans ~52% on GPT-3 175B news | fixed (precision) | Table 3.11 is for ~200-word articles; added. (500-word: also ~52%, Table 3.12) |
| Contamination discussed in §4 | fixed (added detail) | §2.2: filtering bug left overlaps, no retraining |
| Limitations (weak tasks) | OK / flagged | §5: WiC, ANLI ≈ chance few-shot; repetition, incoherence. Chapter mentions only briefly — consider expanding |
| Vocab 50,257 | fixed (labelled) | Number not in GPT-3 paper (GPT-2 §2.3); §3.3 does say it reuses "the byte-level BPE tokenizer of GPT-2" |
| Softmax/temperature table | fixed | python: T=0.5 (0.979,0.018,0.002,0.001), T=1 (0.823,0.111,0.041,0.025), T=2 (0.567,**0.208**,0.126,**0.098**); chapter had 0.209/0.099 (summed to 1.001). Table + viz spec corrected. loss −ln0.823=0.195 OK; ln50257=10.82 OK |

## Proposed sources.md updates
- Line 87 already labels 50,257 as common knowledge — keep.
- Line 125: cite "GPT-3 §3.1.2 Table 3.3 (also abstract/§1)" instead of §1.
- Line 127: "Table 3.11 (~200-word articles)".
- Add: "Lỗi lọc làm sót overlap, không retrain | GPT-3 §2.2, §4".
- Add: "Table 2.1 ghi d_model 13B = 5140 (40×128=5120, nghi lỗi in)".
- Add: "Khoảng cách 0S/1S/FS thường tăng theo kích thước | GPT-3 §1, Fig 1.2".
- Add: "WiC, ANLI ≈ ngẫu nhiên few-shot | GPT-3 §5".
