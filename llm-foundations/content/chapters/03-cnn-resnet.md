---
id: "03"
slug: cnn-resnet
nav_title: "CNN, AlexNet & ResNet"
subtitle: "Nhìn ảnh bằng bộ lọc trượt, đi thật sâu nhờ lối tắt"
stars: { "CNN / AlexNet": 3, "ResNet (residual connection)": "phụ trợ" }
concepts: [CNN, Convolution, Kernel, Feature Map, Stride, Pooling, ReLU, Dropout, GPU, ImageNet, Residual Connection, Degradation Problem]
papers: [AlexNet, ResNet]
prev: learning
next: gan
---

# CNN, AlexNet & ResNet {#title}

> Câu hỏi của bài: **Làm sao một mạng nhận ra con mèo trong ảnh — và vì sao mạng rất sâu lại học được?**

## TL;DR {#tldr}

Ảnh là một lưới số rất lớn. Thay vì nối mọi điểm ảnh với mọi neuron (quá nhiều weight), [[CNN]] dùng một **bộ lọc nhỏ** ([[Kernel|kernel]], ví dụ 3×3) trượt khắp ảnh để tìm cùng một mẫu (cạnh, góc, vân) ở mọi chỗ. Năm 2012, [[AlexNet]] chứng minh CNN lớn + nhiều dữ liệu ([[ImageNet]]) + [[GPU]] thắng áp đảo các phương pháp cũ. Năm 2015, [[ResNet]] thêm "lối tắt" ([[Residual Connection|residual connection]]) cho phép train mạng sâu 152 layer — lối tắt này về sau nằm trong mọi Transformer.

**Ví dụ đời thường:** tìm Waldo trong tranh — bạn không nhìn cả bức tranh cùng lúc mà quét một "khung nhỏ" khắp tranh, tìm cùng một đặc điểm (áo sọc đỏ trắng). Kernel chính là khung nhỏ mang "đặc điểm cần tìm".

## Trực giác {#intuition}

### Convolution: trượt một bộ lọc {#convolution}

Ảnh xám 5×5 (0 = đen, 9 = trắng), nửa trái tối, nửa phải sáng — có một **cạnh dọc** ở giữa:

```
0 0 0 9 9
0 0 0 9 9
0 0 0 9 9
0 0 0 9 9
0 0 0 9 9
```

Kernel "phát hiện cạnh dọc" 3×3:

```
-1 0 1
-1 0 1
-1 0 1
```

Đặt kernel lên góc trên-trái của ảnh, nhân từng ô chồng nhau rồi cộng lại → 1 số. Trượt sang phải 1 ô, làm lại… Kết quả ([[Feature Map|feature map]]) 3×3:

```
0  27 27
0  27 27
0  27 27
```

- Ở vùng toàn đen: $(-1)\cdot0\cdot3 + 1\cdot0\cdot3 = 0$ → "không có cạnh".
- Ở vùng có cạnh: cột trái kernel gặp 0, cột phải gặp 9: $(-1\cdot0)\cdot3 + (1\cdot9)\cdot3 = 27$ → "có cạnh mạnh".

Dùng kernel cạnh **ngang** (chuyển vị của kernel trên) trên cùng ảnh → toàn số 0: ảnh này không có cạnh ngang. Mỗi kernel là một "câu hỏi" về ảnh.

**Điểm mấu chốt:** các con số trong kernel **không do người đặt** — mạng tự học bằng gradient descent (ch.02). Layer đầu thường học được kernel giống bộ phát hiện cạnh/màu; layer sâu hơn ghép chúng thành mắt, tai, rồi cả khuôn mặt mèo.

### Vì sao không dùng fully-connected? {#why-conv}

Ảnh 224×224×3 có 150.528 số. Nối thẳng vào 4096 neuron cần $150{.}528\times4096\approx616$ **triệu** weight — chỉ cho một layer. Layer convolution đầu tiên của AlexNet (96 kernel 11×11×3) chỉ có $96\times11\times11\times3=34{.}848$ weight. Hai ý tưởng giúp tiết kiệm:
- **Kết nối cục bộ** ([[Local Connectivity|local connectivity]]): mỗi output chỉ nhìn một vùng nhỏ.
- **Dùng chung weight** ([[Weight Sharing|weight sharing]]): cùng một kernel dùng cho mọi vị trí — cái cạnh ở góc trái hay góc phải đều là cạnh.

```viz
id: conv-slider
title: "Kernel trượt trên ảnh"
goal: Thấy convolution = nhân từng ô rồi cộng, lặp ở mọi vị trí; kernel khác nhau phát hiện mẫu khác nhau.
draw: |
  Trái: lưới ảnh 5×5 (giá trị hiển thị trong ô, màu xám theo giá trị 0–9), khung 3×3 màu cam chồng lên vị trí hiện tại.
  Giữa: kernel 3×3 (số trong ô; màu xanh dương nếu âm, đỏ nếu dương).
  Dưới giữa: phép tính chi tiết 9 tích và tổng tại vị trí hiện tại.
  Phải: feature map 3×3, ô đã tính có màu theo giá trị (thang đối xứng quanh 0).
controls:
  - Nút Step / Play / Reset (duyệt 9 vị trí theo hàng)
  - Select ảnh: "cạnh dọc" (mặc định), "cạnh ngang" (ma trận cạnh dọc chuyển vị), "chéo" (I[i][j]=9 nếu j≥i, ngược lại 0)
  - Select kernel: "cạnh dọc" (ba hàng −1, 0, 1), "cạnh ngang" (chuyển vị), "làm mờ" (mọi ô 1/9), "tự chỉnh" (9 ô nhập số)
  - Toggle "áp ReLU lên feature map"
compute: |
  out[i][j] = Σ_{u=0..2} Σ_{v=0..2} I[i+u][j+v] · K[u][v], i,j ∈ {0,1,2} (stride 1, không padding; đây là cross-correlation — quy ước của các thư viện deep learning).
notice: Ảnh cạnh dọc + kernel cạnh dọc → ba hàng (0, 27, 27). Cùng ảnh + kernel cạnh ngang → toàn 0. Bật ReLU với kernel đảo dấu → toàn 0 (cạnh "tối→sáng" và "sáng→tối" là hai mẫu khác nhau).
constraints: Ảnh 5×5, kernel 3×3, stride 1 → output 3×3 = (5−3)/1+1.
alt: Hai ma trận trong mục "Convolution" và phép tính 0/27 mô tả đủ kết quả.
```

### AlexNet (2012): cú hích của deep learning {#alexnet}

Cuộc thi ILSVRC (một phần của [[ImageNet]]): 1,2 triệu ảnh train, 1000 lớp. AlexNet: 5 layer convolution + 3 layer fully-connected, 60 triệu parameter, softmax 1000 lớp ở cuối. Bốn thứ làm nên khác biệt:
1. **Dữ liệu lớn** (ImageNet) — đủ lớn để train mạng to, nhưng mạng 60 triệu parameter vẫn [[Overfitting|overfit]] nặng nếu thiếu data augmentation và dropout.
2. **GPU** — train trên 2 GPU GTX 580 (3 GB mỗi cái) trong 5–6 ngày; mạng được chia đôi qua 2 GPU.
3. **[[ReLU]]** thay cho tanh — nhanh hơn ~6 lần để đạt cùng training error trong thí nghiệm của bài báo (CIFAR-10, mạng 4 layer).
4. **[[Dropout]]** — tắt ngẫu nhiên neuron khi train (xác suất 0,5) ở 2 layer fully-connected đầu, chống [[Overfitting|overfitting]].

Kết quả ILSVRC-2012: **top-5 error 15,3%** (trung bình dự đoán của 7 CNN; một CNN đơn lẻ: 18,2% trên validation), đội hạng hai 26,2%. ([[Top-5 Error|Top-5 error]] = tỉ lệ ảnh mà đáp án đúng *không* nằm trong 5 dự đoán hàng đầu.)

### ResNet (2015): đi sâu bằng lối tắt {#resnet}

Suy nghĩ tự nhiên: mạng sâu hơn thì mạnh hơn. Nhưng He et al. thấy điều lạ: mạng thường ("plain") 56 layer có **training error cao hơn** mạng 20 layer (CIFAR-10). Không phải overfitting (overfitting thì train error thấp, test error cao) — mà là **khó tối ưu**: gọi là [[Degradation Problem|degradation problem]]. Tác giả cũng cho rằng nguyên nhân *khó có thể* là vanishing gradient: các mạng plain này đều có BatchNorm, và họ kiểm tra thấy gradient lan ngược vẫn có độ lớn bình thường. Lý do thật sự "sẽ được nghiên cứu sau" (bài báo chỉ phỏng đoán plain net hội tụ rất chậm).

Lập luận: mạng 56 layer *ít nhất* phải làm được như mạng 20 layer — chỉ cần 36 layer thêm vào "không làm gì" (trả lại đúng input, gọi là identity). Vậy mà optimizer không tìm ra được. **Lời giải:** đừng bắt các layer học cả hàm $H(x)$; hãy cho chúng học **phần chênh lệch** $F(x)=H(x)-x$, rồi cộng input trở lại:

$$y = F(x) + x$$

Muốn "không làm gì" thì chỉ cần $F(x)=0$ — đẩy weight về 0 được *giả thuyết* là dễ hơn (tác giả hỗ trợ bằng thí nghiệm: các residual function học được có đầu ra nhỏ, Fig. 7). Đường "+x" là lối tắt ([[Skip Connection|skip connection]]); dạng identity không thêm parameter nào.

Số liệu ImageNet (top-1 error, validation, Table 2 của bài báo):

| | 18 layer | 34 layer |
|---|---|---|
| Plain | 27,94% | 28,54% (**tệ hơn** 18) |
| ResNet | 27,88% | 25,03% (**tốt hơn** 18) |

```viz
id: residual-gradient
title: "Vì sao lối tắt giúp gradient đi qua mạng sâu"
goal: Thấy gradient qua L layer plain là tích của L hệ số (dễ teo về 0), còn qua residual là tích của (1 + hệ số) nên không teo. (Đây là mô hình minh hoạ cấu trúc phép nhân; bài ResNet 2015 không dùng lập luận này để giải thích degradation.)
draw: |
  Hai hàng L ô vuông (layer). Hàng trên "Plain", hàng dưới "Residual" (mỗi ô có đường cong vòng qua nó).
  Từ phải sang trái, một thanh màu biểu diễn độ lớn gradient tại mỗi layer (chiều cao thanh theo thang log, ghi số).
controls:
  - slider L ∈ [1, 60] (mặc định 20)
  - slider g ∈ [−0.9, 1.5] bước 0.05 = đạo hàm cục bộ mỗi layer trong nhánh F (mặc định 0.5)
compute: |
  Mô hình đồ chơi 1 chiều: plain: x_{ℓ+1} = f_ℓ(x_ℓ), với ∂x_{ℓ+1}/∂x_ℓ = g → gradient tại layer đầu = g^L.
  residual: x_{ℓ+1} = x_ℓ + f_ℓ(x_ℓ) → ∂x_{ℓ+1}/∂x_ℓ = 1 + g → gradient = (1+g)^L.
  Slider g cho phép g ∈ [−0.9, 1.5] (g âm thì (1+g) có thể < 1; hiển thị đúng công thức).
notice: L=20, g=0.5: plain 0.5^20 ≈ 9.5e−7 (gần như mất); residual 1.5^20 ≈ 3325 (không mất, nhưng có thể phình — thực tế cần normalization/khởi tạo nhỏ cho F).
  Với g nhỏ (F gần 0 lúc đầu): (1+g)^L ≈ 1 + L·g, tức gần 1 khi L·g nhỏ — gradient đi thẳng qua lối tắt.
constraints: Đây là mô hình vô hướng đơn giản hoá để thấy cấu trúc "tích" vs "tích của (1+…)"; mạng thật là ma trận Jacobian, không phải một số, và bỏ qua ReLU sau phép cộng của ResNet gốc. Lập luận gradient này đến từ phân tích sau (He et al. 2016, "Identity Mappings"), không phải từ bài ResNet 2015 — bài 2015 nói degradation khó có thể do vanishing gradient (mạng plain có BatchNorm). Không dùng để dự đoán số liệu thật.
alt: Đoạn "ResNet" và bảng plain vs ResNet nêu kết luận; công thức (1+g)^L được giải thích trong phần Chi tiết.
```

## Cách hoạt động {#mechanism}

```steps
- step: "Input: ảnh H×W×C (ví dụ 224×224×3 kênh màu)."
- step: "Convolution: K kernel kích thước k×k×C trượt với bước (stride) s → K feature map."
- step: "Activation ReLU trên từng phần tử."
- step: "Pooling (ví dụ max-pooling 3×3, stride 2): thu nhỏ feature map, giữ giá trị lớn nhất mỗi vùng."
- step: "Lặp lại conv → ReLU → (pool) nhiều lần: ảnh nhỏ dần, số kênh (đặc trưng) tăng dần."
- step: "Duỗi phẳng, qua vài layer fully-connected, softmax ra xác suất 1000 lớp."
- step: "(ResNet) mỗi khối 2–3 conv có đường tắt cộng input vào output: y = F(x) + x."
```

**Convolution 2D** (một kernel, nhiều kênh input):

$$\text{out}[i,j] = b + \sum_{c=1}^{C}\sum_{u=0}^{k-1}\sum_{v=0}^{k-1} K[c,u,v]\cdot I[c,\ s\,i+u,\ s\,j+v]$$

Đọc là: $I$ là input có $C$ kênh; $K$ là kernel kích thước $k\times k$ cho mỗi kênh; $s$ là [[Stride|stride]] (bước trượt); $b$ là bias; tổng chạy qua mọi kênh và mọi ô của kernel. Mỗi kernel cho ra **một** feature map.

**Kích thước output** (không padding $p$ = 0 hoặc có padding $p$):

$$H_{out} = \left\lfloor\frac{H - k + 2p}{s}\right\rfloor + 1$$

Đọc là: chiều cao output phụ thuộc chiều cao input $H$, kích thước kernel $k$, padding $p$ và stride $s$; $\lfloor\cdot\rfloor$ là làm tròn xuống.

**Số parameter của layer conv:** $K\cdot(k\cdot k\cdot C + 1)$ — không phụ thuộc kích thước ảnh.

**Residual block:**

$$\mathbf y = \mathcal F(\mathbf x, \{W_i\}) + \mathbf x$$

Đọc là: $\mathcal F$ là "nhánh chính" gồm 2–3 layer conv (+ BatchNorm, ReLU) với weight $W_i$; $+\mathbf x$ là lối tắt identity. Khi số kênh của $\mathcal F(\mathbf x)$ khác $\mathbf x$, bài báo có hai cách: (A) giữ identity và đệm thêm số 0 cho đủ kênh (không thêm parameter), hoặc (B) dùng phép chiếu $W_s\mathbf x$ (conv 1×1) thay cho $\mathbf x$.

## Chi tiết cho người muốn đào sâu {#deep-dive .collapsible}

**Kiến trúc AlexNet (theo §3.5 bài báo):** conv1 96 kernel 11×11×3 stride 4 → (LRN, max-pool) → conv2 256 kernel 5×5×48 → (LRN, max-pool) → conv3 384 kernel 3×3×256 → conv4 384 3×3×192 → conv5 256 3×3×192 → max-pool → FC 4096 → FC 4096 → FC 1000 + softmax. Các kích thước "×48", "×192" là do mạng chia đôi trên 2 GPU (mỗi nửa chỉ thấy kênh trên GPU của nó ở conv2, conv4, conv5).
- **Lưu ý số học:** bài báo ghi input 224×224, nhưng $(224-11)/4+1=54{,}25$ không nguyên; với 227×227 thì ra 55 — một mâu thuẫn đã được cộng đồng ghi nhận. Bản cài đặt hiện đại thường dùng 227 hoặc thêm padding.
- **Overlapping pooling** (cửa sổ $z=3$, stride $s=2$) giảm top-1/top-5 error 0,4%/0,3% so với $z=s=2$.
- **Local Response Normalization** — giảm 1,4%/1,2%; ngày nay hầu như được thay bằng BatchNorm.
- **Huấn luyện:** SGD batch 128, momentum 0,9, weight decay 0,0005, $\eta_0=0{,}01$ chia 10 khi validation error ngừng cải thiện (3 lần), ~90 epoch. Data augmentation: cắt ngẫu nhiên 224×224 từ ảnh 256×256 + lật ngang; thay đổi cường độ màu theo PCA.
- **Pre-train rồi fine-tune đã có ở đây:** hai trong bảy CNN của bản nộp ILSVRC-2012 được pre-train trên toàn bộ ImageNet Fall 2011 (15 triệu ảnh, 22 nghìn lớp) rồi "fine-tuning" trên ILSVRC-2012 (bài báo, Table 2) — cùng tinh thần với GPT (ch.07, 09), nhưng đây là pre-train **có nhãn** (supervised); bài báo nói rõ không dùng unsupervised pre-training.

**Ensemble và số liệu chi tiết (Table 2 AlexNet):** 1 CNN: top-5 val 18,2%; 5 CNN: 16,4%; 1 CNN pre-train trên Fall 2011: 16,6%; 7 CNN: top-5 test 15,3%.

**ResNet — vì sao gradient đi qua dễ:** với $\mathbf x_{\ell+1}=\mathbf x_\ell+\mathcal F(\mathbf x_\ell)$, Jacobian là $I + \partial\mathcal F/\partial\mathbf x_\ell$. Qua nhiều block, gradient chứa một số hạng đi thẳng qua tích các ma trận đơn vị — không bị nhân dồn bởi các Jacobian nhỏ. *Lưu ý nguồn:* lập luận gradient này **không có trong bài ResNet 2015** — bài đó còn nói degradation khó có thể do vanishing gradient vì mạng plain đã có BatchNorm. Phân tích gradient dựa trên $I+\partial\mathcal F/\partial\mathbf x$ là của He et al. 2016, "Identity Mappings in Deep Residual Networks", và chính xác khi *không* có ReLU sau phép cộng (kiểu pre-activation); khối gốc ở pseudo-code bên dưới có ReLU sau phép cộng nên chỉ gần đúng.

**Bottleneck block** (ResNet-50/101/152): 1×1 conv giảm kênh → 3×3 conv → 1×1 conv tăng kênh, để giảm chi phí; lối tắt identity cũng đặc biệt quan trọng ở đây (đổi sang projection sẽ làm gấp đôi độ phức tạp và kích thước mô hình). Các độ sâu trong bài: 18/34/50/101/152 layer. ResNet-34 (và plain-34) tốn 3,6 tỉ FLOPs (multiply-add), bằng 18% VGG-19 (19,6 tỉ); ResNet-50 3,8 tỉ; ResNet-152 11,3 tỉ — vẫn thấp hơn VGG-16/19 (15,3/19,6 tỉ).

**Ba kiểu shortcut (Table 3, top-1 val, 34 layer):** (A) đệm số 0 khi tăng kênh: 25,03%; (B) projection chỉ khi tăng kênh: 24,52%; (C) mọi shortcut đều là projection: 24,19%. Chênh lệch nhỏ nên tác giả kết luận projection không thiết yếu để giải degradation; ResNet-50/101/152 dùng (B).

**Giới hạn của độ sâu:** ResNet-1202 trên CIFAR-10 (19,4 triệu parameter) có test error 7,93%, *tệ hơn* ResNet-110 (6,43% là lần tốt nhất trong 5 lần chạy; trung bình 6,61±0,16%) dù training error tương tự (cả hai rất thấp; 1202 layer đạt <0,1%) — tác giả cho là overfitting trên tập dữ liệu nhỏ. Residual giải quyết bài toán **tối ưu**, không giải quyết overfitting.

**Pseudo-code residual block (PyTorch-style):**

```python
def residual_block(x):
    out = relu(bn1(conv3x3_a(x)))
    out = bn2(conv3x3_b(out))
    return relu(out + x)        # lối tắt identity
```

**Từ CNN sang Transformer:** Transformer bỏ convolution nhưng giữ residual connection quanh *mọi* sub-layer (attention và FFN), theo sau là LayerNorm, tức $\text{LayerNorm}(x+\text{Sublayer}(x))$ (ch.06); bài "Attention Is All You Need" trích dẫn ResNet cho ý tưởng này.

## Lưu ý / hiểu lầm thường gặp {#pitfalls}

- **"Kernel do kỹ sư thiết kế."** Nghe hợp lý vì ví dụ kernel cạnh dọc rất "có chủ ý". Trong CNN, kernel là weight được học; ví dụ chỉ minh hoạ loại mẫu mà kernel học được thường giống.
- **"Mạng sâu hơn kém hơn là do overfitting."** Degradation problem khác overfitting: chính **training error** cũng tăng. Đây là vấn đề tối ưu.
- **"Residual = thêm thông tin mới."** Lối tắt không thêm parameter; nó chỉ đổi cách *tham số hoá* để việc học "thay đổi nhỏ quanh identity" trở nên dễ.
- **"AlexNet là CNN đầu tiên."** Không: LeNet (LeCun et al., 1989–1998) đã dùng CNN để đọc chữ số. AlexNet là CNN *lớn* đầu tiên thắng thuyết phục trên ImageNet nhờ GPU, ReLU, dropout và dữ liệu lớn.
- **"Top-5 error 15,3% nghĩa là đúng 84,7% theo nghĩa thông thường."** Đúng 84,7% theo nghĩa *đáp án nằm trong 5 đoán đầu*; top-1 error của AlexNet cao hơn nhiều (ví dụ 37,5% trên ILSVRC-2010).

## Bài báo gốc {#papers}

**2012 · ImageNet Classification with Deep Convolutional Neural Networks**
- **Tác giả:** Alex Krizhevsky, Ilya Sutskever, Geoffrey E. Hinton (NIPS 2012)
- **Link:** https://papers.nips.cc/paper_files/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html
- **Vấn đề:** nhận dạng vật thể trong ảnh thực (1000 lớp) — các phương pháp đặc trưng thủ công (SIFT + Fisher Vector, sparse coding) dừng ở top-5 error ~26%.
- **Ý tưởng chính:** CNN lớn (60M parameter, 650.000 neuron) train end-to-end trên GPU, ReLU, dropout, data augmentation.
- **Kết quả:** ILSVRC-2010 test top-1/top-5 37,5%/17,0% (tốt nhất đã công bố trước đó 45,7%/25,7%; thắng cuộc thi 2010: 47,1%/28,2%); ILSVRC-2012 top-5 15,3% (ensemble) vs 26,2% hạng hai.
- **Vì sao quan trọng với LLM:** chứng minh công thức "mô hình lớn + dữ liệu lớn + GPU + gradient descent" — công thức mà LLM đẩy lên cực hạn; và đã dùng pre-train rồi fine-tune.

**2015 · Deep Residual Learning for Image Recognition**
- **Tác giả:** Kaiming He, Xiangyu Zhang, Shaoqing Ren, Jian Sun (Microsoft Research; CVPR 2016)
- **Link:** https://arxiv.org/abs/1512.03385
- **Vấn đề:** mạng plain sâu hơn lại có training error cao hơn (degradation).
- **Ý tưởng chính:** học phần dư $F(x)$ và cộng lối tắt identity: $y=F(x)+x$.
- **Kết quả:** mạng 152 layer (sâu gấp 8 lần VGG nhưng ít phức tạp hơn); ensemble top-5 test 3,57%, giải nhất ILSVRC 2015; ResNet-152 đơn lẻ top-5 val 4,49%.
- **Vì sao quan trọng với LLM:** mỗi layer Transformer (kiểu decoder-only như GPT) có 2 residual connection (quanh attention và quanh FFN); residual connection được coi là yếu tố then chốt để train mạng sâu như GPT-3 (96 layer) — đây là suy luận từ kinh nghiệm chung, bài ResNet chỉ chứng minh trên CNN ảnh.

## Bảng dữ liệu {#tables}

**ILSVRC — top-5 error theo thời gian (số từ các bài báo):**

| Năm | Phương pháp | Top-5 error | Nguồn |
|---|---|---|---|
| 2010 | Sparse coding (tốt nhất cuộc thi 2010) | 28,2% (test 2010) | AlexNet Table 1 |
| — | SIFT + Fisher Vectors | 25,7% (test 2010) | AlexNet Table 1 |
| 2012 | Đội hạng hai ILSVRC-2012 | 26,2% (test 2012) | AlexNet §6 |
| 2012 | AlexNet (7 CNN) | 15,3% (test 2012) | AlexNet Table 2 |
| 2015 | ResNet-152 (1 mô hình) | 4,49% (val) | ResNet Table 4 |
| 2015 | ResNet ensemble | 3,57% (test) | ResNet §4.1 |

*Lưu ý:* các dòng khác tập dữ liệu (test 2010 / test 2012 / val) nên chỉ so sánh trong cùng loại.

**Plain vs ResNet (ImageNet val top-1, 10-crop):**

| Model | Top-1 error |
|---|---|
| plain-18 | 27,94% |
| plain-34 | 28,54% |
| ResNet-18 | 27,88% |
| ResNet-34 (A) | 25,03% |

## Tự kiểm tra {#quiz}

1. Ảnh 32×32, kernel 5×5, stride 1, không padding. Feature map kích thước bao nhiêu?
   **Đáp án:** 28×28. **Giải thích:** $(32-5)/1+1=28$.
2. Layer conv có 64 kernel 3×3 trên input 3 kênh. Bao nhiêu parameter (kể cả bias)?
   **Đáp án:** $64\times(3\cdot3\cdot3+1)=1792$. **Giải thích:** không phụ thuộc kích thước ảnh nhờ weight sharing.
3. Trắc nghiệm: mạng 56 layer có training error **cao hơn** mạng 20 layer. Nguyên nhân chính theo ResNet là: (A) overfitting; (B) khó tối ưu; (C) thiếu dữ liệu; (D) GPU quá yếu.
   **Đáp án:** B. **Giải thích:** overfitting làm *test* error cao nhưng *train* error thấp; ở đây train error cũng cao. C và D không giải thích được việc mạng nông hơn trên cùng dữ liệu/GPU lại tốt hơn.
4. Vì sao $y=F(x)+x$ giúp mạng dễ học "không làm gì"?
   **Đáp án:** chỉ cần $F(x)=0$ (weight ≈ 0); tác giả giả thuyết điều này dễ hơn so với bắt nhiều layer phi tuyến xấp xỉ đúng hàm identity.
5. Kể 3 trong 4 yếu tố làm AlexNet thành công.
   **Đáp án:** dữ liệu lớn ImageNet, GPU, ReLU, dropout (cũng chấp nhận: data augmentation).

## Kết nối {#connections}

- **Trước (02):** công cụ học. **Bài này:** dùng nó cho mạng rất to/sâu và gặp vấn đề tối ưu; residual là lời giải.
- **Tiếp theo (04):** GAN dùng mạng (thường là CNN) để **tạo** ảnh chứ không chỉ phân loại.
- **Về sau (06):** Transformer giữ residual connection; (07, 09): tinh thần "pre-train trên dữ liệu lớn rồi fine-tune" đã xuất hiện trong AlexNet.
