# Outline — LLM Foundations (khoá học "Hiểu LLM từ con số 0")

## 1. Người học & năng lực đầu ra

**Người học chính:** học sinh THCS/THPT (biết cộng trừ nhân chia, số âm, phần trăm, đồ thị hàm số đơn giản; chưa cần biết đạo hàm hay ma trận). **Người học phụ:** kỹ sư/chuyên gia muốn ôn lại và triển khai — đọc tầng L3.

**Sau khoá học, người học làm được (quan sát được):**
1. Tính tay output của một neuron và giải thích vì sao cần activation phi tuyến (ví dụ XOR).
2. Dự đoán learning rate quá nhỏ / vừa / quá lớn sẽ làm gradient descent chậm, nhanh hay phân kỳ trên một hàm bậc hai; tính tay gradient của một neuron bằng chain rule.
3. Tính tay một phép convolution 3×3 và giải thích vì sao residual connection giúp train mạng sâu.
4. Mô tả trò chơi Generator–Discriminator và chỉ ra $D=1/2$ ở điểm cân bằng.
5. Chạy tay vài bước BPE; giải thích embedding là "tra bảng vector" và đo độ giống bằng cosine similarity.
6. Tính tay một lần self-attention (3 token, 2 chiều), có/không causal mask; vẽ lại luồng dữ liệu qua một Transformer block.
7. Giải thích pre-training = dự đoán token tiếp theo; dự đoán ảnh hưởng của temperature; phân biệt zero/one/few-shot với fine-tuning.
8. Dùng quy tắc ~20 token/parameter để ước lượng mô hình compute-optimal và giải thích khác biệt Kaplan vs Chinchilla.
9. Mô tả 3 bước RLHF, tính loss của reward model cho một cặp, giải thích vai trò của hệ số KL β.
10. Ước lượng bộ nhớ weight theo số bit và bộ nhớ KV cache; giải thích vì sao MoE có "nhiều tham số nhưng ít tính toán mỗi token".

**Ngoài phạm vi:** RNN/LSTM chi tiết, diffusion model, chi tiết hệ thống phân tán, chứng minh hội tụ của SGD/PPO, đánh giá an toàn AI nói chung.

## 2. Ghi chú về xếp hạng sao
Sao (★) là **mức ưu tiên học nếu mục tiêu là hiểu LLM**, không phải xếp hạng tầm quan trọng với toàn ngành AI (ví dụ CNN và GAN cực kỳ quan trọng với thị giác máy tính và sinh ảnh, nhưng chỉ ★3/★2 ở đây).

| Khái niệm | ★ | Chương |
|---|---|---|
| Neural Network | ★★★★★ | 01 |
| Gradient Descent | ★★★★★ | 02 |
| Backpropagation | ★★★★★ | 02 |
| CNN / AlexNet | ★★★☆☆ | 03 |
| (ResNet — residual connection) | (phụ trợ, cần cho Transformer) | 03 |
| GAN | ★★☆☆☆ | 04 |
| Tokenization | ★★★★★ | 05 |
| Embedding | ★★★★★ | 05 |
| Self-Attention | ★★★★★ | 06 |
| Transformer | ★★★★★ | 06 |
| Pre-training | ★★★★★ | 07 |
| Scaling Laws | ★★★★☆ | 08 |
| Fine-tuning | ★★★★☆ | 09 |
| Reinforcement Learning | ★★★★☆ | 09 |
| KV Cache | ★★★★☆ | 10 |
| Quantization | ★★★★☆ | 10 |
| Mixture of Experts (MoE) | ★★★★☆ | 10 |

## 3. Danh sách chương (dễ → khó)

| # | Slug | Nav title (EN) | Phụ đề (VI) | Khái niệm | Bài báo |
|---|---|---|---|---|---|
| 00 | `home` | Roadmap | Bản đồ khoá học | — | timeline 10 bài |
| 01 | `neural-network` | Neural Network | Neuron nhân tạo: cộng có trọng số rồi "bật/tắt" | Neural Network | (nền tảng, không có bài riêng) |
| 02 | `learning` | Gradient Descent & Backprop | Học từ sai số | Loss, Gradient Descent, Backpropagation | RHW86 |
| 03 | `cnn-resnet` | CNN, AlexNet & ResNet | Nhìn ảnh bằng bộ lọc, đi sâu bằng lối tắt | CNN, AlexNet, Residual connection | AlexNet 2012, ResNet 2015 |
| 04 | `gan` | GAN | Hai mạng thi đấu để tạo dữ liệu mới | GAN | GAN 2014 |
| 05 | `tokens-embeddings` | Tokenization & Embedding | Biến chữ thành số | Tokenization (BPE), Embedding | BPE 2016 (đọc thêm) |
| 06 | `transformer` | Self-Attention & Transformer | Mỗi từ tự hỏi: mình nên nhìn vào từ nào? | Self-Attention, Multi-head, Transformer | Transformer 2017 |
| 07 | `pretraining` | Pre-training | Học bằng cách đoán từ tiếp theo (GPT-1 → GPT-3) | Pre-training, next-token prediction, few-shot | GPT-1 2018, GPT-3 2020 |
| 08 | `scaling-laws` | Scaling Laws | To hơn thì giỏi hơn — nhưng to theo cách nào? | Scaling laws, compute-optimal | Kaplan 2020, Chinchilla 2022 |
| 09 | `finetuning-rlhf` | Fine-tuning & RLHF | Dạy mô hình làm theo ý con người | Fine-tuning, SFT, Reinforcement Learning, RLHF | InstructGPT 2022 (+ GPT-1 fine-tuning, LoRA đọc thêm) |
| 10 | `inference-efficiency` | KV Cache, Quantization & MoE | Chạy LLM nhanh hơn, rẻ hơn | KV Cache, Quantization, MoE | đọc thêm: MQA/GQA, LLM.int8(), GPTQ, Sparsely-gated MoE, Switch, Mixtral |

### Lý do sắp xếp và gộp
- **01 → 02:** phải có "máy" (mạng) trước khi nói "máy học thế nào".
- **Gộp Gradient Descent + Backpropagation (02):** GD là *luật cập nhật*, backprop là *cách tính gradient* mà luật đó cần. Tách ra thì backprop không có mục đích, GD thì không có cách áp dụng cho mạng nhiều lớp. Dạy GD trước (trực quan hơn), backprop sau trong cùng chương.
- **03 CNN/AlexNet + ResNet:** cùng bối cảnh (phân loại ảnh ImageNet) và cùng câu hỏi "làm sao mạng to/sâu mà vẫn train được". ResNet được đưa vào vì **residual connection là một mảnh bắt buộc của Transformer** (ch.06). AlexNet cũng là ví dụ sớm của "pre-train trên dữ liệu lớn rồi fine-tune" (Table 2 của bài báo) → gieo hạt cho ch.07/09.
- **04 GAN:** chỉ cần ch.01–02; đặt ở đây vì là ý tưởng "học để tạo ra dữ liệu" (generative) trước khi gặp mô hình ngôn ngữ — cũng là generative nhưng theo cách khác. Đây là **nhánh phụ**: người chỉ muốn hiểu LLM có thể đọc TL;DR rồi sang 05. Nội dung toán của GAN (minimax) khó hơn ch.05 ở tầng L3, nhưng tầng L0–L1 dễ.
- **Gộp Tokenization + Embedding (05):** cùng trả lời một câu hỏi "chữ vào mạng bằng cách nào": tách chữ → ID → vector. Tách riêng thì embedding không có đầu vào cụ thể.
- **Gộp Self-Attention + Transformer (06):** attention là bộ phận trung tâm; Transformer là cách lắp attention với FFN, residual, LayerNorm. Dạy attention trước (một phép tính), rồi lắp thành block, rồi chồng block — điểm tích hợp lớn nhất của khoá.
- **07 Pre-training** cần 05–06 (mô hình nào, đầu vào gì). Gồm GPT-1 (pre-train + fine-tune) và GPT-3 (pre-train + in-context learning).
- **08 Scaling laws** cần 07 (loss của LM, khái niệm parameter/token/compute). Kaplan → Chinchilla là một câu chuyện "sửa sai" nên gộp.
- **Gộp Fine-tuning + Reinforcement Learning (09):** trong ngữ cảnh LLM, RL xuất hiện chủ yếu dưới dạng RLHF, vốn là bước thứ 3 sau SFT (một dạng fine-tuning). Dạy RL ở mức tối thiểu (agent, policy, reward) ngay trong chương.
- **10 Inference & efficiency:** KV cache, quantization, MoE đều trả lời "làm sao chạy/train mô hình to với chi phí thấp", đều cần hiểu Transformer (06) và quy mô (08). MoE là thay đổi kiến trúc (thay FFN) nên đặt cuối chương, sau hai kỹ thuật inference dễ hơn.

## 4. Bản đồ phụ thuộc

```
01 Neural Network
 └─► 02 Gradient Descent & Backprop
      ├─► 03 CNN/AlexNet & ResNet ──(residual connection)──┐
      ├─► 04 GAN (nhánh phụ)                               │
      └─► 05 Tokenization & Embedding                      │
           └─► 06 Self-Attention & Transformer ◄───────────┘
                └─► 07 Pre-training
                     ├─► 08 Scaling Laws
                     └─► 09 Fine-tuning & RLHF
                          (08 + 06) ─► 10 KV Cache, Quantization & MoE
```

| Chương | Cần (mức độ) |
|---|---|
| 02 | 01 (neuron, weight, bias, activation) |
| 03 | 01, 02 (train bằng GD/backprop); 02 chain rule để hiểu vì sao residual giúp gradient |
| 04 | 01, 02; xác suất mức "phân phối = hình dạng đám dữ liệu" (dạy tại chỗ) |
| 05 | 01 (vector, weight matrix), 02 (embedding được học bằng GD) |
| 06 | 05 (embedding vector), 01 (lớp linear), 03 (residual connection), softmax (dạy tại chỗ, nhắc lại từ 03) |
| 07 | 05, 06; cross-entropy loss (dạy tại chỗ, nối với loss ở 02) |
| 08 | 07 (loss của LM, parameter, token); đồ thị log-log (dạy tại chỗ) |
| 09 | 07 (mô hình pre-trained), 02 (GD), xác suất/sigmoid (01) |
| 10 | 06 (K, V, attention), 07 (sinh từng token), 08 (số parameter, FLOPs), 01 (FFN) |

## 5. Running example xuyên suốt
Câu tiếng Việt ngắn **"Hà Nội là thủ đô"** (và các biến thể như "con mèo ngủ") được dùng ở 05 (tách token), 06 (attention), 07 (dự đoán token tiếp theo "đô"), 10 (KV cache khi sinh từng token). Ở 01–02 dùng một neuron nhỏ với số thật.

## 6. Ký hiệu thống nhất (mọi chương dùng chung)
| Ký hiệu | Nghĩa |
|---|---|
| $x$ | input (vector khi in đậm hoặc khi nói rõ) |
| $w, W$ | weight (số / ma trận) |
| $b$ | bias |
| $z = w\cdot x + b$ | tổng có trọng số (pre-activation) |
| $a=f(z)$ hoặc $\sigma(z)$ | activation; $\sigma$ luôn là sigmoid $1/(1+e^{-z})$ |
| $L$ | loss |
| $\eta$ | learning rate (dùng $\eta$ xuyên suốt; bài báo AlexNet dùng $\epsilon$) |
| $\theta$ | toàn bộ parameter |
| $N$ | số parameter; $D$ số token huấn luyện; $C$ compute (FLOPs) |
| $d_{model}, d_k, h$ | số chiều vector của mô hình, của key/query, số head |
| $Q,K,V$ | query, key, value |
| $T$ (temperature), $n$ (độ dài chuỗi) | |
| $\beta$ | hệ số phạt KL trong RLHF |
Quy ước shape: **hàng = token/mẫu**, cột = chiều đặc trưng (giống bài Transformer: $QK^\top$).

## 7. Mục tiêu học theo chương
- **01** — tính output neuron; giải thích weight, bias, activation; biết vì sao mạng nhiều lớp + phi tuyến giải được XOR còn một neuron thì không.
- **02** — định nghĩa loss; dự đoán hành vi GD theo $\eta$; tính tay gradient một neuron qua chain rule; biết backprop = chain rule + tái sử dụng kết quả trung gian; phân biệt GD/SGD/mini-batch.
- **03** — tính tay convolution; giải thích weight sharing và vì sao ít parameter hơn fully-connected; nêu 4 điểm mới của AlexNet (GPU, ReLU, dropout, data lớn); giải thích degradation problem và $y=F(x)+x$.
- **04** — mô tả vai trò G, D; viết và đọc được hàm mục tiêu minimax; biết $D^*$ và điểm cân bằng $D=1/2$; nhận ra mode collapse.
- **05** — chạy tay BPE; giải thích vì sao dùng subword thay vì từ/ký tự; embedding = tra hàng trong ma trận; cosine similarity; vì sao analogy king−man+woman chỉ là xu hướng gần đúng.
- **06** — tính tay attention; vai trò Q/K/V, $\sqrt{d_k}$, softmax, mask; multi-head; positional encoding; lắp một block (attention → add & norm → FFN → add & norm); độ phức tạp $O(n^2d)$.
- **07** — pre-training objective; cross-entropy/perplexity; temperature; GPT-1 (pre-train + fine-tune) vs GPT-3 (in-context learning); bảng kích cỡ GPT-3.
- **08** — đọc đồ thị log-log và power law; công thức Kaplan; $C\approx6ND$; Chinchilla: N và D tăng cùng tỉ lệ, ~20 token/param; tính được mô hình tối ưu cho một ngân sách.
- **09** — fine-tuning (full, LoRA); RL tối thiểu (agent, policy, reward); 3 bước RLHF; RM loss; KL penalty và $\pi^*\propto\pi_{ref}e^{r/\beta}$; alignment tax.
- **10** — giải thích vì sao sinh văn bản là tuần tự; KV cache tiết kiệm gì, tốn gì (bộ nhớ); công thức bộ nhớ KV; MQA/GQA; quantization absmax, sai số theo số bit, outlier; MoE: router top-k, active vs total parameter, load balancing.

## 8. Quy ước định dạng nội dung (cho agent dựng trang)
- Mỗi file chương có front-matter YAML: `id, slug, nav_title (EN), subtitle (VI), stars, concepts, papers, prev, next`.
- Mỗi section có id ổn định ở cuối heading dạng `{#id}`. Thứ tự bắt buộc: `tldr` → `intuition` → `mechanism` → `deep-dive` (thu gọn được, đánh dấu `{#deep-dive .collapsible}`) → `pitfalls` → `papers` → `tables` → `quiz` → `connections`.
  - Phần hiển thị mặc định (TL;DR, Trực giác, Cách hoạt động, Lưu ý, Tự kiểm tra) phải tự đứng được; **Lưu ý/hiểu lầm và Tự kiểm tra không được chỉ nằm trong phần thu gọn**.
- `[[Term]]` = thuật ngữ cần tooltip; `[[Term|chữ hiển thị]]` khi chữ hiển thị khác tên thuật ngữ (ví dụ `[[Learning Rate|learning rate]]`, `[[Derivative|đạo hàm]]`). `Term` khớp cột *term* của `glossary.md` (không phân biệt hoa thường; cột *slug* là id ổn định). Nội dung đã đánh dấu tường minh lần xuất hiện đầu tiên quan trọng trong mỗi chương; **renderer nên tự gắn tooltip cho lần xuất hiện đầu tiên của mọi term trong glossary ở mỗi section** (khớp nguyên từ, phân biệt hoa thường với từ viết tắt), để không phụ thuộc hoàn toàn vào đánh dấu tay. Không gắn tooltip bên trong khối code, công thức và khối `viz`/`steps`.
- Công thức: `$...$` inline, `$$...$$` display (KaTeX). Sau mỗi công thức display có dòng "Đọc là:" giải nghĩa từng ký hiệu.
- Khối ```` ```viz ```` = đặc tả hình tương tác (không hiển thị cho người đọc); có `id`, `goal`, `draw`, `controls`, `compute`, `notice`, `constraints`, `alt` (mô tả bằng chữ tương đương — bắt buộc).
- Khối ```` ```steps ```` (khi có) = gợi ý cho component stepper: mỗi dòng `- step: ...`.
- Bảng markdown dưới `## Bảng dữ liệu {#tables}` nên render dạng spreadsheet (sort/filter được).
- Quiz: câu hỏi, các lựa chọn (nếu trắc nghiệm), `Đáp án:` và `Giải thích:` (kể cả vì sao phương án sai là sai) — đáp án nên ẩn sau nút "Xem đáp án".
- Paper card: dùng cấu trúc cố định (Năm · Tên · Tác giả · Link · Vấn đề · Ý tưởng chính · Kết quả · Vì sao quan trọng với LLM).

## 9. Trạng thái
Tất cả 10 chương + home + glossary + sources đã viết (2026-12-20). Không có chương dở dang.
