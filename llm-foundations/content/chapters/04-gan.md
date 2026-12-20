---
id: "04"
slug: gan
nav_title: "GAN"
subtitle: "Hai mạng thi đấu: kẻ làm giả và người kiểm định"
stars: { "GAN": 2 }
concepts: [GAN, Generator, Discriminator, Generative Model, Probability Distribution, Minimax, Mode Collapse, Latent Vector]
papers: [GAN]
prev: cnn-resnet
next: tokens-embeddings
branch: "Nhánh phụ — người chỉ muốn hiểu LLM có thể đọc TL;DR rồi sang chương 05"
---

# GAN — Generative Adversarial Networks {#title}

> Câu hỏi của bài: **Làm sao dạy máy *tạo ra* dữ liệu mới trông như thật, khi không có "đáp án" cho từng ảnh cần tạo?**

## TL;DR {#tldr}

[[GAN]] gồm hai mạng thi đấu với nhau. [[Generator]] (G) biến một dãy số ngẫu nhiên thành một mẫu giả (ví dụ ảnh). [[Discriminator]] (D) xem một mẫu và đoán nó thật hay giả. D học để bắt giả giỏi hơn; G học để lừa D giỏi hơn. Nếu cả hai đủ mạnh và quá trình học diễn ra tốt, G tạo ra mẫu giống dữ liệu thật đến mức D chỉ còn đoán may rủi 50/50.

**Ví dụ đời thường:** kẻ làm tiền giả và cảnh sát. Cảnh sát học phát hiện tiền giả; kẻ làm giả rút kinh nghiệm từ những lần bị bắt để làm tinh vi hơn. *Giới hạn của ví dụ:* trong GAN, G học trực tiếp từ "lý do" D nghi ngờ (gradient của D), không chỉ từ kết quả bị bắt hay không.

**Vì sao chỉ ★2 cho mục tiêu hiểu LLM:** LLM không dùng cơ chế đối kháng này; LLM tạo văn bản bằng cách đoán từng token (ch.07). GAN có giá trị ở đây vì nó cho thấy một cách khác để "học tạo dữ liệu", và cách hai mục tiêu có thể kéo nhau (giống phần reward model ở ch.09).

## Trực giác {#intuition}

### "Phân phối" là gì? {#distribution}

Đo chiều cao 1000 học sinh, vẽ biểu đồ: phần lớn quanh 1m60, ít người rất cao/rất thấp — hình cái chuông. Hình dạng đó gọi là [[Probability Distribution|phân phối]] của dữ liệu. "Tạo dữ liệu giống thật" = tạo mẫu mới sao cho **đám mẫu giả có cùng hình dạng phân phối** với đám mẫu thật. Không phải chép lại một mẫu thật cụ thể.

### Ví dụ một chiều {#toy-1d}

- Dữ liệu thật: các số quanh 4, độ lệch chuẩn 0,5 (chuông hẹp ở 4).
- G nhận một số ngẫu nhiên $z$ (chuông chuẩn quanh 0) và trả về $G(z)=\mu+s\cdot z$ — chỉ có 2 parameter $\mu$ (dời) và $s$ (giãn). Ban đầu $\mu=0$, $s=1$: chuông giả nằm ở 0, quá rộng.
- D nhìn một số $x$ và cho xác suất "thật". Ban đầu dễ: số gần 0 → giả, số gần 4 → thật.
- G nhận được tín hiệu "dịch về phía 4 thì D tin hơn" → $\mu$ tăng dần; rồi $s$ co lại cho khớp độ rộng.

Khi phân phối giả trùng phân phối thật, ở mọi vị trí $x$ số mẫu thật và giả như nhau → D tốt nhất cũng chỉ trả lời $1/2$.

**Tính lại (mô phỏng lý tưởng — D luôn tối ưu, G đi theo gradient, xem viz):** sau ~60 bước $\mu\approx4{,}00$, $s\approx0{,}53$; sau 200 bước $s\approx0{,}51$; giá trị mục tiêu tiến về $-\log4\approx-1{,}386$ đúng như định lý của bài báo.

```viz
id: gan-1d
title: "Generator vs Discriminator trên một trục số"
goal: Thấy phân phối giả (G) dịch dần và co lại cho khớp phân phối thật; D* = p_data/(p_data+p_g) dần phẳng về 1/2.
draw: |
  Trục x ∈ [−3, 9]. Đường đen nét chấm: p_data = N(4, 0.5). Đường xanh lá: p_g = N(μ, s). Đường xanh dương nét đứt: D(x) (thang 0–1 ở trục phải), đường ngang mờ tại 0.5.
  Phía dưới: trục z với 15 điểm đều, mũi tên từ z lên x = G(z) (minh hoạ G "kéo giãn/dời" đám điểm như Figure 1 bài báo).
  Ô thông số: bước t, μ, s, giá trị C(G).
controls:
  - Mode select: "Lý tưởng (D tối ưu)" (mặc định) | "Thực tế (xen kẽ D/G)"
  - Nút Step (1 bước), Play (20 bước/giây), Reset
  - Mode Thực tế: slider lrG ∈ {0.01, 0.05}; ghi chú khi s < 0.05: "Mode collapse!"
compute: |
  Lưới x: 1201 điểm đều trên [−3, 9], dx = 0.01. pdf(x,m,s) = exp(−0.5((x−m)/s)²)/(s√(2π)).
  MODE LÝ TƯỞNG: D*(x) = p_data/(p_data + p_g).
    C(μ,s) = Σ p_data log D* dx + Σ p_g log(1 − D*) dx   (thêm 1e−300 trong log)
    Gradient số: g_μ = (C(μ+1e−4,s) − C(μ−1e−4,s))/2e−4, tương tự g_s. μ ← μ − 0.5 g_μ; s ← max(0.05, s − 0.5 g_s). Khởi đầu μ=0, s=1.
    Kết quả kiểm bằng Python: t=0: C=−0.023; t=20: μ=1.466, s=2.516; t=40: μ=2.796, s=1.949; t=60: μ=4.000, s=0.527, C=−1.385; t=200: s=0.509, C=−1.3861 (−log4 = −1.3863).
  MODE THỰC TẾ: mẫu thật x_r = 4 + 0.5 z_i, mẫu giả x_f = μ + s z_i, với z_i = Φ⁻¹((i+0.5)/64), i=0..63 (cố định, tất định).
    D(x) = σ(w0 + w1 x + w2 x²), w=(0,0,0). Mỗi vòng: 1 bước D: grad = mean((1−D(x_r))·φ(x_r)) − mean(D(x_f)·φ(x_f)), φ(x)=(1,x,x²); w ← w + 0.1·grad⊙(1, 0.1, 0.01).
    Rồi 1 bước G (non-saturating, maximize log D(G(z))): d_i = (1 − D(x_f,i))(w1 + 2 w2 x_f,i); μ ← μ + lrG·mean(d); s ← s + lrG·mean(d·z_i).
    Kết quả kiểm bằng Python (4000 vòng): lrG=0.01 → μ≈4.03, s≈0.04; lrG=0.05 → μ≈4.04, s≈0.0001 — G gom mọi z về gần một điểm (mode collapse), dù μ đúng.
notice: |
  Lý tưởng: p_g bám về p_data, D* phẳng dần về 0.5, C → −log 4.
  Thực tế: μ đúng nhưng s co về 0 — G chỉ sinh ra "một kiểu" mẫu. Hiện tượng này gợi lại "Helvetica scenario" mà bài báo cảnh báo (G gom nhiều z về cùng một x). Lưu ý: bài báo gắn nó với việc train G quá nhiều mà không cập nhật D kịp; ở đồ chơi này nguyên nhân là D quá đơn giản (bậc hai) nên chỉ là minh hoạ hình dạng của hiện tượng, không phải tái hiện đúng cơ chế.
constraints: |
  Mode lý tưởng minh hoạ định lý (D tối ưu ở mỗi bước) — trong thực tế không có D tối ưu. Mode thực tế dùng D bậc hai và mẫu tất định, chỉ là đồ chơi; không suy ra tốc độ hay độ ổn định của GAN thật.
alt: Đoạn "Ví dụ một chiều" và dòng "Tính lại" mô tả diễn biến; mục Lưu ý mô tả mode collapse.
```

## Cách hoạt động {#mechanism}

```steps
- step: "Lấy một mini-batch m mẫu thật x từ dữ liệu."
- step: "Lấy m vector nhiễu z (ví dụ Gaussian), cho qua G được m mẫu giả G(z)."
- step: "Cập nhật D (k bước): tăng log D(x) trên mẫu thật và log(1 − D(G(z))) trên mẫu giả — tức là phân loại thật/giả tốt hơn."
- step: "Cập nhật G (1 bước, với một mini-batch nhiễu mới): làm D(G(z)) tăng — gradient đi xuyên qua D về G (backprop). Algorithm 1 viết là giảm log(1 − D(G(z))); bản \"tăng log D(G(z))\" là mẹo thực hành ở dưới."
- step: "Lặp lại. Bài báo dùng k = 1."
```

**Hàm mục tiêu (trò chơi minimax):**

$$\min_G\max_D\ V(D,G) = \mathbb E_{x\sim p_{data}}[\log D(x)] + \mathbb E_{z\sim p_z}[\log(1-D(G(z)))]$$

Đọc là: $D(x)\in(0,1)$ là xác suất D cho rằng $x$ là thật; $G(z)$ là mẫu giả tạo từ nhiễu $z$; $p_{data}$ là phân phối dữ liệu thật; $p_z$ là phân phối nhiễu; $\mathbb E$ là "trung bình theo". D muốn $V$ **lớn** (cho mẫu thật điểm gần 1, mẫu giả gần 0); G muốn $V$ **nhỏ** (làm $D(G(z))$ gần 1).

**D tối ưu khi G cố định:**

$$D^*_G(x) = \frac{p_{data}(x)}{p_{data}(x)+p_g(x)}$$

Đọc là: $p_g$ là phân phối của mẫu do G sinh ra. Tại mỗi $x$, D tốt nhất trả lời đúng "tỉ lệ thật" ở vị trí đó. Nếu $p_g=p_{data}$ thì $D^*=1/2$ ở mọi nơi.

**Mẹo thực hành (non-saturating loss):** lúc đầu G rất dở, D dễ dàng cho $D(G(z))\approx0$ → $\log(1-D(G(z)))$ gần như phẳng, gradient cho G rất yếu. Bài báo (§3) nói có thể cho G **maximize** $\log D(G(z))$ thay vì minimize $\log(1-D(G(z)))$: cùng điểm cố định của động lực G–D, gradient mạnh hơn lúc đầu. (Algorithm 1 trong bài vẫn viết dạng minimize; dạng maximize là biến thể được đề xuất.)

## Chi tiết cho người muốn đào sâu {#deep-dive .collapsible}

**Chứng minh $D^*$ (Proposition 1).** $V=\int_x p_{data}(x)\log D(x) + p_g(x)\log(1-D(x))\,dx$. Với mỗi $x$, hàm $y\mapsto a\log y + b\log(1-y)$ đạt cực đại trên $[0,1]$ tại $y=a/(a+b)$ (đạo hàm $a/y - b/(1-y)=0$).

**Theorem 1.** Thay $D^*$ vào: $C(G)=\max_D V = -\log4 + \mathrm{KL}\!\left(p_{data}\,\middle\|\,\tfrac{p_{data}+p_g}{2}\right)+\mathrm{KL}\!\left(p_g\,\middle\|\,\tfrac{p_{data}+p_g}{2}\right) = -\log 4 + 2\,\mathrm{JSD}(p_{data}\|p_g)$. Vì JSD ≥ 0 và bằng 0 khi và chỉ khi hai phân phối bằng nhau, cực tiểu toàn cục là $-\log4$, đạt tại $p_g=p_{data}$. Khi hai phân phối tách rời hoàn toàn, JSD = $\log2$ → $C=0$ (khớp với $C\approx-0{,}023$ lúc đầu của mô phỏng).

**Giả định của lý thuyết:** kết quả trong không gian hàm *non-parametric* (G, D có capacity vô hạn, D được tối ưu đến cùng mỗi bước). Mạng thật có capacity hữu hạn và chỉ cập nhật vài bước → không có bảo đảm hội tụ; thực tế GAN nổi tiếng khó train.

**Algorithm 1 (bài báo):**

```
for số vòng lặp:
    for k bước:
        lấy {z_1..z_m} ~ p_z ; {x_1..x_m} ~ p_data
        D: đi LÊN theo ∇_θd (1/m) Σ [log D(x_i) + log(1 − D(G(z_i)))]
    lấy {z_1..z_m} ~ p_z
    G: đi XUỐNG theo ∇_θg (1/m) Σ log(1 − D(G(z_i)))     # thực hành: đi LÊN theo log D(G(z_i))
```
Bài báo dùng $k=1$ và momentum.

**Vấn đề thực tế:**
- **[[Mode Collapse|Mode collapse]]** (bài báo gọi là "Helvetica scenario", §6; tên "mode collapse" xuất hiện về sau): G gom nhiều $z$ về cùng một $x$ → thiếu đa dạng; bài báo cảnh báo xảy ra khi train G quá nhiều mà không cập nhật D (D phải được "đồng bộ" với G).
- **Đánh giá khó:** không có $p_g(x)$ tường minh để tính likelihood. Bài báo dùng ước lượng Parzen window và tự thừa nhận phương pháp này có phương sai khá cao, không hoạt động tốt ở không gian nhiều chiều (§5); về sau cộng đồng dùng FID, IS.
- **Huấn luyện mất ổn định** (nhận định chung của cộng đồng, không phải kết quả của bài báo): D quá mạnh → gradient cho G biến mất; các cải tiến về sau: DCGAN (2015), WGAN (2017), spectral normalization (2018), StyleGAN (2019).

**Đối chiếu với LLM:** LLM là mô hình sinh có **likelihood tường minh**: $p(x)=\prod_t p(x_t\mid x_{<t})$ và được train bằng maximum likelihood (ch.07). GAN không cho likelihood nhưng sinh mẫu một lượt. Phần lớn sinh văn bản hiện nay theo hướng tự hồi quy; sinh ảnh hiện nay chủ yếu dùng diffusion model (ngoài phạm vi khoá).

## Lưu ý / hiểu lầm thường gặp {#pitfalls}

- **"G học bằng cách sao chép ảnh thật."** Nghe hợp lý vì kết quả trông giống ảnh thật. Thực tế G **không bao giờ nhìn thấy ảnh thật trực tiếp** — nó chỉ nhận gradient đi qua D. Mục tiêu là khớp *phân phối*, không phải chép một mẫu (dù trên dữ liệu nhỏ GAN vẫn có thể ghi nhớ).
- **"D đoán 50% nghĩa là D đã hỏng."** Ở điểm cân bằng lý tưởng, $D=1/2$ là kết quả *đúng* — không còn gì để phân biệt. Nhưng trong thực tế D≈0,5 cũng có thể vì D quá yếu; cần nhìn mẫu sinh ra và các chỉ số khác.
- **"Loss của G giảm nghĩa là ảnh đẹp hơn."** Hai mạng kéo nhau nên loss từng mạng dao động, không phản ánh chất lượng một cách đơn điệu.
- **"Định lý đảm bảo GAN hội tụ."** Chỉ trong không gian hàm lý tưởng với D tối ưu. Mô phỏng "Thực tế" ở trên cho thấy mode collapse.

## Bài báo gốc {#papers}

**2014 · Generative Adversarial Nets**
- **Tác giả:** Ian J. Goodfellow, Jean Pouget-Abadie, Mehdi Mirza, Bing Xu, David Warde-Farley, Sherjil Ozair, Aaron Courville, Yoshua Bengio (NIPS 2014)
- **Link:** https://arxiv.org/abs/1406.2661
- **Vấn đề:** các mô hình sinh sâu thời đó cần tính toán xác suất khó (Markov chain, suy luận xấp xỉ).
- **Ý tưởng chính:** biến việc học mô hình sinh thành trò chơi giữa G và D; chỉ cần backprop, không cần Markov chain.
- **Kết quả:** chứng minh cân bằng toàn cục tại $p_g=p_{data}$ (giá trị $-\log4$, $D=1/2$); thử trên MNIST, TFD, CIFAR-10; ước lượng Parzen log-likelihood MNIST 225 ± 2, TFD 2057 ± 26 — cạnh tranh với các phương pháp đương thời.
- **Vì sao quan trọng với LLM:** gián tiếp — làm quen với tư duy "mô hình sinh" và "hai mục tiêu tối ưu kéo nhau"; ý tưởng dùng một mạng đánh giá để dẫn dắt mạng sinh có họ hàng xa với reward model trong RLHF (ch.09), dù cơ chế khác.

## Bảng dữ liệu {#tables}

| | Discriminator D | Generator G |
|---|---|---|
| Input | mẫu $x$ (thật hoặc giả) | nhiễu $z\sim p_z$ |
| Output | xác suất "thật" $\in(0,1)$ | mẫu giả $G(z)$ |
| Muốn | $D(x)\to1$, $D(G(z))\to0$ | $D(G(z))\to1$ |
| Loss (thực hành) | $-\log D(x)-\log(1-D(G(z)))$ | $-\log D(G(z))$ |
| Tại cân bằng lý tưởng | $D=1/2$ mọi nơi | $p_g=p_{data}$ |

| Mô hình (Parzen log-likelihood, GAN Table 1) | MNIST | TFD |
|---|---|---|
| DBN | 138 ± 2 | 1909 ± 66 |
| Stacked CAE | 121 ± 1,6 | 2110 ± 50 |
| Deep GSN | 214 ± 1,1 | 1890 ± 29 |
| Adversarial nets | 225 ± 2 | 2057 ± 26 |

## Tự kiểm tra {#quiz}

1. Ở một điểm $x$, $p_{data}(x)=0{,}3$ và $p_g(x)=0{,}1$. $D^*(x)$ là bao nhiêu?
   **Đáp án:** $0{,}3/0{,}4=0{,}75$.
2. Vì sao lúc đầu nên cho G maximize $\log D(G(z))$ thay vì minimize $\log(1-D(G(z)))$?
   **Đáp án:** lúc đầu $D(G(z))\approx0$, hàm $\log(1-D)$ gần phẳng → gradient yếu; $\log D$ có độ dốc lớn khi $D$ nhỏ. Cùng điểm cân bằng.
3. Trắc nghiệm: Generator học từ (A) ảnh thật trực tiếp; (B) gradient đi qua Discriminator; (C) nhãn lớp; (D) reward từ con người.
   **Đáp án:** B. **Giải thích:** A sai — G không nhận ảnh thật; C không có trong GAN gốc; D là RLHF (ch.09).
4. Một GAN tạo ra 1000 ảnh mặt người nhưng gần như giống hệt nhau. Gọi hiện tượng này là gì?
   **Đáp án:** mode collapse (bài báo gốc gọi là "Helvetica scenario").
5. Ở điểm cân bằng lý tưởng, giá trị $V(D^*,G^*)$ bằng bao nhiêu?
   **Đáp án:** $-\log4\approx-1{,}386$ (với log tự nhiên). **Giải thích:** $\log\frac12+\log\frac12$.

## Kết nối {#connections}

- **Trước (01–02):** G và D là hai neural network train bằng backprop. (03): trong thực tế G/D thường là CNN.
- **Tiếp theo (05):** chuyển sang ngôn ngữ — trước hết phải biến chữ thành số.
- **Về sau (07):** LLM cũng là mô hình sinh, nhưng học bằng cách đoán token tiếp theo (có likelihood tường minh), không đối kháng. (09): reward model "chấm điểm" câu trả lời — một mạng đánh giá dẫn dắt mạng sinh, nhưng điểm đó học từ sở thích con người, không phải phân biệt thật/giả.
