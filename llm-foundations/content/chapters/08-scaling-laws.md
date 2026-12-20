---
id: "08"
slug: scaling-laws
nav_title: "Scaling Laws"
subtitle: "To hơn thì giỏi hơn — nhưng nên to về mô hình hay về dữ liệu?"
stars: { "Scaling Laws": 4 }
concepts: [Scaling Laws, Power Law, Log-log Plot, Parameter, Compute, FLOPs, Compute-optimal, IsoFLOP, Chinchilla, Undertrained]
papers: [Kaplan, Chinchilla]
prev: pretraining
next: finetuning-rlhf
---

# Scaling Laws {#title}

> Câu hỏi của bài: **Có một ngân sách tính toán cố định. Nên làm mô hình to hơn, hay cho nó đọc nhiều dữ liệu hơn?**

## TL;DR {#tldr}

Năm 2020, Kaplan et al. train rất nhiều mô hình Transformer (từ 768 đến 1,5 tỉ parameter) và thấy loss của mô hình ngôn ngữ giảm **đều và dự đoán được** khi tăng số parameter ($N$), số token dữ liệu ($D$) và lượng tính toán ($C$) — theo dạng [[Power Law|luật luỹ thừa]], thành đường thẳng trên đồ thị log-log. Họ khuyên: tăng compute thì dồn phần lớn vào mô hình to hơn. Năm 2022, nhóm Chinchilla làm lại kỹ hơn và sửa: **mô hình và dữ liệu nên tăng cùng tỉ lệ** — khoảng **20 token cho mỗi parameter**. Mô hình Chinchilla (70B, 1,4T token) thắng Gopher (280B, 300B token) dù dùng cùng compute.

**Ví dụ đời thường:** ôn thi với thời gian cố định. "Mô hình to" giống một bộ não có sức chứa lớn; "dữ liệu" giống số bài tập làm được. Bộ não rất lớn nhưng chỉ làm vài bài thì phí; làm cả nghìn bài với bộ não quá nhỏ cũng phí. Có một cách chia thời gian tối ưu. *Giới hạn:* ở đây "thời gian" là FLOPs, và cách chia tối ưu được đo bằng thực nghiệm, không suy ra từ nguyên lý.

## Trực giác {#intuition}

### Đồ thị log-log và luật luỹ thừa {#log-log}

Luật luỹ thừa: $L=(N_c/N)^{\alpha}$. Kaplan đo được $\alpha_N\approx0{,}076$, $N_c\approx8{,}8\times10^{13}$. Tính thử:

| $N$ (parameter, không tính embedding) | $L(N)$ (nat/token) |
|---|---|
| 1 triệu ($10^6$) | 4,02 |
| 100 triệu ($10^8$) | 2,83 |
| 1 tỉ ($10^9$) | 2,38 |
| 10 tỉ ($10^{10}$) | 1,99 |
| 100 tỉ ($10^{11}$) | 1,67 |

**Lưu ý:** Kaplan chỉ đo $N$ từ khoảng $10^3$ đến $1{,}5\times10^9$; các dòng $10^{10}$ và $10^{11}$ là **ngoại suy**. Chính bài báo (§6.3) cũng dự đoán luật phải chững lại trước khoảng $10^{12}$ parameter (loss ~1,7 nat/token), vì loss không thể xuống 0.

Mỗi lần **nhân 10** parameter, loss chỉ **nhân với** $10^{-0{,}076}\approx0{,}84$ (giảm ~16%). Nhân đôi: nhân $2^{-0{,}076}\approx0{,}95$. Trên trục thường, đường cong thoải dần; trên [[Log-log Plot|trục log-log]] nó thành **đường thẳng** độ dốc $-0{,}076$ — vì $\log L = \alpha\log N_c - \alpha\log N$.

**Ý nghĩa thực tế:** cải thiện chậm nhưng *dự đoán được*. Đo vài mô hình nhỏ, kẻ đường thẳng, là ước lượng được mô hình to sẽ đạt loss bao nhiêu — trước khi bỏ hàng triệu đô train nó.

### Compute: $C\approx6ND$ {#compute}

Train một token qua mô hình $N$ parameter tốn khoảng $2N$ phép tính khi đi xuôi và $4N$ khi lan truyền ngược → khoảng $6N$ [[FLOPs]] mỗi token. Train $D$ token: $C\approx6ND$.
- GPT-3: $6\times175\text{B}\times300\text{B}\approx3{,}15\times10^{23}$ FLOPs (bài GPT-3 ghi 3,14·10²³).
- Chinchilla: $6\times70\text{B}\times1{,}4\text{T}\approx5{,}9\times10^{23}$; Gopher được báo cáo 5,76·10²³ — "cùng ngân sách".

Với $C$ cố định, $N$ và $D$ **đánh đổi**: tăng $N$ gấp đôi thì $D$ phải giảm một nửa.

### Kaplan (2020) vs Chinchilla (2022) {#kaplan-vs-chinchilla}

Khi ngân sách tăng 10 lần, nên chia thế nào?

| | Tăng $N$ | Tăng $D$ | Hệ quả |
|---|---|---|---|
| Kaplan et al. 2020 ($N\propto C^{0{,}73}$) | ×5,5 | ×1,8 | mô hình rất to, dữ liệu tương đối ít (GPT-3: ~1,7 token/parameter) |
| Hoffmann et al. 2022 ($N\propto C^{0{,}5}$) | ×3,2 | ×3,2 | cân bằng, ~20 token/parameter |

(Chinchilla mô tả lời khuyên của Kaplan là "×5,5 và ×1,8"; theo số mũ 0,73/0,27 thì là ×5,4 và ×1,9. Chính Kaplan (Figure 14) viết gọn là "~5× mô hình, ~2× dữ liệu" cho mỗi 10× compute.)

Chinchilla kết luận nhiều mô hình lớn thời đó (GPT-3 175B, Gopher 280B, MT-NLG 530B — đều ~300B token) bị **[[Undertrained|train thiếu dữ liệu]]**. Kiểm chứng: Chinchilla 70B train 1,4T token (= 20 token/param) dùng cùng compute với Gopher nhưng tốt hơn trên hầu hết đánh giá; MMLU 5-shot 67,6% so với 60,0% của Gopher.

**Vì sao hai nhóm khác nhau?** Chinchilla nêu nguyên nhân chính: Kaplan dùng cùng một lịch giảm learning rate (và số token train cố định) cho mọi mô hình, nên các mô hình train ít token bị đánh giá ở điểm chưa tối ưu → đánh giá thấp lợi ích của thêm dữ liệu. Chinchilla chỉnh lịch learning rate theo độ dài train và dùng nhiều mô hình lớn hơn.

### Quy tắc nhanh: 20 token / parameter {#rule-of-20}

Từ $D\approx20N$ và $C\approx6ND$: $C\approx120N^2$ → $N\approx\sqrt{C/120}$.
- Ngân sách $10^{21}$ FLOPs → $N\approx2{,}9$B parameter, $D\approx58$B token.
- Ngân sách Gopher $5{,}76\times10^{23}$ → $N\approx69$B, $D\approx1{,}39$T — đúng cỡ Chinchilla.

"20" **không** phải câu chữ trong bài báo — nó suy ra từ Table 3 của Chinchilla (1B → 20,2B token; 10B → 205,1B; 175B → 3,7T…) và là quy tắc kinh nghiệm, không phải định luật.

```viz
id: scaling-loglog
title: "Luật luỹ thừa trên trục log-log"
goal: Thấy cùng một hàm L(N)=(N_c/N)^0.076 là đường cong thoải trên trục thường nhưng là đường thẳng trên trục log-log; mỗi ×10 parameter giảm loss ~16%.
draw: |
  Đồ thị L theo N, N ∈ [10^6, 10^12]. Toggle trục: tuyến tính / log-log.
  Đánh dấu các điểm N = 10^6..10^11 với nhãn L. Một con trỏ kéo được dọc trục N hiện L(N) và L(10N)/L(N).
controls:
  - Toggle "trục log-log"
  - slider α_N ∈ [0.03, 0.2] (mặc định 0.076) để thấy độ dốc đổi
compute: |
  L(N) = (8.8e13 / N)^α_N
  Kiểm (α=0.076): L(1e6)=4.02, L(1e8)=2.83, L(1e9)=2.38, L(1e10)=1.99, L(1e11)=1.67; L(10N)/L(N)=10^−0.076=0.839.
notice: Đường thẳng trên log-log; độ dốc = −α. Không bao giờ chạm 0 trong vùng vẽ, nhưng bài báo nhấn mạnh xu hướng phải chững lại ở đâu đó trước khi loss = 0.
constraints: Công thức chỉ được kiểm trong khoảng ~10^3–10^9 parameter non-embedding với dữ liệu WebText2 (Kaplan); hằng số phụ thuộc tokenizer/dữ liệu. Đoạn > 1.5e9 là ngoại suy — tô nét đứt.
alt: Bảng L(N) ở mục "Đồ thị log-log".
```

```viz
id: isoflop-chinchilla
title: "Cùng ngân sách compute: mô hình to hay dữ liệu nhiều?"
goal: Thấy với C cố định, loss theo N có dạng chữ U (quá nhỏ: thiếu sức chứa; quá to: thiếu dữ liệu); đáy dịch theo C; GPT-3/Gopher nằm bên phải đáy (quá to so với dữ liệu).
draw: |
  Trục x: N (log, 10^8 → 10^12). Trục y: L dự đoán.
  Đường cong isoFLOP cho C hiện tại: L(N, D=C/(6N)) với công thức Chinchilla Approach 3.
  Đánh dấu: (a) điểm cực tiểu của đường cong; (b) điểm "20 token/param" N=√(C/120); (c) nếu C gần các mô hình: chấm GPT-3 (175B, 300B, C=3.15e23), Gopher (280B, 300B, C=5.04e23 theo 6ND; bài báo 5.76e23), Chinchilla (70B, 1.4T, 5.88e23).
  Panel phụ: bảng N, D, D/N, L cho điểm (a) và (b).
controls:
  - slider log10(C) ∈ [18, 26] bước 0.05 (mặc định log10(5.76e23) ≈ 23.76)
  - toggle "hiện 3 mô hình thật"
compute: |
  L(N,D) = 1.69 + 406.4 / N^0.34 + 410.7 / D^0.28 ; D = C/(6N)
  Cực tiểu: tìm trên lưới log N (20001 điểm từ 1e7 đến 1e13) — hoặc công thức đóng: N_opt = G·(C/6)^a, G = ((α A)/(β B))^{1/(α+β)}, a = β/(α+β) = 0.4516.
  Kiểm tại C = 5.76e23: N_opt ≈ 32.2B, D ≈ 2.98T, L ≈ 1.931; điểm 20 tok/param: N ≈ 69.3B, D ≈ 1.39T, L ≈ 1.937.
  L trên cùng đường: N=10B → 1.947; 40B → 1.931; 70B → 1.938; 175B → 1.963; 280B → 1.984; 530B → 2.021.
  Tại C=1e21: N_opt ≈ 1.8B (D/N≈50); 20 tok/param: N≈2.9B, L≈2.335.
notice: |
  Đáy rất PHẲNG: từ ~30B đến ~70B loss chỉ khác ~0.007 — nhiều lựa chọn gần tối ưu. Nhưng 280B (Gopher) thì rõ ràng tệ hơn 70B ở cùng compute.
  Với công thức Approach 3 (hệ số in trong bài), tỉ lệ D/N tối ưu tăng dần theo C (≈32 ở 1e19, ≈93 ở 5.76e23) — khác quy tắc 20 của Approach 1. Chính bài báo ghi Approach 3 dự đoán mô hình tối ưu nhỏ hơn hai cách kia.
constraints: |
  Hình dùng đúng các hệ số in ở Eq.(10) (E=1.69, A=406.4, B=410.7, α=0.34, β=0.28) và cực tiểu hoá chính xác dưới ràng buộc C=6ND: ra ~32B tại ngân sách Gopher. Bài báo thì ghi ~40B cho Approach 3 (Figure 4) và ~63–67B cho Approach 1/2; Table A3 của chính bài cũng ngầm cho ~40B. Ta KHÔNG tái hiện được con số 40B từ các hệ số đã công bố (sai khác ~25% về N; đáy rất phẳng nên loss gần như bằng nhau); nguyên nhân có thể là làm tròn hệ số / chi tiết khớp (Huber, L-BFGS) mà bài không in đủ. Ghi chú điều này trên hình. Không dùng để ra quyết định thật.
alt: Mục "Kaplan vs Chinchilla" và "Quy tắc nhanh" nêu kết luận; phần compute liệt kê các giá trị.
```

## Cách hoạt động {#mechanism}

```steps
- step: "Train nhiều mô hình ở nhiều kích cỡ N và nhiều lượng dữ liệu D (Chinchilla: >400 mô hình, 70M → 16B parameter, 5 → 500B token)."
- step: "Ghi lại loss cuối cùng (và FLOPs đã dùng) của mỗi lần train."
- step: "Khớp một hàm (luật luỹ thừa) với các điểm đo."
- step: "Giải bài toán: với ngân sách C, chọn N, D sao cho L nhỏ nhất, ràng buộc 6ND = C."
- step: "Ngoại suy tới ngân sách lớn → kiểm chứng bằng cách train thật một mô hình (Chinchilla 70B)."
```

**Ba luật của Kaplan (mỗi luật đúng khi hai yếu tố còn lại không phải nút cổ chai):**

$$L(N)=\left(\frac{N_c}{N}\right)^{\alpha_N},\quad L(D)=\left(\frac{D_c}{D}\right)^{\alpha_D},\quad L(C_{min})=\left(\frac{C_c^{min}}{C_{min}}\right)^{\alpha_C^{min}}$$

Đọc là: $L$ là cross-entropy loss trên tập test (nat/token); $N$ số parameter **không tính embedding**; $D$ số token dữ liệu; $C_{min}$ compute tối thiểu (PF-day; 1 PF-day $=8{,}64\times10^{19}$ FLOPs); $\alpha_N\approx0{,}076$, $\alpha_D\approx0{,}095$, $\alpha_C^{min}\approx0{,}050$; $N_c\approx8{,}8\times10^{13}$, $D_c\approx5{,}4\times10^{13}$, $C_c^{min}\approx3{,}1\times10^{8}$. Các hằng số $N_c, D_c$ phụ thuộc tokenizer và dữ liệu, không có ý nghĩa cơ bản.

**Mô hình loss của Chinchilla (Approach 3):**

$$\hat L(N,D)=E+\frac{A}{N^{\alpha}}+\frac{B}{D^{\beta}},\quad E=1{,}69,\ A=406{,}4,\ B=410{,}7,\ \alpha=0{,}34,\ \beta=0{,}28$$

Đọc là: $E$ là phần loss "không thể giảm" (entropy tự nhiên của văn bản); $A/N^\alpha$ là phần thiếu do mô hình hữu hạn; $B/D^\beta$ là phần thiếu do dữ liệu/huấn luyện hữu hạn. Khác Kaplan ở chỗ có hằng số $E$ và cộng hai phần riêng.

**Tối ưu với $C=6ND$:**

$$N_{opt}(C)=G\left(\frac C6\right)^{a},\quad D_{opt}(C)=G^{-1}\left(\frac C6\right)^{b},\quad a=\frac{\beta}{\alpha+\beta},\ b=\frac{\alpha}{\alpha+\beta},\ G=\left(\frac{\alpha A}{\beta B}\right)^{\frac{1}{\alpha+\beta}}$$

Đọc là: $a$ và $b$ cho biết $N$ và $D$ tăng theo luỹ thừa nào của compute; $a+b=1$. Với Approach 3: $a\approx0{,}46$, $b\approx0{,}54$; Approach 1 và 2 cho $a\approx b\approx0{,}5$ — tức **tăng cùng tỉ lệ**.

## Chi tiết cho người muốn đào sâu {#deep-dive .collapsible}

**Kaplan — các phát hiện khác (§1.1):**
- Hình dạng (depth/width, số head) ảnh hưởng rất yếu trong khoảng rộng; quy mô mới quan trọng.
- Overfitting phụ thuộc $N^{0{,}74}/D$: tăng mô hình 8× chỉ cần ~5× dữ liệu để không bị phạt.
- Mô hình lớn **hiệu quả mẫu** hơn: đạt cùng loss với ít bước/ít dữ liệu hơn.
- Train tối ưu compute = mô hình rất lớn, **dừng sớm trước khi hội tụ**.
- Batch size tối ưu ~ luỹ thừa của loss; với mô hình lớn nhất họ train: ~1–2 triệu token.
- Kết hợp: $L(N,D)=\left[(N_c/N)^{\alpha_N/\alpha_D}+D_c/D\right]^{\alpha_D}$ — khớp đồng thời cả $N$ và $D$ (dropout 10%, dừng sớm khi test loss ngừng giảm); khi khớp chung, hằng số hơi khác so với khớp riêng từng luật (ví dụ $\alpha_D\approx0{,}103$ thay vì 0,095).
- Giới hạn do chính bài báo nêu (§6.3, Phụ lục C): chưa có lý thuyết giải thích các luật; ngoại suy xa thì L(C_min) và L(D) mâu thuẫn nhau quanh $N^*\sim10^{12}$, $D^*\sim10^{12}$ token, $L^*\sim1{,}7$ nat/token — luật phải chững lại trước điểm đó.
- Phân bổ compute tối ưu: $N\propto C_{min}^{0{,}73}$, $B\propto C_{min}^{0{,}24}$, $S\propto C_{min}^{0{,}03}$.

**Đếm compute chi tiết (Kaplan Table 1):** forward ≈ $2N+2n_{layer}n_{ctx}d_{attn}$ FLOPs/token; phần phụ thuộc ngữ cảnh nhỏ khi $d_{model}\gg n_{ctx}/12$. Training ≈ 3× forward ⇒ $6N$/token.

**Chinchilla — ba cách tiếp cận (Table 2):**

| Cách | $a$ ($N_{opt}\propto C^a$) | $b$ ($D_{opt}\propto C^b$) |
|---|---|---|
| 1. Cực tiểu trên các đường cong train | 0,50 (0,488–0,502) | 0,50 (0,501–0,512) |
| 2. IsoFLOP profiles | 0,49 (0,462–0,534) | 0,51 (0,483–0,529) |
| 3. Khớp hàm loss tham số | 0,46 (0,454–0,455) | 0,54 (0,542–0,543) |
| Kaplan et al. 2020 | 0,73 | 0,27 |

(Ngoặc: khoảng phân vị 10–90% bằng bootstrap.)

**Approach 3 khó tái hiện từ số công bố:** dùng đúng các số in ở Eq.(10) (0,34; 0,28; E, A, B như trên) ta được $N_{opt}\approx32$B ở ngân sách Gopher, trong khi bài ghi ~40B cho Approach 3 (Figure 4; Table A3 cũng nhất quán với ~40B). Sai khác khoảng 25% này không giải thích được trọn vẹn bằng các số đã công bố — có thể do làm tròn hệ số hoặc chi tiết khớp mà bài không nêu đủ; vì loss quanh đáy rất phẳng, hai nghiệm cho loss gần như bằng nhau. Cũng vậy, công thức đóng cho $a=\beta/(\alpha+\beta)=0{,}452$, còn Table 2 ghi 0,46. Bài cũng nói Approach 3 cho mô hình tối ưu nhỏ hơn Approach 1/2, do độ cong âm của biên tối ưu và cách loss Huber giảm trọng số các điểm compute thấp. Khi cần con số, dùng Table 3 (Approach 1).

**Chinchilla vs "inference-optimal":** compute-optimal tối ưu **chi phí train** cho một loss. Nếu mô hình sẽ phục vụ rất nhiều người, người ta thường train mô hình **nhỏ hơn với nhiều token hơn** mức Chinchilla (vượt xa 20 token/param) để rẻ khi chạy — đánh đổi compute train lấy chi phí inference. Chinchilla tự nêu lợi ích: mô hình nhỏ hơn thì fine-tune và inference rẻ hơn.

**Giới hạn:** luật được đo cho loss pre-training trên một phân phối dữ liệu; không trực tiếp dự đoán điểm benchmark từng tác vụ (có tác vụ cải thiện đột ngột theo quy mô); giả định dữ liệu không lặp lại (Chinchilla: số token < kích thước kho) — khi phải lặp dữ liệu, giá trị mỗi token giảm; dữ liệu chất lượng cao có hạn.

## Lưu ý / hiểu lầm thường gặp {#pitfalls}

- **"Scaling law là định luật tự nhiên như định luật Newton."** Nghe hợp lý vì có công thức đẹp. Thực tế là quy luật **thực nghiệm**, khớp trong một khoảng đo, với một họ kiến trúc và dữ liệu cụ thể. Ngoại suy xa là rủi ro; hằng số đổi khi đổi tokenizer/dữ liệu.
- **"To hơn luôn tốt hơn."** Với **cùng compute**, mô hình quá to (ít dữ liệu) tệ hơn — Gopher 280B thua Chinchilla 70B.
- **"Loss giảm 16% mỗi ×10 nghĩa là thông minh hơn 16%."** Loss là cross-entropy trên token; quan hệ với năng lực trên tác vụ cụ thể không tuyến tính.
- **"Chinchilla chứng minh 20 token/parameter."** Bài báo đưa ra số mũ và bảng dự đoán; "20" là quy tắc rút ra từ bảng, đúng cỡ chừng ở vùng đã đo.
- **"Kaplan sai, Chinchilla đúng hoàn toàn."** Cả hai đúng về dạng luật luỹ thừa; khác nhau về cách phân bổ do phương pháp đo (lịch learning rate, dải kích cỡ). Kết luận mới hơn đáng tin hơn ở thời điểm đó, nhưng cũng là thực nghiệm.

## Bài báo gốc {#papers}

**2020 · Scaling Laws for Neural Language Models**
- **Tác giả:** Jared Kaplan, Sam McCandlish, Tom Henighan, Tom B. Brown, Benjamin Chess, Rewon Child, Scott Gray, Alec Radford, Jeffrey Wu, Dario Amodei (OpenAI)
- **Link:** https://arxiv.org/abs/2001.08361
- **Vấn đề:** hiệu năng mô hình ngôn ngữ phụ thuộc thế nào vào kích thước, dữ liệu, compute, kiến trúc?
- **Ý tưởng chính:** đo có hệ thống và khớp luật luỹ thừa.
- **Kết quả:** loss theo $N$, $D$, $C_{min}$ là luật luỹ thừa (đo qua ~6 bậc độ lớn của $N$, ~8 bậc của $C_{min}$, nhưng chỉ ~2 bậc của $D$; $\alpha_N\approx0{,}076$, $\alpha_D\approx0{,}095$, $\alpha_C^{min}\approx0{,}050$); hình dạng mô hình ít quan trọng; nên tăng compute chủ yếu cho kích thước ($N\propto C^{0{,}73}$).
- **Vì sao quan trọng với LLM:** biến việc làm LLM thành bài toán kỹ thuật có thể dự đoán; cùng nhóm OpenAI; lời khuyên "dồn compute vào mô hình to" khớp với cách GPT-3 (175B, ~300B token) được train.

**2022 · Training Compute-Optimal Large Language Models (Chinchilla)**
- **Tác giả:** Jordan Hoffmann, Sebastian Borgeaud, Arthur Mensch, Elena Buchatskaya, Trevor Cai, Eliza Rutherford và các cộng sự (DeepMind)
- **Link:** https://arxiv.org/abs/2203.15556
- **Vấn đề:** với ngân sách FLOPs cố định, nên chia cho kích thước mô hình và số token thế nào?
- **Ý tưởng chính:** >400 mô hình, 3 cách ước lượng độc lập; cả ba cho thấy $N$ và $D$ tăng gần cùng tỉ lệ.
- **Kết quả:** Chinchilla 70B / 1,4T token, cùng compute với Gopher 280B, vượt Gopher, GPT-3 (175B), Jurassic-1 (178B), MT-NLG (530B) trên nhiều tác vụ; MMLU 67,6% (abstract ghi 67,5%) vs Gopher 60,0%.
- **Vì sao quan trọng với LLM:** thay đổi cách cả ngành train mô hình: ít parameter hơn, nhiều dữ liệu hơn; nhấn mạnh dữ liệu là tài nguyên khan hiếm.

## Bảng dữ liệu {#tables}

**Mô hình lớn thời điểm 2022 (Chinchilla Table 1):**

| Mô hình | Parameter | Token train | Token/parameter |
|---|---|---|---|
| LaMDA | 137B | 168B | 1,2 |
| GPT-3 | 175B | 300B | 1,7 |
| Jurassic | 178B | 300B | 1,7 |
| Gopher | 280B | 300B | 1,1 |
| MT-NLG 530B | 530B | 270B | 0,5 |
| Chinchilla | 70B | 1,4T | 20 |

**Ước lượng compute-optimal (Chinchilla Table 3, Approach 1):**

| Parameter | FLOPs | FLOPs (đơn vị Gopher) | Token |
|---|---|---|---|
| 400M | 1,92e19 | 1/29.968 | 8,0B |
| 1B | 1,21e20 | 1/4.761 | 20,2B |
| 10B | 1,23e22 | 1/46 | 205,1B |
| 67B | 5,76e23 | 1 | 1,5T |
| 175B | 3,85e24 | 6,7 | 3,7T |
| 280B | 9,90e24 | 17,2 | 5,9T |
| 520B | 3,43e25 | 59,5 | 11,0T |
| 1T | 1,27e26 | 221,3 | 21,2T |
| 10T | 1,30e28 | 22.515,9 | 216,2T |

**MMLU 5-shot (Chinchilla Table 6):**

| | Độ chính xác |
|---|---|
| Ngẫu nhiên | 25,0% |
| Người đánh giá trung bình | 34,5% |
| GPT-3 5-shot | 43,9% |
| Gopher 5-shot | 60,0% |
| Chinchilla 5-shot | 67,6% |
| Chuyên gia (trung bình) | 89,8% |

## Tự kiểm tra {#quiz}

1. Theo Kaplan, nhân đôi số parameter thì loss nhân với khoảng bao nhiêu?
   **Đáp án:** $2^{-0{,}076}\approx0{,}95$.
2. Ngân sách $C=1{,}2\times10^{22}$ FLOPs. Theo quy tắc 20 token/param, $N$ và $D$ khoảng bao nhiêu?
   **Đáp án:** $N=\sqrt{C/120}=10^{10}=10$B, $D=200$B (khớp Table 3: 10B ↔ 205,1B token, 1,23e22 FLOPs).
3. Trắc nghiệm: Gopher (280B, 300B token) và Chinchilla (70B, 1,4T token) dùng compute gần bằng nhau. Theo Chinchilla, Gopher (A) quá nhỏ; (B) quá to so với dữ liệu; (C) tối ưu; (D) không so sánh được.
   **Đáp án:** B. **Giải thích:** Gopher có ~1 token/param, thấp xa mức ~20; C sai vì Chinchilla tốt hơn ở cùng compute; D sai vì cùng compute chính là cách so sánh.
4. Trên đồ thị log-log, $L=(N_c/N)^{0{,}076}$ có dạng gì, độ dốc bao nhiêu?
   **Đáp án:** đường thẳng, độ dốc −0,076.
5. Vì sao một công ty có thể cố ý train mô hình **nhỏ hơn** mức compute-optimal với rất nhiều token?
   **Đáp án:** để chi phí inference (phục vụ người dùng) thấp hơn; compute-optimal chỉ tối ưu chi phí train.

## Kết nối {#connections}

- **Trước (07):** loss pre-training là đại lượng mà scaling laws đo; GPT-3 là điểm dữ liệu quan trọng.
- **Tiếp theo (09):** mô hình pre-train tốt (loss thấp) vẫn chưa chắc làm theo hướng dẫn — InstructGPT 1,3B được ưa hơn GPT-3 175B: căn chỉnh có thể quan trọng hơn kích thước với người dùng.
- **Về sau (10):** mô hình to đắt khi chạy → quantization, KV cache; MoE tăng parameter mà không tăng compute mỗi token — một cách "lách" scaling.
