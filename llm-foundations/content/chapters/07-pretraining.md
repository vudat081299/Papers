---
id: "07"
slug: pretraining
nav_title: "Pre-training"
subtitle: "Học bằng cách đoán từ tiếp theo — từ GPT-1 đến GPT-3"
stars: { "Pre-training": 5 }
concepts: [Pre-training, Language Model, Next-token Prediction, Autoregressive, Cross-entropy Loss, Perplexity, Logits, Temperature, Sampling, Context Window, Zero-shot, One-shot, Few-shot, In-context Learning, Prompt, GPT]
papers: [GPT-1, GPT-3]
prev: transformer
next: scaling-laws
---

# Pre-training {#title}

> Câu hỏi của bài: **Không ai gán nhãn cho Internet. Vậy mô hình học từ đâu?**

## TL;DR {#tldr}

[[Pre-training]] là giai đoạn mô hình đọc một lượng văn bản khổng lồ và tập đúng một việc: **đoán token tiếp theo**. Văn bản tự chứa sẵn đáp án (token thật ngay sau), nên không cần người gán nhãn. Để đoán giỏi — "Thủ đô của Pháp là …" — mô hình buộc phải nắm ngữ pháp, kiến thức, cả một phần suy luận. [[GPT]]-1 (2018) cho thấy pre-train rồi tinh chỉnh nhẹ cho từng tác vụ rất hiệu quả; GPT-3 (2020) cho thấy mô hình đủ lớn có thể làm tác vụ mới chỉ từ vài ví dụ trong câu lệnh, **không cần train thêm**.

**Ví dụ đời thường:** trò chơi điền từ. Người đọc rất nhiều sách sẽ điền "Hà Nội là thủ ___" ngay lập tức. Họ không học thuộc câu đó — họ hấp thụ quy luật từ hàng nghìn câu. *Giới hạn:* mô hình học **xác suất** của chuỗi chữ, không có cơ chế tự kiểm chứng sự thật; điền trôi chảy không đồng nghĩa với đúng.

## Trực giác {#intuition}

### Một câu = nhiều bài tập {#self-supervised}

Câu "Hà Nội là thủ đô" (đã tách token) cho ra 4 bài tập dự đoán, tất cả tự động:

| Ngữ cảnh (input) | Đáp án (token tiếp theo) |
|---|---|
| Hà | Nội |
| Hà Nội | là |
| Hà Nội là | thủ |
| Hà Nội là thủ | đô |

Nhờ causal mask (ch.06), Transformer làm **cả 4 bài cùng lúc** trong một lượt forward: vị trí $t$ chỉ nhìn các token $\le t$ và dự đoán token $t+1$. Cách học "tự tạo nhãn từ dữ liệu" này gọi là [[Self-supervised Learning|self-supervised learning]].

### Từ điểm số đến xác suất {#logits-softmax}

Ở vị trí cuối ("thủ"), mô hình cho mỗi token trong vocabulary một điểm ([[Logits|logit]]). Giả sử chỉ xét 4 ứng viên:

| Token | Logit | Xác suất (softmax, $T=1$) |
|---|---|---|
| đô | 4,0 | 0,823 |
| phố | 2,0 | 0,111 |
| nhà | 1,0 | 0,041 |
| sông | 0,5 | 0,025 |

**Loss** cho vị trí này là [[Cross-entropy Loss|cross-entropy]]: $-\log p(\text{đáp án đúng}) = -\log 0{,}823 = 0{,}195$. Nếu mô hình chỉ cho "đô" 1% thì loss $=-\log0{,}01=4{,}6$ — phạt nặng. Training = gradient descent (ch.02) làm loss trung bình trên hàng trăm tỉ vị trí nhỏ đi.

### Sinh văn bản và temperature {#temperature}

Khi dùng mô hình để viết, ta lặp: tính xác suất → chọn một token → nối vào → tính tiếp (**[[Autoregressive|tự hồi quy]]**). Cách chọn:
- **Greedy:** luôn chọn token xác suất cao nhất — ổn định nhưng dễ lặp.
- **Sampling:** rút ngẫu nhiên theo xác suất — đa dạng hơn.

[[Temperature]] $T$ chỉnh độ "liều": chia logits cho $T$ trước softmax.

| $T$ | đô | phố | nhà | sông |
|---|---|---|---|---|
| 0,5 (thận trọng) | 0,979 | 0,018 | 0,002 | 0,001 |
| 1 | 0,823 | 0,111 | 0,041 | 0,025 |
| 2 (liều) | 0,567 | 0,208 | 0,126 | 0,098 |

$T\to0$ tiến về greedy; $T$ lớn tiến về chọn đều. Temperature **không** làm mô hình biết thêm gì — chỉ đổi cách rút từ cùng một phân phối.

```viz
id: next-token-temperature
title: "Đoán token tiếp theo với temperature"
goal: Thấy softmax biến logits thành xác suất; temperature làm phân phối nhọn hơn hay phẳng hơn; sampling cho kết quả khác nhau mỗi lần.
draw: |
  Dòng ngữ cảnh: "Hà Nội là thủ ▢". Biểu đồ thanh ngang 4 ứng viên (đô, phố, nhà, sông) với xác suất (%).
  Bên dưới: ô "loss nếu đáp án là đô" = −ln p(đô); bảng tần suất sau N lần rút mẫu.
controls:
  - slider T ∈ [0.1, 3] bước 0.05 (mặc định 1)
  - 4 slider logit ∈ [−2, 6] (mặc định 4, 2, 1, 0.5)
  - nút "Rút 1 mẫu", "Rút 100 mẫu" (PRNG có seed cố định = 42, ví dụ mulberry32, để tất định), "Greedy"
compute: |
  p_i = exp(z_i/T) / Σ_j exp(z_j/T) (trừ max trước khi exp)
  loss = −ln p(đô)
  Kiểm: T=1 → (0.823, 0.111, 0.041, 0.025), loss 0.195; T=0.5 → (0.979, 0.018, 0.002, 0.001); T=2 → (0.567, 0.208, 0.126, 0.098).
notice: Kéo T về 0.1: gần như luôn "đô". T=3: "sông" xuất hiện khá thường. Loss phụ thuộc T chỉ vì ta tính loss trên phân phối đã chỉnh; khi TRAIN, T=1.
constraints: Logits đặt tay; mô hình thật có ~50.000 ứng viên chứ không phải 4.
alt: Hai bảng ở mục "Từ điểm số đến xác suất" và "Sinh văn bản và temperature".
```

### GPT-1: pre-train rồi fine-tune {#gpt1}

GPT-1 (2018): Transformer decoder-only 12 layer, pre-train trên BooksCorpus (hơn 7.000 cuốn sách chưa xuất bản — văn bản dài, liền mạch). Sau đó với mỗi tác vụ có nhãn (phân loại, trả lời câu hỏi, suy luận văn bản…), thêm **một layer linear nhỏ** ở đầu ra và train tiếp vài epoch ([[Fine-tuning|fine-tuning]] — chi tiết ở ch.09). Các input có cấu trúc (cặp câu, câu hỏi + đáp án) được nối thành một chuỗi token với ký hiệu phân cách. Kết quả: đứng đầu 9/12 tác vụ; bỏ bước pre-training thì điểm trung bình giảm 14,8 điểm (74,7 → 59,9).

### GPT-3: không cần fine-tune — chỉ cần ví dụ trong prompt {#gpt3}

GPT-3 (2020): cùng ý tưởng nhưng 175 tỉ parameter (gấp 10 lần mọi mô hình ngôn ngữ không thưa trước đó), train trên 300 tỉ token. Phát hiện chính: mô hình làm được tác vụ mới chỉ bằng cách đọc mô tả và vài ví dụ trong [[Prompt|prompt]] — gọi là [[In-context Learning|in-context learning]]. Không có gradient, weight không đổi.

```
Dịch tiếng Anh sang tiếng Pháp:      ← mô tả tác vụ
sea otter => loutre de mer           ← ví dụ 1
cheese =>                            ← câu cần làm
```

- [[Zero-shot]]: chỉ mô tả tác vụ, không ví dụ.
- [[One-shot]]: 1 ví dụ.
- [[Few-shot]]: vài ví dụ (GPT-3 thường dùng 10–100, giới hạn bởi [[Context Window|cửa sổ ngữ cảnh]] 2048 token).

Ví dụ số: TriviaQA (trả lời câu hỏi kiến thức) — 64,3% zero-shot, 68,0% one-shot, 71,2% few-shot. Theo bài báo (§1, Figure 1.2), mô hình lớn hơn tận dụng thông tin trong prompt tốt hơn: khoảng cách giữa zero-, one- và few-shot *thường* tăng theo kích thước (không phải tác vụ nào cũng vậy).

```viz
id: shots-vs-size
title: "Zero/one/few-shot và kích thước mô hình"
goal: Phân biệt rõ in-context learning (không cập nhật weight) với fine-tuning (cập nhật weight), và thấy few-shot mạnh dần khi mô hình lớn.
draw: |
  Panel trái: 4 thẻ prompt dạng chat (Fine-tuning / Zero-shot / One-shot / Few-shot) giống Figure 2.1 của GPT-3, ví dụ dịch "cheese =>". Thẻ fine-tuning có biểu tượng "∇ cập nhật weight" cho mỗi ví dụ; ba thẻ còn lại có biểu tượng "weight đóng băng".
  Panel phải: bảng TriviaQA của GPT-3 175B: 0S 64.3, 1S 68.0, FS 71.2 dưới dạng 3 thanh.
controls:
  - Tabs chọn thẻ prompt; nút "+ thêm ví dụ" (0..3) để thấy prompt dài thêm và đếm token minh hoạ.
compute: Chỉ hiển thị dữ liệu từ bài báo (GPT-3 §3.1.2, Table 3.3).
notice: Thêm ví dụ = thêm chữ vào input, không đổi weight. Chi phí: prompt dài hơn → tốn context window và tính toán.
constraints: Không vẽ đường cong theo kích thước với số liệu bịa — chỉ dùng 3 số TriviaQA đã trích.
alt: Danh sách zero/one/few-shot và các số TriviaQA trong mục "GPT-3".
```

## Cách hoạt động {#mechanism}

```steps
- step: "Thu thập & làm sạch dữ liệu (GPT-3: lọc Common Crawl theo độ giống dữ liệu chất lượng cao, khử trùng lặp, trộn thêm sách, Wikipedia)."
- step: "Tokenize toàn bộ (ch.05), cắt thành các đoạn dài bằng context window (GPT-1: 512, GPT-3: 2048 token)."
- step: "Forward một batch qua Transformer decoder-only với causal mask; mỗi vị trí cho phân phối xác suất token tiếp theo."
- step: "Loss = trung bình cross-entropy trên mọi vị trí; backprop; cập nhật bằng Adam với learning-rate schedule (warmup rồi giảm)."
- step: "Lặp đến khi hết ngân sách token/compute (GPT-3: 300 tỉ token)."
- step: "Dùng: (a) fine-tune cho tác vụ (GPT-1), hoặc (b) prompt zero/one/few-shot (GPT-3), hoặc (c) tiếp tục căn chỉnh theo hướng dẫn (ch.09)."
```

**Mục tiêu pre-training (GPT-1, Eq. 1):**

$$L_1(\mathcal U)=\sum_i \log P(u_i\mid u_{i-k},\dots,u_{i-1};\Theta)$$

Đọc là: $\mathcal U=\{u_1,\dots,u_n\}$ là kho văn bản đã tách token; $k$ là độ dài ngữ cảnh; $P(u_i\mid\cdot)$ là xác suất mô hình (parameter $\Theta$) gán cho token thật $u_i$ khi biết $k$ token trước. Ta **maximize** tổng log-xác suất — tương đương **minimize** cross-entropy $-\frac1n L_1$.

**Mô hình (GPT-1, Eq. 2):**

$$h_0=UW_e+W_p,\qquad h_l=\mathrm{transformer\_block}(h_{l-1}),\qquad P(u)=\mathrm{softmax}(h_nW_e^\top)$$

Đọc là: $U$ là các token ngữ cảnh (dạng one-hot); $W_e$ ma trận embedding token; $W_p$ embedding vị trí (học được); $h_l$ trạng thái sau block $l$; ở đầu ra dùng lại $W_e^\top$ (chia sẻ weight) để ra logits trên vocabulary.

**Perplexity:** $\mathrm{PPL}=\exp(\text{cross-entropy trung bình})$ — "mô hình phân vân giữa khoảng bao nhiêu lựa chọn". Loss 0,195 ↔ PPL 1,22; đoán đều trên 50.257 token (kích thước vocabulary GPT-2/GPT-3 — kiến thức chung, không nằm trong bài GPT-3) ↔ loss $\ln50257=10{,}82$ nat.

**Fine-tuning có nhãn (GPT-1, Eq. 3–5):** $P(y\mid x_1..x_m)=\mathrm{softmax}(h_l^mW_y)$, $L_2=\sum\log P(y\mid x)$, và tối ưu $L_3=L_2+\lambda L_1$ ($\lambda=0{,}5$) — giữ thêm mục tiêu language model như phụ trợ.

## Chi tiết cho người muốn đào sâu {#deep-dive .collapsible}

**GPT-1 (§4.1):** 12 layer decoder-only, $d_{model}=768$, 12 head, FFN 3072; Adam, lr tối đa 2,5e-4 (tăng tuyến tính 2000 bước đầu rồi cosine về 0); 100 epoch, batch 64 chuỗi × 512 token; BPE 40.000 merges; GELU; khởi tạo $\mathcal N(0;0{,}02)$; positional embedding học được. Fine-tune: lr 6,25e-5, batch 32, 3 epoch, dropout 0,1 ở classifier, warmup 0,2%. Bài báo **không** ghi số parameter; ước lượng của chúng tôi: $12\cdot12\cdot768^2+40478\cdot768+512\cdot768\approx116$M (40.478 là kích thước vocabulary trong mã nguồn công bố — kiến thức chung, không có trong bài; con số hay được nhắc là 117M).

**Ablation GPT-1 (§5):** bỏ LM phụ trợ khi fine-tune — có lợi cho tập lớn (NLI, QQP), không lợi cho tập nhỏ; thay Transformer bằng LSTM 2048 unit → giảm trung bình 5,6 điểm; bỏ pre-training → giảm 14,8 điểm (74,7 → 59,9 điểm trung bình; bài viết "14.8% decrease" nhưng thực ra là hiệu số điểm, tương đối khoảng 19,8%).

**Input transformation (§3.3):** thêm token bắt đầu/kết thúc khởi tạo ngẫu nhiên. *Entailment*: nối premise + $ + hypothesis. *Similarity* (hai câu không có thứ tự): đưa cả hai thứ tự, xử lý độc lập rồi cộng element-wise biểu diễn cuối. *QA / commonsense*: với mỗi đáp án $a_k$ tạo chuỗi $[z;q;\$;a_k]$, xử lý độc lập rồi softmax qua các đáp án.

**Zero-shot (§5):** không fine-tune, dùng heuristic (CoLA: ngưỡng log-prob trung bình; SST-2: thêm "very" rồi so xác suất "positive"/"negative"; RACE: chọn đáp án có log-prob cao nhất; DPRD: thay đại từ). Hiệu năng tăng đều theo số bước pre-train; LSTM dao động nhiều hơn Transformer. Perplexity trên BooksCorpus: 18,4.

**GPT-3 (§2):** kiến trúc như GPT-2 (pre-LN, khởi tạo sửa đổi, tokenization reversible) + xen kẽ dense và locally banded sparse attention. 8 kích cỡ (bảng dưới), cùng 300B token. Compute 175B: 3,14·10²³ FLOPs ≈ 3640 PF-day (Table D.1; kiểm bằng $6ND=6\cdot175\text{B}\cdot300\text{B}=3{,}15\cdot10^{23}$).

**Dữ liệu GPT-3 (Table 2.2):** lấy mẫu không theo kích thước — dữ liệu chất lượng cao được lặp nhiều hơn.

| Nguồn | Token | Tỉ trọng trong mix | Số epoch khi train 300B |
|---|---|---|---|
| Common Crawl (lọc) | 410 tỉ | 60% | 0,44 |
| WebText2 | 19 tỉ | 22% | 2,9 |
| Books1 | 12 tỉ | 8% | 1,9 |
| Books2 | 55 tỉ | 8% | 0,43 |
| Wikipedia | 3 tỉ | 3% | 3,4 |

**Rò rỉ dữ liệu đánh giá (contamination):** dữ liệu web có thể chứa sẵn đề thi benchmark. GPT-3 dành hẳn một phần phân tích việc này (§4): tác giả đã lọc các phần trùng với tập dev/test của benchmark, nhưng một lỗi trong bước lọc khiến còn sót một số phần trùng, và vì chi phí train quá lớn nên không train lại (§2.2). Khi đọc số liệu few-shot cần nhớ điều này.

**Giải mã nâng cao:** top-k (chỉ rút trong k token cao nhất), top-p / nucleus (rút trong tập nhỏ nhất có tổng xác suất ≥ p), beam search (giữ nhiều nhánh — Transformer gốc dùng beam 4 cho dịch máy). Tất cả chỉ đổi cách **chọn** từ phân phối, không đổi mô hình.

**Cài đặt loss (PyTorch-style):**

```python
logits = model(tokens[:, :-1])                  # (B, T-1, V)
loss = F.cross_entropy(logits.reshape(-1, V),   # dự đoán ở vị trí t
                       tokens[:, 1:].reshape(-1))  # đáp án = token t+1
```

**Ba thứ hay bị nhầm:** loss train (cross-entropy trên token), metric đánh giá (độ chính xác trên benchmark, BLEU…), và chất lượng cảm nhận của người dùng — liên quan nhưng không trùng nhau. Chương 09 cho thấy loss pre-training thấp chưa có nghĩa là làm theo ý người dùng.

## Lưu ý / hiểu lầm thường gặp {#pitfalls}

- **"Mô hình tra cứu Internet khi trả lời."** Nghe hợp lý vì nó biết nhiều. Một LLM thuần chỉ dùng parameter đã học (và chữ trong prompt); không có cơ sở dữ liệu để tra, trừ khi được nối thêm công cụ tìm kiếm.
- **"Few-shot = mô hình đang học (train) từ ví dụ."** Weight không đổi; ví dụ chỉ là input. Tắt cuộc trò chuyện, "kiến thức" từ ví dụ mất.
- **"Đoán token tiếp theo thì chỉ học được ngữ pháp."** Để đoán tốt trên văn bản đa dạng, mô hình phải nắm cả kiến thức thế giới và quy luật suy luận xuất hiện trong văn bản — dù vẫn sai ở nhiều chỗ (GPT-3 cộng 2 chữ số đúng 100% nhưng cộng 3 chữ số chỉ 80,2% ở few-shot).
- **"Temperature cao làm mô hình sáng tạo/thông minh hơn."** Nó chỉ làm phân phối phẳng hơn: đa dạng hơn nhưng cũng dễ sai hơn.
- **"Xác suất cao = đúng sự thật."** Mô hình học cái *thường xuất hiện* trong dữ liệu, không phải cái *đúng*. Đây là gốc của việc "bịa" (hallucination), chương 09 bàn tiếp.

## Bài báo gốc {#papers}

**2018 · Improving Language Understanding by Generative Pre-Training (GPT-1)**
- **Tác giả:** Alec Radford, Karthik Narasimhan, Tim Salimans, Ilya Sutskever (OpenAI)
- **Link:** https://cdn.openai.com/research-covers/language-unsupervised/language_understanding_paper.pdf
- **Vấn đề:** dữ liệu có nhãn cho từng tác vụ ngôn ngữ thì ít; văn bản không nhãn thì rất nhiều.
- **Ý tưởng chính:** pre-train Transformer decoder bằng language modeling trên văn bản không nhãn, rồi fine-tune với thay đổi kiến trúc tối thiểu (chỉ thêm 1 layer linear + token phân cách).
- **Kết quả:** SOTA 9/12 tác vụ; +8,9% Story Cloze, +5,7% RACE, +1,5% MultiNLI (tuyệt đối).
- **Vì sao quan trọng với LLM:** khởi đầu dòng GPT; xác lập công thức "pre-train tổng quát → thích nghi cho tác vụ".

**2020 · Language Models are Few-Shot Learners (GPT-3)**
- **Tác giả:** Tom B. Brown, Benjamin Mann, Nick Ryder, Melanie Subbiah, Jared Kaplan và 26 tác giả khác (OpenAI)
- **Link:** https://arxiv.org/abs/2005.14165
- **Vấn đề:** fine-tune vẫn cần hàng nghìn–chục nghìn ví dụ cho mỗi tác vụ; con người chỉ cần vài ví dụ hoặc một câu hướng dẫn.
- **Ý tưởng chính:** scale lên 175B parameter và đánh giá trong chế độ zero/one/few-shot, không cập nhật gradient.
- **Kết quả:** mạnh trên nhiều tác vụ (TriviaQA few-shot 71,2%); người đọc chỉ phân biệt được tin ngắn (~200 từ) do GPT-3 175B viết với bài thật ở mức ~52% (gần đoán may); đồng thời nêu rõ các tác vụ còn yếu và vấn đề rò rỉ dữ liệu.
- **Vì sao quan trọng với LLM:** cho thấy "prompt" là giao diện mới để dùng mô hình; là nền của ChatGPT sau khi được căn chỉnh (ch.09).

## Bảng dữ liệu {#tables}

**Các mô hình GPT-3 (Table 2.1; tất cả train 300B token):**

| Tên | $n_{params}$ | $n_{layers}$ | $d_{model}$ | $n_{heads}$ | $d_{head}$ | Batch (token) | Learning rate |
|---|---|---|---|---|---|---|---|
| GPT-3 Small | 125M | 12 | 768 | 12 | 64 | 0,5M | 6,0·10⁻⁴ |
| GPT-3 Medium | 350M | 24 | 1024 | 16 | 64 | 0,5M | 3,0·10⁻⁴ |
| GPT-3 Large | 760M | 24 | 1536 | 16 | 96 | 0,5M | 2,5·10⁻⁴ |
| GPT-3 XL | 1,3B | 24 | 2048 | 24 | 128 | 1M | 2,0·10⁻⁴ |
| GPT-3 2.7B | 2,7B | 32 | 2560 | 32 | 80 | 1M | 1,6·10⁻⁴ |
| GPT-3 6.7B | 6,7B | 32 | 4096 | 32 | 128 | 2M | 1,2·10⁻⁴ |
| GPT-3 13B | 13,0B | 40 | 5140 | 40 | 128 | 2M | 1,0·10⁻⁴ |
| GPT-3 175B | 175,0B | 96 | 12288 | 96 | 128 | 3,2M | 0,6·10⁻⁴ |

*Lưu ý:* ô $d_{model}=5140$ của 13B là đúng như in trong bài; $40\times128=5120$ nên có thể là lỗi in. Mọi mô hình dùng $n_{ctx}=2048$, $d_{ff}=4d_{model}$.

**GPT-1 vs GPT-3:**

| | GPT-1 (2018) | GPT-3 175B (2020) |
|---|---|---|
| Layer / $d_{model}$ / head | 12 / 768 / 12 | 96 / 12288 / 96 |
| Parameter | ~116M (ước lượng, bài không ghi) | 175B |
| Context window | 512 | 2048 |
| Dữ liệu | BooksCorpus (>7.000 sách) | ~300B token từ CC, WebText2, Books, Wikipedia |
| Cách dùng cho tác vụ | fine-tune | zero/one/few-shot (không cập nhật weight) |

## Tự kiểm tra {#quiz}

1. Câu "con mèo ngủ ngon" (4 token) cho ra bao nhiêu bài tập dự đoán token tiếp theo?
   **Đáp án:** 3 (con→mèo, con mèo→ngủ, con mèo ngủ→ngon).
2. Mô hình cho token đúng xác suất 0,5. Cross-entropy (log tự nhiên) là bao nhiêu?
   **Đáp án:** $\ln2\approx0{,}693$.
3. Trắc nghiệm: Few-shot trong GPT-3 nghĩa là: (A) fine-tune trên vài ví dụ; (B) đặt vài ví dụ trong prompt, không cập nhật weight; (C) train với batch nhỏ; (D) dùng vài mô hình.
   **Đáp án:** B. **Giải thích:** A là fine-tuning (có gradient); C, D không liên quan.
4. Dự đoán: hạ temperature từ 1 xuống 0,5 thì xác suất của token đứng đầu tăng hay giảm?
   **Đáp án:** tăng (0,823 → 0,979 trong ví dụ). Chia logits cho số < 1 làm chênh lệch lớn hơn.
5. Vì sao pre-training không cần người gán nhãn?
   **Đáp án:** nhãn (token tiếp theo) có sẵn trong chính văn bản.

## Kết nối {#connections}

- **Trước:** 05 (token), 06 (Transformer decoder + causal mask), 02 (gradient descent).
- **Tiếp theo (08):** GPT-3 to hơn GPT-1 hơn 1000 lần. To bao nhiêu là đủ, và nên tăng parameter hay dữ liệu? — Scaling laws.
- **Về sau (09):** GPT-3 giỏi nối chữ nhưng chưa chắc làm theo ý người dùng → fine-tuning và RLHF. (10): sinh từng token tuần tự → KV cache.
