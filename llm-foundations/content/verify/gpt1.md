# Fact-check GPT-1 (Radford et al. 2018) vs 07-pretraining.md

| Claim | Verdict | Evidence |
|---|---|---|
| L1 Eq.1 formula | OK | §3.1 Eq.1 |
| Eq.2 (h0=UWe+Wp, softmax(hn We^T)) | OK | §3.1 |
| Eq.3–5, L3=L2+λL1, λ=0.5 | OK | §3.2; §4.1 "λ was set to 0.5" |
| 12 layers, 768, 12 heads, FFN 3072, 512 ctx, BPE 40k merges, Adam 2.5e-4, 2000 warmup + cosine, 100 epochs, batch 64, GELU, learned pos emb, N(0,0.02) | OK | §4.1 Model specifications |
| Fine-tune lr 6.25e-5, batch 32, 3 epochs, dropout 0.1, warmup 0.2% | OK | §4.1 Fine-tuning details |
| BooksCorpus >7,000 unpublished books | OK | §4.1 |
| 9/12 SOTA; +8.9 Story Cloze, +5.7 RACE, +1.5 MNLI | OK | Abstract |
| LSTM −5.6 avg; aux-LM helps large sets (NLI, QQP) | OK | §5, Table 5 (74.7 vs 69.1) |
| "Bỏ pre-training giảm 14,8%" | **fixed** | Table 5: 74.7→59.9 = 14.8 *điểm*; relative 19.8%. Paper's wording "14.8% decrease" is loose. Chapter now says "14,8 điểm" |
| ~116M params is an estimate | OK | Labeled "ước lượng, bài không ghi" in 3 places. Recomputed: 84,934,656 + 31,087,104 + 393,216 = 116,414,976 ≈116.4M (ignores biases/LayerNorm). 40,478 vocab not in paper (40,000 merges + 478 base chars) |
| Input transformations | **fixed (added)** | §3.3: start/end tokens, entailment delimiter, similarity both orders added element-wise, QA [z;q;$;a_k]. Added to deep dive |
| Zero-shot analysis | **fixed (added)** | §5: CoLA/SST-2/RACE/DPRD heuristics (average token log-prob); LSTM higher variance. Added; also PPL 18.4 |

Counts: OK 9 groups, fixed 3 (1 error, 2 additions), flagged 0.
Note: Table 5 shows "w/o aux LM" avg 75.0 > full 74.7; chapter wording ("benefit for large sets only") is consistent.

## sources.md proposed updates
- Line 117: change to "Bỏ pre-training → giảm 14,8 **điểm** trung bình (74,7→59,9; bài ghi '14.8%')".
- Add rows: §3.3 input transformations; §5 zero-shot heuristics; §4.1 perplexity 18.4.
- Line 118 fine as is (≈116,4M, tính lại).
