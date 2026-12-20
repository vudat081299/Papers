---
id: "00"
slug: home
nav_title: "Roadmap"
subtitle: "Hiểu LLM từ một neuron đến ChatGPT — 10 chương, 10 bài báo"
---

# LLM Foundations {#title}

> Một khoá học trực quan, bằng tiếng Việt, đi từ **một neuron** đến **cách các mô hình ngôn ngữ lớn (LLM) như ChatGPT được tạo ra và chạy**. Tên khái niệm giữ nguyên tiếng Anh để bạn đọc tài liệu gốc dễ dàng — rê chuột (hoặc chạm) vào một thuật ngữ để xem giải thích ngắn.

## Khoá học này dành cho ai? {#audience}

- **Học sinh THCS/THPT, người mới bắt đầu:** chỉ cần biết cộng, trừ, nhân, chia, số âm và đọc đồ thị. Đọc phần **TL;DR**, **Trực giác** và chơi với các hình tương tác là đủ hiểu ý chính.
- **Sinh viên, kỹ sư, người đã biết machine learning:** mở phần **"Chi tiết cho người muốn đào sâu"** ở mỗi chương — có công thức đầy đủ, mã giả/NumPy, siêu tham số và số liệu trích từ bài báo gốc để ôn lại và tự cài đặt.

## Cách đọc mỗi chương {#how-to-read}

Mỗi chương xếp theo tầng, **dễ trước – sâu sau**. Dừng ở tầng nào cũng đã có một bức tranh đúng (chỉ ít chi tiết hơn):

| Tầng | Bạn nhận được | Thời gian |
|---|---|---|
| **TL;DR** | 2–3 câu + một ví dụ đời thường | 1 phút |
| **Trực giác** | ví dụ có số cụ thể + hình tương tác | 5–10 phút |
| **Cách hoạt động** | từng bước + công thức, mỗi ký hiệu đều được giải nghĩa | 10–15 phút |
| **Chi tiết** (thu gọn) | toán đầy đủ, code, siêu tham số, cạm bẫy khi cài đặt | tuỳ bạn |
| **Lưu ý / hiểu lầm** | những chỗ người học hay nghĩ sai — và vì sao | 3 phút |
| **Bài báo gốc** | thẻ tóm tắt bài báo: vấn đề, ý tưởng, kết quả, vì sao quan trọng | 3 phút |
| **Tự kiểm tra** | 5 câu hỏi có đáp án và giải thích | 5 phút |

Mẹo: trước khi đọc phần giải thích, thử **đoán** kết quả của hình tương tác (ví dụ: learning rate lớn thì sao?). Đoán sai rồi được sửa giúp nhớ lâu hơn đọc thụ động.

## Bản đồ khoá học {#roadmap}

```
01 Neural Network ─► 02 Gradient Descent & Backprop ─┬─► 03 CNN, AlexNet & ResNet ──(residual)──┐
                                                    ├─► 04 GAN (nhánh phụ)                    │
                                                    └─► 05 Tokenization & Embedding           │
                                                         └─► 06 Self-Attention & Transformer ◄┘
                                                              └─► 07 Pre-training
                                                                   ├─► 08 Scaling Laws
                                                                   └─► 09 Fine-tuning & RLHF
                                                                        └─► 10 KV Cache, Quantization & MoE
```

| # | Chương | Câu hỏi của chương | Khái niệm (★ ưu tiên để hiểu LLM) |
|---|---|---|---|
| 01 | Neural Network | Một "mạng nơ-ron" thật ra tính cái gì? | Neural Network ★★★★★ |
| 02 | Gradient Descent & Backprop | Mạng tự tìm weight tốt bằng cách nào? | Gradient Descent ★★★★★ · Backpropagation ★★★★★ |
| 03 | CNN, AlexNet & ResNet | Nhận ra con mèo trong ảnh thế nào — và vì sao mạng rất sâu vẫn học được? | CNN / AlexNet ★★★☆☆ · (ResNet: residual connection, cần cho Transformer) |
| 04 | GAN | Làm sao máy *tạo* dữ liệu mới trông như thật? | GAN ★★☆☆☆ — nhánh phụ, có thể bỏ qua nếu chỉ muốn hiểu LLM |
| 05 | Tokenization & Embedding | Đưa chữ vào mạng bằng cách nào? | Tokenization ★★★★★ · Embedding ★★★★★ |
| 06 | Self-Attention & Transformer | Làm sao "nó" biết "nó" là con mèo? | Self-Attention ★★★★★ · Transformer ★★★★★ |
| 07 | Pre-training | Mô hình học từ Internet không nhãn thế nào? | Pre-training ★★★★★ |
| 08 | Scaling Laws | Nên làm mô hình to hơn hay cho đọc nhiều hơn? | Scaling Laws ★★★★☆ |
| 09 | Fine-tuning & RLHF | Biến mô hình nối chữ thành trợ lý nghe lời thế nào? | Fine-tuning ★★★★☆ · Reinforcement Learning ★★★★☆ |
| 10 | KV Cache, Quantization & MoE | Chạy LLM nhanh và rẻ thế nào? | KV Cache ★★★★☆ · Quantization ★★★★☆ · MoE ★★★★☆ |

> **Về số sao (★):** đây là **mức ưu tiên học nếu mục tiêu của bạn là hiểu LLM**, *không phải* xếp hạng tầm quan trọng của khái niệm đối với toàn ngành AI. Ví dụ CNN và GAN là những bước ngoặt lớn của thị giác máy tính và sinh ảnh, nhưng chỉ được 3 và 2 sao ở đây vì LLM không dùng trực tiếp chúng.

**Vì sao sắp xếp như vậy?** Mỗi chương dùng kết quả của chương trước: có "máy" (01) mới nói "máy học" (02); học được rồi mới làm mạng to/sâu (03) và mạng sinh dữ liệu (04); chữ phải thành vector (05) thì Transformer (06) mới xử lý được; có kiến trúc mới train nó trên văn bản khổng lồ (07); train rồi mới hỏi to bao nhiêu là tối ưu (08), làm sao cho nó nghe lời (09), và chạy nó rẻ ra sao (10). Một số chủ đề rất gần nhau được gộp làm một chương (ví dụ Gradient Descent + Backpropagation: một bên là *luật cập nhật*, một bên là *cách tính gradient* mà luật đó cần).

**Ví dụ xuyên suốt:** câu **"Hà Nội là thủ đô"** sẽ được tách token (05), cho các token "nhìn" nhau qua attention (06), dùng để dạy mô hình đoán "đô" (07), và được sinh từng token với KV cache (10).

## Dòng thời gian 10 bài báo nền tảng {#timeline}

| Năm | Bài báo | Một câu | Chương |
|---|---|---|---|
| 1986 | Rumelhart, Hinton, Williams — *Learning representations by back-propagating errors* ([doi](https://doi.org/10.1038/323533a0)) | Lan truyền ngược sai số giúp mạng nhiều layer tự học đặc trưng ẩn. | 02 |
| 2012 | Krizhevsky, Sutskever, Hinton — *ImageNet Classification with Deep Convolutional Neural Networks* ([link](https://papers.nips.cc/paper_files/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html)) | CNN lớn + GPU + ReLU + dropout: top-5 error 15,3% (ensemble 7 CNN; 1 CNN: 18,2%) so với 26,2% của đội hạng hai. | 03 |
| 2014 | Goodfellow et al. — *Generative Adversarial Nets* ([arXiv](https://arxiv.org/abs/1406.2661)) | Hai mạng thi đấu; cân bằng khi dữ liệu giả không phân biệt được với thật. | 04 |
| 2015 | He, Zhang, Ren, Sun — *Deep Residual Learning for Image Recognition* ([arXiv](https://arxiv.org/abs/1512.03385)) | Lối tắt y = F(x) + x cho phép train mạng 152 layer. | 03 |
| 2017 | Vaswani et al. — *Attention Is All You Need* ([arXiv](https://arxiv.org/abs/1706.03762)) | Transformer: chỉ dùng attention, song song hoá được; nền của mọi LLM. | 06 |
| 2018 | Radford et al. — *Improving Language Understanding by Generative Pre-Training* ([PDF](https://cdn.openai.com/research-covers/language-unsupervised/language_understanding_paper.pdf)) | GPT-1: pre-train đoán token tiếp theo, rồi fine-tune cho từng tác vụ. | 07 |
| 2020 | Kaplan et al. — *Scaling Laws for Neural Language Models* ([arXiv](https://arxiv.org/abs/2001.08361)) | Loss giảm theo luật luỹ thừa khi tăng parameter, dữ liệu, compute. | 08 |
| 2020 | Brown et al. — *Language Models are Few-Shot Learners* ([arXiv](https://arxiv.org/abs/2005.14165)) | GPT-3 175B làm tác vụ mới chỉ từ vài ví dụ trong prompt. | 07 |
| 2022 | Hoffmann et al. — *Training Compute-Optimal Large Language Models* ([arXiv](https://arxiv.org/abs/2203.15556)) | Chinchilla: tăng dữ liệu cùng tỉ lệ với kích thước (~20 token/parameter). | 08 |
| 2022 | Ouyang et al. — *Training language models to follow instructions with human feedback* ([arXiv](https://arxiv.org/abs/2203.02155)) | InstructGPT: RLHF làm mô hình 1,3B được ưa hơn GPT-3 175B. | 09 |

Các kỹ thuật không có bài báo riêng trong danh sách trên (Tokenization/BPE, KV cache, Quantization, MoE) có mục **"đọc thêm"** với bài báo chuẩn ở chương 05 và 10.

## Tôi nên bắt đầu từ đâu? {#start}

- **Chưa biết gì:** đọc tuần tự 01 → 10, mỗi chương ít nhất TL;DR + Trực giác + Tự kiểm tra. Chương 04 có thể bỏ qua.
- **Đã biết neural network, muốn hiểu LLM nhanh:** 05 → 06 → 07 → 09; sau đó 08 và 10.
- **Kỹ sư muốn ôn để cài đặt:** mở phần Chi tiết của 02 (backprop), 06 (attention + code), 07 (loss), 10 (KV cache, quantization); bảng số liệu ở mỗi chương có thể sắp xếp/lọc.

## Về độ chính xác {#accuracy}

Mọi con số (kết quả, siêu tham số, kích thước mô hình) được trích từ bài báo gốc và ghi lại nguồn (mục, bảng). Ví dụ đồ chơi có số được tính lại bằng code. Chỗ nào bài báo tự mâu thuẫn hoặc con số là ước lượng của chúng tôi (không có trong bài) đều được ghi chú rõ. Bài báo 1986 không truy cập được toàn văn khi soạn nội dung; phần tóm tắt dựa trên kiến thức chuẩn.
