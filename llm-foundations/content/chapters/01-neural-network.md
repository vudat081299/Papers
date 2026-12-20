---
id: "01"
slug: neural-network
nav_title: "Neural Network"
subtitle: "Neuron nhân tạo: cộng có trọng số rồi quyết định"
stars: { "Neural Network": 5 }
concepts: [Neural Network, Neuron, Weight, Bias, Activation Function, Layer, ReLU, Sigmoid]
papers: []
prev: home
next: learning
---

# Neural Network {#title}

> Câu hỏi của bài: **Một "mạng nơ-ron" thật ra tính cái gì?**

## TL;DR {#tldr}

Một [[Neural Network]] là một chuỗi phép tính rất đơn giản lặp lại nhiều lần: mỗi [[Neuron]] nhân từng input với một con số "mức quan trọng" ([[Weight]]), cộng tất cả lại, cộng thêm một số [[Bias]], rồi cho qua một hàm "bật/tắt" ([[Activation Function]]). Xếp nhiều neuron thành [[Layer|layer]], nối nhiều layer liên tiếp, ta được một hàm số khổng lồ có thể học để biến input (ảnh, chữ) thành output (nhãn, từ tiếp theo).

**Ví dụ đời thường:** bạn quyết định có đi chơi cuối tuần không. Trời nắng làm bạn muốn đi (+), có bạn thân đi cùng làm bạn muốn đi (+), sắp thi làm bạn không muốn đi (−). Mỗi lý do có "sức nặng" khác nhau — đó là weight. Tính chất "dễ tính hay khó tính" của bạn — đó là bias. Cộng hết lại, vượt ngưỡng thì "đi" — đó là activation.

## Trực giác {#intuition}

### Một neuron = cân nhắc có trọng số {#one-neuron}

Ví dụ "đi chơi hay không" với 3 input (1 = có, 0 = không):

| Input | Ý nghĩa | Giá trị | [[Weight]] |
|---|---|---|---|
| $x_1$ | Trời nắng | 1 | 0,6 |
| $x_2$ | Có bạn đi cùng | 1 | 0,4 |
| $x_3$ | Sắp thi | 1 | −0,9 |
| [[Bias]] $b$ | "độ khó tính" | | −0,2 |

Bước 1 — cộng có trọng số: $z = 0{,}6\cdot1 + 0{,}4\cdot1 + (-0{,}9)\cdot1 + (-0{,}2) = -0{,}1$.

Bước 2 — đưa qua [[Sigmoid]] để được một con số trong khoảng 0–1, đọc như "mức muốn đi": $\sigma(-0{,}1) = \dfrac{1}{1+e^{0{,}1}} \approx 0{,}475$. Dưới 0,5 → hơi nghiêng về "không đi".

Đổi tình huống (cùng weight, cùng bias):

| Nắng | Bạn đi cùng | Sắp thi | $z$ | $\sigma(z)$ | Kết luận |
|---|---|---|---|---|---|
| 1 | 1 | 1 | −0,1 | 0,475 | hơi không |
| 1 | 1 | 0 | 0,8 | 0,690 | đi |
| 1 | 0 | 0 | 0,4 | 0,599 | hơi đi |
| 0 | 1 | 1 | −0,7 | 0,332 | không |

Quan sát: weight âm (sắp thi) kéo quyết định xuống; bias âm làm neuron "khó tính" hơn — cần nhiều lý do tích cực hơn mới vượt 0,5.

**Điều quan trọng nhất:** máy không được ai dặn "sắp thi thì trừ 0,9". Các con số 0,6; 0,4; −0,9; −0,2 là thứ mạng **tự học** từ dữ liệu (chương 02). "Huấn luyện mạng" = tìm các weight và bias tốt.

### Vì sao cần nhiều neuron và nhiều layer? {#why-layers}

Một neuron chỉ vẽ được **một đường thẳng** để chia "có" và "không". Có những bài toán không thể chia bằng một đường thẳng. Ví dụ kinh điển là [[XOR]]: "đúng khi **đúng một** trong hai input là 1".

| $x_1$ | $x_2$ | XOR |
|---|---|---|
| 0 | 0 | 0 |
| 1 | 0 | 1 |
| 0 | 1 | 1 |
| 1 | 1 | 0 |

Vẽ 4 điểm lên mặt phẳng: hai điểm "1" nằm ở hai góc chéo nhau, hai điểm "0" ở hai góc còn lại — không có đường thẳng nào tách được. Nhưng hai neuron ẩn + một neuron output làm được (dùng activation [[ReLU]], $\mathrm{ReLU}(z)=\max(0,z)$):

- $h_1 = \mathrm{ReLU}(x_1 + x_2)$ — "có ít nhất một cái bật"
- $h_2 = \mathrm{ReLU}(x_1 + x_2 - 1)$ — "cả hai cùng bật"
- $y = h_1 - 2h_2$

| $x_1,x_2$ | $h_1$ | $h_2$ | $y$ |
|---|---|---|---|
| 0,0 | 0 | 0 | 0 |
| 1,0 | 1 | 0 | 1 |
| 0,1 | 1 | 0 | 1 |
| 1,1 | 2 | 1 | 0 |

Layer ẩn ([[Hidden Layer]]) đã tạo ra **đặc trưng mới** ("ít nhất một", "cả hai") mà từ đó bài toán trở nên dễ. Đây là ý tưởng cốt lõi của [[Deep Learning]]: mỗi layer biến đổi dữ liệu thành một cách biểu diễn hữu ích hơn cho layer sau.

### Vì sao activation phải "cong" (phi tuyến)? {#why-nonlinear}

Nếu bỏ ReLU đi (activation là "để nguyên"), thì $y$ chỉ là tổng có trọng số của tổng có trọng số — vẫn là một tổng có trọng số của $x_1,x_2$, tức vẫn chỉ là một đường thẳng. Chồng 100 layer [[Linear|tuyến tính]] cũng chỉ bằng 1 layer tuyến tính. **Phi tuyến là thứ làm chiều sâu có ý nghĩa.**

```viz
id: neuron-playground
title: "Neuron playground"
goal: Thấy mỗi weight kéo quyết định lên/xuống thế nào, bias dời ngưỡng, và sigmoid nén z về (0,1).
draw: |
  Trái: sơ đồ 1 neuron — 3 ô input (toggle 0/1) nối vào hình tròn neuron bằng 3 mũi tên; độ dày mũi tên ∝ |w|, màu xanh nếu w>0, đỏ nếu w<0; nhãn số trên mũi tên.
  Giữa: phép tính hiển thị trực tiếp "z = 0.6·1 + 0.4·1 + (−0.9)·1 + (−0.2) = −0.10".
  Phải: đồ thị hàm activation đang chọn trên z ∈ [−6, 6]; chấm tròn tại (z, f(z)); đường ngang nét đứt tại 0.5 (sigmoid) hoặc 0 (ReLU).
controls:
  - toggle x1, x2, x3 ∈ {0,1} (mặc định 1,1,1)
  - slider w1, w2, w3 ∈ [−2, 2] bước 0.1 (mặc định 0.6, 0.4, −0.9)
  - slider b ∈ [−2, 2] bước 0.1 (mặc định −0.2)
  - select activation ∈ {sigmoid, ReLU, step (z>0→1), none}
compute: |
  z = w1*x1 + w2*x2 + w3*x3 + b
  sigmoid(z) = 1/(1+exp(−z)); ReLU(z)=max(0,z); step(z)= z>0?1:0; none(z)=z
  Hiển thị z với 2 chữ số thập phân, f(z) với 3 chữ số.
notice: |
  Mặc định ra z=−0.10, σ=0.475. Tắt x3 (sắp thi=0) → z=0.80, σ=0.690.
  Kéo b từ −0.2 xuống −1.5: cần nhiều input "1" hơn mới vượt 0.5.
  Đổi dấu w3: "sắp thi" thành lý do để đi.
constraints: Giá trị cụ thể chỉ đúng với các weight mặc định; đây là ví dụ đồ chơi, không phải mô hình thật.
alt: Bảng 4 tình huống ở mục "Một neuron" chứa cùng thông tin.
```

```viz
id: xor-network
title: "XOR: một đường thẳng không đủ"
goal: Thấy một neuron (một đường thẳng) không tách được XOR, còn 2 neuron ẩn + ReLU thì được.
draw: |
  Mặt phẳng [−0.5,1.5]² với 4 điểm (0,0),(1,0),(0,1),(1,1); điểm XOR=1 tô cam, XOR=0 tô xám.
  Mode A "1 neuron": đường thẳng w1·x1 + w2·x2 + b = 0, nền tô theo dấu; đếm số điểm phân loại đúng (tối đa 3/4).
  Mode B "2 hidden + ReLU": hiển thị bảng h1, h2, y cho 4 điểm; nền tô theo y(x1,x2)=ReLU(x1+x2) − 2·ReLU(x1+x2−1) trên lưới 100×100 (thang màu từ 0 đến 1, cắt ngoài khoảng).
  Mode C "2 hidden, không activation": thay ReLU bằng identity → y = (x1+x2) − 2(x1+x2−1) = −(x1+x2) + 2, nền là dải song song (tuyến tính).
controls:
  - tabs Mode A / B / C
  - Mode A: slider w1, w2 ∈ [−2,2], b ∈ [−2,2]
compute: như trong draw. Điểm được coi là đúng nếu (output > 0.5) == (XOR == 1).
notice: Mode A không bao giờ đạt 4/4. Mode B đạt 4/4. Mode C lại thành đường thẳng — mất khả năng, vì thiếu phi tuyến.
constraints: Ngưỡng 0.5 chỉ là quy ước của hình.
alt: Hai bảng XOR và (h1, h2, y) trong mục "Vì sao cần nhiều neuron" mô tả đầy đủ kết quả.
```

## Cách hoạt động {#mechanism}

```steps
- step: Nhận vector input x (ví dụ 3 số).
- step: Mỗi neuron trong layer tính z = w·x + b (tổng có trọng số + bias).
- step: Áp activation a = f(z) (ReLU, sigmoid...).
- step: Vector a của layer này trở thành input của layer sau.
- step: Layer cuối cho output (ví dụ xác suất các lớp qua softmax).
```

**1 neuron:**

$$z = \sum_{i=1}^{n} w_i x_i + b = \mathbf{w}\cdot\mathbf{x} + b,\qquad a = f(z)$$

Đọc là: $x_i$ là input thứ $i$; $w_i$ là [[Weight]] của input đó; $b$ là [[Bias]]; $z$ là "điểm tổng" (pre-activation); $f$ là [[Activation Function]]; $a$ là output của neuron.

**1 layer gồm $m$ neuron** (gom các weight thành ma trận):

$$\mathbf{a} = f(W\mathbf{x} + \mathbf{b}),\qquad W\in\mathbb{R}^{m\times n},\ \mathbf{b}\in\mathbb{R}^m$$

Đọc là: hàng thứ $j$ của ma trận $W$ là bộ weight của neuron $j$; $W\mathbf{x}$ tính cùng lúc $m$ tổng có trọng số; $f$ áp riêng cho từng phần tử.

**Mạng nhiều layer** ([[MLP]] — multilayer perceptron, còn gọi feed-forward network):

$$\mathbf{h}^{(1)}=f(W^{(1)}\mathbf{x}+\mathbf{b}^{(1)}),\quad \mathbf{h}^{(2)}=f(W^{(2)}\mathbf{h}^{(1)}+\mathbf{b}^{(2)}),\ \dots,\quad \hat{\mathbf{y}} = W^{(L)}\mathbf{h}^{(L-1)}+\mathbf{b}^{(L)}$$

Đọc là: $\mathbf{h}^{(\ell)}$ là output của layer $\ell$ (hidden layer); $\hat{\mathbf{y}}$ (đọc "y mũ") là dự đoán của mạng. Toàn bộ $W^{(\ell)},\mathbf{b}^{(\ell)}$ gọi chung là [[Parameter|parameter]] $\theta$.

**Các activation hay gặp:**

| Tên | Công thức | Miền giá trị | Dùng ở đâu |
|---|---|---|---|
| [[Sigmoid]] | $\sigma(z)=\frac{1}{1+e^{-z}}$ | (0, 1) | output nhị phân, cổng (gate) |
| tanh | $\tanh z$ | (−1, 1) | RNN cũ |
| [[ReLU]] | $\max(0,z)$ | [0, ∞) | CNN (AlexNet), Transformer gốc |
| GELU | $z\,\Phi(z)$ ($\Phi$: CDF chuẩn) | ≈[−0,17, ∞) | GPT-1 trở đi, BERT |
| [[Softmax]] (cho cả vector) | $\mathrm{softmax}(\mathbf z)_i=\frac{e^{z_i}}{\sum_j e^{z_j}}$ | (0,1), tổng = 1 | layer output nhiều lớp; attention (ch.06) |

**Softmax** biến một vector điểm bất kỳ thành phân phối xác suất: số lớn → xác suất lớn, tất cả dương và cộng lại bằng 1. Ví dụ $\mathbf z=(2, 1, 0{,}1)$ → $(0{,}659;\ 0{,}242;\ 0{,}099)$.

## Chi tiết cho người muốn đào sâu {#deep-dive .collapsible}

**Đếm parameter.** Layer fully-connected (dense) từ $n$ input sang $m$ output có $mn + m$ parameter. MLP 784→128→10 (ảnh MNIST 28×28): $784\cdot128+128 + 128\cdot10+10 = 101{.}770$.

**Universal approximation.** Với một hidden layer đủ rộng và activation phi tuyến phù hợp (ví dụ sigmoid — Cybenko 1989; mọi activation không phải đa thức — Leshno et al. 1993), MLP xấp xỉ được mọi hàm liên tục trên miền compact với sai số tuỳ ý. Định lý này **nói có tồn tại** bộ weight, **không** nói học được bằng gradient descent, cũng không nói cần bao nhiêu neuron (có thể rất lớn). Trong thực tế mạng sâu hiệu quả hơn mạng rộng-nông về số parameter.

**Cài đặt NumPy (forward pass của MLP):**

```python
import numpy as np
def relu(z): return np.maximum(0, z)
def mlp_forward(x, params):
    # x: (batch, n_in); params: list of (W, b) with W: (n_in, n_out)
    h = x
    for i, (W, b) in enumerate(params):
        z = h @ W + b                      # (batch, n_out)
        h = relu(z) if i < len(params) - 1 else z   # layer cuối: logits
    return h
```

Quy ước ở đây là **hàng = mẫu** ($xW$, $W\in\mathbb R^{n_{in}\times n_{out}}$) — giống PyTorch/Transformer; công thức $W\mathbf x$ ở trên là quy ước cột. Hai cách tương đương (chuyển vị).

**Khởi tạo weight.** Không được khởi tạo tất cả bằng 0: mọi neuron trong một layer sẽ nhận gradient giống nhau và mãi giống nhau (vấn đề đối xứng). Dùng ngẫu nhiên có thang đo phụ thuộc số input: Xavier/Glorot $\mathrm{Var}(w)=2/(n_{in}+n_{out})$ (cho tanh), He $\mathrm{Var}(w)=2/n_{in}$ (cho ReLU). GPT-1 dùng $\mathcal N(0;0{,}02)$.

**Logits và softmax ổn định số.** Tính $\mathrm{softmax}(\mathbf z)$ bằng $e^{z_i-\max z}$ để tránh tràn số; kết quả không đổi vì nhân tử và mẫu với cùng $e^{-\max z}$.

**Dead ReLU.** Nếu $z<0$ với mọi input, gradient của ReLU bằng 0 → neuron không học nữa. Learning rate quá lớn hay bias âm lớn làm tăng hiện tượng này; các biến thể Leaky ReLU, GELU giảm bớt.

## Lưu ý / hiểu lầm thường gặp {#pitfalls}

- **"Neural network bắt chước bộ não."** Nghe hợp lý vì tên gọi và hình vẽ giống tế bào thần kinh. Thực tế chỉ là cảm hứng ban đầu; neuron nhân tạo là phép nhân–cộng–hàm số, cách học (backprop) không giống cơ chế sinh học đã biết. Nên nghĩ: "một hàm số có nhiều núm vặn".
- **"Mỗi neuron hiểu một khái niệm rõ ràng."** Trong ví dụ đồ chơi thì có ($h_1$ = "ít nhất một"). Trong mạng thật, một khái niệm thường được biểu diễn rải trên nhiều neuron và một neuron tham gia nhiều khái niệm.
- **"Thêm layer là luôn tốt hơn."** Không có phi tuyến thì thêm layer vô ích (vẫn tuyến tính). Có phi tuyến thì mạng sâu mạnh hơn nhưng khó train hơn — chương 03 (ResNet) giải thích.
- **"Output sigmoid 0,475 nghĩa là xác suất thật 47,5%."** Chỉ đúng nếu mạng được train với loss phù hợp và được hiệu chỉnh (calibrated); với weight tự đặt như ví dụ thì đó chỉ là một con số trong (0,1).
- **Bias không phải "thiên kiến" theo nghĩa xã hội** — ở đây chỉ là số cộng thêm để dời ngưỡng.

## Bài báo gốc {#papers}

Chương này là nền tảng chung, không gắn với một bài báo trong danh sách. Ý tưởng neuron nhân tạo có từ McCulloch & Pitts (1943) và Perceptron của Rosenblatt (1958); giới hạn của perceptron một layer (ví dụ không giải được XOR) được Minsky & Papert phân tích trong sách *Perceptrons* (1969). (Tóm tắt từ kiến thức chuẩn, chưa đối chiếu nguồn gốc.) Cách **huấn luyện** mạng nhiều layer — bài báo 1986 — nằm ở chương 02.

## Bảng dữ liệu {#tables}

| Activation | Công thức | Đạo hàm | Ưu điểm | Nhược điểm |
|---|---|---|---|---|
| Sigmoid | $1/(1+e^{-z})$ | $\sigma(1-\sigma)$, tối đa 0,25 | output như xác suất | bão hoà → gradient nhỏ |
| tanh | $\tanh z$ | $1-\tanh^2 z$ | đối xứng quanh 0 | bão hoà |
| ReLU | $\max(0,z)$ | 1 nếu $z>0$, 0 nếu $z<0$ | rẻ, không bão hoà phía dương | dead ReLU |
| GELU | $z\Phi(z)$ | trơn | trơn, dùng trong GPT | đắt hơn ReLU một chút |

## Tự kiểm tra {#quiz}

1. Neuron có $w=(1, -2)$, $b=0{,}5$, input $x=(3, 1)$. Tính $z$ và $\mathrm{ReLU}(z)$.
   **Đáp án:** $z=3-2+0{,}5=1{,}5$; ReLU = 1,5.
   **Giải thích:** nhân từng cặp, cộng, cộng bias; ReLU giữ nguyên số dương.
2. Nếu tăng bias của neuron "đi chơi" từ −0,2 lên +0,5, kết luận ở tình huống (1,1,1) thay đổi thế nào?
   **Đáp án:** $z=0{,}6$, $\sigma\approx0{,}646$ → chuyển sang "đi".
   **Giải thích:** bias dương làm neuron "dễ tính" hơn — dời ngưỡng.
3. Một bạn nói: "Mạng 10 layer không có activation mạnh hơn mạng 1 layer." Đúng hay sai?
   **Đáp án:** Sai.
   **Giải thích:** hợp của các hàm tuyến tính (affine) vẫn là hàm tuyến tính; 10 layer như vậy tương đương 1 layer. Cần activation phi tuyến.
4. Trong mạng XOR, nếu đổi $y=h_1-2h_2$ thành $y=h_1-h_2$ thì output ở (1,1) bằng mấy? Còn đúng XOR không?
   **Đáp án:** $2-1=1$ → sai (XOR(1,1)=0).
   **Giải thích:** hệ số −2 là để "trừ bù" đúng lượng thừa khi cả hai input bật.
5. Softmax của $(1, 1, 1)$ là gì?
   **Đáp án:** $(1/3, 1/3, 1/3)$.
   **Giải thích:** các điểm bằng nhau → xác suất bằng nhau; softmax chỉ quan tâm *chênh lệch* giữa các điểm.

## Kết nối {#connections}

- **Tiếp theo (02):** ta vừa đặt weight bằng tay. Với hàng triệu weight thì không thể — cần một cách đo "sai bao nhiêu" (loss) và một cách tự chỉnh weight để bớt sai (gradient descent + backpropagation).
- **Về sau:** lớp FFN trong Transformer (06) chính là một MLP 2 layer áp cho từng token; softmax xuất hiện lại trong attention (06) và khi chọn từ tiếp theo (07); MoE (10) là "nhiều MLP, mỗi token chỉ dùng vài cái".
