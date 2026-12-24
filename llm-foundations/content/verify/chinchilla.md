# Fact-check: Hoffmann et al. 2022 (Chinchilla) vs 08-scaling-laws.md

| # | Claim | Verdict | Evidence |
|---|---|---|---|
| 1 | >400 models, 70M→>16B params, 5→500B tokens | OK | Abstract |
| 2 | Table 2 exponents 0.50/0.50, 0.49/0.51, 0.46/0.54, Kaplan 0.73/0.27 + bootstrap ranges | OK | Table 2 |
| 3 | Eq.10 E=1.69, A=406.4, B=410.7, α=0.34, β=0.28 | OK | Eq.(10) |
| 4 | Table 3 (all rows), Table 1 (token/param 1.2/1.7/1.7/1.1/0.5/20) | OK | Table 3, Table 1 |
| 5 | Chinchilla 70B/1.4T vs Gopher 280B/300B, same compute 5.76e23 | OK | §4, Fig 2 caption |
| 6 | MMLU 67.6 (Table 6/§4.2.2) vs abstract 67.5; Gopher 60.0, GPT-3 43.9, expert 89.8 | OK | paper is internally inconsistent; chapter notes it |
| 7 | Kaplan critique: fixed LR schedule + fixed token count for all models | fixed (wording "số bước" → "số token") | §2: "fixed number of training tokens and learning rate schedule"; cosine to 130B tokens overestimates loss for smaller D. Also second reason (Kaplan's runs mostly <100M params, Chinchilla up to 16B) — chapter's "mô hình lớn hơn" is OK |
| 8 | Kaplan advice ×5.5 / ×1.8 per 10× compute | OK | Abstract/§1 |
| 9 | "~20 tokens/param" is derived rule of thumb, not a quote | OK (already labeled) | Table 3: 1B→20.2B, 10B→205B, 67B→1.5T (22), 175B→3.7T (21). Paper never states "20". |
| 10 | Approach 3 compute-optimal at Gopher budget | **fixed** | See below |
| 11 | a≈0.46 for Approach 3 | OK as quoted; flagged | closed form with printed α,β gives a=β/(α+β)=0.452, b=0.548 (Table 2: 0.46/0.54). Chapter now notes this. |

## Recomputation (python, grid 2e5 points, C=6ND)
Eq.10 minimised exactly: C=5.76e23 → **N=32.2B, D=2.98T, L=1.931**; closed form (G=1.3447, a=0.4516) gives 32.19B — matches grid.
- 20 tok/param point: N=69.3B, D=1.39T, L=1.937. 40B/2.4T: 1.931; 70B/1.4T: 1.9366.
- 6ND points: GPT-3 3.15e23 (opt N=24.5B), Gopher 5.04e23 (opt 30.3B; paper uses 5.76e23), Chinchilla 5.88e23. L(175B,300B)=2.002; L(280B,300B)=1.993; L(70B,1.4T)=1.937.
- C=1e21: N_opt 1.8B (D/N 50); 20 tok/param 2.9B (Approach 1 §D.4: 2.86B).
So the chapter's viz numbers are correct computations of Eq.10.

## Why 32B vs paper ~40B (honest answer)
Paper: Fig 4 caption "project the optimal model size given the Gopher FLOP budget to be 40B"; §4 "between 40 and 70B". Table A3 Approach 3 (67B ↔ 1.71e24 FLOPs, 10B ↔ 2.46e22) implies ~40B at 5.76e23, while my closed form from printed coefficients at those same FLOPs gives 52.6B (67B row), 7.7B (10B row) — a consistent ~25% shortfall. So the published (rounded) Eq.10 coefficients do **not** reproduce the paper's own Approach-3 frontier. Cause: rounding. A comment in the paper's TeX source (arXiv v1) gives the unrounded fit (alpha=0.33917, beta=0.28491, E=1.6934, A=406.40, B=410.72); with those values N_opt = 40.4B and a = 0.4565, matching Fig 4 and Table 2. Loss is flat near the minimum (30–70B within ~0.007), so the practical conclusion is unaffected. Besiroglu et al. 2024 (arXiv 2404.10102) also report the rounding issue, and that the Approach 3 fit stopped before converging.

## Other flags (not edited)
- Paper text §3.4 says 175B model ↔ 4.41e24 FLOPs, >4.2T tokens; Table 3 says 3.85e24, 3.7T; 280B: text 6.8T vs Table 3 5.9T. Chapter uses Table 3 — fine.
- Gopher 6ND = 5.04e23 vs reported 5.76e23 (more exact FLOP accounting, App. F); chapter says so.

## Proposed sources.md updates
- Line 150 Eq.10 row: add "Note: exact minimisation of printed Eq.10 at 5.76e23 gives N=32B, whereas paper reports 40B (Fig 4) — not reproducible from printed coefficients; closed-form a=0.452 vs Table 2 0.46".
- Add row: "Approach 1/2/3 optimal N at Gopher budget: 67B / ~63B / 40B | Table 3, A3, Fig 4 | PDF".
- Add row: "Kaplan critique: fixed token count & LR schedule; Kaplan models mostly <100M params | §2 | PDF".
- Add row: "~20 tokens/param derived from Table 3 (not in paper)".
