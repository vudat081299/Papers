---
id: "02"
slug: learning
nav_title: "Gradient Descent & Backprop"
subtitle: "Học từ sai số: đo sai, tìm hướng sửa, sửa từng chút"
stars: { "Gradient Descent": 5, "Backpropagation": 5 }
concepts: [Loss Function, Gradient, Gradient Descent, Learning Rate, Backpropagation, Chain Rule, SGD, Mini-batch, Epoch, Overfitting]
papers: [RHW86]
prev: neural-network
next: cnn-resnet
---

# Gradient Descent & Backpropagation {#title}

> Câu hỏi của bài: **Mạng tự tìm ra weight tốt bằng cách nào?**

## TL;DR {#tldr}

Ta đo mạng sai bao nhiêu bằng một con số gọi là [[Loss Function|loss]]. [[Gradient Descent]] là cách giảm loss: xem nếu nhích mỗi [[Weight|weight]] lên một chút thì loss tăng hay giảm, rồi chỉnh weight theo hướng làm loss giảm — lặp lại hàng nghìn lần. [[Backpropagation]] là mẹo tính nhanh "nhích weight này thì loss đổi bao nhiêu" cho **mọi** weight cùng lúc, bằng cách đi ngược từ output về input.

**Ví dụ đời thường:** đứng trên đồi trong sương mù, muốn xuống thung lũng. Không thấy đường, bạn dò dưới chân xem phía nào dốc xuống nhất ([[Gradient]]), bước một bước ([[Learning Rate|learning rate]] = độ dài bước), rồi dò lại. *Giới hạn của ví dụ:* thuật toán không có quán tính như quả bóng lăn, và không bảo đảm tới chỗ thấp nhất của cả vùng.

## Trực giác {#intuition}

### Bước 1 — đo sai số bằng loss {#loss}

Muốn mạng dự đoán điểm thi từ số giờ học. Dữ liệu: (1 giờ → 2,1 điểm), (2 → 3,9), (3 → 6,2), (4 → 7,8). Mô hình đơn giản nhất: $\hat y = w\cdot x + b$. Với $w=0, b=0$ mạng đoán 0 cho mọi người — sai hết.

[[Loss Function]] phổ biến cho dự đoán số là **trung bình bình phương sai số** ([[MSE]]): $L=\frac1n\sum(\hat y_i - y_i)^2$. Với $w=b=0$: $L = (2{,}1^2+3{,}9^2+6{,}2^2+7{,}8^2)/4 \approx 29{,}73$. Loss càng nhỏ càng tốt; mục tiêu "học" là tìm $w,b$ làm loss nhỏ nhất.

### Bước 2 — gradient chỉ hướng {#gradient}

Lấy hàm đơn giản hơn để nhìn rõ: $L(w)=(w-3)^2$ (nhỏ nhất tại $w=3$). Độ dốc ([[Derivative|đạo hàm]]) là $L'(w)=2(w-3)$.
- Tại $w=0$: độ dốc $=-6$ (âm) → tăng $w$ thì $L$ giảm → nên tăng $w$.
- Tại $w=5$: độ dốc $=+4$ (dương) → nên giảm $w$.

Quy tắc chung: **đi ngược dấu của độ dốc**. Với nhiều weight, vector các độ dốc riêng gọi là [[Gradient]] $\nabla L$; nó chỉ hướng loss *tăng* nhanh nhất tại chỗ đang đứng, nên ta đi theo $-\nabla L$.

### Bước 3 — bước bao xa: learning rate {#learning-rate}

Cập nhật: $w \leftarrow w - \eta\, L'(w)$, với $\eta$ (eta) là [[Learning Rate]]. Với $L=(w-3)^2$ và $w_0=0$, ta có $w-3$ được nhân với $(1-2\eta)$ sau mỗi bước:

| $\eta$ | hệ số $(1-2\eta)$ | $w$ sau 8 bước | Hành vi |
|---|---|---|---|
| 0,05 | 0,9 | 0 → 0,3 → 0,57 → … → 1,71 | chậm, còn xa 3 |
| 0,4 | 0,2 | 0 → 2,4 → 2,88 → 2,976 → … → 3,000 | nhanh, ổn định |
| 0,9 | −0,8 | 0 → 5,4 → 1,08 → 4,54 → … → 2,50 | nhảy qua lại, vẫn hội tụ (chậm) |
| 1,1 | −1,2 | 0 → 6,6 → −1,32 → 8,18 → … → −9,90 | **phân kỳ** — càng lúc càng xa |

Với riêng hàm này: hội tụ khi $0<\eta<1$ (dao động qua lại quanh 3 khi $0{,}5<\eta<1$, đi một chiều khi $0<\eta<0{,}5$), $\eta=1$ thì nhảy mãi giữa 0 và 6 (hệ số −1, không hội tụ cũng không phân kỳ), phân kỳ khi $\eta>1$. Ngưỡng cụ thể **chỉ đúng cho hàm này** (phụ thuộc độ cong của hàm); với mạng thật, người ta thử nghiệm để chọn $\eta$.

Áp vào bài điểm thi (gradient theo cả $w$ và $b$, $\eta=0{,}05$): loss giảm $29{,}73 \to 0{,}86$ (sau 1 bước) $\to 0{,}075$ (2 bước) $\to 0{,}046$ (10 bước) $\to 0{,}021$ (200 bước), tiến về nghiệm tốt nhất $w\approx1{,}94$, $b\approx0{,}15$.

```viz
id: gd-ball
title: "Gradient descent trên đường cong loss"
goal: Thấy learning rate quá nhỏ → chậm; vừa → nhanh; lớn → dao động; quá lớn → phân kỳ.
draw: |
  Đồ thị L(w)=(w−3)² với w ∈ [−12, 18], trục L tự co giãn (tối đa hiển thị 250, cắt phần vượt).
  Chấm tròn tại w_k hiện tại; vệt các bước trước nối bằng mũi tên cong; tiếp tuyến tại điểm hiện tại (độ dốc 2(w−3)).
  Bảng nhỏ bên dưới: k, w_k, L(w_k), gradient.
controls:
  - slider η ∈ [0.01, 1.2] bước 0.01 (preset nút: 0.05, 0.4, 0.9, 1.1)
  - slider w0 ∈ [−5, 10] (mặc định 0)
  - nút Step, Play (500ms/bước), Reset; tối đa 30 bước
compute: |
  w_{k+1} = w_k − η·2(w_k − 3)   ⇔  w_{k+1} − 3 = (1 − 2η)(w_k − 3)
  Nếu |w_k| > 1e6 thì dừng và hiện "Diverged".
notice: |
  η=0.05: 8 bước mới tới 1.71. η=0.4: tới bước 3 đã 2.976. η=0.9: nhảy hai bên 3 nhưng biên độ nhỏ dần (×0.8).
  η=1.1: biên độ ×1.2 mỗi bước → phân kỳ. η=0.5: tới đúng 3 sau 1 bước (hệ số 0).
constraints: Ngưỡng 0<η<1 chỉ đúng cho L=(w−3)². Không khái quát cho hàm khác.
alt: Bảng 4 giá trị η trong mục "Bước 3" chứa cùng kết quả.
```

```viz
id: line-fit
title: "Gradient descent khớp một đường thẳng"
goal: Thấy GD chỉnh đồng thời w và b, loss giảm nhanh lúc đầu rồi chậm dần.
draw: |
  Trái: 4 điểm dữ liệu (1,2.1),(2,3.9),(3,6.2),(4,7.8); đường ŷ = w·x + b hiện tại; đoạn thẳng đứng từ mỗi điểm tới đường (sai số), độ dài = |ŷ−y|.
  Phải: đường loss theo số bước (trục y log).
controls:
  - η ∈ {0.01, 0.05, 0.1} (mặc định 0.05); nút Step / Play / Reset (w=b=0)
compute: |
  ŷ_i = w x_i + b ; L = mean((ŷ_i − y_i)²)
  ∂L/∂w = mean(2(ŷ_i − y_i) x_i) ; ∂L/∂b = mean(2(ŷ_i − y_i))
  w ← w − η ∂L/∂w ; b ← b − η ∂L/∂b
notice: Với η=0.05: L = 29.725 → 0.862 → 0.075 → … (bước 10: 0.046; bước 200: 0.021). Nghiệm tối ưu (least squares) w=1.94, b=0.15.
constraints: η=0.1 vẫn hội tụ với dữ liệu này nhưng dao động hơn; không hứa hẹn cho dữ liệu khác.
alt: Đoạn cuối mục "Bước 3" nêu các mốc loss.
```

### Bước 4 — mạng nhiều layer: backpropagation {#backprop-intuition}

Với mạng thật có hàng triệu weight, ta cần đạo hàm của loss theo **từng** weight. Loss phụ thuộc weight qua một chuỗi phép tính (weight → tổng $z$ → activation $a$ → loss). [[Chain Rule]] (quy tắc chuỗi) nói: *tốc độ thay đổi qua cả chuỗi = tích các tốc độ thay đổi của từng mắt xích.*

Ví dụ giống bánh răng: bánh A quay 1 vòng làm B quay 3 vòng, B quay 1 vòng làm C quay 2 vòng → A quay 1 vòng làm C quay $3\times2=6$ vòng.

**Ví dụ số (1 neuron sigmoid):** $x=1$, $w=0{,}8$, $b=-0{,}2$, đáp án đúng $y=1$, loss $L=\frac12(a-y)^2$.

*Chiều xuôi (forward):*
- $z=wx+b=0{,}6$
- $a=\sigma(0{,}6)=0{,}6457$
- $L=\frac12(0{,}6457-1)^2=0{,}0628$

*Chiều ngược (backward)* — đi từ loss về weight, mỗi bước nhân thêm một mắt xích:
- $\partial L/\partial a = a-y = -0{,}3543$
- $\partial a/\partial z = a(1-a) = 0{,}2288$ → $\partial L/\partial z = -0{,}3543\times0{,}2288 = -0{,}0811$
- $\partial z/\partial w = x = 1$ → $\partial L/\partial w = -0{,}0811$; $\partial z/\partial b=1$ → $\partial L/\partial b=-0{,}0811$

Gradient âm → tăng $w$ và $b$. Với $\eta=1$: $w=0{,}881$, $b=-0{,}119$, khi đó $a=0{,}682$ và loss giảm từ 0,0628 xuống 0,0506. (Kiểm bằng sai phân hữu hạn: $\frac{L(w+\epsilon)-L(w-\epsilon)}{2\epsilon}=-0{,}0811$ — khớp.)

**Vì sao "back"?** Đại lượng $\partial L/\partial z$ ở một layer được **dùng lại** để tính gradient cho mọi weight đi vào layer đó *và* cho layer phía trước. Đi ngược một lượt là có gradient cho tất cả weight, với chi phí chỉ cỡ vài lần một lượt forward — thay vì thử nhích từng weight một (hàng triệu lượt forward).

```viz
id: backprop-graph
title: "Đồ thị tính toán: forward rồi backward"
goal: Thấy giá trị chảy xuôi và gradient chảy ngược; mỗi nút nhân thêm đạo hàm cục bộ của nó.
draw: |
  Đồ thị nút: [x] và [w] → (×) → [wx] ; [wx] và [b] → (+) → [z] → (σ) → [a] ; [a] và [y] → (½(a−y)²) → [L].
  Mỗi cạnh có 2 nhãn: giá trị forward (màu xanh, phía trên) và gradient ∂L/∂(nút) (màu cam, phía dưới), hiện dần theo bước.
controls:
  - Stepper: 0 "Khởi đầu" → 1..4 forward (×, +, σ, loss) → 5..8 backward (loss, σ, +, ×) → 9 "Cập nhật weight".
  - Inputs chỉnh được: x, w, b, y (mặc định 1, 0.8, −0.2, 1); η (mặc định 1).
compute: |
  z = w x + b ; a = 1/(1+e^{−z}) ; L = ½(a − y)²
  dL/da = a − y ; dL/dz = dL/da · a(1−a) ; dL/dw = dL/dz · x ; dL/db = dL/dz ; dL/dx = dL/dz · w
  Cập nhật: w' = w − η dL/dw ; b' = b − η dL/db ; hiển thị loss mới.
notice: Mặc định z=0.6, a=0.6457, L=0.0628; dL/da=−0.3543; dL/dz=−0.0811; dL/dw=dL/db=−0.0811; sau cập nhật L=0.0506.
  Mỗi gradient ở bước sau = gradient bước trước × một đạo hàm cục bộ (chain rule).
constraints: Hiển thị 4 chữ số thập phân.
alt: Ví dụ số trong mục "Bước 4" liệt kê đủ các giá trị.
```

## Cách hoạt động {#mechanism}

```steps
- step: "Forward: đưa một mini-batch dữ liệu qua mạng, lưu lại các giá trị trung gian z, a của từng layer."
- step: "Tính loss L so với đáp án."
- step: "Backward: từ ∂L/∂(output), đi ngược từng layer; mỗi layer nhận gradient theo output của nó, tính gradient theo weight/bias của nó và gradient theo input để chuyền cho layer trước."
- step: "Cập nhật: θ ← θ − η ∇θ L cho mọi parameter."
- step: "Lặp lại với mini-batch tiếp theo; hết dữ liệu một lượt = 1 epoch."
```

**Luật cập nhật gradient descent:**

$$\theta \leftarrow \theta - \eta\,\nabla_\theta L(\theta)$$

Đọc là: $\theta$ là toàn bộ parameter (mọi weight, bias); $\nabla_\theta L$ là gradient — vector gồm đạo hàm riêng $\partial L/\partial\theta_j$ của loss theo từng parameter; $\eta$ là learning rate. Độ dời thực tế của $\theta$ mỗi bước là $\eta\|\nabla L\|$ — phụ thuộc cả độ dốc tại chỗ, không chỉ $\eta$.

**Chain rule cho một layer** $\mathbf z = W\mathbf a_{prev}+\mathbf b$, $\mathbf a = f(\mathbf z)$:

$$\boldsymbol\delta = \frac{\partial L}{\partial \mathbf z} = \frac{\partial L}{\partial \mathbf a}\odot f'(\mathbf z),\qquad \frac{\partial L}{\partial W} = \boldsymbol\delta\,\mathbf a_{prev}^\top,\qquad \frac{\partial L}{\partial \mathbf b} = \boldsymbol\delta,\qquad \frac{\partial L}{\partial \mathbf a_{prev}} = W^\top\boldsymbol\delta$$

Đọc là: $\boldsymbol\delta$ ("delta", sai số tại layer) là gradient của loss theo tổng $\mathbf z$; $\odot$ là nhân từng phần tử; gradient của weight = delta × input của layer; gradient chuyền về layer trước = ma trận weight chuyển vị × delta. Ba công thức này lặp lại cho mọi layer — đó là toàn bộ backprop.

**Biến thể theo lượng dữ liệu mỗi bước:**

| Tên | Gradient tính trên | Ghi chú |
|---|---|---|
| (Batch) Gradient Descent | toàn bộ dữ liệu | chính xác nhưng chậm với dữ liệu lớn |
| [[SGD]] (stochastic) | 1 mẫu | nhiễu, rẻ |
| [[Mini-batch]] SGD | B mẫu (ví dụ 128) | chuẩn thực tế; AlexNet batch 128 |

Trong thực tế "SGD" thường được dùng để chỉ mini-batch SGD. Các optimizer hiện đại thêm [[Momentum]] (nhớ hướng cũ — AlexNet dùng 0,9) hoặc [[Adam]] (tự điều chỉnh bước cho từng parameter — Transformer, GPT dùng).

## Chi tiết cho người muốn đào sâu {#deep-dive .collapsible}

**Ví dụ 2 layer có ReLU** ($x=2$, $w_1=0{,}5$, $w_2=-1$, $y=1$, $L=(\hat y-y)^2$): $h=\mathrm{ReLU}(w_1x)=1$, $\hat y=w_2h=-1$, $L=4$. Ngược: $\partial L/\partial\hat y=2(\hat y-y)=-4$; $\partial L/\partial w_2=-4\cdot h=-4$; $\partial L/\partial h=-4\cdot w_2=4$; $\partial L/\partial w_1=4\cdot\mathbb 1[w_1x>0]\cdot x=8$. Lưu ý gradient theo $w_1$ phụ thuộc vào $w_2$ — layer sau "báo" cho layer trước.

**Reverse-mode autodiff.** Backprop là trường hợp riêng của reverse-mode automatic differentiation: với hàm $f:\mathbb R^n\to\mathbb R$ (nhiều parameter → 1 loss), reverse mode tính toàn bộ gradient với chi phí $O(1)$ lần chi phí forward (thường ~2–3×). Forward mode sẽ cần $n$ lượt. Đây là lý do Kaplan et al. (ch.08) ước lượng compute huấn luyện ≈ 3 × forward: forward ≈ $2N$ FLOPs/token, backward ≈ $4N$, tổng ≈ $6N$.

**Cài đặt tối thiểu (NumPy) cho MLP 1 hidden layer, MSE:**

```python
def train_step(X, Y, W1, b1, W2, b2, lr):
    Z1 = X @ W1 + b1; H = np.maximum(0, Z1)        # forward
    Yh = H @ W2 + b2
    L = ((Yh - Y) ** 2).mean()
    dYh = 2 * (Yh - Y) / Y.size                     # backward
    dW2 = H.T @ dYh;  db2 = dYh.sum(0)
    dH = dYh @ W2.T;  dZ1 = dH * (Z1 > 0)
    dW1 = X.T @ dZ1;  db1 = dZ1.sum(0)
    for P, G in ((W1, dW1), (b1, db1), (W2, dW2), (b2, db2)):
        P -= lr * G                                  # cập nhật tại chỗ
    return L
```

**Kiểm gradient (gradient check).** So gradient backprop với $\frac{L(\theta+\epsilon e_j)-L(\theta-\epsilon e_j)}{2\epsilon}$, $\epsilon\approx10^{-5}$ (float64); sai lệch tương đối nên < $10^{-6}$. Bắt buộc khi tự viết backward.

**Vanishing / exploding gradient.** Gradient tới layer đầu là tích của nhiều đạo hàm cục bộ. Sigmoid có $\sigma'\le0{,}25$ → tích nhiều số ≤ 0,25 tiến về 0 (vanishing); weight lớn → tích phình to (exploding). Giải pháp: ReLU, khởi tạo đúng thang đo, normalization (BatchNorm/LayerNorm), residual connection (ch.03), gradient clipping.

**Learning-rate schedule.** Hầu hết mô hình lớn dùng *warmup* (tăng dần $\eta$ lúc đầu) rồi giảm dần. Transformer gốc: $\eta = d_{model}^{-0{,}5}\cdot\min(\text{step}^{-0{,}5},\ \text{step}\cdot\text{warmup}^{-1{,}5})$, warmup = 4000. AlexNet: $\eta_0=0{,}01$, chia 10 khi validation error ngừng giảm.

**Hội tụ.** GD chỉ đảm bảo (với $\eta$ đủ nhỏ, hàm trơn) tiến về điểm có $\nabla L\approx0$: có thể là cực tiểu cục bộ hay [[Saddle Point|điểm yên ngựa]]. Với mạng sâu, loss không lồi; thực nghiệm cho thấy các cực tiểu tìm được thường đủ tốt, nhưng đây là quan sát thực nghiệm, không phải định lý tổng quát.

**Overfitting và tập dữ liệu.** Loss được tối ưu là loss trên **tập train**; thứ ta quan tâm là hiệu năng trên dữ liệu mới. Chia dữ liệu: train / validation (chọn siêu tham số, early stopping) / test (báo cáo cuối, không chạm vào khi tinh chỉnh). [[Overfitting]] = train loss giảm nhưng validation loss tăng.

## Lưu ý / hiểu lầm thường gặp {#pitfalls}

- **"Gradient chỉ thẳng tới đáy."** Nghe hợp lý vì nó chỉ hướng "dốc nhất". Nhưng đó là dốc nhất *tại chỗ đứng*; đường tới đáy có thể cong. Vì vậy cần nhiều bước nhỏ.
- **"Learning rate càng lớn học càng nhanh."** Chỉ đến một ngưỡng; vượt ngưỡng thì dao động rồi phân kỳ (bảng η = 1,1).
- **"Backpropagation là thuật toán học."** Chính xác hơn: backprop là thuật toán **tính gradient**; còn **học** là gradient descent (hoặc Adam…) dùng gradient đó để cập nhật. Hai thứ thường được gọi chung.
- **"Loss = 0 là hoàn hảo."** Loss train bằng 0 thường là dấu hiệu học thuộc (overfitting). Hãy nhìn validation loss.
- **"GD luôn tìm được nghiệm tốt nhất."** Không có bảo đảm với hàm không lồi; có thể dừng ở cực tiểu cục bộ/điểm yên ngựa; với η quá lớn còn không hội tụ.
- **Bài báo 1986 không "phát minh" backprop từ con số 0.** Ý tưởng reverse-mode differentiation có trước (Linnainmaa 1970 cho tự động vi phân; Werbos 1974 đề xuất dùng cho mạng, áp dụng rõ hơn ở 1982 — theo kiến thức chuẩn, chưa đối chiếu nguồn gốc). Đóng góp của bài 1986 là cho thấy rõ ràng, thuyết phục rằng backprop giúp mạng nhiều layer **học được các đặc trưng ẩn có ý nghĩa** — và làm nó phổ biến.

## Bài báo gốc {#papers}

**1986 · Learning representations by back-propagating errors**
- **Tác giả:** David E. Rumelhart, Geoffrey E. Hinton, Ronald J. Williams (Nature 323, 533–536)
- **Link:** https://doi.org/10.1038/323533a0
- **Vấn đề:** Perceptron một layer không giải được các bài như XOR; mạng nhiều layer thì có khả năng, nhưng thời đó chưa có thủ tục huấn luyện hidden unit được áp dụng rộng rãi (không có "đáp án" cho chúng).
- **Ý tưởng chính:** dùng sai số ở output, truyền ngược qua mạng bằng chain rule để biết mỗi weight — kể cả weight của hidden unit — đóng góp bao nhiêu vào sai số; chỉnh weight theo gradient descent.
- **Kết quả:** các hidden unit tự học được đặc trưng có ý nghĩa của bài toán (bài báo minh hoạ trên các bài toán nhỏ như phát hiện đối xứng với rất ít hidden unit, và bài toán cây gia phả với mã hoá phân tán của từng người/quan hệ; bài cũng nói thủ tục có thể kẹt ở cực tiểu cục bộ nhưng trong các ví dụ của họ hiếm khi là vấn đề lớn).
- **Chi tiết kỹ thuật (tóm tắt từ kiến thức chuẩn, chưa đối chiếu PDF):** bài dùng unit logistic $y_j=1/(1+e^{-x_j})$ với $x_j=\sum_i y_i w_{ji}$, sai số $E=\frac12\sum_c\sum_j(y_{j,c}-d_{j,c})^2$, lan truyền ngược $\partial E/\partial y\to\partial E/\partial x=\partial E/\partial y\cdot y(1-y)\to\partial E/\partial w_{ji}=\partial E/\partial x_j\cdot y_i$, và cập nhật $\Delta w=-\varepsilon\,\partial E/\partial w$, có thêm biến thể momentum $\Delta w(t)=-\varepsilon\,\partial E/\partial w(t)+\alpha\,\Delta w(t-1)$. Ví dụ "neuron sigmoid + ½(a−y)²" ở Bước 4 cùng dạng với các công thức này.
- **Vì sao quan trọng với LLM:** mọi LLM ngày nay — kể cả GPT có hàng trăm tỉ parameter — vẫn được huấn luyện bằng đúng nguyên lý này: forward, tính loss, backprop, cập nhật.
- *Ghi chú nguồn:* không truy cập được toàn văn trong phiên soạn (paywall); toàn bộ mục này là **tóm tắt từ kiến thức chuẩn, chưa đối chiếu PDF** — xem `sources.md`.

## Bảng dữ liệu {#tables}

| Optimizer | Ý tưởng | Siêu tham số tiêu biểu | Ai dùng (trong khoá này) |
|---|---|---|---|
| SGD | $\theta\leftarrow\theta-\eta g$ | $\eta$ | — |
| SGD + momentum | trung bình động của gradient | $\eta$, momentum 0,9 | AlexNet (batch 128, weight decay 0,0005) |
| Adam | momentum + chia theo căn trung bình bình phương gradient | $\beta_1=0{,}9$, $\beta_2=0{,}98$ hoặc 0,999, $\epsilon$ | Transformer ($\beta_2=0{,}98$, $\epsilon=10^{-9}$), GPT-1 (lr tối đa 2,5e-4) |

## Tự kiểm tra {#quiz}

1. Với $L=(w-3)^2$, đang ở $w=5$, $\eta=0{,}25$. $w$ mới là bao nhiêu?
   **Đáp án:** $5-0{,}25\cdot2\cdot(5-3)=4$.
   **Giải thích:** gradient dương (4) → giảm $w$.
2. Dự đoán: với $L=(w-3)^2$, $\eta=0{,}5$ thì sao?
   **Đáp án:** tới đúng $w=3$ sau 1 bước.
   **Giải thích:** hệ số $(1-2\eta)=0$. Đây là trường hợp đặc biệt của hàm bậc hai; mạng thật không có "bước hoàn hảo" như vậy.
3. Dự đoán rồi tính: trong ví dụ neuron sigmoid, đổi $x=1$ thành $x=2$ (giữ $w=0{,}8$, $b=-0{,}2$, $y=1$). Độ lớn của $\partial L/\partial w$ tăng hay giảm so với 0,0811?
   **Đáp án:** giảm. $z=1{,}4$, $a=0{,}802$, $\partial L/\partial a=-0{,}198$, $a(1-a)=0{,}159$ → $\delta=-0{,}0314$, $\partial L/\partial w=\delta\cdot x=-0{,}0628$.
   **Giải thích:** nhiều người chỉ nghĩ "gradient = δ × x, x gấp đôi thì gradient gấp đôi". Nhưng $x$ còn làm $z$ và $a$ đổi: $a$ đã gần đáp án nên sai số nhỏ hơn, và sigmoid bão hoà hơn. Phải tính lại cả chuỗi.
4. Trắc nghiệm: Backpropagation dùng để (A) chọn learning rate; (B) tính gradient của loss theo mọi parameter; (C) tránh overfitting; (D) khởi tạo weight.
   **Đáp án:** B.
   **Giải thích:** A là siêu tham số do người chọn/thử; C cần regularization, validation; D là bước riêng trước khi train.
5. Train loss giảm đều nhưng validation loss tăng từ epoch 5. Chuyện gì đang xảy ra và nên làm gì?
   **Đáp án:** overfitting; dừng sớm ở khoảng epoch 5 (early stopping), thêm dữ liệu, regularization (dropout, weight decay).

## Kết nối {#connections}

- **Trước (01):** ta có mạng với weight. **Bài này:** cách tự tìm weight.
- **Tiếp theo (03):** áp dụng cho ảnh — mạng rất to (AlexNet 60 triệu parameter) và rất sâu (ResNet 152 layer) gặp vấn đề gradient; residual connection là lời giải.
- **Về sau:** pre-training (07) chỉ là gradient descent trên loss "đoán token tiếp theo" với dữ liệu khổng lồ; scaling laws (08) đo loss theo quy mô; RLHF (09) vẫn dùng gradient nhưng tín hiệu là "reward" thay vì đáp án cố định.
