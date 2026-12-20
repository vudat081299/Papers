# Verify ch.05 — BPE (Sennrich 2016) & Embedding

Script: scratchpad `v/bpe.py` (paper's Algorithm 1 verbatim, max() tie = first inserted).

| Claim | Verdict | Evidence |
|---|---|---|
| 10-merge table on low5/lower2/newest6/widest3 (order, counts) | OK | es9, est9, est</w>9, lo7, low7, ne6, new6, newest</w>6, low</w>5, wi3; ties (es/st/t</w>, lo/ow, ne/ew/w-est…) resolved by first-inserted as stated |
| Vietnamese toy (nha4,nhanh3,nhan2) | OK | n+h12, nh+a9, nha+</w>4, nha+nh3 (tie nh+</w>), nhanh+</w>3, nha+n2 (tie n+</w>) |
| "Ví dụ trong bài báo" | fixed | Algorithm 1 code uses this corpus; Fig.1 uses {low,lowest,newer,wider}, text says OOV lower → "low er·". Chapter now says so |
| "lower" OOV/segmentation, "không bao giờ không biết" | fixed | Paper fn.3: unknown chars possible; byte-level fixes it. Also lower→`low e r </w>` on the chapter corpus vs `low er·` in paper |
| Paper card result | fixed | added abstract: up to +1.1 / +1.3 BLEU over back-off dict |
| Byte-level BPE, 50,257 | OK/fixed | labeled common knowledge (256 bytes + 50k merges + 1 special) |
| WordPiece/Unigram/SentencePiece | fixed | labeled outside course papers |
| One-hot×E, V×d, 617.6M (0.35%), 38.4M | OK | recomputed 617,558,016; 0.353% |
| cos(vua,nữ hoàng)=0.894, cos(vua,táo)=−0.949; target (3,1) cosines 1.0/.894/.894/.6/−.99 | OK | recomputed |
| word2vec analogy | fixed | labeled outside course; hedged "xấp xỉ" |
| Tied embeddings | OK | Transformer §3.4; GPT-1 formula |
| Gradient to rows | fixed | hedge: when not tied |
| Tokenization quirks / Vietnamese cost | fixed | hedged ("thường được cho là", "tuỳ tokenizer") |

Counts: 14 claims — 5 OK, 9 fixed, 0 flagged.

## Proposed sources.md updates
- Ch.5 row for the toy example: note "Algorithm 1 code corpus; Fig.1 uses {low,lowest,newer,wider}; 'low er·' is from Fig.1".
- Add rows: BPE abstract (+1.1/+1.3 BLEU); BPE fn.3 (unknown chars); word2vec analogy, WordPiece/SentencePiece = kiến thức chung (Mikolov 2013; Schuster & Nakajima 2012; Kudo & Richardson 2018); GPT-2 byte-level BPE composition = kiến thức chung (GPT-2 paper §2.2).
