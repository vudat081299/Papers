---
id: "10"
slug: inference-efficiency
nav_title: "KV Cache, Quantization & MoE"
subtitle: "Chạy LLM nhanh hơn, rẻ hơn, nhẹ hơn"
stars: { "KV Cache": 4, "Quantization": 4, "Mixture of Experts (MoE)": 4 }
concepts: [Inference, Prefill, Decode, KV Cache, Multi-Query Attention, Grouped-Query Attention, Quantization, FP16, INT8, INT4, Scale, Outlier, Post-training Quantization, Mixture of Experts, Expert, Router, Top-k Routing, Active Parameters, Load Balancing]
papers: [MQA, GQA, LLM.int8, GPTQ, SG-MoE, Switch, Mixtral]
prev: finetuning-rlhf
next: home
---

# KV Cache, Quantization & Mixture of Experts {#title}

> Câu hỏi của bài: **Một mô hình hàng trăm tỉ parameter — làm sao trả lời nhanh, vừa bộ nhớ GPU, và không tốn quá nhiều tính toán?**

## TL;DR {#tldr}

Ba mẹo, ba vấn đề:
- **[[KV Cache]]** — chống *tính lặp*: khi sinh từng token, các vector key/value của token cũ không đổi, nên lưu lại dùng tiếp thay vì tính lại. Đổi bộ nhớ lấy tốc độ.
- **[[Quantization]]** — chống *nặng*: lưu mỗi weight bằng ít bit hơn (16 → 8 → 4 bit), mô hình nhẹ đi 2–4 lần, chấp nhận sai số nhỏ.
- **[[Mixture of Experts]] (MoE)** — chống *tính thừa*: thay một khối FFN to bằng nhiều "chuyên gia", mỗi token chỉ gọi vài chuyên gia. Mô hình có nhiều parameter nhưng mỗi token chỉ dùng một phần.

**Ví dụ đời thường:** (KV cache) làm bài toán dài — ghi kết quả trung gian ra giấy nháp thay vì tính lại từ đầu mỗi bước. (Quantization) lưu ảnh JPEG thay vì ảnh RAW — nhẹ hơn nhiều, mắt khó thấy khác. (MoE) bệnh viện có nhiều bác sĩ chuyên khoa; lễ tân (router) chỉ gửi bạn tới 1–2 bác sĩ phù hợp chứ không khám tất cả.

## Trực giác {#intuition}

### Phần A — KV cache {#kv-cache}

**Sinh văn bản là tuần tự.** Để viết "Hà Nội là thủ đô", mô hình phải có "đô" trước khi đoán token sau đó. Mỗi bước, token mới cần attention tới **mọi token trước** — tức cần key $K$ và value $V$ của chúng (ch.06).

**Quan sát then chốt:** nhờ causal mask, $K$ và $V$ của token cũ **không bao giờ đổi** khi thêm token mới (token cũ không nhìn token mới). Vậy tính một lần, cất vào bộ nhớ (cache), mỗi bước chỉ tính $q,k,v$ cho **token mới** rồi nối $k,v$ vào cache.

Đếm số lần phải tính cặp $k,v$ (cho mỗi layer) khi prompt có $P$ token và sinh $T$ token:

| $P$ | $T$ | Không cache: $TP+\frac{T(T-1)}{2}$ | Có cache: $P+T-1$ |
|---|---|---|---|
| 10 | 10 | 145 | 19 |
| 100 | 100 | 14.950 | 199 |
| 1000 | 1000 | 1.499.500 | 1.999 |

Không cache: chi phí tăng theo **bình phương** độ dài; có cache: **tuyến tính** (đây là số lần tính $k,v$; mỗi bước attention vẫn phải đọc toàn bộ cache, tức $O(n)$ mỗi bước). GB trong chương này = $10^9$ byte.

**Cái giá: bộ nhớ.** Mỗi token cần lưu $k$ và $v$ ở mọi layer. Với GPT-3 175B (96 layer, 96 head × 128 chiều = 12.288), lưu bằng FP16 (2 byte/số):

$$2\ (k,v)\times96\ \text{layer}\times12288\times2\ \text{byte}\approx4{,}72\ \text{MB mỗi token}$$

Một chuỗi đầy 2048 token ≈ **9,66 GB** — chỉ cho cache, chưa kể weight, và nhân thêm theo số người dùng cùng lúc.

**Giảm cache:** cho nhiều head query **dùng chung** key/value. [[Multi-Query Attention]] (MQA): mọi head dùng 1 cặp K/V. [[Grouped-Query Attention]] (GQA): chia head thành nhóm, mỗi nhóm một cặp K/V — chất lượng gần multi-head, tốc độ gần MQA. Ý tưởng MQA lấy từ Shazeer 2019 (không nằm trong bộ bài đã đọc — theo kiến thức, bài GQA có mô tả lại). Ví dụ cấu hình 80 layer, 64 query head, 8 KV head × 128 chiều (kiểu Llama 2 70B), FP16, 4096 token: cache ≈ 1,34 GB/chuỗi thay vì 10,7 GB nếu mọi head có K/V riêng (giảm 8 lần).

```viz
id: kv-cache-race
title: "Sinh token: không cache vs có cache"
goal: Thấy không cache phải tính lại K,V của mọi token cũ ở mỗi bước (chi phí tăng dần), có cache chỉ tính cho token mới (chi phí mỗi bước không đổi) nhưng bộ nhớ cache lớn dần.
draw: |
  Hai làn song song. Mỗi làn là dãy ô token (prompt màu xám: "Hà Nội là thủ"; token sinh màu xanh: "đô", ",", "một", "thành", "phố", ...).
  Làn "Không cache": mỗi bước, mọi ô nháy cam (đang tính k,v). Làn "Có cache": chỉ ô mới nháy cam, các ô cũ có biểu tượng ổ đĩa (đã lưu).
  Bộ đếm mỗi làn: "lần tính k,v (cộng dồn)" và (làn cache) "bộ nhớ cache" = số token × kích thước/ token.
  Đồ thị nhỏ: đường cộng dồn theo bước (không cache: cong lên; cache: thẳng).
controls:
  - slider P ∈ [1, 50] (mặc định 4), T ∈ [1, 100] (mặc định 20)
  - Step / Play / Reset
  - select cấu hình bộ nhớ: "GPT-3 175B FP16 (4.72 MB/token)" | "80L, 8 KV head×128, FP16 (0.328 MB/token)" | "80L, 64 head×128, FP16 (2.62 MB/token)"
compute: |
  Bước t (t = 1..T) sinh token thứ t, chuỗi đang có P + t − 1 token.
  Không cache: tính k,v cho P + t − 1 token. Tổng = T·P + T(T−1)/2.
  Có cache: bước 1 (prefill) tính P; mỗi bước sau tính 1. Tổng = P + T − 1.
  Bộ nhớ cache sau bước t = (P + t) × bytes_per_token (token vừa sinh được lưu khi đưa vào bước kế tiếp; hiển thị làm tròn).
  bytes_per_token = 2 × n_layer × n_kv_head × d_head × 2 byte.
  Kiểm: P=T=10 → 145 vs 19; P=T=100 → 14,950 vs 199; GPT-3 per token 4,718,592 byte; 2048 token → 9.66 GB.
notice: Ở mỗi bước, có cache vẫn phải làm attention của 1 query với toàn bộ cache (chi phí đọc bộ nhớ tăng theo độ dài) — cache bỏ được phần TÍNH LẠI, không bỏ được việc ĐỌC.
constraints: Đếm theo "số token phải chiếu k,v" mỗi layer, bỏ qua hằng số FLOPs; đủ để thấy bậc tăng.
alt: Bảng P/T và phép tính 4,72 MB/token trong Phần A.
```

### Phần B — Quantization {#quantization}

**Bộ nhớ weight = số parameter × số byte mỗi parameter:**

| Mô hình | FP32 (4 byte) | FP16/BF16 (2 byte) | INT8 (1 byte) | INT4 (0,5 byte) |
|---|---|---|---|---|
| 7B | 28 GB | 14 GB | 7 GB | 3,5 GB |
| 70B | 280 GB | 140 GB | 70 GB | 35 GB |
| 175B | 700 GB | 350 GB | 175 GB | 87,5 GB |

(Chưa tính KV cache, activation, và phần phụ như hệ số scale.)

**Cách lượng tử hoá đơn giản nhất — absmax đối xứng:** tìm giá trị tuyệt đối lớn nhất của nhóm weight, chia khoảng thành các bậc nguyên, làm tròn từng weight về bậc gần nhất.

Ví dụ 8 weight: $(0{,}12;\ -0{,}50;\ 0{,}33;\ 0{,}05;\ -0{,}21;\ 0{,}48;\ -0{,}07;\ 0{,}26)$, max $|w|=0{,}50$.

| Số bit | Bậc nguyên dùng | scale $=0{,}5/q_{max}$ | Giá trị khôi phục | Sai số lớn nhất |
|---|---|---|---|---|
| 8 | −127…127 | 0,00394 | 0,118; −0,500; 0,331; 0,051; −0,209; 0,480; −0,071; 0,260 | 0,0019 |
| 4 | −7…7 | 0,0714 | 0,143; −0,500; 0,357; 0,071; −0,214; 0,500; −0,071; 0,286 | 0,027 |
| 2 | −1…1 (chỉ 3 mức) | 0,5 | 0; −0,5; 0,5; 0; 0; 0,5; 0; 0,5 | 0,24 |

8 bit gần như không mất gì; 4 bit chấp nhận được; 2 bit kiểu ngây thơ thì nhiều weight nhỏ thành 0 — mất thông tin rõ rệt.

**Kẻ thù: [[Outlier|outlier]].** Đổi một weight ($0{,}05$) thành $8{,}0$. Max mới là 8 → scale INT4 $=8/7\approx1{,}14$: mọi weight khác (|w| ≤ 0,5) đều làm tròn về **0**. Một giá trị bất thường phá hỏng cả nhóm. LLM.int8() phát hiện trong LLM từ khoảng 6,7B parameter xuất hiện các "đặc trưng outlier" có hệ thống như vậy, và giải bằng cách tách riêng các chiều outlier để tính ở 16 bit (khoảng 0,1% đặc trưng), phần còn lại 8 bit.

```viz
id: quantize-vector
title: "Lượng tử hoá một vector weight"
goal: Thấy sai số tăng khi giảm số bit; một outlier làm hỏng độ chính xác của cả nhóm; chia nhóm nhỏ (per-group scale) giảm tác hại.
draw: |
  Trục số ngang [−max, max] với các vạch bậc lượng tử (2^b − 1 vạch, đối xứng). 8 chấm tròn = weight gốc; 8 chấm vuông = weight khôi phục; đoạn nối thể hiện sai số.
  Bảng dưới: w, q (số nguyên), ŵ, |w − ŵ|; dòng tổng: max error, MSE, bộ nhớ (bit × 8 + 16 bit cho scale).
controls:
  - select bits ∈ {8, 4, 3, 2}
  - toggle "thêm outlier" (w[3] = 8.0)
  - select "nhóm scale": 1 nhóm 8 phần tử | 2 nhóm 4 phần tử (mỗi nhóm scale riêng)
  - cho phép kéo từng weight
compute: |
  q_max = 2^(b−1) − 1 ; scale = max|w_group| / q_max ; q = clip(round(w/scale), −q_max, q_max) ; ŵ = q·scale
  round: làm tròn nửa về số chẵn (như NumPy) — ghi chú trên hình.
  Kiểm (không outlier, 1 nhóm): b=8 → scale 0.003937, max err 0.0019, MSE ≈ 1e−6; b=4 → scale 0.07143, max err 0.0271, MSE 0.00035; b=2 → scale 0.5, max err 0.24, MSE 0.0191.
  Outlier, b=4, 1 nhóm → q = [0,0,0,7,0,0,0,0]; b=8 → q = [2,−8,5,127,−3,8,−1,4].
notice: Với outlier, chia 2 nhóm: nhóm không chứa outlier giữ độ chính xác tốt — lý do các phương pháp thực tế dùng scale theo hàng/theo nhóm nhỏ (ví dụ 64–128 phần tử).
constraints: Đây là lượng tử hoá đối xứng absmax, round-to-nearest; các phương pháp thật (GPTQ, AWQ…) chọn giá trị lượng tử thông minh hơn để bù sai số.
alt: Hai bảng trong Phần B (bộ nhớ theo bit, sai số theo bit) và đoạn về outlier.
```

### Phần C — Mixture of Experts {#moe}

Trong mỗi Transformer block, FFN chiếm khoảng 2/3 parameter (ch.06). MoE thay **một** FFN bằng **$E$ FFN** ("[[Expert|expert]]") và một [[Router|router]] nhỏ. Với mỗi token, router chấm điểm các expert, chỉ chọn top-$k$ (thường $k=1$ hoặc 2) để chạy, rồi cộng kết quả theo trọng số.

Ví dụ 4 expert, router cho logits $(2{,}0;\ 1{,}0;\ 0{,}1;\ -1{,}0)$ → softmax $(0{,}638;\ 0{,}235;\ 0{,}095;\ 0{,}032)$. Chọn top-2: expert 1 và 2; chuẩn hoá lại trên 2 expert được chọn → trọng số $(0{,}731;\ 0{,}269)$. Output $=0{,}731\cdot\mathrm{FFN}_1(x)+0{,}269\cdot\mathrm{FFN}_2(x)$. Expert 3, 4 **không chạy** cho token này.

**Tổng parameter vs [[Active Parameters|parameter hoạt động]]:** Mixtral 8x7B có 8 expert mỗi layer, chọn 2 → tổng 47B parameter nhưng mỗi token chỉ dùng 13B. (Không phải 56B vì attention và embedding dùng chung, chỉ FFN nhân 8.) Compute mỗi token ~ như mô hình 13B; bộ nhớ phải chứa đủ 47B.

**[[Load Balancing|Cân bằng tải]]:** nếu router dồn hầu hết token vào 1 expert, expert đó quá tải, các expert khác không học. Thêm loss phụ khuyến khích chia đều: Switch Transformer dùng $\alpha N\sum_i f_iP_i$ — bằng $\alpha$ khi phân phối đều, lớn hơn khi lệch (ví dụ 4 expert với $f=(0{,}7;0{,}1;0{,}1;0{,}1)$, $P=(0{,}6;0{,}15;0{,}15;0{,}1)$: $N\sum f_iP_i=1{,}84$ so với 1,0 khi đều).

```viz
id: moe-router
title: "Router gửi token tới expert"
goal: Thấy mỗi token chỉ kích hoạt top-k expert; đếm tải mỗi expert; thấy tác dụng của loss cân bằng.
draw: |
  Trái: 8 token của câu "Hà Nội là thủ đô của Việt Nam" (chia token minh hoạ theo từ: Hà, Nội, là, thủ, đô, của, Việt, Nam).
  Giữa: router (hình phễu). Phải: 4 hộp expert E1..E4, mỗi hộp có thanh tải (số token được gửi tới) và vạch "capacity".
  Mũi tên từ token tới expert được chọn, độ dày ∝ trọng số gate.
  Hover token: hiện 4 logit, softmax, top-k, trọng số chuẩn hoá.
controls:
  - select k ∈ {1, 2} (mặc định 2)
  - slider "lệch router" λ ∈ [0, 3] (mặc định 0): cộng λ vào logit của E1 cho mọi token — mô phỏng router bị lệch
  - toggle "áp lực cân bằng": trừ vào logit mỗi expert một lượng 0.5 × (tải hiện tại / tải trung bình − 1), lặp 5 vòng (minh hoạ định tính)
  - slider capacity factor ∈ [1.0, 2.0] (mặc định 1.25): capacity = ceil(8·k/4 × factor); token vượt capacity bị "drop" (mũi tên đứt, đi qua residual)
compute: |
  Logits router (đặt tay, tất định) cho 8 token × 4 expert:
    Hà [2.0, 1.0, 0.1, −1.0]; Nội [1.5, 0.2, 1.1, −0.5]; là [0.1, 2.2, 0.3, 0.0]; thủ [−0.3, 0.4, 1.8, 0.9];
    đô [0.2, −0.1, 1.6, 1.2]; của [0.0, 2.0, −0.2, 0.5]; Việt [1.9, 0.3, 0.0, 1.0]; Nam [1.2, 0.1, 0.2, 1.4].
  p = softmax(logits + bias); top-k; gate = p_topk / Σ p_topk (= softmax trên các logit top-k, như Mixtral).
  Kiểm token "Hà": p = (0.638, 0.235, 0.095, 0.032); top-2 = E1, E2; gate = (0.731, 0.269).
  Tải_i = số token chọn E_i. Hiển thị f_i = tải_i/(8k) và P_i = trung bình p_i; aux = 4·Σ f_i P_i.
notice: λ lớn → E1 quá tải, vượt capacity → token bị drop; aux loss tăng. Bật áp lực cân bằng → tải đều hơn.
constraints: Logits đặt tay; "áp lực cân bằng" là minh hoạ định tính, không phải thuật toán train thật (thật là gradient của aux loss).
alt: Ví dụ token "Hà" và đoạn về load balancing trong Phần C.
```

## Cách hoạt động {#mechanism}

```steps
- step: "Prefill: đưa toàn bộ prompt vào một lượt (song song), tính và lưu K,V của mọi token ở mọi layer vào cache."
- step: "Decode bước t: chỉ đưa token mới nhất vào; mỗi layer tính q,k,v cho nó, nối k,v vào cache, attention q với toàn bộ cache."
- step: "Trong mỗi block MoE: router chọn top-k expert cho token, chạy các expert đó, cộng theo gate."
- step: "Các phép nhân ma trận dùng weight đã lượng tử hoá (giải lượng tử từng khối khi tính, hoặc nhân trực tiếp INT8)."
- step: "Logits → chọn token → lặp lại decode."
```

**Bộ nhớ KV cache:**

$$\text{KV bytes} = 2\times n_{layer}\times n_{kv\_head}\times d_{head}\times n_{token}\times n_{batch}\times b$$

Đọc là: hệ số 2 cho key và value; $n_{layer}$ số layer; $n_{kv\_head}$ số head có K/V riêng (= số head nếu multi-head thường, 1 nếu MQA, số nhóm nếu GQA); $d_{head}$ số chiều mỗi head; $n_{token}$ độ dài chuỗi; $n_{batch}$ số chuỗi cùng lúc; $b$ số byte mỗi số (FP16: 2).

**Lượng tử hoá absmax đối xứng:**

$$s=\frac{\max_i|w_i|}{2^{b-1}-1},\qquad q_i=\mathrm{clip}\!\left(\mathrm{round}\!\left(\frac{w_i}{s}\right),-(2^{b-1}-1),\,2^{b-1}-1\right),\qquad \hat w_i=q_i\cdot s$$

Đọc là: $b$ số bit; $s$ hệ số scale (lưu ở độ chính xác cao, một số cho cả nhóm); $q_i$ số nguyên được lưu; $\hat w_i$ giá trị khôi phục khi tính. Sai số làm tròn mỗi weight tối đa $s/2$ — với số bit đủ lớn, giảm 1 bit thì $s$ xấp xỉ gấp đôi (từ 4 xuống 2 bit, $s$ tăng 7 lần: 0,0714 → 0,5).

**Lớp MoE (dạng Mixtral):**

$$y=\sum_{i\in\mathrm{TopK}(x)}\mathrm{softmax}\big(\mathrm{TopK}(xW_g)\big)_i\cdot\mathrm{FFN}_i(x)$$

Đọc là: $W_g$ là weight của router; $xW_g$ cho một logit mỗi expert; TopK giữ $k$ logit lớn nhất (các logit khác coi như $-\infty$); softmax trên chúng cho trọng số gate; chỉ $k$ expert được chọn chạy FFN.

**Loss cân bằng (Switch Transformer):**

$$\mathcal L_{aux}=\alpha\cdot N\cdot\sum_{i=1}^{N}f_i\cdot P_i$$

Đọc là: $N$ số expert; $f_i$ tỉ lệ token thực sự được gửi tới expert $i$; $P_i$ xác suất router trung bình dành cho expert $i$; $\alpha$ hệ số nhỏ (Switch dùng $10^{-2}$). Nhỏ nhất khi mọi $f_i=P_i=1/N$.

## Chi tiết cho người muốn đào sâu {#deep-dive .collapsible}

**KV cache — điểm nghẽn thật là bộ nhớ băng thông.** Decode mỗi bước chỉ có 1 token/chuỗi nên phép nhân ma trận "mỏng"; thời gian chủ yếu là **đọc** weight và cache từ bộ nhớ GPU. Vì thế: batch nhiều chuỗi để dùng chung một lần đọc weight; giảm cache (MQA/GQA, lượng tử hoá cache về 8 bit); quản lý cache theo trang để tránh phân mảnh (PagedAttention/vLLM — đọc thêm); sliding-window attention giới hạn cache. Prefill thì ngược lại — nặng tính toán, song song tốt.

**Pseudo-code decode với cache (một layer, một head):**

```python
def decode_step(x_new, cache, Wq, Wk, Wv):
    q, k, v = x_new @ Wq, x_new @ Wk, x_new @ Wv     # chỉ cho token mới: (1, d)
    cache['K'] = np.vstack([cache['K'], k])           # (t, d)
    cache['V'] = np.vstack([cache['V'], v])
    s = (q @ cache['K'].T) / np.sqrt(q.shape[-1])     # (1, t) — không cần mask: cache chỉ chứa quá khứ
    a = np.exp(s - s.max()); a /= a.sum()
    return a @ cache['V']
```

**Quantization — phân loại:**
- **Weight-only vs weight+activation:** *(phân loại và AWQ/SmoothQuant theo kiến thức chung, không nằm trong bộ bài đã đọc)* weight-only (GPTQ, AWQ) giảm bộ nhớ và băng thông, tính vẫn ở FP16; W8A8 (LLM.int8(), SmoothQuant) nhân INT8 thật.
- **Post-training quantization (PTQ)** vs **quantization-aware training (QAT)**: PTQ lượng tử hoá sau khi train (rẻ, phổ biến); QAT mô phỏng lượng tử hoá trong lúc train.
- **Độ mịn của scale:** per-tensor → per-channel/hàng (vector-wise trong LLM.int8()) → per-group (64–128 phần tử) — mịn hơn thì chính xác hơn, tốn thêm bộ nhớ cho scale.
- **GPTQ:** lượng tử hoá từng cột weight và **bù sai số** vào các cột chưa lượng tử dựa trên thông tin bậc hai (xấp xỉ Hessian từ dữ liệu hiệu chỉnh); 175B xuống 3–4 bit trong ~4 GPU-giờ, suy giảm không đáng kể; tăng tốc inference ~3,25× (A100) và ~4,5× (A6000) so với FP16.
- **LLM.int8():** vector-wise quantization + mixed-precision decomposition cho chiều outlier; inference 175B ở 8 bit không suy giảm; giảm một nửa bộ nhớ so với 16 bit.
- **Định dạng số thực:** FP16 (5 bit mũ, 10 bit định trị), BF16 (8 bit mũ, 7 bit định trị — cùng dải với FP32), FP8 (E4M3/E5M2). INT4 thường kèm scale per-group.

**MoE — lịch sử & chi tiết:**
- Shazeer et al. 2017: sparsely-gated MoE với **noisy top-k gating** (thêm nhiễu học được vào logit trước top-k để cân bằng), giữa các layer LSTM; tới 137B parameter, tăng capacity >1000× với chi phí tính toán tăng ít; hai loss cân bằng: importance $w_{imp}\cdot CV(\text{Importance})^2$ và load $w_{load}\cdot CV(\text{Load})^2$ (CV = hệ số biến thiên).
- Switch Transformer 2021: đơn giản hoá thành **top-1**; capacity factor = (token/expert) × hệ số; token vượt capacity bị bỏ qua (đi qua residual); tới 1,6T parameter; tới 7× tăng tốc pre-training so với T5-Base/T5-Large với cùng tài nguyên tính toán.
- Mixtral 8x7B (2024): 8 expert SwiGLU/layer, top-2, 47B tổng / 13B active.
- Bản thân bảng kết quả Transformer 2017 đã có một mô hình MoE (Shazeer 2017) làm đối thủ (EN-DE 26,03 BLEU).
- **Chi phí ẩn:** tất cả expert phải nằm trong bộ nhớ; giao tiếp giữa GPU khi expert nằm trên nhiều máy (expert parallelism); train kém ổn định hơn; fine-tune dễ overfit hơn.

**Kết hợp với scaling laws (ch.08):** MoE cho phép tăng $N$ mà giữ compute/token gần như cố định — nên luật "C ≈ 6ND" phải dùng **parameter hoạt động** cho compute; còn bộ nhớ dùng tổng parameter.

## Lưu ý / hiểu lầm thường gặp {#pitfalls}

- **"KV cache làm mô hình thông minh hơn/nhớ cuộc trò chuyện lâu dài."** Nghe hợp lý vì tên là "cache" (bộ nhớ). Thực ra nó chỉ là tối ưu tính toán: output y hệt như khi tính lại từ đầu. Không có kiến thức mới nào được lưu.
- **"Có KV cache thì sinh token dài không tốn thêm."** Mỗi bước vẫn phải đọc toàn bộ cache (attention với mọi token cũ) và cache phình theo độ dài — giới hạn số người dùng đồng thời và độ dài ngữ cảnh.
- **"Tại sao không cache Q?"** Query của token cũ không bao giờ được dùng lại — chỉ token mới cần hỏi. Vì vậy chỉ có K và V được cache.
- **"Quantization 4 bit = mô hình ngu đi 4 lần."** Sai số tăng nhưng với phương pháp tốt (GPTQ, nhóm scale nhỏ), suy giảm trên nhiều tác vụ là nhỏ. Tuy nhiên 2–3 bit thì suy giảm thường rõ hơn; cần đo trên tác vụ của bạn.
- **"MoE 47B thì chạy nhanh như 47B dense… hoặc nhẹ như 13B."** Compute mỗi token như ~13B, nhưng **bộ nhớ** phải chứa đủ 47B.
- **"Mỗi expert là chuyên gia một chủ đề (toán, lịch sử…)."** Router học phân chia để giảm loss; phân tích của Mixtral cho thấy việc chọn expert gắn với cú pháp/token nhiều hơn là với chủ đề rõ ràng. Tên "chuyên gia" chỉ là ẩn dụ.

## Bài báo gốc {#papers}

Danh sách 10 bài báo chính không có bài riêng cho ba kỹ thuật này. Các bài **đọc thêm** chính thống:

**2019 · Fast Transformer Decoding: One Write-Head is All You Need (MQA)** — Noam Shazeer. https://arxiv.org/abs/1911.02150
- **Vấn đề:** decode bị nghẽn bởi việc đọc K/V của nhiều head. **Ý tưởng:** mọi head dùng chung một K/V. *(Nội dung theo kiến thức và theo mô tả trong bài GQA; chưa đọc bản gốc.)* **Vì sao quan trọng:** giảm KV cache nhiều lần, nền cho GQA.

**2023 · GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints** — Ainslie et al. https://arxiv.org/abs/2305.13245
- **Ý tưởng:** số KV head trung gian giữa 1 (MQA) và h (MHA); "uptrain" từ checkpoint multi-head. **Kết quả:** chất lượng gần MHA, tốc độ gần MQA; uptrain chỉ cần ~5% compute pre-training gốc.

**2022 · LLM.int8(): 8-bit Matrix Multiplication for Transformers at Scale** — Dettmers, Lewis, Belkada, Zettlemoyer. https://arxiv.org/abs/2208.07339
- **Vấn đề:** lượng tử hoá 8 bit đơn giản hỏng khi mô hình ≥ ~6,7B do outlier. **Ý tưởng:** vector-wise quantization + tách chiều outlier sang 16 bit. **Kết quả:** inference tới 175B không suy giảm, bộ nhớ giảm một nửa.

**2022 · GPTQ: Accurate Post-Training Quantization for Generative Pre-trained Transformers** — Frantar, Ashkboos, Hoefler, Alistarh. https://arxiv.org/abs/2210.17323
- **Ý tưởng:** lượng tử hoá một lượt dựa trên thông tin bậc hai. **Kết quả:** 175B → 3–4 bit trong ~4 GPU-giờ; chạy 175B trên một GPU; tăng tốc ~3,25–4,5×.

**2017 · Outrageously Large Neural Networks: The Sparsely-Gated Mixture-of-Experts Layer** — Shazeer et al. https://arxiv.org/abs/1701.06538
- **Ý tưởng:** noisy top-k gating chọn vài expert trong hàng nghìn. **Kết quả:** tới 137B parameter (đặt giữa các layer LSTM), capacity tăng >1000×.

**2021 · Switch Transformers: Scaling to Trillion Parameter Models with Simple and Efficient Sparsity** — Fedus, Zoph, Shazeer. https://arxiv.org/abs/2101.03961
- **Ý tưởng:** top-1 routing, capacity factor, loss cân bằng đơn giản. **Kết quả:** tới 7× tăng tốc pre-training (so với T5-Base/Large, cùng tài nguyên); tới 1,6T parameter.

**2024 · Mixtral of Experts** — Jiang et al. (Mistral AI). https://arxiv.org/abs/2401.04088
- **Ý tưởng:** 8 expert/layer, top-2. **Kết quả:** 47B tổng, 13B active; cạnh tranh với các mô hình dense lớn hơn nhiều.

**Vì sao cả ba quan trọng với LLM:** chúng quyết định một LLM có chạy được trên phần cứng nào, phục vụ được bao nhiêu người, và tốn bao nhiêu tiền mỗi câu trả lời.

## Bảng dữ liệu {#tables}

**KV cache theo cấu hình (FP16):**

| Cấu hình | KV head × $d_{head}$ | Byte / token | 2048 token | 4096 token |
|---|---|---|---|---|
| GPT-3 175B (96 layer, MHA) | 96 × 128 | 4,72 MB | 9,66 GB | 19,3 GB |
| 80 layer, MHA 64 head | 64 × 128 | 2,62 MB | 5,37 GB | 10,7 GB |
| 80 layer, GQA 8 KV head | 8 × 128 | 0,328 MB | 0,67 GB | 1,34 GB |

**So sánh ba kỹ thuật:**

| Kỹ thuật | Giải quyết | Đánh đổi | Thay đổi output? |
|---|---|---|---|
| KV cache | tính lặp khi decode | tốn bộ nhớ theo độ dài × batch | Không (chính xác) |
| MQA/GQA | KV cache quá lớn | giảm nhẹ chất lượng; cần train/uptrain | Có (kiến trúc khác) |
| Quantization | weight quá nặng, băng thông | sai số làm tròn | Có (xấp xỉ) |
| MoE | compute/token quá lớn khi tăng parameter | bộ nhớ lớn, cân bằng tải, giao tiếp | Có (kiến trúc khác) |

## Tự kiểm tra {#quiz}

1. Mô hình 13B lưu INT4 cần khoảng bao nhiêu GB cho weight?
   **Đáp án:** $13\times0{,}5=6{,}5$ GB (chưa kể scale và phần phụ).
2. Một mô hình 32 layer, 32 head × 128, multi-head, FP16. KV cache cho 1 chuỗi 4096 token?
   **Đáp án:** $2\cdot32\cdot32\cdot128\cdot2=524.288$ byte/token ≈ 0,52 MB; × 4096 ≈ 2,15 GB.
3. Trắc nghiệm: KV cache lưu (A) Q, K, V của mọi token; (B) K và V của các token đã xử lý; (C) weight của mô hình; (D) xác suất các token.
   **Đáp án:** B. **Giải thích:** Q của token cũ không bao giờ dùng lại (A sai); weight không phải cache (C); xác suất không cần cho bước sau (D).
4. Lượng tử hoá 4 bit absmax với max |w| = 0,7. Scale bằng bao nhiêu? Weight 0,23 được lưu thành số nguyên nào, khôi phục thành bao nhiêu?
   **Đáp án:** $s=0{,}7/7=0{,}1$; $0{,}23/0{,}1=2{,}3$ → $q=2$, $\hat w=0{,}2$ (sai số 0,03).
   **Giải thích:** sai số làm tròn không bao giờ vượt $s/2=0{,}05$ (với weight trong khoảng $[-0{,}7;0{,}7]$).
5. MoE 8 expert, top-2, mỗi expert FFN 5B parameter, phần dùng chung (attention, embedding) 2B. Tổng parameter và parameter hoạt động mỗi token?
   **Đáp án:** tổng $2+8\cdot5=42$B; hoạt động $2+2\cdot5=12$B.

## Kết nối {#connections}

- **Trước:** 06 (K, V, attention, FFN, causal mask là lý do cache đúng), 07 (sinh tuần tự từng token), 08 (đếm parameter, compute; MoE thay đổi phép đếm), 01 (FFN = MLP).
- **Tổng kết khoá:** bạn đã đi từ một neuron (01) → cách học (02) → kiến trúc nhìn ảnh và lối tắt (03) → mô hình sinh (04) → chữ thành vector (05) → Transformer (06) → pre-training (07) → quy mô (08) → căn chỉnh (09) → chạy hiệu quả (10). Quay lại **Roadmap** để xem toàn cảnh và đọc các bài báo gốc.
