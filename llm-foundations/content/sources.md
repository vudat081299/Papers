# Sources & verification trail

Mọi con số xuất hiện trong nội dung phải truy được về một dòng trong file này. Cột "Trạng thái":
- **PDF** — đã đọc trực tiếp trong bản PDF tải từ nguồn chính thức (arXiv / papers.nips.cc / cdn.openai.com) trong phiên soạn nội dung (2026-12-20).
- **Mã nguồn** — đếm hoặc đọc trong mã nguồn, cấu hình do chính nhóm tác giả công bố.
- **Tính lại** — số do chúng tôi tự tính (Python) từ công thức/số của bài báo; script ở phần cuối.
- **Kiến thức chung** — không lấy được bản gốc; ghi theo kiến thức chuẩn, cần đọc lại khi có bản gốc.

## Trạng thái kiểm chứng

Mỗi bài báo có một báo cáo fact-check riêng trong `content/verify/` (đối chiếu chương với PDF, số liệu tính lại bằng Python). Đếm = số nhóm khẳng định theo từng báo cáo (OK / fixed / flagged); báo cáo khác nhau gom nhóm khác nhau nên chỉ so sánh trong từng dòng.

| Bài báo | Đối chiếu PDF? | OK / fixed / flagged | Báo cáo |
|---|---|---|---|
| RHW86 + Ch.01–02 (Backprop, NN) | **Không** (nature.com, cs.toronto.edu bị chặn mạng); đối chiếu qua nguồn thứ cấp, xem mục Ch.2 | phần toán: OK, 1 fixed (ngưỡng η); phần RHW86: 1 added + 2 fixed; còn phải xem bản gốc: xem mục Ch.2 | [verify/backprop-nn.md](verify/backprop-nn.md) |
| AlexNet | Có | 17 OK / 4 fixed / 1 flagged (nhẹ) | [verify/alexnet.md](verify/alexnet.md) |
| GAN | Có (v1) | 15 OK / 5 fixed / 2 flagged | [verify/gan.md](verify/gan.md) |
| ResNet | Có (v1) | 12 OK / 6 fixed / 1 flagged→labeled (+1 added) | [verify/resnet.md](verify/resnet.md) |
| Transformer | Có (v7) | 17 OK / 7 fixed / 0 flagged (+ 2 lưu ý) | [verify/transformer.md](verify/transformer.md) |
| GPT-1 | Có | 9 OK / 3 fixed (1 lỗi, 2 bổ sung) / 0 flagged | [verify/gpt1.md](verify/gpt1.md) |
| GPT-3 | Có (v4) | 12 OK / 6 fixed / 1 flagged | [verify/gpt3.md](verify/gpt3.md) |
| Kaplan | Có (v1) | 15 OK / 6 fixed / 1 flagged (ngoài phạm vi) | [verify/kaplan.md](verify/kaplan.md) |
| Chinchilla | Có (v1) | 8 OK / 2 fixed / 1 flagged (+ 2 lưu ý) | [verify/chinchilla.md](verify/chinchilla.md) |
| InstructGPT | Có (v1) | 11 OK / 5 fixed / 1 flagged (ngoài bài) | [verify/instructgpt.md](verify/instructgpt.md) |
| BPE + Embedding | BPE: PDF (đọc thêm); Embedding/word2vec/WordPiece: kiến thức chung | 5 OK / 9 fixed / 0 flagged | [verify/bpe-embedding.md](verify/bpe-embedding.md) |
| Ch.10 (MoE, GQA, LLM.int8, GPTQ, KV cache) + LoRA/PPO-clip | PDF (đọc thêm), gồm MQA, PPO; AWQ/SmoothQuant: chỉ abstract | hầu hết OK; ~9 fixed, 1 flagged (phân loại weight-only/AWQ/SmoothQuant ngoài bộ nguồn) | [verify/efficiency-refs.md](verify/efficiency-refs.md) |

Nhãn dùng thêm trong các bảng bên dưới: **Ngoài bài báo** = khẳng định không thuộc bài đang trích (lịch sử, bài báo sau, suy luận); **Kiến thức chung (chưa đối chiếu PDF)** = ghi theo kiến thức chuẩn.

## Danh sách nguồn

| Mã | Bài báo | Link | Trạng thái tải |
|---|---|---|---|
| RHW86 | Rumelhart, Hinton, Williams (1986). *Learning representations by back-propagating errors*. Nature 323:533–536 | https://doi.org/10.1038/323533a0 | **Không tải được bản gốc** (nature.com, cs.toronto.edu bị chặn mạng) → nguồn thứ cấp |
| MCP43 | McCulloch, Pitts (1943). *A Logical Calculus of the Ideas Immanent in Nervous Activity*. Bull. Math. Biophys. 5:115–133 | https://doi.org/10.1007/BF02478259 | Chưa đọc bản gốc → nguồn thứ cấp |
| R58 | Rosenblatt (1958). *The Perceptron: A Probabilistic Model for Information Storage and Organization in the Brain*. Psychol. Rev. 65(6):386–408 | https://doi.org/10.1037/h0042519 | Chưa đọc bản gốc → nguồn thứ cấp |
| MP69 | Minsky, Papert (1969). *Perceptrons: An Introduction to Computational Geometry*. MIT Press | https://en.wikipedia.org/wiki/Perceptrons_(book) | Sách; chưa đọc bản gốc → Wikipedia |
| Wang & Raj | Wang, Raj (2017). *On the Origin of Deep Learning*. arXiv:1702.07800 | https://arxiv.org/abs/1702.07800 | PDF (bài tổng quan) |
| Vu-Quoc & Humer | Vu-Quoc, Humer (2022). *Deep learning applied to computational mechanics*. arXiv:2212.08989 | https://arxiv.org/abs/2212.08989 | PDF (bài tổng quan) |
| AlexNet | Krizhevsky, Sutskever, Hinton (2012). *ImageNet Classification with Deep Convolutional Neural Networks*. NIPS | https://papers.nips.cc/paper_files/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html | PDF |
| GAN | Goodfellow et al. (2014). *Generative Adversarial Nets*. arXiv:1406.2661 | https://arxiv.org/abs/1406.2661 | PDF (v1, 10 Jun 2014; "NIPS 2014" là venue, ngoài PDF) |
| ResNet | He, Zhang, Ren, Sun (2015). *Deep Residual Learning for Image Recognition*. arXiv:1512.03385 | https://arxiv.org/abs/1512.03385 | PDF (v1) |
| Transformer | Vaswani et al. (2017). *Attention Is All You Need*. arXiv:1706.03762 | https://arxiv.org/abs/1706.03762 | PDF (v7, 2023) |
| GPT-1 | Radford, Narasimhan, Salimans, Sutskever (2018). *Improving Language Understanding by Generative Pre-Training* | https://cdn.openai.com/research-covers/language-unsupervised/language_understanding_paper.pdf | PDF |
| Kaplan | Kaplan et al. (2020). *Scaling Laws for Neural Language Models*. arXiv:2001.08361 | https://arxiv.org/abs/2001.08361 | PDF (v1) |
| GPT-3 | Brown et al. (2020). *Language Models are Few-Shot Learners*. arXiv:2005.14165 | https://arxiv.org/abs/2005.14165 | PDF (v4) |
| Chinchilla | Hoffmann et al. (2022). *Training Compute-Optimal Large Language Models*. arXiv:2203.15556 | https://arxiv.org/abs/2203.15556 | PDF (v1) |
| GPT-2 | Radford et al. (2019). *Language Models are Unsupervised Multitask Learners* | https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf | PDF (đọc thêm) |
| BERT | Devlin et al. (2018). *BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding*. arXiv:1810.04805 | https://arxiv.org/abs/1810.04805 | PDF (đọc thêm) |
| Gopher | Rae et al. (2021). *Scaling Language Models: Methods, Analysis & Insights from Training Gopher*. arXiv:2112.11446 | https://arxiv.org/abs/2112.11446 | PDF (đọc thêm) |
| Pearce | Pearce & Song (2024). *Reconciling Kaplan and Chinchilla Scaling Laws*. TMLR, arXiv:2406.12907 | https://arxiv.org/abs/2406.12907 | PDF (đọc thêm) |
| Porian | Porian et al. (2024). *Resolving Discrepancies in Compute-Optimal Scaling of Language Models*. NeurIPS, arXiv:2406.19146 | https://arxiv.org/abs/2406.19146 | PDF (đọc thêm) |
| Besiroglu | Besiroglu et al. (2024). *Chinchilla Scaling: A replication attempt*. arXiv:2404.10102 | https://arxiv.org/abs/2404.10102 | PDF (đọc thêm) |
| Schaeffer | Schaeffer et al. (2023). *Are Emergent Abilities of Large Language Models a Mirage?* arXiv:2304.15004 | https://arxiv.org/abs/2304.15004 | PDF (đọc thêm) |
| InstructGPT | Ouyang et al. (2022). *Training language models to follow instructions with human feedback*. arXiv:2203.02155 | https://arxiv.org/abs/2203.02155 | PDF (v1) |
| BPE | Sennrich, Haddow, Birch (2016). *Neural Machine Translation of Rare Words with Subword Units*. arXiv:1508.07909 | https://arxiv.org/abs/1508.07909 | PDF (đọc thêm) |
| SG-MoE | Shazeer et al. (2017). *Outrageously Large Neural Networks: The Sparsely-Gated Mixture-of-Experts Layer*. arXiv:1701.06538 | https://arxiv.org/abs/1701.06538 | PDF (đọc thêm) |
| Switch | Fedus, Zoph, Shazeer (2021/2022). *Switch Transformers*. arXiv:2101.03961 | https://arxiv.org/abs/2101.03961 | PDF (đọc thêm) |
| Mixtral | Jiang et al. (2024). *Mixtral of Experts*. arXiv:2401.04088 | https://arxiv.org/abs/2401.04088 | PDF (đọc thêm) |
| LLM.int8 | Dettmers et al. (2022). *LLM.int8(): 8-bit Matrix Multiplication for Transformers at Scale*. arXiv:2208.07339 | https://arxiv.org/abs/2208.07339 | PDF (đọc thêm) |
| GPTQ | Frantar et al. (2022). *GPTQ: Accurate Post-Training Quantization for Generative Pre-trained Transformers*. arXiv:2210.17323 | https://arxiv.org/abs/2210.17323 | PDF (đọc thêm) |
| GQA | Ainslie et al. (2023). *GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints*. arXiv:2305.13245 | https://arxiv.org/abs/2305.13245 | PDF (đọc thêm) |
| LoRA | Hu et al. (2021). *LoRA: Low-Rank Adaptation of Large Language Models*. arXiv:2106.09685 | https://arxiv.org/abs/2106.09685 | PDF (đọc thêm) |
| MQA | Shazeer (2019). *Fast Transformer Decoding: One Write-Head is All You Need*. arXiv:1911.02150 | https://arxiv.org/abs/1911.02150 | PDF (đọc thêm) |
| PPO | Schulman et al. (2017). *Proximal Policy Optimization Algorithms*. arXiv:1707.06347 | https://arxiv.org/abs/1707.06347 | PDF (đọc thêm) |
| AWQ / SmoothQuant | Lin et al. (2023); Xiao et al. (2022) — phân loại weight-only vs weight+activation quantization | https://arxiv.org/abs/2306.00978 ; https://arxiv.org/abs/2211.10438 | Abstract |
| word2vec / SentencePiece / Pre-LN | Mikolov et al. 2013; Kudo & Richardson 2018; Xiong et al. 2020 | https://arxiv.org/abs/1301.3781 ; https://arxiv.org/abs/1808.06226 ; https://arxiv.org/abs/2002.04745 | PDF (đọc thêm) |
| Unigram LM | Kudo (2018). *Subword Regularization*. arXiv:1804.10959 | https://arxiv.org/abs/1804.10959 | PDF (đọc thêm) |
| WordPiece | Schuster & Nakajima (2012); mô tả lại trong GNMT, Wu et al. (2016), arXiv:1609.08144 | https://arxiv.org/abs/1609.08144 | Chưa đọc bản gốc 2012 → PDF của GNMT §4.1 |
| GloVe | Pennington et al. (2014) | https://en.wikipedia.org/wiki/GloVe | Chưa đọc bản gốc (nlp.stanford.edu, aclanthology.org bị chặn mạng) → Wikipedia |
| RoPE / RMSNorm / SwiGLU / FlashAttention | Su et al. 2021; Zhang & Sennrich 2019; Shazeer 2020; Dao et al. 2022 | https://arxiv.org/abs/2104.09864 ; https://arxiv.org/abs/1910.07467 ; https://arxiv.org/abs/2002.05202 ; https://arxiv.org/abs/2205.14135 | PDF (đọc thêm) |
| DCGAN / WGAN / SN-GAN / StyleGAN | Radford et al. 2015; Arjovsky et al. 2017; Miyato et al. 2018; Karras et al. 2018 (CVPR 2019) | https://arxiv.org/abs/1511.06434 ; https://arxiv.org/abs/1701.07875 ; https://arxiv.org/abs/1802.05957 ; https://arxiv.org/abs/1812.04948 | PDF (đọc thêm) |
| Llama 2 / DeepSeek-V3 | Touvron et al. 2023; DeepSeek-AI 2024 | https://arxiv.org/abs/2307.09288 ; https://arxiv.org/abs/2412.19437 | PDF (đọc thêm) |
| Mã nguồn công bố | vocabulary GPT-1; tokenizer GPT-2; cấu hình Llama 2 | https://github.com/openai/finetune-transformer-lm ; https://github.com/openai/tiktoken ; https://github.com/meta-llama/llama-models | Mã nguồn |

## Các khẳng định chính → vị trí trong nguồn

### Ch.1 — Neural Network
| Khẳng định | Nguồn | Trạng thái |
|---|---|---|
| MCP43: neuron cộng input có trọng số, đạt ngưỡng thì bật, thời gian rời rạc; nối lại tính được mọi hàm logic | Wikipedia *A Logical Calculus…*; Wang & Raj §2.5 | Nguồn thứ cấp |
| MCP43: weight cố định, đặt bằng tay, không học | Wang & Raj §2.5; Schmidhuber 2015 §5.1 ("did not learn") | PDF (bài tổng quan) |
| R58: ba loại đơn vị sensory / association / response; nối ngẫu nhiên tới association; đạt ngưỡng thì bật | Wang & Raj §2.6; Wikipedia *Perceptron* | PDF (bài tổng quan) + Wikipedia |
| Mark I Perceptron: trình diễn công khai 23/6/1960, 400 photocell 20×20, nối S→A cố định, chỉ A→R được học | Wikipedia *Perceptron*, *Mark I Perceptron* | Wikipedia |
| Luật học perceptron dừng khi dữ liệu tách tuyến tính được (Novikoff 1962), không dừng khi không tách được | Wikipedia *Perceptron* | Wikipedia |
| MP69: nêu giới hạn của perceptron (XOR, connectedness); tác giả biết mạng nhiều layer tính được XOR | Wikipedia *Perceptrons (book)*, *Perceptron*; Wang & Raj §2.7 | Wikipedia + PDF (bài tổng quan) |
| Universal approximation: Cybenko 1989 (sigmoid), Leshno et al. 1993 (mọi activation không phải đa thức) | Wikipedia *Universal approximation theorem* | Wikipedia |
| Mọi số của chương (neuron, XOR, softmax, 101,770 parameter, activation, quiz) | `tools/numbers/ch01.py` | Tính lại |

### Ch.2 — Backpropagation (RHW86)
| Khẳng định | Nguồn | Trạng thái |
|---|---|---|
| Bài 1986 mô tả thủ tục điều chỉnh lặp lại các weight để giảm sai lệch giữa output thực và output mong muốn; các hidden unit học được đặc trưng (representation) hữu ích | RHW86, abstract (qua kết quả WebSearch); Schmidhuber 2015 §5.5 | Nguồn thứ cấp |
| Không khẳng định bài 1986 "phát minh" backprop (đã có tiền thân: Linnainmaa 1970 về reverse-mode differentiation, Werbos 1974 — luận án, bàn sơ bộ; áp dụng rõ cho NN: Werbos 1981, in 1982) | Schmidhuber 2015 (arXiv:1404.7828) §5.5; năm in 1982: Springer LNCIS 38 | PDF (bài tổng quan) |
| Momentum: update = −(learning rate)·gradient + α·(update trước), có trong bài 1986 | Wikipedia *Stochastic gradient descent*, mục Momentum (dẫn RHW86) | Nguồn thứ cấp |
| Chỉ số $w_{ji}$ = từ unit $i$ tới unit $j$ | Wikipedia *Backpropagation* (ghi chú trích RHW86) | Nguồn thứ cấp |
| Dạng chính xác của $x_j=\sum_i y_iw_{ji}$, unit logistic, $E=\tfrac12\sum_c\sum_j(y-d)^2$, ký hiệu ε, α | — | Kiến thức chuẩn, **cần bản gốc**. Chuỗi đạo hàm suy từ các công thức ấy thì đúng (kiểm bằng sai phân ở `tools/numbers/ch02.py`) |
| Ví dụ cây gia phả: mạng học vector đặc trưng (mã hoá phân tán) cho từng người, từng quan hệ | Hinton kể lại, trích ở Vu-Quoc & Humer §13.4; kết quả WebSearch | Nguồn thứ cấp |
| Ví dụ symmetry: rất ít hidden unit (hai). "Local minima" có thể có nhưng rất hiếm khi kẹt ở chỗ tệ | Kết quả WebSearch (bản tóm tắt trích lại bài), không mở được trang nguồn | Nguồn thứ cấp yếu, **nên xem bản gốc**; trang không nêu số unit cụ thể |
| Lịch sử: McCulloch–Pitts 1943, Rosenblatt 1958, Minsky–Papert 1969 (perceptron một layer; XOR chỉ là ví dụ, không quy hết cho XOR) | Schmidhuber 2015 §5.1, §5.5 (các mốc); XOR: Wang & Raj §2.7 | PDF (bài tổng quan) |
| Ví dụ số Ch.01–02 (neuron, XOR, softmax, GD $(w-3)^2$, ngưỡng η gồm η=1 và vùng dao động 0,5<η<1, line fit, backprop 1 neuron, finite-diff) | `tools/numbers/ch01.py`, `ch02.py` | Tính lại |

### Ch.3 — AlexNet
| Khẳng định | Nguồn | Trạng thái |
|---|---|---|
| 1,2 triệu ảnh huấn luyện, 1000 lớp (ILSVRC-2010) | AlexNet abstract, §2 | PDF |
| 60 triệu parameter, 650.000 neuron; 5 conv + 3 fully-connected; softmax 1000 lớp | abstract, §3.5 | PDF |
| ILSVRC-2010 test: top-1 37,5%, top-5 17,0%. Table 1: 47,1% / 28,2% (sparse coding) = **thắng cuộc thi 2010**; 45,7% / 25,7% (SIFT+FV) = **tốt nhất đã công bố** | §6, Table 1 | PDF |
| ILSVRC-2012: top-5 test 15,3% = **ensemble 7 CNN** (2 cái pre-train trên ImageNet Fall 2011, 15M ảnh / 22K lớp, thêm conv layer thứ 6, rồi "fine-tuning"); hạng 2: 26,2% | abstract, §6, Table 2 | PDF |
| **1 CNN** top-5 val 18,2%; Table 2: 18,2 / 16,4 / 16,6 / 15,3 | Table 2 | PDF |
| Pre-train ở đây là **supervised** pre-train; bài không dùng unsupervised pre-training (khác tinh thần GPT) | §6, §7 | PDF |
| Overfitting vẫn là "significant problem" dù 1,2M ảnh (không phải "dữ liệu đủ lớn để mạng không học thuộc") | §1, §4 | PDF |
| LRN giảm top-1/top-5 1,4%/1,2%; augmentation: crop 224 từ 256 + lật, PCA màu | §3.3, §4.1 | PDF |
| 96·11·11·3 = 34.848 weight ở conv1 | Tính lại | Tính lại |
| $150{,}528\times4096=616{,}562{,}688\approx617$ triệu weight nếu nối ảnh 224×224×3 vào 4096 neuron | `tools/numbers/ch03.py` | Tính lại |
| Câu "CNN lớn đầu tiên thắng ImageNet nhờ GPU" cần giới hạn "trên ImageNet": Cireşan et al. đã train CNN trên GPU trước (ref [5]) | §1 refs | PDF (flagged nhẹ) |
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
| ResNet 152 lớp, sâu gấp 8 lần VGG nhưng ít phức tạp hơn; ensemble (6 mô hình, 2 là 152-layer) top-5 test 3,57%, giải nhất ILSVRC 2015 | abstract, Table 5, §4.1 | PDF |
| ResNet-152 single model top-5 val 4,49% | Table 4 | PDF |
| 34-layer: 3,6 tỉ FLOPs (multiply-add) = 18% của VGG-19 (19,6 tỉ) | §3.3 | PDF |
| CIFAR-10: ResNet-110 6,43% error = **best of 5** (mean 6,61±0,16); ResNet-1202 (19,4M param) 7,93%, train error <0,1% — tệ hơn 110 lớp, tác giả cho là overfitting | Table 6, §4.2 | PDF |
| BN đảm bảo plain net có tín hiệu forward/backward khỏe; tác giả cho degradation **khó có thể do vanishing gradient**, nguyên nhân thật để nghiên cứu sau (phỏng đoán: hội tụ rất chậm) | §4.1 | PDF |
| "Học weight→0 dễ hơn học identity" là **giả thuyết** (hypothesize) của tác giả; "không thêm param" chỉ đúng với identity shortcut | §3.1–3.2 | PDF |
| Khi đổi số kênh: option A (zero-pad, không param) hoặc B (projection 1×1). Table 3 (top-1 val, 34-layer): plain 28,54; A 25,03; B 24,52; C 24,19; ResNet-50/101/152 (dùng B): 22,85 / 21,75 / 21,43 | §3.3, Table 3 | PDF |
| Bottleneck 1×1–3×3–1×1; identity quan trọng vì projection làm gấp đôi complexity | §4.1, Fig.5 | PDF |
| FLOPs: ResNet-50 3,8 tỉ; ResNet-152 11,3 tỉ < VGG-16/19 (15,3/19,6 tỉ); số 3,6 tỉ áp dụng cho cả plain-34 lẫn ResNet-34 | §3.3, §4.1, Fig.3 | PDF |
| Lập luận gradient qua Jacobian $I+\partial F/\partial x$ là của He et al. 2016 (*Identity Mappings*, arXiv:1603.05027), **không thuộc bài 2015**; chính xác cho pre-activation, khối gốc có ReLU sau phép cộng nên chỉ gần đúng | He et al. 2016 | Ngoài bài báo |
| Toán viz: $0{,}5^{20}=9{,}54\times10^{-7}$; $1{,}5^{20}=3325{,}26$ (mô hình vô hướng); residual $(1+g)^L\approx1+Lg$ (không phải ≈1 trừ khi $Lg$ nhỏ) | Tính lại | Tính lại |
| Transformer giữ residual quanh mọi sub-layer: LayerNorm(x+Sublayer(x)), cite ResNet; "2 residual mỗi layer" đúng cho decoder-only (decoder gốc có 3); "không có residual LLM rất khó train" là suy luận | Vaswani 2017 §3.1 | PDF + Ngoài bài ResNet (suy luận) |
| BatchNorm với conv: chuẩn hoá theo từng feature map, mỗi feature map một cặp $\gamma$, $\beta$ | Ioffe & Szegedy 2015 (arXiv:1502.03167) §3.2 | PDF (đọc thêm) |
| ResNet kết thúc bằng global average pooling + một layer fully-connected 1000 lớp; shortcut qua hai cỡ feature map dùng stride 2 (cả A và B) | ResNet §3.3 | PDF |

### Ch.4 — GAN
| Khẳng định | Nguồn | Trạng thái |
|---|---|---|
| Minimax $\min_G\max_D V(D,G)=\mathbb{E}_{x\sim p_{data}}[\log D(x)]+\mathbb{E}_{z\sim p_z}[\log(1-D(G(z)))]$ | Eq.(1) | PDF |
| $D^*_G(x)=p_{data}(x)/(p_{data}(x)+p_g(x))$ | Proposition 1, Eq.(2) | PDF |
| Cực tiểu toàn cục của $C(G)$ đạt khi và chỉ khi $p_g=p_{data}$, giá trị $-\log 4$; $C(G)=-\log 4+2\,\mathrm{JSD}(p_{data}\|p_g)$ | Theorem 1, Eq.(5)(6) | PDF |
| Tại cân bằng $D(x)=1/2$ | abstract, Fig.1(d) | PDF |
| Thay vì minimize $\log(1-D(G(z)))$ (bão hoà lúc đầu) thì maximize $\log D(G(z))$ — cùng điểm cố định, gradient mạnh hơn | §3 | PDF |
| Algorithm 1: k bước D rồi 1 bước G; thực nghiệm dùng k=1; dùng momentum; G-step trong Algorithm 1 là *giảm* $\log(1-D(G(z)))$ (minibatch noise mới); dạng maximize $\log D(G(z))$ là biến thể ở §3 (bài không nói đã dùng trong thí nghiệm) | Algorithm 1, §3 | PDF |
| "Helvetica scenario": G gom quá nhiều z về cùng một x, xảy ra khi train G quá nhiều mà không cập nhật D (tên "mode collapse" là thuật ngữ về sau) | §6 | PDF |
| Parzen log-likelihood: MNIST 225±2, TFD 2057±26 | Table 1 | PDF |
| Kết quả lý thuyết là trong không gian hàm (non-parametric, capacity vô hạn); không có đảm bảo cho MLP | §4 | PDF |
| Prop.2: hội tụ nếu D tối ưu mỗi bước và $p_g$ cập nhật đủ nhỏ (non-parametric) | §4.2 | PDF |
| Parzen window ước lượng có phương sai cao, kém ở nhiều chiều (tác giả tự nêu — không phải "bị phê bình" từ ngoài) | §5 | PDF |
| Datasets MNIST, TFD, CIFAR-10; D dùng maxout + dropout; G dùng ReLU/sigmoid | §5 | PDF |
| TFD: Stacked CAE 2110 > GAN 2057 — "at least competitive" trong bài nói về mẫu sinh ra (Figure 2, 3), không phải số Parzen | Table 1, §5 | PDF |
| Viz GAN ("lý tưởng"/"thực tế"): số liệu chạy lại Python khớp; C→−log4 = −1,3863; viz Realistic k=1 sụp do D học chậm hơn G (không phải do D bậc hai), về sau s bung và co lặp lại (đã chạy tới vòng 80,000); k=50: dao động tắt dần về s≈0.5 (chạy tới vòng 40,000) | Tính lại | Tính lại |
| DCGAN, WGAN, SN nhắm vào độ ổn định khi train; StyleGAN chỉ đổi G, "do not modify the discriminator or the loss function" | DCGAN abstract; WGAN abstract; SN-GAN abstract; StyleGAN §1 | PDF (đọc thêm) |
| "GAN có thể ghi nhớ dữ liệu nhỏ"; FID/IS, diffusion, "GAN khó train" | — | **Ngoài bài báo** (lịch sử về sau / nhận định chung) |

### Ch.5 — BPE / Tokenization
| Khẳng định | Nguồn | Trạng thái |
|---|---|---|
| Thuật toán BPE: lặp lại việc gộp cặp ký hiệu xuất hiện nhiều nhất; ví dụ đồ chơi {low:5, lower:2, newest:6, widest:3}, 10 merges — **corpus của code Algorithm 1**; Fig.1 dùng {low, lowest, newer, wider}; "low er·" là của Fig.1 (trên corpus của chương: lower→`low e r </w>`) | BPE Algorithm 1, Fig.1 | PDF + Tính lại (thứ tự merge chạy lại bằng Python, tie = first inserted; ví dụ tiếng Việt nha/nhanh/nhan cũng khớp) |
| Từ OOV "lower" được tách thành "low er·" | BPE §3.2, Fig.1 | PDF |
| Kết quả: tới +1,1 / +1,3 BLEU so với back-off dictionary; ký tự lạ vẫn có thể xuất hiện (footnote 3) — byte-level BPE giải quyết | BPE abstract, fn.3 | PDF |
| One-hot×E, V×d; embedding 617,6M (0,35%); cos(vua,nữ hoàng)=0,894, cos(vua,táo)=−0,949 | Tính lại | Tính lại |
| Tied embeddings | Transformer §3.4; GPT-1 Eq.(2) | PDF |
| WordPiece: giống BPE nhưng chọn cặp theo likelihood của mô hình ngôn ngữ thay vì tần suất | GNMT §4.1; Kudo 2018 §3.2 và fn. 2 | PDF (đọc thêm) |
| Unigram LM: bắt đầu từ vocabulary lớn, chạy EM rồi bỏ dần subword làm likelihood giảm ít nhất | Kudo 2018 §3.2 | PDF (đọc thêm) |
| GloVe (2014): vector học từ thống kê đồng xuất hiện | Wikipedia | Nguồn thứ cấp |
| Transformer dùng BPE ~37000 token (EN-DE), word-piece 32000 (EN-FR) | Transformer §5.1 | PDF |
| GPT-1 dùng BPE với 40.000 merges | GPT-1 §4.1 | PDF |
| GPT-3 dùng cùng tokenization "reversible" như GPT-2; dùng lại "byte-level BPE tokenizer of GPT-2" | GPT-3 §2.1, §3.3 | PDF |
| Từ vựng GPT-2/GPT-3 có 50.257 token = 256 byte + ~50k merge + 1 special (byte-level BPE; GPT-2 paper §2.2) — con số này **không có trong bài GPT-3** | GPT-2 §2.2–2.3 (từ điển byte 256, tổng 50.257); phép tách theo mã nguồn: tiktoken `gpt2` có `explicit_n_vocab` 50257 và một special token ở id 50256, còn lại 50.256 = 256 byte + 50.000 merge | PDF (đọc thêm) + Mã nguồn |
| Chú thích 3 nêu hai trường hợp "unknown": ký tự lạ, và ký hiệu mà mọi lần xuất hiện đã bị gộp vào ký hiệu lớn hơn; Fig.1 có bốn luật: r·, lo, low, er· | BPE §3.2 fn.3, Fig.1 | PDF |
| Từ điển gốc theo Unicode cần hơn 130.000 ký hiệu, theo byte chỉ 256 | GPT-2 §2.2 | PDF (đọc thêm) |
| Phép loại suy vua − đàn ông + phụ nữ ≈ nữ hoàng; loại từ đầu vào khi tìm từ gần nhất ("we discard the input question words") | word2vec, arXiv:1301.3781, §1, §4 | PDF (đọc thêm) |
| SentencePiece xử lý dấu cách như ký hiệu thường (▁, U+2581) | arXiv:1808.06226, §3 | PDF (đọc thêm) |
| Word embedding pre-trained là "the most compelling evidence" cho học không giám sát | GPT-1 §1 | PDF |

### Ch.6 — Transformer
| Khẳng định | Nguồn | Trạng thái |
|---|---|---|
| $\mathrm{Attention}(Q,K,V)=\mathrm{softmax}(QK^\top/\sqrt{d_k})V$ | Eq.(1) | PDF |
| Lý do chia $\sqrt{d_k}$: nếu thành phần q,k độc lập, mean 0, var 1 thì $q\cdot k$ có var $d_k$ (mô phỏng $d_k=64$ → 63,77 ≈ 64). "Softmax bão hoà, gradient rất nhỏ" là **phỏng đoán của tác giả** ("We suspect") | §3.2.1, footnote 4 | PDF + kiểm mô phỏng |
| Multi-head: h=8, $d_k=d_v=d_{model}/h=64$; $d_{model}=512$, $d_{ff}=2048$, N=6 (base) | §3.2.2, §3.3, Table 3 | PDF |
| Big: $d_{model}=1024$, $d_{ff}=4096$, h=16, $P_{drop}=0{,}3$, 213M param; base 65M | Table 3 | PDF |
| Mask trong decoder: đặt $-\infty$ cho kết nối "nhìn tương lai" | §3.2.3 | PDF |
| FFN$(x)=\max(0,xW_1+b_1)W_2+b_2$ | Eq.(2) | PDF |
| Positional encoding sin/cos, bước sóng từ $2\pi$ đến $10000\cdot2\pi$; learned positional embedding cho kết quả gần như nhau | §3.5, Table 3 row (E) | PDF |
| Self-attention O(n²·d) mỗi lớp, O(1) phép tuần tự; RNN O(n·d²), O(n) tuần tự | Table 1 | PDF |
| WMT14 EN-DE 28,4 BLEU (big), hơn kết quả tốt nhất trước (kể cả ensemble) >2 BLEU; base 27,3 | abstract, Table 2 | PDF |
| WMT14 EN-FR big **single model**: abstract & Table 2 ghi 41,8; §6.1 ghi 41,0 (mâu thuẫn nội bộ trong bản v7); big EN-FR dùng $P_{drop}=0{,}1$ | abstract, Table 2, §6.1 | PDF |
| Base: 100K bước ≈ 12 giờ (0,4 s/bước); big: 300K bước ≈ 3,5 ngày (1,0 s/bước), 8 GPU P100 | §5.2, §6.1 | PDF |
| Adam β1=0,9, β2=0,98, ε=1e-9; lrate $=d_{model}^{-0.5}\min(step^{-0.5}, step\cdot warmup^{-1.5})$, warmup 4000 | §5.3 | PDF |
| Residual dropout 0,1 (cũng áp lên tổng embedding+PE); label smoothing 0,1 (hại perplexity, tốt BLEU/accuracy) | §5.4 | PDF |
| Mỗi sub-layer: LayerNorm(x + Sublayer(x)) (post-LN); mask decoder −∞; output embedding lệch 1 vị trí; embedding ×$\sqrt{d_{model}}$, chia sẻ weight | §3.1, §3.2.3, §3.4 | PDF |
| Self-attention nhanh hơn recurrent khi n<d (Table 1); O(log_k n) chỉ cho dilated conv | §4, Table 1 | PDF |
| Bài chỉ có kiến trúc encoder–decoder; decoder-only (GPT), BERT, learned positions của GPT **không thuộc bài này** | — | Ngoài bài báo |
| Ví dụ PE d=4, pos=1 (0,841; 0,540; 0,010; 1,000), ví dụ 3 token có/không mask, heatmap đặt tay ("nó→mèo" là số đặt tay), đếm param (3,15M/encoder layer; GPT-3 ≈174,6B; "2/3 param ở FFN" chỉ khi $d_{ff}=4d_{model}$) | Tính lại | Tính lại |
| GPT-2/GPT-3 dùng pre-normalization ("ổn định hơn" là nhận định chung, không thuộc bài Transformer 2017) | GPT-3 §2.1 | PDF + Ngoài bài báo (Transformer) |
| Chi phí train EN-DE: big $2{,}3\cdot10^{19}$ = GNMT+RL; ConvS2S Ensemble $7{,}7\cdot10^{19}$, GNMT+RL Ensemble $1{,}8\cdot10^{20}$; base $3{,}3\cdot10^{18}$ ("a small fraction" trong abstract là so với *best models*) | abstract, Table 2 | PDF |
| RNN tuần tự; ByteNet, ConvS2S tính song song mọi vị trí nhưng số phép tính tăng theo khoảng cách | §1, §2 | PDF |
| Pre-LN train được không cần giai đoạn warmup | Xiong et al. 2020, arXiv:2002.04745, abstract, §1 | PDF (đọc thêm) |
| Table 2 còn các dòng trang lược bỏ: ByteNet, Deep-Att + PosUnk (đơn, ensemble), GNMT + RL Ensemble | Table 2 | PDF |
| Pre-LN có từ GPT-2: LayerNorm chuyển lên đầu mỗi sub-block, thêm một LayerNorm cuối | GPT-2 §2.3 | PDF (đọc thêm) |
| Modern variants: RoPE xoay query, key theo vị trí; RMSNorm bỏ bước trừ trung bình; SwiGLU là FFN có cổng dùng Swish; FlashAttention cho kết quả chính xác, chỉ sắp lại phép đọc ghi bộ nhớ | RoPE §3; RMSNorm §4; SwiGLU Eq. 6; FlashAttention abstract, §3 | PDF (đọc thêm) |

### Ch.7 — Pre-training (GPT-1, GPT-3)
| Khẳng định | Nguồn | Trạng thái |
|---|---|---|
| Mục tiêu LM: $L_1(\mathcal U)=\sum_i\log P(u_i\mid u_{i-k},\dots,u_{i-1};\Theta)$ | GPT-1 Eq.(1) | PDF |
| Fine-tune: $L_3=L_2+\lambda L_1$, λ=0,5 | GPT-1 Eq.(5), §4.1 | PDF |
| BooksCorpus >7.000 cuốn sách chưa xuất bản | GPT-1 §4.1 | PDF |
| 12 lớp decoder-only, 768 chiều, 12 head, FFN 3072; Adam max lr 2,5e-4; 100 epoch, minibatch 64 × 512 token; GELU | GPT-1 §4.1 | PDF |
| Fine-tune: lr 6,25e-5, batch 32, 3 epoch thường đủ, dropout classifier 0,1 | GPT-1 §4.1 | PDF |
| SOTA 9/12 tác vụ; +8,9% Story Cloze, +5,7% RACE, +1,5% MultiNLI | GPT-1 abstract | PDF |
| Bỏ pre-training → giảm 14,8 **điểm** trung bình (74,7→59,9; tương đối ≈19,8%; bài ghi "14.8%" — diễn đạt lỏng); thay Transformer bằng LSTM → giảm 5,6 điểm trung bình; aux-LM giúp tập lớn (NLI, QQP) (Table 5; "w/o aux LM" avg 75,0 > full 74,7) | GPT-1 §5, Table 5 | PDF |
| Input transformations: start/end token, delimiter cho entailment, similarity cả hai thứ tự cộng element-wise, QA [z;q;$;a_k] | GPT-1 §3.3 | PDF |
| Zero-shot heuristics: CoLA, RACE, DPRD theo log-prob **trung bình** mỗi token (DPRD thay đại từ bằng hai danh từ ứng viên), SST-2 thêm "very"; LSTM phương sai cao hơn | GPT-1 §5 | PDF |
| Perplexity 18,4 | GPT-1 §4.1 | PDF |
| Eq.(2): $h_0=UW_e+W_p$, softmax($h_nW_e^\top$); Eq.(3)–(5); warmup 2000 + cosine, init N(0;0,02), learned position embedding; fine-tune warmup 0,2% | GPT-1 §3.1–3.2, §4.1 | PDF |
| GPT-1 ≈117M parameter | **Không có trong bài báo**; chúng tôi tính lại ≈116,4M (84.934.656 + 31.087.104 + 393.216 = 116.414.976; bỏ qua bias/LayerNorm); vocab 40.478 cũng không có trong bài (40.000 merge + 477 ký tự cơ sở + `<unk>`; đếm được đúng 40.478 mục trong `encoder_bpe_40000.json` của mã nguồn GPT-1) | Tính lại + Mã nguồn |
| GPT-3: 175B parameter, lớn hơn 10× mọi LM non-sparse trước đó; không cập nhật gradient khi few-shot | GPT-3 abstract | PDF |
| 8 kích cỡ 125M → 175B; 175B: 96 lớp, $d_{model}$ 12288, 96 head, $d_{head}$ 128, batch 3,2M token, lr 0,6e-4; tất cả train 300B token. Table 2.1 ghi $d_{model}$ của 13B = 5140 (40×128 = 5120 → nhiều khả năng lỗi in: Table D.1 ghi 12,850M parameter, tính với 5120 ra 12,851M, với 5140 ra 12,950M) | GPT-3 Table 2.1, D.1 | PDF + Tính lại |
| Context window $n_{ctx}=2048$; few-shot K thường 10–100 | GPT-3 §2 | PDF |
| Dữ liệu: Common Crawl lọc 410B token (60%), WebText2 19B (22%), Books1 12B (8%), Books2 55B (8%), Wikipedia 3B (3%); epoch in trong bài 0.44 / 2.9 / 1.9 / 0.43 / 3.4. Tỉ lệ cộng lại 101%; nhân ra WebText2 ≈ 3.5, không khớp 2.9 in trong bài | GPT-3 Table 2.2 | PDF + Tính lại |
| Compute GPT-3 175B: 3,14e23 FLOPs ≈ 3640 PF-days | GPT-3 Table D.1 | PDF (+ kiểm 6ND = 3,15e23; bài nhân với 174,600M parameter nên ra 3,14e23) |
| Kiến trúc như GPT-2 nhưng xen kẽ dense và locally banded sparse attention | GPT-3 §2.1 | PDF |
| TriviaQA: 64,3% zero-shot, 68,0% one-shot, 71,2% few-shot | GPT-3 §3.1.2, Table 3.3 (cũng abstract/§1) | PDF |
| Khoảng cách 0S/1S/FS **thường** tăng theo kích thước (không phải luôn luôn) | GPT-3 §1, Fig 1.2–1.3 | PDF |
| TriviaQA theo kích thước: few-shot trừ zero-shot = 15,7 điểm ở 13B (57,5 − 41,8), 6,9 điểm ở 175B (71,2 − 64,3); K = 64 | GPT-3 Table H.1 | PDF + Tính lại |
| Mục tiêu LM phụ trợ khi fine-tune: tổng quát hoá tốt hơn, hội tụ nhanh hơn | GPT-1 §3.2 | PDF |
| GPT-2 (2019): 1,5B parameter, zero-shot không fine-tune | GPT-2 abstract | PDF (đọc thêm) |
| BERT (2018): che ngẫu nhiên 15% token rồi đoán lại, nhìn cả hai phía | BERT §3.1 | PDF (đọc thêm) |
| Lối tắt (residual) có ở mọi sub-layer của Transformer | Transformer §3.1 | PDF |
| Lỗi lọc làm sót overlap train/test (contamination), không retrain | GPT-3 §2.2, §4 | PDF |
| Giới hạn: WiC, ANLI ≈ ngẫu nhiên khi few-shot; lặp, thiếu mạch lạc | GPT-3 §5 | PDF |
| Bảng softmax/temperature: T=0,5 (0,979; 0,018; 0,002; 0,001); T=1 (0,823; 0,111; 0,041; 0,025); T=2 (0,567; 0,208; 0,126; 0,098); loss −ln 0,823 = 0,195; ln 50257 = 10,82 | Tính lại | Tính lại |
| Số học: 100% cộng 2 chữ số, 80,2% cộng 3 chữ số (few-shot) | GPT-3 §3.9.1 | PDF |
| Người đoán tin tức do GPT-3 175B viết chỉ đúng ~52% (bài ~200 từ, Table 3.11; bài ~500 từ cũng ~52%, Table 3.12) | GPT-3 Table 3.11–3.12 | PDF |
| Ước lượng tham số $N\approx12\,n_{layer}d_{model}^2$ → 96·12·12288² ≈ 173,9B (+0,62B embedding) | Kaplan Eq.(2.1); Tính lại | Tính lại |

### Ch.8 — Scaling laws
| Khẳng định | Nguồn | Trạng thái |
|---|---|---|
| $L(N)=(N_c/N)^{\alpha_N}$, $\alpha_N\approx0{,}076$, $N_c\approx8{,}8\times10^{13}$ | Kaplan Eq.(1.1) | PDF |
| $L(D)=(D_c/D)^{\alpha_D}$, $\alpha_D\approx0{,}095$, $D_c\approx5{,}4\times10^{13}$ (early stopping, mô hình lớn) | Kaplan Eq.(1.2) | PDF |
| $L(N,D)=[(N_c/N)^{\alpha_N/\alpha_D}+D_c/D]^{\alpha_D}$; khớp chung: $\alpha_D=0{,}103$, $N_c=6{,}4\times10^{13}$, $D_c=1{,}8\times10^{13}$ | Kaplan Eq.(1.5), §4.2 Table 2 | PDF |
| Dải đo: N 768→1,5B, D 22M→23B token; bảng L(N) ở 1e10, 1e11 là **ngoại suy**; luật dự đoán chững ở N*≈1e12, L*≈1,7 | Kaplan §3, §6.3, Eq.(6.8) | PDF |
| Mỗi 10× compute: ~5× N và ~2× D (Kaplan Fig.14); 10^0,73=5,37, 10^0,27=1,86; "×5,5 / ×1,8" là cách diễn đạt của Chinchilla | Kaplan Fig.14; Chinchilla §1 | PDF |
| Hình dạng ít ảnh hưởng chỉ khi N cố định (vài %), loại trừ <2 layer; batch tối ưu ~luỹ thừa của loss, 1–2M token; $N_c,D_c$ không có ý nghĩa cơ bản | Kaplan §3.1, Fig.5, §1.1, Eq.(1.4), §4.1 | PDF |
| Bảng L(N): 4,016 / 2,830 / 2,376 / 1,994 / 1,674; ×10 → ×0,8395; $8^{0,74}=4{,}66$ | Tính lại | Tính lại |
| Bài **không** nói kết quả là cơ sở để quyết định train GPT-3; chỉ "khớp với cách GPT-3 được train" (300B/175B ≈ 1,7 token/param là suy ra) | — | Ngoài bài báo (suy ra) |
| $L(C_{min})=(C_c^{min}/C_{min})^{\alpha_C^{min}}$, $\alpha\approx0{,}050$, $C_c\approx3{,}1\times10^8$ PF-day | Kaplan Eq.(1.3) | PDF |
| Nhân đôi N → loss nhân $2^{-0.076}=0{,}95$ | Kaplan §1.2 | PDF |
| Xu hướng kéo dài >7 bậc độ lớn (abstract) / 6 bậc cho N, 8 bậc cho C, chỉ ~2 bậc cho D (§1.2); bài không nêu số lượng mô hình ("hàng trăm" là không có trong bài) | Kaplan abstract, §1.1–1.2 | PDF |
| Phụ thuộc yếu vào hình dạng (depth vs width) | Kaplan §1.1 | PDF |
| $N\propto C_{min}^{0.73}$, $B\propto C^{0.24}$, $S\propto C^{0.03}$; $D\sim C^{0.27}$ | Kaplan Eq.(1.7)-(1.8), (6.1)-(6.2), §1.1 | PDF |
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
| "~20 token / parameter" | **Không phải câu chữ trong bài** (bài không bao giờ nói "20"); suy ra từ Table 3 (20,2; 20,5; 22,4; 21,1) và 1,4T/70B = 20 | Tính lại, ngoài bài báo (quy tắc ngón tay cái suy ra) |
| Cực tiểu của Eq.(10) với hệ số in trong bài tại 5,76e23 FLOPs: N=32,2B, D=2,98T, L=1,931, a=β/(α+β)=0,452. Bài ghi ~40B (Fig 4) và a=0,46 (Table 2): lệch **do làm tròn hệ số**. Hệ số chưa làm tròn (α=0,33917, β=0,28491, E=1,6934, A=406,40, B=410,72) cho N=40,4B, D=2,38T, D/N≈59, a=0,4565. Loss phẳng gần cực tiểu (30–70B trong ~0,007) | Comment trong `main.tex` của arXiv:2203.15556v1 (App. D.2); Besiroglu et al. 2024 §3.1 | PDF + nguồn TeX + Tính lại |
| N tối ưu tại ngân sách Gopher: Approach 1 / 2 / 3 = 67B / ~63B / 40B | Table 3, A3, Fig 4 | PDF |
| Phê bình Kaplan: số token cố định và LR schedule cố định cho mọi mô hình (cosine tới 130B token → ước lượng loss quá cao cho D nhỏ); mô hình của Kaplan chủ yếu <100M param | Chinchilla §2 | PDF |
| Vì sao Kaplan và Chinchilla lệch nhau (bài sau): đếm parameter không tính embedding + quy mô nhỏ (mô phỏng: số mũ 0,74 với hệ số gốc của Chinchilla, 0,78 với hệ số Epoch AI = Besiroglu et al. khớp lại; đếm đủ: 0,46 và 0,51) | Pearce & Song 2024, Eq. 9–10, 21–22, Fig.1 | PDF (đọc thêm) |
| Như trên: compute của layer cuối, warmup quá dài với mô hình nhỏ, optimizer chỉnh theo quy mô; learning rate decay không cốt yếu | Porian et al. 2024, abstract, §3.3–3.4 | PDF (đọc thêm) |
| Approach 3 khớp trên mọi loss cuối của Approach 1 và 2 (không độc lập về dữ liệu) | Chinchilla §3.3 | PDF |
| Bước khớp của Approach 3 dừng trước khi hội tụ; khớp lại thì phù hợp Approach 1/2 | Besiroglu et al. 2024, abstract | PDF (đọc thêm) |
| "Cải thiện đột ngột theo quy mô" một phần có thể do cách chọn thước đo | Schaeffer et al. 2023, abstract | PDF (đọc thêm) |
| Gopher: 6,31e23 FLOPs theo bài gốc (6,31E+08 PFLOPs, tính cả rematerialisation); Chinchilla dùng 5,76e23 | Rae et al. 2021, phụ lục (bảng compute); Chinchilla App. F | PDF (đọc thêm) |
| Bản NeurIPS 2022 của Chinchilla mang tên *An empirical analysis of compute-optimal large language model training* | papers.nips.cc 2022, hash c1e2faff… | Trang kỷ yếu |
| Bài text §3.4 ghi 175B ↔ 4,41e24 FLOPs, >4,2T token; 280B ↔ 6,8T; Table 3 ghi 3,85e24, 3,7T, 5,9T — chương dùng Table 3 | §3.4 vs Table 3 | PDF (mâu thuẫn nội bộ) |
| Tính lại 6ND: GPT-3 3,15e23 (N tối ưu 24,5B); L(175B,300B)=2,002; L(280B,300B)=1,993; L(70B,1,4T)=1,937; C=1e21 → N tối ưu 1,8B (20 token/param: 2,9B; Approach 1 §D.4: 2,86B) | Tính lại | Tính lại |
| 6ND: Chinchilla 5,88e23; Gopher 5,04e23 (bài Chinchilla dùng 5,76e23) | Tính lại | Tính lại |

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
| FLAN/T0: 73,4% / 26,8% (T0) / 29,8% (FLAN) = **win rate so với baseline SFT**, không phải đối đầu trực tiếp; head-to-head InstructGPT thắng 78% / 79% | §1, §4.2 | PDF |
| PPO-ptx giảm phần lớn alignment tax nhưng vẫn tụt trên DROP, SQuAD v2, dịch; vượt HellaSwag | §4.2, Fig.29 | PDF |
| Hallucination 21% vs 41% là **closed-domain**; RM 6B (175B không ổn định); SFT dropout 0,2, cosine; PPO là bandit, value init từ RM, KL per-token | §1, §3.5, App.C | PDF |
| Bảng toy KL-regularized β=1: D = 0,013 (không phải 0,014); nhận định "so sánh nhất quán hơn chấm điểm tuyệt đối" là chung (Stiennon 2020) | Tính lại | Tính lại / Ngoài bài báo |
| PPO-clip (ρ, ε≈0,2), LoRA, GPT-1: không thuộc bài InstructGPT — kiểm ở báo cáo tương ứng | — | Ngoài bài báo |
| Nghiệm tối ưu của bài toán KL-regularized: $\pi^*\propto\pi_{ref}\exp(r/\beta)$ — derivation chuẩn, **không thuộc bài InstructGPT** (bài dùng PPO xấp xỉ) | Kết quả chuẩn (ví dụ: Rafailov et al. 2023, DPO) | Kiến thức chung, ngoài bài báo + Tính lại ví dụ |
| LoRA: $W_0+BA$, giảm số tham số train **tới** 10.000× (checkpoint 350GB→35MB) và bộ nhớ GPU 3× (GPT-3 175B); B khởi tạo 0, A Gauss, $r\ll\min(d,k)$, hệ số α/r; ví dụ 12288², r=8: 196.608 vs 150.994.944 = 768× | LoRA abstract, §4.1 | PDF + Tính lại |
| PPO-clip: tỉ số ρ, ε = 0.2; clip bỏ lợi ích khi đẩy ρ ra ngoài khoảng, min cho cận dưới | Schulman 2017 §3, Eq. 7 | PDF |
| Prompt SFT train: 11,295 do người gán nhãn viết, 1,430 từ khách hàng API | InstructGPT App. A.3, Table 6 | PDF |
| Bước 2 và 3 có thể lặp lại; compute: PPO-ptx 175B 60 petaflop/s-day so với GPT-3 3,640 | InstructGPT §3.1; §5.1 | PDF |
| LoRA 10,000×: r = 4, chỉ ma trận query và value; VRAM khi train 1.2 TB → 350 GB; throughput 43.1 so với 32.5 token/s mỗi V100; 100 bản: 354 GB so với 35 TB | LoRA §4.2, chú thích 4, 5 | PDF |
| LoRA trên GPT-3 175B, 4.7M parameter so với fine-tune đủ: WikiSQL 73.4 / 73.8 (±0.5), MNLI-m 91.7 / 89.5, SAMSum R1 53.8 / 52.0 | LoRA Table 4 | PDF |
| LoRA, MultiNLI, query + value: r = 1 → 91.3, r = 64 → 91.4; r nhỏ không chắc đủ cho mọi tác vụ (ví dụ đổi ngôn ngữ) | LoRA Table 6, chú thích 6 | PDF |
| Giả thuyết phần thay đổi của weight có hạng thấp; cộng BA vào W0 nên không thêm độ trễ | LoRA §4.1 | PDF |
| PPO: policy gradient dùng lại một lô nhiều bước hay gây cập nhật quá lớn; TRPO phức tạp hơn | PPO §1, §2.1 | PDF |
| PPO, 7 tác vụ MuJoCo: clip ε = 0.2 → 0.82; KL tốt nhất 0.74 (adaptive, d_targ = 0.01); không clip, không phạt −0.39 | PPO Table 1 | PDF |
| PPO, 49 game Atari, số game thắng (A2C / ACER / PPO / hoà): cả quá trình 1 / 18 / 30 / 0; 100 episode cuối 1 / 28 / 19 / 1 | PPO Table 2 | PDF |
| Phạt KL từng token là của InstructGPT; điểm RM chỉ có ở cuối câu | InstructGPT §3.5; Stiennon et al. 2020, chú thích 8 | PDF |
| GPT-1 fine-tune trên tập từ ≈5.7k (STS-B) tới ≈550k (SNLI) ví dụ | GPT-1, phần kết quả | PDF |

### Ch.10 — KV cache, Quantization, MoE
| Khẳng định | Nguồn | Trạng thái |
|---|---|---|
| Bộ nhớ KV cache = 2 × n_layer × n_kv_head × d_head × bytes/phần tử mỗi token; attention vẫn O(n) mỗi bước | Suy từ định nghĩa attention | Tính lại |
| GPT-3 175B, fp16: 4.718.592 B/token; 2048 token ≈ 9,66 GB (10⁹ byte; = 9,0 GiB) / chuỗi; 4096 → 19,3 GB. Cấu hình 80L×64h×128: 2,62 MB/token; 80L×8×128 (kiểu Llama 2 70B): 0,328 MB/token | Tính lại từ Table 2.1; Llama 2 70B có 80 layer, 64 head, 8 KV head: `sku_list.py` của llama-models (bài chỉ ghi 8 KV projection, A.2.1) | Tính lại + Mã nguồn |
| Quantization tính lại: absmax scale 8-bit 0,003937, 4-bit 0,0714, 2-bit 0,5; ví dụ outlier 4-bit q=[0,0,0,7,0,0,0,0]; 13B INT4 = 6,5 GB; "giảm 1 bit thì scale gần gấp đôi" chỉ xấp xỉ | Tính lại | Tính lại |
| MQA dùng 1 key-value head (cache giảm H lần) | MQA §3; GQA §2.2 | PDF |
| MQA, WMT14 EN-DE trên TPUv2: decode 46 → 3.8 µs/token (greedy); BLEU test beam 4: 28.5 so với 28.4; ln(PPL) dev 1.439 so với 1.424 | MQA Table 1, 2, §4.3 | PDF |
| Số expert được chọn mỗi token ở mô hình mới: DeepSeek-V3 chọn 8 trong 256 | arXiv:2412.19437 §4.2 | PDF |
| GQA: số KV head trung gian, uptrain từ MHA checkpoint (mean-pool KV head) với ~5% compute pre-train; chất lượng gần MHA, tốc độ gần MQA | GQA abstract, §3 | PDF |
| LLM.int8(): giảm một nửa bộ nhớ so với 16-bit, không suy giảm tới 175B; outlier features xuất hiện có hệ thống từ ~6,7B; vector-wise quantization + mixed-precision decomposition: ≈0,1% chiều là outlier (giữ 16-bit), phần còn lại 8-bit | LLM.int8 abstract, §1 | PDF |
| AWQ là weight-only, bảo vệ các kênh weight quan trọng; SmoothQuant là W8A8 | arXiv:2306.00978, 2211.10438 | Abstract |
| LLM.int8() không nhanh hơn 16 bit: BLOOM-176B, 8 A100, batch 1: 253 so với 239 ms/token | LLM.int8() App. D.2, Table 6 | PDF |
| Làm tròn đơn giản (RTN), perplexity WikiText2: OPT-175B 8.34 → 10.54 (4 bit) → 7.3e3 (3 bit); BLOOM-176B 8.11 → 8.37 → 571 | GPTQ Table 3, 4 | PDF |
| Điều kiện tăng tốc GPTQ: 3 bit trên 1 A100 so với FP16 trên 5 GPU (3.25×); 3 bit trên 2 A6000 so với FP16 trên 8 GPU (4.5×) | GPTQ §4, Table 6 | PDF |
| GPTQ: one-shot PTQ dựa trên thông tin bậc hai (OBQ); lượng tử 175B xuống 3–4 bit trong ~4 GPU-giờ, chạy trên 1 GPU, suy giảm không đáng kể; tăng tốc ~3,25× (A100), ~4,5× (A6000) | GPTQ abstract | PDF |
| Sparsely-gated MoE (LSTM): noisy top-k gating, đến 137B param, >1000× capacity; loss importance $w_{imp}\cdot CV(\text{Importance})^2$ **và** loss load $w_{load}\cdot CV(\text{Load})^2$; EN-DE 26,03 BLEU | SG-MoE abstract, §2.1, §4 | PDF |
| Switch: top-1 routing; capacity = token/expert × factor, token tràn đi qua residual; aux loss $\alpha N\sum_i f_iP_i$ (bằng α khi đều; không phải mức sàn: f và P lệch ngược chiều thì có thể nhỏ hơn α), α=1e-2; **tới** 7× nhanh hơn **T5-Base/Large** với cùng tài nguyên tính toán; đến 1,6T param | Switch §2.1–2.2, abstract | PDF |
| Mixtral 8x7B: 8 expert SwiGLU/lớp, router top-2 (softmax trên 2 logit); 47B param tổng, 13B active / token; expert chọn theo cú pháp hơn chủ đề (§5, Fig 7–8) | Mixtral abstract, §2, §5 | PDF |

## Script tính lại
Chạy được trong repo: `python3 llm-foundations/tools/verify-numbers.py [NN …]` (mỗi chương một file `tools/numbers/chNN.py`): tính lại từ đầu và đối chiếu với chữ trong `data/`.

Script verify bổ sung trong phiên fact-check (scratchpad): `v/bpe.py` (Algorithm 1 nguyên bản), `chk.py` (ch.10), và script cho ch.01–02, 08 (Eq.10 minimisation).

Các ví dụ số (neuron, gradient descent, backprop, convolution, BPE, attention, temperature, scaling laws, RM loss, KL-optimum, KV cache, quantization, router MoE) được tính bằng các script Python trong scratchpad của phiên soạn (verify.py, verify2.py, verify3.py, verify4.py, gan2.py). Kết quả đã chép vào từng chương; mỗi khối `viz` ghi lại công thức để có thể tính lại trong trình duyệt.
