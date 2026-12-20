---
id: "09"
slug: finetuning-rlhf
nav_title: "Fine-tuning & RLHF"
subtitle: "Dạy mô hình làm theo ý con người"
stars: { "Fine-tuning": 4, "Reinforcement Learning": 4 }
concepts: [Fine-tuning, Supervised Fine-tuning, Instruction Tuning, LoRA, Reinforcement Learning, Agent, Policy, Reward, Reward Model, RLHF, PPO, KL Divergence, Alignment, Alignment Tax, Hallucination, Reward Hacking]
papers: [InstructGPT, GPT-1, LoRA]
prev: scaling-laws
next: inference-efficiency
---

# Fine-tuning & Reinforcement Learning from Human Feedback {#title}

> Câu hỏi của bài: **Mô hình pre-train giỏi nối chữ. Làm sao biến nó thành trợ lý làm đúng điều ta yêu cầu?**

## TL;DR {#tldr}

[[Fine-tuning]] là train tiếp một mô hình đã pre-train trên một lượng dữ liệu nhỏ, chọn lọc, để nó giỏi một việc cụ thể — ví dụ trả lời theo hướng dẫn. [[Reinforcement Learning]] (học tăng cường) là học bằng cách **thử rồi nhận điểm thưởng** thay vì được cho đáp án mẫu. [[RLHF]] kết hợp cả hai theo 3 bước: (1) fine-tune trên câu trả lời mẫu do người viết; (2) dạy một mô hình chấm điểm theo sở thích con người; (3) dùng điểm đó để tối ưu mô hình bằng RL. Kết quả nổi bật: InstructGPT 1,3B được người đánh giá **ưa hơn** GPT-3 175B (lớn hơn 100 lần).

**Ví dụ đời thường:** học nấu ăn. Pre-training = đọc hàng nghìn cuốn sách dạy nấu (biết nhiều, nhưng chưa nấu theo ý ai). Fine-tuning = đầu bếp hướng dẫn làm mẫu vài món. RLHF = nấu cho khách nếm, khách so sánh hai đĩa "đĩa nào ngon hơn", bạn điều chỉnh để được khen nhiều hơn — nhưng không được đổi phong cách quá xa những gì đã học (nếu không, có thể chiều khách theo cách kỳ quặc).

## Trực giác {#intuition}

### Vì sao mô hình pre-train chưa "nghe lời"? {#misaligned}

Pre-training dạy "đoán token tiếp theo trên văn bản Internet". Mục tiêu đó **khác** mục tiêu "làm theo hướng dẫn của người dùng một cách hữu ích và an toàn". Gõ "Giải thích trọng lực cho trẻ 6 tuổi", GPT-3 có thể nối thêm… một danh sách câu hỏi tương tự (vì trên mạng hay có danh sách như vậy), hoặc bịa thông tin. Bài InstructGPT gọi đây là mục tiêu language modeling bị **lệch** (misaligned) so với ý người dùng.

### Fine-tuning có giám sát (SFT) {#sft}

Thuê người viết câu trả lời mẫu cho các prompt thật ("Viết email xin nghỉ ốm", "Tóm tắt đoạn này"…). Train tiếp mô hình bằng chính loss đoán token (ch.07), nhưng chỉ trên dữ liệu này ([[Supervised Fine-tuning|SFT]]). InstructGPT: ~13 nghìn prompt cho bước này. Mô hình học **định dạng và thái độ** của một trợ lý.

Giới hạn: viết câu trả lời hoàn hảo tốn công; và người dễ **so sánh** hai câu trả lời hơn là tự viết câu tốt nhất.

### Học tăng cường trong 1 phút {#rl-basics}

| Khái niệm | Trong trò chơi | Trong LLM |
|---|---|---|
| [[Agent]] | người chơi | mô hình ngôn ngữ |
| [[Policy]] $\pi$ | chiến thuật: ở tình huống này làm gì | phân phối xác suất trên câu trả lời cho mỗi prompt |
| Hành động | một nước đi | sinh một câu trả lời (chuỗi token) |
| [[Reward]] | điểm số | điểm của reward model |
| Mục tiêu | tối đa tổng điểm | tối đa điểm kỳ vọng của câu trả lời |

Khác học có giám sát: không ai nói "câu trả lời đúng là X"; chỉ nói "câu này được 0,8 điểm". Mô hình phải tự tăng xác suất của câu trả lời điểm cao và giảm câu điểm thấp.

### Reward model: học "khẩu vị" từ so sánh {#reward-model}

Người gán nhãn xem $K$ câu trả lời (InstructGPT: $K$ từ 4 đến 9) cho cùng một prompt và **xếp hạng**. Mỗi xếp hạng cho $\binom K2$ cặp so sánh (K=4 → 6 cặp; K=9 → 36 cặp). [[Reward Model]] $r_\theta(x,y)$ — một mạng cho ra **một con số** — được train sao cho câu được ưa ($y_w$) có điểm cao hơn câu bị chê ($y_l$):

Xác suất "người thích $y_w$ hơn" mô hình hoá là $\sigma(r(y_w)-r(y_l))$. Ví dụ:

| $r(y_w)$ | $r(y_l)$ | $\sigma(\text{chênh})$ | Loss $-\log\sigma$ |
|---|---|---|---|
| 1,2 | 0,4 | 0,690 | 0,371 |
| 2,0 | −1,0 | 0,953 | 0,049 (đã xếp đúng rõ ràng) |
| 0,4 | 1,2 | 0,310 | 1,171 (xếp ngược → phạt nặng) |

Chỉ **chênh lệch** điểm có ý nghĩa — cộng cùng một số vào mọi điểm không đổi loss.

### Tối ưu bằng RL — nhưng có dây buộc {#kl-leash}

Bước 3 dùng thuật toán [[PPO]] để chỉnh mô hình (policy) sao cho câu trả lời có reward cao. Nguy hiểm: reward model chỉ là xấp xỉ khẩu vị con người; tối ưu mạnh quá, policy tìm ra "lỗ hổng" — câu trả lời được chấm cao nhưng thực ra tệ ([[Reward Hacking|reward hacking]]). Giải pháp: phạt khi policy đi quá xa mô hình SFT ban đầu, bằng [[KL Divergence|KL divergence]] với hệ số $\beta$.

Ví dụ đồ chơi: 4 câu trả lời có thể, mô hình SFT cho xác suất (0,4; 0,3; 0,2; 0,1), reward (0; 1; 2; −1). Bài toán "tối đa reward − β·KL" có nghiệm $\pi^*\propto\pi_{SFT}\cdot e^{r/\beta}$ (đây là kết quả toán học chuẩn của bài toán KL-regularized, **không phải** từ bài InstructGPT — xem phần Deep dive; bài báo dùng PPO để tối ưu xấp xỉ):

| $\beta$ | A lan man (r=0) | B đúng nhưng cộc lốc (r=1) | C đúng, rõ ràng (r=2) | D bịa (r=−1) | Reward TB | KL |
|---|---|---|---|---|---|---|
| 0,1 (dây lỏng) | 0,000 | 0,000 | **1,000** | 0,000 | 2,00 | 1,61 |
| 0,5 | 0,030 | 0,164 | 0,806 | 0,001 | 1,77 | 0,94 |
| 1 | 0,147 | 0,299 | 0,541 | 0,013 | 1,37 | 0,36 |
| 5 (dây chặt) | 0,349 | 0,320 | 0,260 | 0,071 | 0,77 | 0,02 |
| SFT ban đầu | 0,4 | 0,3 | 0,2 | 0,1 | 0,60 | 0 |

$\beta$ nhỏ: dồn hết vào câu điểm cao nhất — tốt nếu reward đúng, **rất nguy hiểm nếu reward sai**. $\beta$ lớn: gần như không đổi gì.

```viz
id: rlhf-pipeline
title: "RLHF 3 bước"
goal: Thấy luồng dữ liệu và mô hình qua 3 bước, cái gì được train ở mỗi bước, dữ liệu do ai tạo.
draw: |
  Ba cột như Figure 2 của InstructGPT.
  Bước 1 SFT: prompt → người gán nhãn viết câu trả lời mẫu → fine-tune GPT-3 (mũi tên ∇). Ghi "~13k prompt".
  Bước 2 RM: prompt → mô hình sinh K câu (A, B, C, D) → người xếp hạng D > C > A > B → 6 cặp → train reward model (6B). Ghi "~33k prompt".
  Bước 3 PPO: prompt mới → policy sinh câu → RM chấm r → PPO cập nhật policy; đường phụ "KL so với SFT" và "trộn gradient pre-training (PPO-ptx)". Ghi "~31k prompt".
controls:
  - Stepper 1 → 2 → 3, trong mỗi bước có các bước con (hiện từng mũi tên)
  - Ở bước 2: cho kéo-thả thứ hạng A..D và hiển thị danh sách 6 cặp (y_w, y_l) sinh ra
compute: Số cặp = K(K−1)/2. Với thứ hạng D>C>A>B: (D,C),(D,A),(D,B),(C,A),(C,B),(A,B).
notice: Chỉ bước 1 cần người VIẾT; bước 2 người chỉ SO SÁNH; bước 3 không cần người (RM thay người chấm).
constraints: Số prompt theo §3.2 bài báo.
alt: Khối steps ở mục "Cách hoạt động" và bảng dữ liệu.
```

```viz
id: kl-policy
title: "Reward vs KL: dây buộc β"
goal: Thấy policy tối ưu π* ∝ π_SFT·exp(r/β) dịch dần từ SFT sang câu điểm cao khi β giảm; reward trung bình tăng nhưng KL (độ lệch) cũng tăng.
draw: |
  Biểu đồ cột nhóm: 4 câu trả lời (A lan man, B cộc lốc, C rõ ràng, D bịa); cột xám = π_SFT, cột màu = π*.
  Đồng hồ nhỏ: E[r] và KL(π*‖π_SFT).
  Toggle "reward model sai": đổi r(D bịa) từ −1 thành 3 (RM bị lừa) → thấy β nhỏ dồn vào câu bịa.
controls:
  - slider log10 β ∈ [−1.3, 2] (β từ 0.05 đến 100; mặc định β=1)
  - chỉnh 4 reward và 4 xác suất SFT (tự chuẩn hoá tổng = 1)
  - toggle "reward model sai"
compute: |
  w_i = π_SFT,i · exp(r_i/β); π*_i = w_i / Σ w ; E[r] = Σ π*_i r_i ; KL = Σ π*_i ln(π*_i/π_SFT,i)
  Kiểm (π_SFT=(.4,.3,.2,.1), r=(0,1,2,−1)): β=0.1 → (0,0.0001,0.9999,0), E[r]=2.00, KL=1.609; β=0.5 → (.030,.164,.806,.001), E[r]=1.774, KL=0.942; β=1 → (.147,.299,.541,.013), E[r]=1.368, KL=0.364; β=5 → (.349,.320,.260,.071), E[r]=0.769, KL=0.017.
notice: Khi bật "reward model sai", β nhỏ làm π* dồn vào câu BỊA — minh hoạ reward hacking/over-optimization; β lớn bảo vệ nhờ giữ gần SFT.
constraints: Bài toán đồ chơi một bước (bandit) với nghiệm dạng đóng; PPO thật tối ưu xấp xỉ bằng gradient trên không gian câu trả lời khổng lồ, không đạt đúng nghiệm này.
alt: Bảng β trong mục "Tối ưu bằng RL — nhưng có dây buộc".
```

## Cách hoạt động {#mechanism}

```steps
- step: "Bước 0: có mô hình pre-trained (GPT-3)."
- step: "Bước 1 — SFT: người gán nhãn viết câu trả lời mẫu cho prompt; fine-tune bằng cross-entropy (16 epoch trong InstructGPT)."
- step: "Bước 2 — Reward model: lấy SFT, bỏ layer unembedding, thêm đầu ra 1 số; người xếp hạng K câu trả lời; train bằng loss so sánh cặp."
- step: "Bước 3 — PPO: với prompt mới, policy (khởi tạo từ SFT) sinh câu trả lời; reward = r_θ − β·(log π_RL − log π_SFT) theo từng token; cập nhật bằng PPO. Biến thể PPO-ptx trộn thêm gradient pre-training."
- step: "Đánh giá: người gán nhãn so sánh output của các mô hình trên prompt của khách hàng không có trong dữ liệu train."
```

**Loss của reward model (InstructGPT, Eq. 1):**

$$\mathrm{loss}(\theta)=-\frac{1}{\binom K2}\,\mathbb E_{(x,y_w,y_l)\sim D}\big[\log\sigma\big(r_\theta(x,y_w)-r_\theta(x,y_l)\big)\big]$$

Đọc là: $x$ là prompt; $y_w$ là câu được ưa hơn, $y_l$ câu kém hơn trong một cặp; $r_\theta(x,y)$ là điểm (một số thực) reward model cho; $\sigma$ là sigmoid; $D$ là tập so sánh của người; chia $\binom K2$ để lấy trung bình trên các cặp từ cùng một prompt. Loss nhỏ khi $r(y_w)$ lớn hơn hẳn $r(y_l)$.

**Mục tiêu RL (InstructGPT, Eq. 2):**

$$\mathrm{objective}(\phi)=\mathbb E_{(x,y)\sim D_{\pi_\phi^{RL}}}\!\left[r_\theta(x,y)-\beta\log\frac{\pi_\phi^{RL}(y\mid x)}{\pi^{SFT}(y\mid x)}\right]+\gamma\,\mathbb E_{x\sim D_{pretrain}}\big[\log\pi_\phi^{RL}(x)\big]$$

Đọc là: $\pi_\phi^{RL}$ là policy đang học (parameter $\phi$); $\pi^{SFT}$ là mô hình SFT (đóng băng); số hạng $\beta\log(\pi^{RL}/\pi^{SFT})$ trung bình ra là KL divergence — phạt khi đi xa SFT; số hạng cuối (hệ số $\gamma$) giữ khả năng language modeling trên dữ liệu pre-training — đây là "PPO-ptx"; với "PPO" thường thì $\gamma=0$. InstructGPT trong bài = PPO-ptx.

**Fine-tuning nói chung (GPT-1):** thêm đầu ra mới $W_y$, tối ưu $L_2+\lambda L_1$ (ch.07). Fine-tuning = tiếp tục gradient descent từ weight đã pre-train, với learning rate nhỏ hơn (GPT-1: 6,25e-5 so với 2,5e-4 khi pre-train), ít epoch.

## Chi tiết cho người muốn đào sâu {#deep-dive .collapsible}

**Chi tiết InstructGPT (§3):**
- 40 người gán nhãn được tuyển qua bài kiểm tra sàng lọc; đồng thuận giữa người gán nhãn train 72,6 ± 1,5%.
- Dữ liệu: SFT ~13k prompt (API + người gán nhãn viết), RM 33k, PPO 31k (chỉ từ API); lọc thông tin cá nhân.
- SFT: 16 epoch, cosine LR decay, residual dropout 0,2; overfit validation loss sau 1 epoch nhưng train thêm vẫn tăng điểm RM và điểm ưa thích của người.
- RM: dùng mô hình 6B (175B không ổn định); train toàn bộ $\binom K2$ cặp của một prompt như **một phần tử batch** — tránh overfit (nếu xáo trộn các cặp, mỗi câu được dùng $K-1$ lần trong một epoch → overfit) và chỉ cần $K$ lượt forward thay vì $\binom K2$. Chuẩn hoá bias để câu mẫu của người có điểm trung bình 0.
- RL: môi trường dạng bandit — mỗi episode 1 prompt, 1 câu trả lời, 1 reward; KL phạt theo từng token; value function khởi tạo từ RM.

**PPO trong một đoạn:** policy gradient tăng log-xác suất của hành động có advantage dương; PPO "kẹp" tỉ lệ $\pi_{new}/\pi_{old}$ trong $[1-\epsilon,1+\epsilon]$ để mỗi lần cập nhật không đi quá xa: $L^{CLIP}=\mathbb E[\min(\rho A,\ \mathrm{clip}(\rho,1-\epsilon,1+\epsilon)A)]$ (Schulman et al. 2017, $\rho=\pi_{new}/\pi_{old}$, $\epsilon\approx0{,}2$; *theo kiến thức, không nằm trong bộ bài đã đọc*). Cần thêm một value model để ước lượng advantage — tức RLHF chạy cùng lúc 4 mô hình: policy, SFT (tham chiếu), RM, value.

**Nghiệm dạng đóng của bài toán KL-regularized:** $\max_\pi\ \mathbb E_{y\sim\pi}[r(y)]-\beta\,\mathrm{KL}(\pi\|\pi_{ref})$ có nghiệm $\pi^*(y)=\frac1Z\pi_{ref}(y)e^{r(y)/\beta}$ (dùng nhân tử Lagrange; Gibbs). Đây là cơ sở của DPO (Rafailov et al. 2023 — đọc thêm), phương pháp tối ưu trực tiếp trên dữ liệu so sánh mà không cần RM và PPO riêng.

**LoRA — fine-tune rẻ (đọc thêm, Hu et al. 2021):** đóng băng $W_0$, chỉ học cập nhật hạng thấp $\Delta W=BA$, $B\in\mathbb R^{d\times r}$, $A\in\mathbb R^{r\times k}$, $r\ll\min(d,k)$; $B$ khởi tạo 0 nên lúc đầu mô hình y nguyên. Ví dụ một ma trận $12288\times12288$ với $r=8$: $2\cdot12288\cdot8=196.608$ tham số học thay vì 151 triệu (ít hơn 768 lần cho ma trận đó). Bài LoRA báo cáo với GPT-3 175B: giảm số tham số cần train tới 10.000 lần (checkpoint 350 GB → 35 MB) và bộ nhớ GPU 3 lần; $\Delta W$ được nhân hệ số $\alpha/r$, $A$ khởi tạo ngẫu nhiên Gauss, $B=0$.

**Pseudo-code RM loss cho một prompt:**

```python
def rm_loss(rewards, ranking):            # rewards: (K,), ranking: chỉ số từ tốt nhất → tệ nhất
    loss, pairs = 0.0, 0
    for i in range(len(ranking)):
        for j in range(i + 1, len(ranking)):
            w, l = ranking[i], ranking[j]
            loss += -np.log(1 / (1 + np.exp(-(rewards[w] - rewards[l]))))
            pairs += 1
    return loss / pairs                   # chia C(K,2)
```

**Kết quả & giới hạn (InstructGPT §1, §4, §5):**
- 175B InstructGPT được ưa hơn GPT-3 175B 85 ± 3% số lần; hơn GPT-3 có few-shot prompt 71 ± 4%.
- TruthfulQA: trả lời trung thực & có thông tin khoảng gấp đôi GPT-3; tỉ lệ "bịa" trên tác vụ closed-domain 21% vs 41%.
- Ít nội dung độc hại hơn ~25% khi được yêu cầu lịch sự; không cải thiện đáng kể về thiên kiến (Winogender, CrowS-Pairs).
- [[Alignment Tax|Alignment tax]]: giảm điểm trên SQuAD, DROP, HellaSwag, dịch Pháp→Anh WMT15; PPO-ptx giảm mạnh mức giảm này (thậm chí vượt GPT-3 trên HellaSwag) nhưng vẫn còn tụt so với GPT-3 trên DROP, SQuAD v2 và dịch thuật (§5.2, Hình 29).
- Mô hình được căn chỉnh theo sở thích **của một nhóm cụ thể** (người gán nhãn, nhà nghiên cứu), không phải "giá trị nhân loại" nói chung — bài báo nói rõ.
- So với GPT-3 fine-tune trên FLAN/T0 (tập tác vụ NLP công khai), trên phân phối prompt của API, tỉ lệ thắng so với baseline SFT là 73,4 ± 2% (InstructGPT) vs 26,8 ± 2% (T0) và 29,8 ± 2% (FLAN); đối đầu trực tiếp, InstructGPT 175B được ưa hơn FLAN 78 ± 4% và T0 79 ± 4% (§4.2).

## Lưu ý / hiểu lầm thường gặp {#pitfalls}

- **"RLHF dạy mô hình kiến thức mới."** Nghe hợp lý vì mô hình sau RLHF có vẻ "thông minh hơn". Phần lớn kiến thức đến từ pre-training; RLHF chủ yếu đổi **hành vi**: định dạng, làm theo hướng dẫn, từ chối, mức thận trọng. Số liệu: chỉ vài chục nghìn prompt so với hàng trăm tỉ token pre-train.
- **"Reward model biết sự thật."** RM học điều người gán nhãn *thích*; nếu người thích câu trả lời tự tin, RM có thể thưởng câu tự tin nhưng sai.
- **"Càng tối ưu reward càng tốt."** Quá mức thì reward hacking; vì vậy có KL penalty (viz "dây buộc β").
- **"Reinforcement learning = robot, game, không liên quan LLM."** RLHF là RL: policy là LLM, hành động là câu trả lời, reward từ RM.
- **"InstructGPT 1,3B giỏi hơn GPT-3 175B về mọi mặt."** Kết quả là **người gán nhãn ưa hơn** trên phân phối prompt của API; trên vài benchmark NLP công khai còn bị giảm (alignment tax). Đó là đo "hữu ích theo người dùng", không phải năng lực tổng quát.
- **"Fine-tuning luôn cần cập nhật mọi weight."** LoRA và các phương pháp tương tự chỉ học một phần rất nhỏ.

## Bài báo gốc {#papers}

**2022 · Training language models to follow instructions with human feedback (InstructGPT)**
- **Tác giả:** Long Ouyang, Jeff Wu, Xu Jiang, Diogo Almeida, Carroll L. Wainwright, Pamela Mishkin và các cộng sự (OpenAI)
- **Link:** https://arxiv.org/abs/2203.02155
- **Vấn đề:** mô hình lớn hơn không tự động làm theo ý người dùng tốt hơn; có thể bịa, độc hại, không hữu ích.
- **Ý tưởng chính:** SFT trên câu trả lời mẫu → reward model từ xếp hạng → PPO với KL penalty (+ trộn gradient pre-training).
- **Kết quả:** InstructGPT 1,3B được ưa hơn GPT-3 175B dù ít hơn 100× parameter; 175B InstructGPT thắng GPT-3 85 ± 3%; bịa giảm trên tác vụ closed-domain (21% vs 41%); alignment tax nhỏ khi dùng PPO-ptx.
- **Vì sao quan trọng với LLM:** là công thức nền của các trợ lý chat (ChatGPT và những mô hình tương tự) — biến mô hình nối chữ thành trợ lý.

**Liên quan:** GPT-1 (2018) — fine-tune với $L_3=L_2+\lambda L_1$ (ch.07). LoRA (2021, đọc thêm): https://arxiv.org/abs/2106.09685. PPO (2017, đọc thêm): https://arxiv.org/abs/1707.06347.

## Bảng dữ liệu {#tables}

| Phương pháp | Cập nhật weight? | Dữ liệu cần | Ví dụ |
|---|---|---|---|
| Prompting zero/few-shot | Không | vài ví dụ trong prompt | GPT-3 (ch.07) |
| Full fine-tuning | Toàn bộ | hàng nghìn ví dụ có nhãn | GPT-1 trên từng tác vụ |
| LoRA | Ma trận hạng thấp $BA$ | như fine-tuning | giảm 10.000× tham số train (GPT-3) |
| SFT (instruction) | Toàn bộ | câu trả lời mẫu (~13k prompt) | InstructGPT bước 1 |
| RLHF (PPO) | Toàn bộ policy | xếp hạng (~33k prompt) + prompt RL (~31k) | InstructGPT bước 2–3 |

**Dữ liệu InstructGPT (§3.2, §3.4):**

| Bước | Dữ liệu | Số prompt train | Ai tạo |
|---|---|---|---|
| SFT | câu trả lời mẫu | ~13k | người gán nhãn viết |
| RM | xếp hạng K = 4–9 câu | 33k | người gán nhãn so sánh |
| PPO | chỉ prompt | 31k | từ API, RM chấm |

## Tự kiểm tra {#quiz}

1. Người gán nhãn xếp hạng $K=5$ câu trả lời. Được bao nhiêu cặp so sánh?
   **Đáp án:** $\binom52=10$.
2. $r(y_w)=0{,}5$, $r(y_l)=0{,}5$. Loss của cặp này bằng bao nhiêu?
   **Đáp án:** $-\log\sigma(0)=\ln2\approx0{,}693$ — RM chưa phân biệt được.
3. Trắc nghiệm: vai trò của số hạng $\beta\log(\pi^{RL}/\pi^{SFT})$ là: (A) tăng tốc train; (B) giữ policy không đi quá xa mô hình SFT để tránh khai thác lỗ hổng của RM; (C) tăng reward; (D) giảm số parameter.
   **Đáp án:** B. **Giải thích:** nó *trừ* vào reward nên không làm C; không liên quan tốc độ hay kích thước.
4. Dự đoán: trong ví dụ đồ chơi, nếu RM bị lừa và cho câu "bịa" điểm cao nhất, nên chọn β lớn hay nhỏ để an toàn hơn?
   **Đáp án:** β lớn — policy ở gần SFT (vốn cho câu bịa chỉ 10%).
5. Vì sao InstructGPT dùng **so sánh** thay vì yêu cầu người chấm điểm tuyệt đối?
   **Đáp án:** so sánh dễ hơn và ít chủ quan hơn chấm điểm tuyệt đối (nhận định chung của hướng RLHF, bài InstructGPT kế thừa từ Stiennon et al. 2020 chứ không tự chứng minh); và loss chỉ cần chênh lệch điểm.

## Kết nối {#connections}

- **Trước:** 07 cho mô hình pre-trained và loss token (dùng lại cho SFT); 02 cho gradient; 04 cho ý tưởng "một mạng đánh giá dẫn dắt mạng sinh" (nhưng ở đây đánh giá theo sở thích người, không phải thật/giả).
- **Tiếp theo (10):** đã có trợ lý tốt — giờ làm sao chạy nó nhanh và rẻ cho hàng triệu người: KV cache, quantization, MoE.
