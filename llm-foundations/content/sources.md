# Sources & verification trail

Mọi con số xuất hiện trong nội dung phải truy được về một dòng trong file này. Cột "Trạng thái":
- **PDF** — đã đọc trực tiếp trong bản PDF tải từ nguồn chính thức (arXiv / papers.nips.cc / cdn.openai.com) trong phiên soạn nội dung (2026-12-20).
- **Tính lại** — số do chúng tôi tự tính (Python) từ công thức/số của bài báo; script ở phần cuối.
- **Kiến thức chung** — không lấy được bản gốc; ghi theo kiến thức chuẩn, cần đọc lại khi có bản gốc.

## Danh sách nguồn

| Mã | Bài báo | Link | Trạng thái tải |
|---|---|---|---|
| RHW86 | Rumelhart, Hinton, Williams (1986). *Learning representations by back-propagating errors*. Nature 323:533–536 | https://doi.org/10.1038/323533a0 | **Không tải được** (nature.com bị chặn bởi network policy; bản gốc có paywall) → dùng kiến thức chung |
| AlexNet | Krizhevsky, Sutskever, Hinton (2012). *ImageNet Classification with Deep Convolutional Neural Networks*. NIPS | https://papers.nips.cc/paper_files/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html | PDF |
| GAN | Goodfellow et al. (2014). *Generative Adversarial Nets*. arXiv:1406.2661 | https://arxiv.org/abs/1406.2661 | PDF (v1) |
| ResNet | He, Zhang, Ren, Sun (2015). *Deep Residual Learning for Image Recognition*. arXiv:1512.03385 | https://arxiv.org/abs/1512.03385 | PDF (v1) |
| Transformer | Vaswani et al. (2017). *Attention Is All You Need*. arXiv:1706.03762 | https://arxiv.org/abs/1706.03762 | PDF (v7, 2023) |
| GPT-1 | Radford, Narasimhan, Salimans, Sutskever (2018). *Improving Language Understanding by Generative Pre-Training* | https://cdn.openai.com/research-covers/language-unsupervised/language_understanding_paper.pdf | PDF |
| Kaplan | Kaplan et al. (2020). *Scaling Laws for Neural Language Models*. arXiv:2001.08361 | https://arxiv.org/abs/2001.08361 | PDF (v1) |
| GPT-3 | Brown et al. (2020). *Language Models are Few-Shot Learners*. arXiv:2005.14165 | https://arxiv.org/abs/2005.14165 | PDF (v4) |
| Chinchilla | Hoffmann et al. (2022). *Training Compute-Optimal Large Language Models*. arXiv:2203.15556 | https://arxiv.org/abs/2203.15556 | PDF (v1) |
| InstructGPT | Ouyang et al. (2022). *Training language models to follow instructions with human feedback*. arXiv:2203.02155 | https://arxiv.org/abs/2203.02155 | PDF (v1) |
| BPE | Sennrich, Haddow, Birch (2016). *Neural Machine Translation of Rare Words with Subword Units*. arXiv:1508.07909 | https://arxiv.org/abs/1508.07909 | PDF (đọc thêm) |
| SG-MoE | Shazeer et al. (2017). *Outrageously Large Neural Networks: The Sparsely-Gated Mixture-of-Experts Layer*. arXiv:1701.06538 | https://arxiv.org/abs/1701.06538 | PDF (đọc thêm) |
| Switch | Fedus, Zoph, Shazeer (2021/2022). *Switch Transformers*. arXiv:2101.03961 | https://arxiv.org/abs/2101.03961 | PDF (đọc thêm) |
| Mixtral | Jiang et al. (2024). *Mixtral of Experts*. arXiv:2401.04088 | https://arxiv.org/abs/2401.04088 | PDF (đọc thêm) |
| LLM.int8 | Dettmers et al. (2022). *LLM.int8(): 8-bit Matrix Multiplication for Transformers at Scale*. arXiv:2208.07339 | https://arxiv.org/abs/2208.07339 | PDF (đọc thêm) |
| GPTQ | Frantar et al. (2022). *GPTQ: Accurate Post-Training Quantization for Generative Pre-trained Transformers*. arXiv:2210.17323 | https://arxiv.org/abs/2210.17323 | PDF (đọc thêm) |
| GQA | Ainslie et al. (2023). *GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints*. arXiv:2305.13245 | https://arxiv.org/abs/2305.13245 | PDF (đọc thêm) |
| LoRA | Hu et al. (2021). *LoRA: Low-Rank Adaptation of Large Language Models*. arXiv:2106.09685 | https://arxiv.org/abs/2106.09685 | PDF (đọc thêm) |
| MQA | Shazeer (2019). *Fast Transformer Decoding: One Write-Head is All You Need*. arXiv:1911.02150 | https://arxiv.org/abs/1911.02150 | Kiến thức chung (chưa tải) |
| PPO | Schulman et al. (2017). *Proximal Policy Optimization Algorithms*. arXiv:1707.06347 | https://arxiv.org/abs/1707.06347 | Kiến thức chung (chưa tải) |

## Các khẳng định chính → vị trí trong nguồn

### Ch.2 — Backpropagation (RHW86)
| Khẳng định | Nguồn | Trạng thái |
|---|---|---|
| Bài 1986 mô tả thủ tục điều chỉnh lặp lại các weight để giảm sai lệch giữa output thực và output mong muốn; các hidden unit học được đặc trưng (representation) hữu ích | RHW86, abstract | Kiến thức chung |
| Không khẳng định bài 1986 "phát minh" backprop (đã có tiền thân: Linnainmaa 1970 về reverse-mode differentiation, Werbos 1974/1982) | Lịch sử chung | Kiến thức chung |

### Ch.3 — AlexNet
| Khẳng định | Nguồn | Trạng thái |
|---|---|---|
| 1,2 triệu ảnh huấn luyện, 1000 lớp (ILSVRC-2010) | AlexNet abstract, §2 | PDF |
| 60 triệu parameter, 650.000 neuron; 5 conv + 3 fully-connected; softmax 1000 lớp | abstract, §3.5 | PDF |
| ILSVRC-2010 test: top-1 37,5%, top-5 17,0%; tốt nhất trước đó 47,1% / 28,2% (sparse coding), 45,7% / 25,7% (SIFT+FV) | §6, Table 1 | PDF |
| ILSVRC-2012: top-5 test 15,3% (ensemble 7 CNN, 2 cái pre-train trên ImageNet Fall 2011 rồi "fine-tuning"); hạng 2: 26,2% | abstract, §6, Table 2 | PDF |
| ReLU $f(x)=\max(0,x)$; mạng 4 lớp trên CIFAR-10 đạt 25% training error nhanh hơn ~6 lần so với tanh | §3.1, Figure 1 | PDF |
| Dropout ở 2 lớp fully-connected đầu; dropout làm số vòng lặp cần để hội tụ tăng ~gấp đôi | §4.2 | PDF |
| SGD batch 128, momentum 0,9, weight decay 0,0005; learning rate khởi đầu 0,01, chia 10 khi val error ngừng giảm (3 lần); ~90 epoch; 5–6 ngày trên 2 GPU GTX 580 3GB | §5 | PDF |
| Conv1: 96 kernel 11×11×3, stride 4 trên ảnh 224×224×3 | §3.5 | PDF |
| Overlapping pooling s=2, z=3 giảm top-1/top-5 0,4%/0,3% | §3.4 | PDF |
| Ghi chú: $(224-11)/4+1=54{,}25$ không nguyên; với 227 thì ra 55 — mâu thuẫn số học đã được cộng đồng ghi nhận | Tính lại | Tính lại |

### Ch.3 — ResNet
| Khẳng định | Nguồn | Trạng thái |
|---|---|---|
| "Degradation problem": mạng plain 56 lớp có training error cao hơn mạng 20 lớp trên CIFAR-10 — không phải do overfitting | §1, Figure 1 | PDF |
| Residual: $\mathbf{y}=\mathcal{F}(\mathbf{x})+\mathbf{x}$; shortcut identity không thêm parameter | §3.1–3.2, Eq.(1) | PDF |
| ImageNet val top-1 (10-crop): plain-18 27,94%, plain-34 28,54%; ResNet-18 27,88%, ResNet-34 25,03% | Table 2 | PDF |
| ResNet 152 lớp, sâu gấp 8 lần VGG nhưng ít phức tạp hơn; ensemble top-5 test 3,57%, giải nhất ILSVRC 2015 | abstract, §4.1 | PDF |
| ResNet-152 single model top-5 val 4,49% | Table 4 | PDF |
| 34-layer: 3,6 tỉ FLOPs (multiply-add) = 18% của VGG-19 (19,6 tỉ) | §3.3 | PDF |
| CIFAR-10: ResNet-110 6,43% error; ResNet-1202 (19,4M param) 7,93% — tệ hơn 110 lớp, tác giả cho là overfitting | Table 6, §4.2 | PDF |

### Ch.4 — GAN
| Khẳng định | Nguồn | Trạng thái |
|---|---|---|
| Minimax $\min_G\max_D V(D,G)=\mathbb{E}_{x\sim p_{data}}[\log D(x)]+\mathbb{E}_{z\sim p_z}[\log(1-D(G(z)))]$ | Eq.(1) | PDF |
| $D^*_G(x)=p_{data}(x)/(p_{data}(x)+p_g(x))$ | Proposition 1, Eq.(2) | PDF |
| Cực tiểu toàn cục của $C(G)$ đạt khi và chỉ khi $p_g=p_{data}$, giá trị $-\log 4$; $C(G)=-\log 4+2\,\mathrm{JSD}(p_{data}\|p_g)$ | Theorem 1, Eq.(5)(6) | PDF |
| Tại cân bằng $D(x)=1/2$ | abstract, Fig.1(d) | PDF |
| Thay vì minimize $\log(1-D(G(z)))$ (bão hoà lúc đầu) thì maximize $\log D(G(z))$ — cùng điểm cố định, gradient mạnh hơn | §3 | PDF |
| Algorithm 1: k bước D rồi 1 bước G; thực nghiệm dùng k=1; dùng momentum | Algorithm 1 | PDF |
| "Helvetica scenario": G gom quá nhiều z về cùng một x (sau này gọi là mode collapse) | §6 | PDF |
| Parzen log-likelihood: MNIST 225±2, TFD 2057±26 | Table 1 | PDF |
| Kết quả lý thuyết là trong không gian hàm (non-parametric, capacity vô hạn) | §4 | PDF |

### Ch.5 — BPE / Tokenization
| Khẳng định | Nguồn | Trạng thái |
|---|---|---|
| Thuật toán BPE: lặp lại việc gộp cặp ký hiệu xuất hiện nhiều nhất; ví dụ đồ chơi {low:5, lower:2, newest:6, widest:3}, 10 merges | BPE Algorithm 1 | PDF + Tính lại (thứ tự merge chạy lại bằng Python) |
| Từ OOV "lower" được tách thành "low er·" | BPE §3.2 | PDF |
| Transformer dùng BPE ~37000 token (EN-DE), word-piece 32000 (EN-FR) | Transformer §5.1 | PDF |
| GPT-1 dùng BPE với 40.000 merges | GPT-1 §4.1 | PDF |
| GPT-3 dùng cùng tokenization "reversible" như GPT-2 | GPT-3 §2.1 | PDF |
| Từ vựng GPT-2/GPT-3 có 50.257 token | Kiến thức chung (GPT-2 paper/mã nguồn) | Kiến thức chung |

### Ch.6 — Transformer
| Khẳng định | Nguồn | Trạng thái |
|---|---|---|
| $\mathrm{Attention}(Q,K,V)=\mathrm{softmax}(QK^\top/\sqrt{d_k})V$ | Eq.(1) | PDF |
| Lý do chia $\sqrt{d_k}$: nếu thành phần q,k độc lập, mean 0, var 1 thì $q\cdot k$ có var $d_k$ → softmax bão hoà, gradient rất nhỏ | §3.2.1, footnote 4 | PDF + kiểm mô phỏng |
| Multi-head: h=8, $d_k=d_v=d_{model}/h=64$; $d_{model}=512$, $d_{ff}=2048$, N=6 (base) | §3.2.2, §3.3, Table 3 | PDF |
| Big: $d_{model}=1024$, $d_{ff}=4096$, h=16, $P_{drop}=0{,}3$, 213M param; base 65M | Table 3 | PDF |
| Mask trong decoder: đặt $-\infty$ cho kết nối "nhìn tương lai" | §3.2.3 | PDF |
| FFN$(x)=\max(0,xW_1+b_1)W_2+b_2$ | Eq.(2) | PDF |
| Positional encoding sin/cos, bước sóng từ $2\pi$ đến $10000\cdot2\pi$; learned positional embedding cho kết quả gần như nhau | §3.5, Table 3 row (E) | PDF |
| Self-attention O(n²·d) mỗi lớp, O(1) phép tuần tự; RNN O(n·d²), O(n) tuần tự | Table 1 | PDF |
| WMT14 EN-DE 28,4 BLEU (big), hơn kết quả tốt nhất trước (kể cả ensemble) >2 BLEU; base 27,3 | abstract, Table 2 | PDF |
| WMT14 EN-FR: abstract & Table 2 ghi 41,8; §6.1 ghi 41,0 (mâu thuẫn nội bộ trong bản v7) | abstract, Table 2, §6.1 | PDF |
| Big model 3,5 ngày trên 8 GPU P100; 300K steps | §5.2, §6.1 | PDF |
| Adam β1=0,9, β2=0,98, ε=1e-9; lrate $=d_{model}^{-0.5}\min(step^{-0.5}, step\cdot warmup^{-1.5})$, warmup 4000 | §5.3 | PDF |
| Residual dropout 0,1; label smoothing 0,1 | §5.4 | PDF |
| Mỗi sub-layer: LayerNorm(x + Sublayer(x)) (post-LN) | §3.1 | PDF |
| GPT-2/GPT-3 dùng pre-normalization | GPT-3 §2.1 | PDF |

### Ch.7 — Pre-training (GPT-1, GPT-3)
| Khẳng định | Nguồn | Trạng thái |
|---|---|---|
| Mục tiêu LM: $L_1(\mathcal U)=\sum_i\log P(u_i\mid u_{i-k},\dots,u_{i-1};\Theta)$ | GPT-1 Eq.(1) | PDF |
| Fine-tune: $L_3=L_2+\lambda L_1$, λ=0,5 | GPT-1 Eq.(5), §4.1 | PDF |
| BooksCorpus >7.000 cuốn sách chưa xuất bản | GPT-1 §4.1 | PDF |
| 12 lớp decoder-only, 768 chiều, 12 head, FFN 3072; Adam max lr 2,5e-4; 100 epoch, minibatch 64 × 512 token; GELU | GPT-1 §4.1 | PDF |
| Fine-tune: lr 6,25e-5, batch 32, 3 epoch thường đủ, dropout classifier 0,1 | GPT-1 §4.1 | PDF |
| SOTA 9/12 tác vụ; +8,9% Story Cloze, +5,7% RACE, +1,5% MultiNLI | GPT-1 abstract | PDF |
| Bỏ pre-training → giảm 14,8% (trung bình); thay Transformer bằng LSTM → giảm 5,6 điểm trung bình | GPT-1 §5 Ablation | PDF |
| GPT-1 ≈117M parameter | **Không có trong bài báo**; chúng tôi tính lại ≈116,4M (12·12·768² + 40478·768 + 512·768) | Tính lại |
| GPT-3: 175B parameter, lớn hơn 10× mọi LM non-sparse trước đó; không cập nhật gradient khi few-shot | GPT-3 abstract | PDF |
| 8 kích cỡ 125M → 175B; 175B: 96 lớp, $d_{model}$ 12288, 96 head, $d_{head}$ 128, batch 3,2M token, lr 0,6e-4; tất cả train 300B token | GPT-3 Table 2.1 | PDF |
| Context window $n_{ctx}=2048$; few-shot K thường 10–100 | GPT-3 §2 | PDF |
| Dữ liệu: Common Crawl lọc 410B token (60%), WebText2 19B (22%), Books1 12B (8%), Books2 55B (8%), Wikipedia 3B (3%) | GPT-3 Table 2.2 | PDF |
| Compute GPT-3 175B: 3,14e23 FLOPs ≈ 3640 PF-days | GPT-3 Table D.1 | PDF (+ kiểm 6ND = 3,15e23) |
| Kiến trúc như GPT-2 nhưng xen kẽ dense và locally banded sparse attention | GPT-3 §2.1 | PDF |
| TriviaQA: 64,3% zero-shot, 68,0% one-shot, 71,2% few-shot | GPT-3 §1 | PDF |
| Số học: 100% cộng 2 chữ số, 80,2% cộng 3 chữ số (few-shot) | GPT-3 §3.9.1 | PDF |
| Người đoán tin tức do GPT-3 175B viết chỉ đúng ~52% | GPT-3 Table 3.11 | PDF |
| Ước lượng tham số $N\approx12\,n_{layer}d_{model}^2$ → 96·12·12288² ≈ 173,9B (+0,62B embedding) | Kaplan Eq.(2.1); Tính lại | Tính lại |

### Ch.8 — Scaling laws
| Khẳng định | Nguồn | Trạng thái |
|---|---|---|
| $L(N)=(N_c/N)^{\alpha_N}$, $\alpha_N\approx0{,}076$, $N_c\approx8{,}8\times10^{13}$ | Kaplan Eq.(1.1) | PDF |
| $L(D)=(D_c/D)^{\alpha_D}$, $\alpha_D\approx0{,}095$, $D_c\approx5{,}4\times10^{13}$ | Kaplan Eq.(1.2) | PDF |
| $L(C_{min})=(C_c^{min}/C_{min})^{\alpha_C^{min}}$, $\alpha\approx0{,}050$, $C_c\approx3{,}1\times10^8$ PF-day | Kaplan Eq.(1.3) | PDF |
| Nhân đôi N → loss nhân $2^{-0.076}=0{,}95$ | Kaplan §1.2 | PDF |
| Xu hướng kéo dài >7 bậc độ lớn (abstract) / 6 bậc cho N, 8 bậc cho C | Kaplan abstract, §1.2 | PDF |
| Phụ thuộc yếu vào hình dạng (depth vs width) | Kaplan §1.1 | PDF |
| $N\propto C_{min}^{0.73}$, $B\propto C^{0.24}$, $S\propto C^{0.03}$; $D\sim C^{0.27}$ | Kaplan Eq.(1.7)-(1.8), §1.1 | PDF |
| Tăng N 8× chỉ cần tăng D ~5× để tránh phạt overfitting ($N^{0.74}/D$) | Kaplan §1.1 | PDF |
| $C\approx6NBS$ ≈ 6N FLOPs mỗi token; forward ≈ 2N; 1 PF-day = 8,64e19 FLOPs | Kaplan §1.3, §2.1 | PDF |
| N không tính embedding | Kaplan §1.3 | PDF |
| Chinchilla: >400 mô hình, 70M → >16B param, 5 → 500B token | Chinchilla abstract | PDF |
| N và D nên tăng **cùng tỉ lệ** (nhân đôi N thì nhân đôi D) | abstract | PDF |
| Hệ số a/b: Approach 1: 0,50/0,50; Approach 2: 0,49/0,51; Approach 3: 0,46/0,54; Kaplan 0,73/0,27 | Table 2 | PDF |
| Chinchilla 70B, 1,4T token, cùng compute với Gopher (280B, 300B token); Gopher compute 5,76e23 FLOPs | §1, Table 1, §3 | PDF |
| Chinchilla vượt Gopher (280B), GPT-3 (175B), Jurassic-1 (178B), MT-NLG (530B) | abstract | PDF |
| MMLU 5-shot: Chinchilla 67,6% (Table 6; abstract ghi 67,5%), Gopher 60,0%, GPT-3 43,9%, chuyên gia 89,8% | Table 6, abstract | PDF |
| Kaplan: compute ×10 → N ×5,5, D ×1,8 (theo cách diễn đạt của Chinchilla) | Chinchilla §1 | PDF |
| Approach 3: $L(N,D)=E+A/N^{0.34}+B/D^{0.28}$, E=1,69, A=406,4, B=410,7 | Chinchilla Eq.(10), App. D.2 | PDF |
| Table 3 (Approach 1): 1B → 20,2B token; 10B → 205,1B; 67B → 1,5T; 175B → 3,7T; 280B → 5,9T | Table 3 | PDF |
| "~20 token / parameter" | **Không phải câu chữ trong bài**; suy ra từ Table 3 (20,2; 20,5; 22,4; 21,1) và 1,4T/70B = 20 | Tính lại |
| Với các hệ số Approach 3 đã làm tròn, tối ưu tại compute của Gopher là ~32B param (bài báo ghi ~40B cho Approach 3) | Tính lại vs Figure 4 | Tính lại (sai lệch do làm tròn α, β) |
| 6ND: Chinchilla 5,88e23; Gopher 5,04e23 (bài dùng 5,76e23 — đếm chính xác hơn) | Tính lại | Tính lại |

### Ch.9 — Fine-tuning & RLHF
| Khẳng định | Nguồn | Trạng thái |
|---|---|---|
| 3 bước: SFT → Reward Model → PPO | InstructGPT Figure 2, §3.1 | PDF |
| 40 contractor; dữ liệu SFT ~13k prompt, RM 33k, PPO 31k | §1, §3.2 | PDF |
| InstructGPT 1,3B được ưa hơn GPT-3 175B dù ít hơn 100× parameter | abstract, §1 | PDF |
| 175B InstructGPT được ưa hơn GPT-3 175B 85±3%, hơn few-shot GPT-3 71±4% | §1 | PDF |
| Hallucination closed-domain 21% vs 41%; TruthfulQA ~2× | §1 | PDF |
| ~25% ít output độc hại hơn khi được nhắc "respectful"; không cải thiện Winogender/CrowSPairs | §1 | PDF |
| "Alignment tax" trên SQuAD, DROP, HellaSwag, WMT15 Fr→En; PPO-ptx giảm tax | §1 | PDF |
| RM loss $-\frac{1}{\binom K2}\mathbb E[\log\sigma(r_\theta(x,y_w)-r_\theta(x,y_l))]$; K = 4…9; mỗi prompt $\binom K2$ cặp, gộp 1 batch element | Eq.(1), §3.5 | PDF |
| RM 6B; SFT 16 epoch, overfit val loss sau 1 epoch nhưng vẫn tốt hơn cho RM score | §3.5 | PDF |
| Objective PPO-ptx: $\mathbb E[r_\theta(x,y)-\beta\log(\pi^{RL}_\phi/\pi^{SFT})]+\gamma\mathbb E_{pretrain}[\log\pi^{RL}_\phi(x)]$; PPO: γ=0 | Eq.(2) | PDF |
| Đồng thuận giữa labeler 72,6±1,5% | §3.4 | PDF |
| Căn chỉnh theo sở thích của một nhóm cụ thể (labeler, nhà nghiên cứu), không phải "giá trị nhân loại" | §1, §5.2 | PDF |
| FLAN/T0: InstructGPT winrate 73,4% vs 26,8% (T0) và 29,8% (FLAN) | §1 | PDF |
| Nghiệm tối ưu của bài toán KL-regularized: $\pi^*\propto\pi_{ref}\exp(r/\beta)$ | Kết quả chuẩn (ví dụ: Rafailov et al. 2023, DPO) | Kiến thức chung + Tính lại ví dụ |
| LoRA: $W_0+BA$, giảm số tham số train 10.000× và bộ nhớ GPU 3× (GPT-3 175B); B khởi tạo 0 | LoRA abstract, §4.1 | PDF |

### Ch.10 — KV cache, Quantization, MoE
| Khẳng định | Nguồn | Trạng thái |
|---|---|---|
| Bộ nhớ KV cache = 2 × n_layer × n_kv_head × d_head × bytes/phần tử mỗi token | Suy từ định nghĩa attention | Tính lại |
| GPT-3 175B, fp16: ~4,72 MB/token; 2048 token ≈ 9,66 GB / chuỗi | Tính lại từ Table 2.1 | Tính lại |
| MQA dùng 1 key-value head; GQA dùng số KV head trung gian, chất lượng gần MHA, tốc độ gần MQA | GQA abstract | PDF |
| LLM.int8(): giảm một nửa bộ nhớ so với 16-bit, không suy giảm tới 175B; outlier features xuất hiện từ ~6,7B; >99,9% giá trị nhân ở 8-bit, outlier ở 16-bit | LLM.int8 abstract, §1 | PDF |
| GPTQ: lượng tử 175B xuống 3–4 bit trong ~4 GPU-giờ, suy giảm không đáng kể; tăng tốc ~3,25× (A100), ~4,5× (A6000) | GPTQ abstract | PDF |
| Sparsely-gated MoE: noisy top-k gating, đến 137B param, >1000× capacity; loss cân bằng importance $w\cdot CV^2$ | SG-MoE abstract, §2.1, §4 | PDF |
| Switch: top-1 routing; capacity factor; aux loss $\alpha N\sum_i f_iP_i$, α=1e-2; ~7× nhanh hơn pre-training với cùng FLOPs; đến 1,6T param | Switch §2.1–2.2, abstract | PDF |
| Mixtral 8x7B: 8 expert/lớp, router chọn 2; 47B param tổng, 13B active / token | Mixtral abstract | PDF |

## Script tính lại
Các ví dụ số (neuron, gradient descent, backprop, convolution, BPE, attention, temperature, scaling laws, RM loss, KL-optimum, KV cache, quantization, router MoE) được tính bằng các script Python trong scratchpad của phiên soạn (verify.py, verify2.py, verify3.py, verify4.py, gan2.py). Kết quả đã chép vào từng chương; mỗi khối `viz` ghi lại công thức để có thể tính lại trong trình duyệt.
