---
id: "06"
slug: transformer
nav_title: "Self-Attention & Transformer"
subtitle: "Mỗi token tự hỏi: mình nên chú ý tới token nào?"
stars: { "Self-Attention": 5, "Transformer": 5 }
concepts: [Self-Attention, Query, Key, Value, Attention Weight, Softmax, Scaled Dot-Product Attention, Causal Mask, Multi-Head Attention, Attention Head, Positional Encoding, Feed-Forward Network, Residual Connection, Layer Normalization, Encoder, Decoder, Decoder-only, Transformer Block]
papers: [Transformer]
prev: tokens-embeddings
next: pretraining
---

# Self-Attention & Transformer {#title}

> Câu hỏi của bài: **Làm sao vector của "nó" trong câu "Con mèo ngồi trên thảm vì nó mệt" biết "nó" là con mèo?**

## TL;DR {#tldr}

Sau chương 05, mỗi token là một vector nhưng chưa biết gì về các token xung quanh. [[Self-Attention]] cho mỗi token "hỏi" mọi token khác: *ai liên quan tới mình?* — rồi lấy trung bình có trọng số thông tin của những token liên quan nhất. [[Transformer]] là kiến trúc xếp chồng nhiều lớp gồm: attention (trộn thông tin giữa các token) + một mạng nơ-ron nhỏ (xử lý từng token) + lối tắt (residual) + chuẩn hoá. Mọi LLM như GPT đều dựa trên nó.

**Ví dụ đời thường:** tìm sách trong thư viện. Bạn có một câu hỏi ([[Query|query]]); mỗi cuốn sách có nhãn gáy ([[Key|key]]) và nội dung ([[Value|value]]). So câu hỏi với từng nhãn để xem cuốn nào khớp, rồi đọc nội dung — đọc kỹ cuốn khớp nhiều, lướt cuốn khớp ít. *Giới hạn:* ở đây mọi token vừa là người hỏi vừa là "sách", và câu hỏi/nhãn/nội dung đều là vector được **học**, không phải chữ.

## Trực giác {#intuition}

### Vì sao cần attention? {#why-attention}

Trước 2017, mô hình ngôn ngữ chủ yếu là RNN: đọc từng token theo thứ tự, mang theo một "bộ nhớ" nhỏ. Hai vấn đề: (1) phải đọc tuần tự nên khó chạy song song trên GPU; (2) thông tin từ token xa phải đi qua nhiều bước, dễ phai. Attention cho mỗi token **nhìn thẳng** mọi token khác trong một bước, và mọi vị trí tính cùng lúc.

### Attention bằng số: 3 token {#attention-numbers}

Câu "con mèo ngủ" (3 token). Giả sử sau khi nhân embedding với các ma trận đã học, ta có (2 chiều cho dễ tính, $d_k=2$):

| Token | Query $q$ ("tôi đang tìm gì") | Key $k$ ("tôi là gì") | Value $v$ ("tôi mang thông tin gì") |
|---|---|---|---|
| con | (1, 0) | (1, 0) | (1, 0) |
| mèo | (0, 1) | (0, 2) | (0, 1) |
| ngủ | (1, 1) | (1, 1) | (0,5; 0,5) |

**Bước 1 — điểm khớp:** tích vô hướng query của token này với key của từng token, chia $\sqrt{d_k}=\sqrt2\approx1{,}414$:

| query ↓ / key → | con | mèo | ngủ |
|---|---|---|---|
| con | 0,707 | 0 | 0,707 |
| mèo | 0 | 1,414 | 0,707 |
| ngủ | 0,707 | 1,414 | 1,414 |

**Bước 2 — [[Softmax]] từng hàng** → [[Attention Weight|attention weight]] (mỗi hàng cộng lại = 1):

| | con | mèo | ngủ |
|---|---|---|---|
| con | 0,401 | 0,198 | 0,401 |
| mèo | 0,140 | **0,576** | 0,284 |
| ngủ | 0,198 | 0,401 | 0,401 |

**Bước 3 — trung bình có trọng số các value:** output của "mèo" $=0{,}140\cdot(1,0)+0{,}576\cdot(0,1)+0{,}284\cdot(0{,}5;0{,}5)=(0{,}282;\ 0{,}718)$. Tương tự: con → (0,602; 0,398), ngủ → (0,398; 0,602).

Mỗi output là vector **mới** của token, đã pha thông tin từ các token nó chú ý.

### Không được nhìn trước: causal mask {#causal-mask}

Khi mô hình học **đoán token tiếp theo** (GPT), token ở vị trí $t$ không được nhìn các token sau nó (đó là đáp án!). Ta đặt điểm của các ô "tương lai" bằng $-\infty$ trước softmax → weight bằng 0. Với ví dụ trên:

| | con | mèo | ngủ |
|---|---|---|---|
| con | 1 | 0 | 0 |
| mèo | 0,196 | 0,804 | 0 |
| ngủ | 0,198 | 0,401 | 0,401 |

"con" chỉ nhìn được chính nó → output = (1, 0). "mèo" → (0,196; 0,804). Hàng cuối không đổi (nó vốn được nhìn tất cả token trước).

```viz
id: attention-calculator
title: "Máy tính attention 3 token"
goal: Thấy attention = điểm khớp (q·k) → chia √d_k → softmax → trung bình có trọng số các value; mask làm tam giác trên bằng 0.
draw: |
  Ba cột: ma trận Q, K, V (3×2) có thể sửa từng ô.
  Giữa: heatmap 3×3 điểm S = QKᵀ/√d_k (ghi số), mũi tên "softmax theo hàng" → heatmap weight A (ghi số, màu đậm = weight lớn).
  Phải: output A·V (3×2) và một sơ đồ dạng cung: từ mỗi token (hàng) tới các token (cột), độ dày ∝ weight.
  Hover một ô A[i][j]: tô sáng q_i, k_j và hiện phép tính q_i·k_j/√2.
controls:
  - Toggle "causal mask" (mặc định tắt)
  - Toggle "chia √d_k" (mặc định bật)
  - Slider "nhân Q với hệ số c" ∈ [0.25, 8] (mặc định 1) — minh hoạ softmax gắt dần khi điểm lớn
  - Nút "Reset ví dụ con/mèo/ngủ"
compute: |
  S = Q Kᵀ / (scale ? √d_k : 1), d_k = 2; nếu mask: S[i][j] = −∞ khi j > i
  A[i] = softmax(S[i]) = exp(S[i][j] − max)/Σ ; Out = A V
  Kiểm (mặc định, không mask): A (theo hàng) = (0.401, 0.198, 0.401) / (0.140, 0.576, 0.284) / (0.198, 0.401, 0.401); Out = (0.602, 0.398) / (0.282, 0.718) / (0.398, 0.602).
  Có mask: A = (1, 0, 0) / (0.196, 0.804, 0) / (0.198, 0.401, 0.401); Out = (1, 0) / (0.196, 0.804) / (0.398, 0.602).
notice: Tăng c → mỗi hàng của A dồn gần hết vào một ô (gần one-hot) — đây là lý do chia √d_k: giữ điểm không quá lớn khi d_k lớn.
constraints: Q, K, V ở đây được cho sẵn; trong mô hình thật chúng = X·W_Q, X·W_K, X·W_V với W học được.
alt: Ba bảng trong mục "Attention bằng số" và bảng causal mask chứa đủ số liệu.
```

```viz
id: attention-heatmap
title: "Heatmap attention trên một câu (minh hoạ)"
goal: Làm quen cách đọc heatmap attention: hàng = token đang hỏi, cột = token được nhìn; tam giác trên trống do causal mask.
draw: |
  Câu 8 token: Con | mèo | ngồi | trên | thảm | vì | nó | mệt. Heatmap 8×8 (hàng i, cột j), ô j>i để trống (mask).
  Hover một hàng: phía trên câu, vẽ cung từ token i tới mọi token j≤i, độ dày ∝ weight; hiện top-3 weight.
controls:
  - Hover/click hàng
  - Toggle "hiện số trong ô"
compute: |
  Điểm S (do chúng tôi ĐẶT TAY để minh hoạ, không phải từ mô hình thật): S[i][i]=1.0; mọi ô j<i mặc định 0; ghi đè:
  (mèo→Con)=1.5, (ngồi→mèo)=2.0, (trên→ngồi)=1.5, (thảm→trên)=2.0, (vì→ngồi)=1.0, (nó→mèo)=3.0, (nó→thảm)=1.5, (mệt→nó)=2.5, (mệt→mèo)=1.5.
  A[i] = softmax trên j≤i.
  Kiểm: hàng "nó" = [Con .032, mèo .642, ngồi .032, trên .032, thảm .143, vì .032, nó .087]; hàng "mệt" = [.041, .184, .041, .041, .041, .041, .500, .111].
notice: Hàng "nó" dồn 64% vào "mèo" — kiểu mẫu thường thấy khi một head học quan hệ đại từ–danh từ. Nhưng đây là số đặt tay.
constraints: Hiển thị nhãn rõ "Số liệu minh hoạ, đặt tay". Không tuyên bố mô hình thật có đúng các con số này; các head thật thường khó diễn giải hơn.
alt: Câu mô tả hàng "nó" và "mệt" ở compute.
```

### Nhiều "góc nhìn": multi-head {#multi-head}

Một token có thể cần nhiều loại thông tin cùng lúc: "ai là chủ ngữ?", "từ ngay trước là gì?", "đại từ này chỉ ai?". [[Multi-Head Attention|Multi-head attention]] chạy $h$ attention song song ([[Attention Head|head]]), mỗi head có bộ $W_Q,W_K,W_V$ riêng và làm việc trong không gian nhỏ hơn ($d_k=d_{model}/h$), rồi ghép kết quả lại. Transformer gốc: $h=8$, $d_{model}=512$, mỗi head $d_k=64$.

### Thứ tự từ ở đâu? Positional encoding {#positional}

Attention chỉ là tổng có trọng số — nếu đảo thứ tự token, các cặp điểm vẫn y nguyên (chỉ đổi chỗ). "Mèo cắn chó" và "chó cắn mèo" sẽ giống nhau! Vì vậy cộng thêm vào embedding một vector **mã hoá vị trí** ([[Positional Encoding|positional encoding]]). Transformer gốc dùng sóng sin/cos với nhiều tần số (tác giả chọn vì giả thuyết nó giúp học vị trí tương đối và có thể ngoại suy sang câu dài hơn lúc train); GPT (không thuộc bài này) học trực tiếp một vector cho mỗi vị trí. Bài gốc thử cả hai và thấy kết quả gần như nhau (Table 3, hàng E).

### Lắp thành một Transformer block {#block}

Mỗi block gồm hai tầng, mỗi tầng có lối tắt (residual — ch.03) và chuẩn hoá ([[Layer Normalization|LayerNorm]]):
1. **Attention** — trộn thông tin *giữa* các token.
2. **[[Feed-Forward Network]] (FFN)** — một MLP 2 layer (ch.01) áp **riêng cho từng token** — "suy nghĩ" về thông tin vừa thu được.

Xếp chồng $N$ block (Transformer gốc: 6; GPT-3: 96). Đầu vào: embedding + vị trí. Đầu ra (GPT): một layer linear + softmax cho xác suất token tiếp theo.

```viz
id: transformer-flow
title: "Hành trình của dữ liệu qua Transformer (decoder-only)"
goal: Nối mọi mảnh đã học thành một luồng: token → ID → embedding + vị trí → N × [attention + FFN, mỗi cái có residual & LayerNorm] → logits → softmax → token tiếp theo.
draw: |
  Sơ đồ dọc từ dưới lên: "Hà Nội là thủ" → [Tokenizer] → IDs → [Embedding] + [Position] → khối lặp "×N" gồm (LayerNorm → Masked Multi-Head Attention → ⊕ residual) rồi (LayerNorm → FFN → ⊕ residual) → [LayerNorm cuối] → [Linear → Softmax] → phân phối xác suất (top-4 thanh ngang) → "đô".
  Bên cạnh mỗi bước: shape của tensor, với n = 4 token, d_model = 768 (GPT-1-like): (4,) → (4,768) → … → (4, V).
controls:
  - Stepper 1..9 qua từng bước (tô sáng ô đang xét, các ô khác mờ)
  - Toggle "post-LN (Transformer 2017)" vs "pre-LN (GPT-2/3)" — đổi vị trí LayerNorm trên sơ đồ
  - Toggle "Encoder-decoder (bản gốc dịch máy)" — hiển thị thêm cột encoder và mũi tên cross-attention
compute: |
  Chỉ là sơ đồ + bảng shape. Xác suất top-4 cuối minh hoạ lấy từ ch.07: đô 0.823, phố 0.111, nhà 0.041, sông 0.025 (logits 4, 2, 1, 0.5; T=1).
notice: Attention là bước DUY NHẤT trộn thông tin giữa các token; FFN, LayerNorm, residual xử lý từng token riêng. Chỉ vector ở vị trí cuối dùng để đoán token tiếp theo khi sinh văn bản.
constraints: Xác suất là minh hoạ (logits đặt tay).
alt: Danh sách bước trong khối steps của mục "Cách hoạt động".
```

## Cách hoạt động {#mechanism}

```steps
- step: "Input X (n token × d_model) = embedding token + positional encoding."
- step: "Chiếu: Q = X W_Q, K = X W_K, V = X W_V (mỗi head một bộ)."
- step: "Điểm: S = Q Kᵀ / √d_k (n × n). Nếu là decoder: cộng mask (−∞ ở j > i)."
- step: "Weight: A = softmax(S) theo hàng."
- step: "Output head: A V. Ghép h head → nhân W_O."
- step: "Residual + LayerNorm (kiểu post-LN của bài 2017): X ← LayerNorm(X + Attention(X))."
- step: "FFN cho từng token: X ← LayerNorm(X + FFN(X)), FFN(x) = max(0, xW_1 + b_1)W_2 + b_2."
- step: "Lặp N block. Cuối cùng: logits = X W_outᵀ, softmax → xác suất token tiếp theo."
```

**Scaled dot-product attention:**

$$\mathrm{Attention}(Q,K,V)=\mathrm{softmax}\!\left(\frac{QK^\top}{\sqrt{d_k}}\right)V$$

Đọc là: $Q\in\mathbb R^{n\times d_k}$ — mỗi hàng là query của một token; $K\in\mathbb R^{n\times d_k}$ — key; $V\in\mathbb R^{n\times d_v}$ — value; $QK^\top$ là bảng $n\times n$ điểm khớp giữa mọi cặp token; chia $\sqrt{d_k}$ để điểm không quá lớn; softmax theo hàng biến điểm thành weight cộng lại bằng 1; nhân $V$ lấy trung bình có trọng số.

**Vì sao chia $\sqrt{d_k}$?** Nếu các thành phần của $q,k$ độc lập, trung bình 0, phương sai 1 thì $q\cdot k=\sum_{i=1}^{d_k}q_ik_i$ có phương sai $d_k$ (bài báo, chú thích 4; mô phỏng với $d_k=64$ cho phương sai ≈ 64). Tác giả **phỏng đoán** ("we suspect") rằng điểm lớn đẩy softmax vào vùng gần one-hot, nơi gradient cực nhỏ; họ dẫn thêm một thí nghiệm khác cho thấy additive attention hơn dot-product *không* scale khi $d_k$ lớn. Chia $\sqrt{d_k}$ đưa phương sai về 1 (đúng với giả thiết độc lập trên).

**Multi-head:**

$$\mathrm{MultiHead}(Q,K,V)=\mathrm{Concat}(\mathrm{head}_1,\dots,\mathrm{head}_h)W^O,\quad \mathrm{head}_i=\mathrm{Attention}(QW_i^Q,KW_i^K,VW_i^V)$$

Đọc là: mỗi head $i$ có ma trận chiếu riêng $W_i^Q,W_i^K\in\mathbb R^{d_{model}\times d_k}$, $W_i^V\in\mathbb R^{d_{model}\times d_v}$; kết quả $h$ head (mỗi cái $n\times d_v$) ghép cạnh nhau thành $n\times hd_v$ rồi nhân $W^O\in\mathbb R^{hd_v\times d_{model}}$. Với $d_k=d_v=d_{model}/h$, chi phí tương đương một head đầy đủ chiều.

**Feed-forward (từng vị trí):**

$$\mathrm{FFN}(x)=\max(0,\ xW_1+b_1)W_2+b_2$$

Đọc là: $W_1\in\mathbb R^{d_{model}\times d_{ff}}$ mở rộng (Transformer gốc: 512 → 2048), ReLU, rồi $W_2$ thu về $d_{model}$. Cùng weight cho mọi vị trí trong một layer; khác weight giữa các layer.

**Residual + LayerNorm (bản gốc, "post-LN"):** $\ \mathbf x \leftarrow \mathrm{LayerNorm}(\mathbf x+\mathrm{Sublayer}(\mathbf x))$. Các mô hình GPT-2/GPT-3 dùng "pre-LN" (*không* phải từ bài 2017): $\mathbf x\leftarrow\mathbf x+\mathrm{Sublayer}(\mathrm{LayerNorm}(\mathbf x))$ — thường được báo cáo là ổn định hơn khi rất sâu (kiến thức chung, chưa kiểm trong PDF).

**Positional encoding sin/cos:**

$$PE_{(pos,2i)}=\sin\!\left(\frac{pos}{10000^{2i/d_{model}}}\right),\quad PE_{(pos,2i+1)}=\cos\!\left(\frac{pos}{10000^{2i/d_{model}}}\right)$$

Đọc là: $pos$ là vị trí token (0, 1, 2…); $i$ là chỉ số cặp chiều; mỗi cặp chiều là một sóng với bước sóng từ $2\pi$ đến $10000\cdot2\pi$. Ví dụ $d_{model}=4$: vị trí 1 → $(0{,}841;\ 0{,}540;\ 0{,}010;\ 1{,}000)$.

## Chi tiết cho người muốn đào sâu {#deep-dive .collapsible}

**Ba cách dùng attention trong bản gốc (encoder–decoder, dịch máy):** (1) self-attention trong [[Encoder|encoder]] — nhìn mọi vị trí; (2) masked self-attention trong [[Decoder|decoder]]; (3) encoder–decoder (cross) attention — query từ decoder, key/value từ output encoder. Bài 2017 chỉ trình bày kiến trúc encoder–decoder. **[[Decoder-only|Decoder-only]]** (GPT: chỉ giữ (2), bỏ encoder và cross-attention) và encoder-only (BERT) là các biến thể về sau — *không* nằm trong bài này.

**Đếm parameter (bỏ bias, LayerNorm):** mỗi block có attention $4d_{model}^2$ ($W_Q,W_K,W_V,W_O$) + FFN $2d_{model}d_{ff}$. Với $d_{ff}=4d_{model}$: $12d_{model}^2$ mỗi block, tổng $N\approx12\,n_{layer}d_{model}^2$ (Kaplan et al., Eq. 2.1). Kiểm: GPT-3 175B ($n_{layer}=96$, $d_{model}=12288$): $12\cdot96\cdot12288^2\approx173{,}9$B, cộng embedding token $50257\cdot12288\approx0{,}62$B và vị trí $2048\cdot12288\approx0{,}03$B → ≈174,6B ≈ 175B. Encoder layer Transformer base: $4\cdot512^2+2\cdot512\cdot2048=3{,}15$M.

**Độ phức tạp (Table 1 của bài báo):**

| Loại layer | Phép tính mỗi layer | Số bước tuần tự | Đường đi dài nhất giữa 2 vị trí |
|---|---|---|---|
| Self-attention | $O(n^2\cdot d)$ | $O(1)$ | $O(1)$ |
| Recurrent (RNN) | $O(n\cdot d^2)$ | $O(n)$ | $O(n)$ |
| Convolution (kernel $k$) | $O(k\cdot n\cdot d^2)$ | $O(1)$ | $O(\log_k n)$ |

Bài báo lưu ý self-attention nhanh hơn recurrent khi $n<d$ (thường đúng với câu dịch dùng word-piece/BPE); với convolution, $O(\log_k n)$ áp dụng cho dilated convolution (kernel liền nhau cần $O(n/k)$ layer). Chi phí $O(n^2)$ theo độ dài ngữ cảnh là lý do ngữ cảnh dài đắt — và là động lực của KV cache, sparse/flash attention (ch.10; GPT-3 đã xen kẽ dense và sparse attention).

**Cài đặt NumPy (một head, có mask):**

```python
def attention(X, Wq, Wk, Wv, causal=True):
    Q, K, V = X @ Wq, X @ Wk, X @ Wv            # (n, d_k), (n, d_k), (n, d_v)
    S = Q @ K.T / np.sqrt(K.shape[-1])           # (n, n)
    if causal:
        S = S + np.triu(np.full(S.shape, -np.inf), k=1)
    S = S - S.max(axis=-1, keepdims=True)        # ổn định số
    A = np.exp(S); A /= A.sum(axis=-1, keepdims=True)
    return A @ V                                  # (n, d_v)

def layer_norm(x, g, b, eps=1e-5):
    mu = x.mean(-1, keepdims=True); var = x.var(-1, keepdims=True)
    return g * (x - mu) / np.sqrt(var + eps) + b

def block_pre_ln(X, p):                           # kiểu GPT-2/3
    X = X + multi_head(layer_norm(X, *p['ln1']), p['attn']) @ p['Wo']
    X = X + ffn(layer_norm(X, *p['ln2']), p['ffn'])
    return X
```

**Siêu tham số huấn luyện bản gốc:** Adam ($\beta_1=0{,}9$, $\beta_2=0{,}98$, $\epsilon=10^{-9}$); learning rate $d_{model}^{-0{,}5}\min(\text{step}^{-0{,}5},\text{step}\cdot\text{warmup}^{-1{,}5})$ với warmup 4000; residual dropout 0,1 (base); dropout còn áp lên tổng embedding + positional encoding; label smoothing 0,1 (làm perplexity tệ hơn, vì mô hình học cách bớt chắc chắn, nhưng accuracy và BLEU tốt hơn). Learning rate tăng tuyến tính trong 4000 bước đầu rồi giảm tỉ lệ với $1/\sqrt{\text{step}}$. Base: 100.000 bước ≈ 12 giờ (0,4 s/bước); big: 300.000 bước ≈ 3,5 ngày (1,0 s/bước), đều trên một máy 8 GPU P100. Khi suy luận: trung bình 5 (base) / 20 (big) checkpoint cuối, beam search cỡ 4, length penalty 0,6. Embedding nhân với $\sqrt{d_{model}}$ và chia sẻ weight với layer pre-softmax.

**Biến thể hiện đại (để đọc code LLM ngày nay):** RoPE (rotary position embedding) thay positional encoding cộng; RMSNorm thay LayerNorm; SwiGLU thay ReLU trong FFN; multi-query/grouped-query attention (ch.10) để giảm KV cache; FlashAttention (tính attention chính xác nhưng tối ưu bộ nhớ).

**Diễn giải head:** có head học các mẫu dễ đọc (nhìn token trước, khớp ngoặc, đồng tham chiếu), nhưng heatmap attention **không** phải lời giải thích đầy đủ cho quyết định của mô hình — thông tin còn đi qua value, FFN, residual.

## Lưu ý / hiểu lầm thường gặp {#pitfalls}

- **"Attention weight cao = mô hình 'hiểu' quan hệ đó."** Nghe hợp lý vì heatmap trông rất trực quan. Nhưng weight chỉ nói lượng value được trộn ở một head, một layer; quyết định cuối là kết quả của nhiều head, nhiều layer, FFN. Đừng đọc heatmap như bằng chứng nhân quả.
- **"Query, key, value là ba thứ khác nhau của dữ liệu."** Trong self-attention, cả ba đều được tính từ **cùng** vector token, qua ba ma trận học được khác nhau.
- **"Transformer tự biết thứ tự từ."** Không — attention bất biến với hoán vị; thứ tự đến từ positional encoding (và causal mask trong decoder).
- **"Chia $\sqrt{d_k}$ là để chuẩn hoá xác suất."** Softmax đã chuẩn hoá tổng = 1; chia $\sqrt{d_k}$ là để điều chỉnh **độ gắt** của softmax (tránh bão hoà).
- **"GPT dùng cả encoder và decoder như bài 2017."** GPT là decoder-only. Bản 2017 là encoder–decoder cho dịch máy.
- **"Attention là toàn bộ Transformer."** Khoảng 2/3 parameter mỗi block nằm ở FFN ($8d^2$ so với $4d^2$ cho attention khi $d_{ff}=4d$).

## Bài báo gốc {#papers}

**2017 · Attention Is All You Need**
- **Tác giả:** Ashish Vaswani, Noam Shazeer, Niki Parmar, Jakob Uszkoreit, Llion Jones, Aidan N. Gomez, Łukasz Kaiser, Illia Polosukhin (NIPS 2017)
- **Link:** https://arxiv.org/abs/1706.03762
- **Vấn đề:** dịch máy dùng RNN/CNN + attention — tuần tự, khó song song, khó nắm phụ thuộc xa.
- **Ý tưởng chính (kiến trúc encoder–decoder):** bỏ hẳn recurrence và convolution; chỉ dùng attention (multi-head, scaled dot-product) + FFN + residual + LayerNorm + positional encoding.
- **Kết quả:** WMT 2014 Anh→Đức 28,4 BLEU (hơn kết quả tốt nhất trước đó, kể cả ensemble, hơn 2 BLEU); Anh→Pháp 41,8 BLEU (single model) theo abstract và Table 2 (mục 6.1 của cùng bản v7 ghi 41,0 — mâu thuẫn nội bộ của bài báo); big model train 3,5 ngày trên 8 GPU P100 (base: 12 giờ), chi phí chỉ là một phần nhỏ so với các mô hình trước. Bài còn thử parsing cú pháp tiếng Anh (WSJ F1 91,3 / 92,7 bán giám sát).
- **Vì sao quan trọng với LLM:** GPT (không thuộc bài này) là chồng các block giống decoder của bài này nhưng bỏ cross-attention; khả năng song song hoá là điều kiện để train trên hàng trăm tỉ token.

## Bảng dữ liệu {#tables}

**Cấu hình Transformer gốc (Table 3):**

| | $N$ (block) | $d_{model}$ | $d_{ff}$ | $h$ | $d_k=d_v$ | $P_{drop}$ | $\epsilon_{ls}$ | bước train | Parameter |
|---|---|---|---|---|---|---|---|---|---|
| base | 6 | 512 | 2048 | 8 | 64 | 0,1 | 0,1 | 100K | 65M |
| big | 6 | 1024 | 4096 | 16 | 64 | 0,3 | 0,1 | 300K | 213M |

**Kết quả dịch (Table 2, BLEU, newstest2014):**

| Mô hình | EN-DE | EN-FR | Chi phí train (FLOPs) EN-DE |
|---|---|---|---|
| GNMT + RL | 24,6 | 39,92 | 2,3·10¹⁹ |
| ConvS2S | 25,16 | 40,46 | 9,6·10¹⁸ |
| MoE | 26,03 | 40,56 | 2,0·10¹⁹ |
| ConvS2S Ensemble | 26,36 | 41,29 | 7,7·10¹⁹ |
| Transformer (base) | 27,3 | 38,1 | 3,3·10¹⁸ |
| Transformer (big) | 28,4 | 41,8 | 2,3·10¹⁹ |

## Tự kiểm tra {#quiz}

1. Với $d_k=64$, điểm thô $q\cdot k=16$. Sau khi chia $\sqrt{d_k}$ còn bao nhiêu?
   **Đáp án:** 2.
2. Trong ví dụ "con mèo ngủ", nếu bật causal mask, output của "con" là gì và vì sao?
   **Đáp án:** (1, 0) = value của chính nó — nó chỉ được nhìn chính mình.
3. Trắc nghiệm: thành phần nào **trộn thông tin giữa các token**? (A) FFN; (B) LayerNorm; (C) Self-attention; (D) Residual connection.
   **Đáp án:** C. **Giải thích:** FFN và LayerNorm áp riêng từng vị trí; residual cộng input của *cùng* vị trí.
4. Đảo thứ tự hai token trong input của một attention layer **không có** positional encoding và **không** mask. Output thay đổi thế nào?
   **Đáp án:** output của hai token đó đổi chỗ cho nhau, giá trị không đổi (attention hoán vị tương đương — permutation-equivariant) → mô hình không phân biệt được thứ tự.
5. Ước lượng số parameter của mô hình 24 block, $d_{model}=1024$ (bỏ embedding).
   **Đáp án:** $12\cdot24\cdot1024^2\approx302$M. (Gần GPT-3 Medium 350M khi cộng embedding $50257\cdot1024\approx51$M.)

## Kết nối {#connections}

- **Trước:** 05 cho vector đầu vào; 01 cho FFN; 03 cho residual connection; softmax từ 01.
- **Tiếp theo (07):** có kiến trúc rồi — train nó thế nào để thành mô hình ngôn ngữ? Pre-training bằng đoán token tiếp theo trên kho văn bản khổng lồ.
- **Về sau (10):** chi phí $O(n^2)$ và việc sinh từng token dẫn đến KV cache; FFN chiếm nhiều parameter dẫn đến ý tưởng MoE (thay một FFN bằng nhiều "expert").
