# Glossary

Nguồn sinh `../glossary.js`: sửa ở đây rồi chạy `node llm-foundations/tools/build-glossary.cjs`.

Định nghĩa ngắn (≤ 25 từ, mức THPT) dùng cho tooltip. Cột *term* là tên hiển thị (tiếng Anh, khớp với `[[Term]]` trong nội dung); *slug* là id ổn định; *chapter* là chương giới thiệu thuật ngữ.

| term | slug | short_vi | note | chapter |
|---|---|---|---|---|
| Activation Function | activation-function | Hàm "bật/tắt" áp lên tổng có trọng số của neuron, tạo tính phi tuyến cho mạng. | Ví dụ: ReLU, sigmoid, GELU. Không có nó, nhiều layer chỉ bằng một layer tuyến tính. | 01 |
| Active Parameters | active-parameters | Số parameter thực sự được dùng để xử lý một token; trong MoE nhỏ hơn nhiều so với tổng parameter. | Mixtral 8x7B: 47B tổng, 13B active. | 10 |
| Adam | adam | Thuật toán tối ưu tự điều chỉnh bước học cho từng parameter, dựa trên trung bình gradient và bình phương gradient. | Transformer: β1=0.9, β2=0.98, ε=1e-9. | 02 |
| Agent | agent | Trong reinforcement learning: tác nhân quan sát, hành động và nhận reward. Trong RLHF chính là mô hình ngôn ngữ. | | 09 |
| AlexNet | alexnet | CNN 8 layer (2012) thắng ImageNet với top-5 error 15.3%, mở đầu làn sóng deep learning. | 60M parameter, 2 GPU GTX 580. | 03 |
| Alignment | alignment | Làm cho hành vi mô hình khớp với ý định và mong muốn của người dùng (hữu ích, trung thực, vô hại). | InstructGPT: căn theo sở thích của một nhóm người gán nhãn cụ thể. | 09 |
| Alignment Tax | alignment-tax | Mức giảm hiệu năng trên một số tác vụ khi căn chỉnh mô hình theo ý người dùng. | InstructGPT giảm bằng PPO-ptx. | 09 |
| Attention Head | attention-head | Một "góc nhìn" attention độc lập với bộ ma trận Q, K, V riêng; nhiều head chạy song song. | Transformer gốc: 8 head × 64 chiều. | 06 |
| Attention Weight | attention-weight | Con số cho biết một token "chú ý" bao nhiêu tới token khác; mỗi hàng cộng lại bằng 1. | Ra từ softmax của QKᵀ/√d_k. | 06 |
| Autoregressive | autoregressive | Sinh lần lượt từng phần tử, mỗi phần tử dựa trên các phần tử đã sinh trước đó. | GPT sinh văn bản theo cách này. | 07 |
| Backpropagation | backpropagation | Thuật toán tính gradient của loss theo mọi weight bằng chain rule, đi ngược từ output về input. | Là cách tính gradient; còn cập nhật weight là việc của gradient descent. | 02 |
| Batch Normalization | batch-normalization | Chuẩn hoá đầu ra mỗi layer theo trung bình và độ lệch chuẩn của mini-batch, giúp train ổn định và nhanh hơn. | Ioffe & Szegedy 2015; ResNet đặt sau mỗi conv. | 03 |
| Bias | bias | Số cộng thêm vào tổng có trọng số của neuron, giúp dời ngưỡng kích hoạt. | Không phải "thiên kiến" theo nghĩa xã hội. | 01 |
| BPE | bpe | Byte-Pair Encoding: tạo từ điển token bằng cách lặp lại việc gộp cặp ký hiệu xuất hiện nhiều nhất. | Sennrich et al. 2016; GPT-2/3 dùng byte-level BPE. | 05 |
| Capacity Factor | capacity-factor | Hệ số quy định mỗi expert nhận tối đa bao nhiêu token trong một lượt; token vượt mức bị expert đó bỏ qua; nếu không expert nào nhận thì chỉ đi qua residual. | capacity = ⌈số token × k / số expert × capacity factor⌉ (Switch Transformer). | 10 |
| Chain Rule | chain-rule | Đạo hàm qua một chuỗi hàm bằng tích đạo hàm của từng mắt xích. | Nền toán học của backpropagation. | 02 |
| Chinchilla | chinchilla | Mô hình 70B của DeepMind (2022), train 1.4T token; thực nghiệm của nó cho thấy nên tăng dữ liệu cùng tỉ lệ với kích thước mô hình. | | 08 |
| CNN | cnn | Convolutional Neural Network: mạng dùng bộ lọc nhỏ trượt khắp ảnh để phát hiện mẫu cục bộ. | | 03 |
| Compute | compute | Tổng lượng phép tính dùng để train mô hình, thường đo bằng FLOPs. | Ước lượng C ≈ 6ND. | 08 |
| Compute-optimal | compute-optimal | Cách chọn kích thước mô hình và lượng dữ liệu cho loss thấp nhất với một ngân sách compute cố định. | Chinchilla: ~20 token/parameter. | 08 |
| Context Window | context-window | Số token tối đa mô hình đọc được cùng lúc trong một lần xử lý. | GPT-1: 512; GPT-3: 2048. | 07 |
| Convolution | convolution | Phép trượt một kernel trên dữ liệu, nhân từng ô rồi cộng để tạo feature map. | Trong deep learning thực ra là cross-correlation (không lật kernel). | 03 |
| Cosine Similarity | cosine-similarity | Độ giống giữa hai vector đo bằng góc giữa chúng: 1 cùng hướng, 0 vuông góc, −1 ngược hướng. | | 05 |
| Cross-entropy Loss | cross-entropy-loss | Loss đo mức "ngạc nhiên": âm log xác suất mô hình gán cho đáp án đúng. | Loss chuẩn của pre-training. | 07 |
| Data Augmentation | data-augmentation | Tạo thêm ảnh train bằng cắt, lật, đổi màu ảnh có sẵn để giảm overfitting. | AlexNet: cắt ngẫu nhiên 224×224 từ ảnh 256×256, lật ngang, đổi cường độ màu theo PCA. | 03 |
| Decode | decode | Giai đoạn sinh từng token một sau khi đã xử lý prompt. | Thường bị giới hạn bởi băng thông bộ nhớ. | 10 |
| Decoder | decoder | Phần Transformer sinh output, dùng causal mask để không nhìn token tương lai. | | 06 |
| Decoder-only | decoder-only | Kiến trúc Transformer chỉ có các decoder block (không encoder), dùng cho GPT. | | 06 |
| Deep Learning | deep-learning | Học máy với neural network nhiều layer, mỗi layer học một cách biểu diễn dữ liệu hữu ích hơn. | | 01 |
| Degradation Problem | degradation-problem | Hiện tượng mạng plain sâu hơn lại có training error cao hơn mạng nông — do khó tối ưu, không phải overfitting. | Lý do ra đời ResNet. | 03 |
| Derivative | derivative | Tốc độ thay đổi của hàm khi input thay đổi một chút; cho biết độ dốc. | | 02 |
| Discriminator | discriminator | Trong GAN: mạng phân biệt mẫu thật với mẫu giả do generator tạo ra. | | 04 |
| Dropout | dropout | Kỹ thuật tắt ngẫu nhiên một phần neuron khi train để chống overfitting. | AlexNet: xác suất 0.5. | 03 |
| Embedding | embedding | Vector số học được đại diện cho một token; token có nghĩa gần nhau có vector gần nhau. | | 05 |
| Embedding Matrix | embedding-matrix | Bảng V hàng × d cột; hàng thứ i là embedding của token có ID i. | GPT-3: 50,257 × 12,288. | 05 |
| Encoder | encoder | Phần Transformer đọc toàn bộ input, mỗi vị trí nhìn được mọi vị trí. | BERT là encoder-only. | 06 |
| Epoch | epoch | Một lượt đi qua toàn bộ dữ liệu train. | | 02 |
| Expert | expert | Trong MoE: một trong nhiều mạng FFN song song; mỗi token chỉ được gửi tới vài expert. | | 10 |
| Feature Map | feature-map | Lưới kết quả khi một kernel trượt qua ảnh; giá trị cao ở nơi có mẫu kernel tìm. | | 03 |
| Feed-Forward Network | feed-forward-network | Mạng neuron nhỏ hai layer áp riêng cho từng token trong mỗi Transformer block. | FFN(x)=max(0,xW1+b1)W2+b2. | 06 |
| Few-shot | few-shot | Cho mô hình vài ví dụ mẫu ngay trong prompt rồi yêu cầu làm tác vụ, không cập nhật weight. | GPT-3: thường 10–100 ví dụ. | 07 |
| Fine-tuning | fine-tuning | Train tiếp một mô hình đã pre-train trên dữ liệu nhỏ hơn, chuyên biệt hơn. | | 09 |
| FLOPs | flops | Số phép tính số thực (cộng, nhân); dùng để đo lượng tính toán. | 1 PF-day = 8.64·10¹⁹ FLOPs. | 08 |
| FP16 | fp16 | Số thực 16 bit (2 byte); định dạng phổ biến để lưu weight LLM. | BF16 cùng 16 bit nhưng dải số rộng hơn. | 10 |
| GAN | gan | Generative Adversarial Network: generator và discriminator thi đấu để học tạo dữ liệu giống thật. | Goodfellow et al. 2014. | 04 |
| Generative Model | generative-model | Mô hình học cách tạo ra dữ liệu mới giống phân phối dữ liệu thật. | GAN, LLM đều là mô hình sinh. | 04 |
| Generator | generator | Trong GAN: mạng biến nhiễu ngẫu nhiên thành mẫu giả, cố gắng lừa discriminator. | | 04 |
| GPT | gpt | Generative Pre-trained Transformer: họ mô hình decoder-only được pre-train bằng đoán token tiếp theo. | GPT-1 (2018), GPT-3 (2020). | 07 |
| GPU | gpu | Bộ xử lý đồ hoạ, làm rất nhiều phép tính song song — phù hợp nhân ma trận trong neural network. | | 03 |
| Gradient | gradient | Vector các đạo hàm riêng của loss theo từng parameter; chỉ hướng loss tăng nhanh nhất. | Đi theo −gradient để giảm loss. | 02 |
| Gradient Descent | gradient-descent | Thuật toán lặp: dịch parameter ngược hướng gradient một bước nhỏ để giảm loss. | θ ← θ − η∇L. | 02 |
| Grouped-Query Attention | grouped-query-attention | Các query head chia nhóm, mỗi nhóm dùng chung một cặp key/value để giảm KV cache. | Trung gian giữa MHA và MQA. | 10 |
| Hallucination | hallucination | Khi mô hình tạo ra thông tin nghe hợp lý nhưng sai hoặc không có trong nguồn. | InstructGPT: 21% vs 41% của GPT-3 trên tác vụ closed-domain. | 09 |
| Hidden Layer | hidden-layer | Layer nằm giữa input và output; tạo ra đặc trưng trung gian không ai gán nhãn. | | 01 |
| ImageNet | imagenet | Bộ dữ liệu ảnh lớn có nhãn; cuộc thi ILSVRC dùng 1.2 triệu ảnh, 1000 lớp. | | 03 |
| In-context Learning | in-context-learning | Mô hình làm tác vụ mới nhờ mô tả và ví dụ trong prompt, không thay đổi weight. | | 07 |
| Inference | inference | Dùng mô hình đã train để đưa ra dự đoán hoặc sinh văn bản (không cập nhật weight). | | 10 |
| INT4 | int4 | Số nguyên 4 bit (16 mức); dùng để lưu weight đã lượng tử hoá, nhẹ gấp 4 lần FP16. | | 10 |
| INT8 | int8 | Số nguyên 8 bit (256 mức); lưu weight nhẹ gấp 2 lần FP16. | | 10 |
| Jensen–Shannon Divergence | jensen-shannon-divergence | Độ khác nhau đối xứng giữa hai phân phối; bằng 0 khi trùng nhau, tối đa log 2. | Với D tối ưu, cost của G trong GAN bằng −log 4 + 2·JSD(p_data ‖ p_g). | 04 |
| Kernel | kernel | Bộ lọc nhỏ (ví dụ 3×3) chứa các weight, trượt trên ảnh để phát hiện một mẫu. | Còn gọi filter. | 03 |
| Key | key | Vector "nhãn" của mỗi token, được so với query để tính mức liên quan trong attention. | K = XW_K. | 06 |
| KL Divergence | kl-divergence | Độ đo khác biệt giữa hai phân phối xác suất; bằng 0 khi hai phân phối giống hệt. | RLHF dùng để giữ policy gần mô hình SFT. | 09 |
| KV Cache | kv-cache | Lưu key và value của các token đã xử lý để không phải tính lại khi sinh token mới. | Đổi bộ nhớ lấy tốc độ. | 10 |
| Language Model | language-model | Mô hình gán xác suất cho chuỗi chữ, thường bằng cách dự đoán token tiếp theo. | | 07 |
| Layer | layer | Một nhóm neuron xử lý song song; output của layer này là input của layer sau. | | 01 |
| Layer Normalization | layer-normalization | Chuẩn hoá vector của từng token về trung bình 0, phương sai 1 (rồi co giãn) để train ổn định. | LayerNorm; GPT-2/3 dùng pre-LN. | 06 |
| Learning Rate | learning-rate | Hệ số quyết định mỗi bước gradient descent dịch parameter bao xa. | Quá lớn → phân kỳ; quá nhỏ → chậm. Ký hiệu η. | 02 |
| Linear | linear | Phép biến đổi chỉ gồm nhân với hằng số và cộng (không cong); ghép nhiều cái vẫn là tuyến tính. | Chính xác hơn: affine (có bias). | 01 |
| Load Balancing | load-balancing | Giữ cho các expert trong MoE nhận lượng token tương đương nhau, tránh quá tải một expert. | Switch: loss α·N·Σ fᵢPᵢ. | 10 |
| Local Connectivity | local-connectivity | Mỗi output của layer convolution chỉ nhìn một vùng nhỏ của input. | | 03 |
| Log-log Plot | log-log-plot | Đồ thị mà cả hai trục dùng thang logarit; luật luỹ thừa hiện thành đường thẳng. | | 08 |
| Logits | logits | Điểm số thô (chưa chuẩn hoá) mô hình gán cho mỗi lựa chọn trước khi qua softmax. | | 07 |
| LoRA | lora | Fine-tune bằng cách giữ nguyên weight gốc và chỉ học một cập nhật hạng thấp BA rất ít parameter. | Hu et al. 2021. | 09 |
| Loss Function | loss-function | Hàm đo mức sai của mô hình bằng một con số; train là làm số này nhỏ đi. | | 02 |
| Minimax | minimax | Trò chơi hai bên: một bên muốn giá trị lớn nhất, bên kia muốn nhỏ nhất. | Hàm mục tiêu của GAN. | 04 |
| Mini-batch | mini-batch | Một nhóm nhỏ mẫu (ví dụ 128) dùng để ước lượng gradient cho một bước cập nhật. | | 02 |
| Mixture of Experts | mixture-of-experts | Kiến trúc có nhiều expert song song và một router chọn vài expert cho mỗi token. | MoE. | 10 |
| MLP | mlp | Multilayer perceptron: các layer fully-connected nối tiếp với activation phi tuyến. | Còn gọi feed-forward network. | 01 |
| MMLU | mmlu | Bộ đề trắc nghiệm 57 môn đo kiến thức tổng quát của mô hình ngôn ngữ. | Chinchilla 5-shot: 67.6% so với 60.0% của Gopher. | 08 |
| Mode Collapse | mode-collapse | Khi generator của GAN chỉ tạo ra vài kiểu mẫu giống nhau, mất tính đa dạng. | Bài GAN gọi là "Helvetica scenario". | 04 |
| Momentum | momentum | Kỹ thuật tối ưu cộng dồn hướng các bước trước để đi nhanh và mượt hơn. | AlexNet: 0.9. | 02 |
| MSE | mse | Mean Squared Error: trung bình bình phương sai số giữa dự đoán và đáp án. | | 02 |
| Multi-Head Attention | multi-head-attention | Chạy nhiều attention head song song trong không gian nhỏ hơn rồi ghép kết quả. | | 06 |
| Multi-Query Attention | multi-query-attention | Mọi query head dùng chung một cặp key/value, giảm mạnh kích thước KV cache. | Shazeer 2019. | 10 |
| Neural Network | neural-network | Hàm số gồm nhiều neuron xếp thành layer; học từ dữ liệu bằng cách chỉnh weight và bias. | | 01 |
| Neuron | neuron | Đơn vị tính: nhân input với weight, cộng lại, cộng bias, rồi qua activation function. | | 01 |
| Next-token Prediction | next-token-prediction | Nhiệm vụ đoán token tiếp theo từ các token trước; mục tiêu pre-training của GPT. | | 07 |
| One-hot Vector | one-hot-vector | Vector toàn số 0, chỉ có đúng một vị trí bằng 1, dùng đánh dấu một lựa chọn. | | 05 |
| One-shot | one-shot | Cho mô hình đúng một ví dụ mẫu trong prompt rồi yêu cầu làm tác vụ. | | 07 |
| OOV | oov | Out-of-vocabulary: từ không có trong từ điển của tokenizer. | Byte-level BPE loại bỏ OOV. | 05 |
| Outlier | outlier | Giá trị lớn bất thường so với phần còn lại; làm lượng tử hoá kém chính xác cho cả nhóm. | LLM.int8(): outlier nằm trong activation, tập trung ở vài chiều feature (dưới 0.1% giá trị), xuất hiện có hệ thống từ mô hình ~6.7B parameter; không phải ở weight. | 10 |
| Activations | activations | Các giá trị trung gian mà layer tính ra khi xử lý một input; đổi theo từng input, khác với weight (học xong thì cố định). | | 10 |
| Overfitting | overfitting | Mô hình học thuộc dữ liệu train, làm tốt trên train nhưng kém trên dữ liệu mới. | | 02 |
| PagedAttention | pagedattention | Quản lý KV cache theo các trang nhỏ cố định, như bộ nhớ ảo của hệ điều hành, để đỡ phân mảnh bộ nhớ GPU. | Kwon et al. 2023, dùng trong vLLM. | 10 |
| Parameter | parameter | Con số mô hình học được (weight, bias); "kích thước mô hình" là số parameter. | | 01 |
| Perplexity | perplexity | exp(cross-entropy): mô hình "phân vân" giữa khoảng bao nhiêu lựa chọn mỗi token. | | 07 |
| Policy | policy | Trong reinforcement learning: quy tắc chọn hành động; với LLM là phân phối xác suất trên câu trả lời. | | 09 |
| Pooling | pooling | Thu nhỏ feature map bằng cách lấy giá trị lớn nhất (hoặc trung bình) trong mỗi vùng nhỏ. | | 03 |
| Positional Encoding | positional-encoding | Vector cộng vào embedding để mô hình biết vị trí (thứ tự) của mỗi token. | Sin/cos hoặc học được. | 06 |
| Post-training Quantization | post-training-quantization | Lượng tử hoá mô hình sau khi đã train xong, không cần train lại. | GPTQ, LLM.int8(). | 10 |
| Power Law | power-law | Quan hệ dạng y = a·x^k; trên đồ thị log-log là đường thẳng. | | 08 |
| PPO | ppo | Proximal Policy Optimization: thuật toán RL cập nhật policy từng bước nhỏ, giới hạn mức thay đổi mỗi lần. | Schulman et al. 2017. | 09 |
| Pre-training | pre-training | Giai đoạn train mô hình trên lượng văn bản khổng lồ không nhãn, thường bằng đoán token tiếp theo. | | 07 |
| Prefill | prefill | Giai đoạn xử lý toàn bộ prompt một lượt song song và tạo KV cache ban đầu. | | 10 |
| Probability Distribution | probability-distribution | Mô tả mỗi giá trị có thể xảy ra với khả năng bao nhiêu; "hình dạng" của đám dữ liệu. | | 04 |
| Prompt | prompt | Đoạn văn bản đưa vào mô hình để yêu cầu nó làm gì đó (câu hỏi, hướng dẫn, ví dụ). | | 07 |
| Quantization | quantization | Lưu số bằng ít bit hơn (ví dụ 16 → 4 bit) để mô hình nhẹ và nhanh hơn, chấp nhận sai số nhỏ. | | 10 |
| Query | query | Vector "câu hỏi" của mỗi token trong attention: tôi đang tìm thông tin gì? | Q = XW_Q. | 06 |
| Reinforcement Learning | reinforcement-learning | Học bằng cách thử hành động và nhận reward, không có đáp án mẫu cho từng bước. | | 09 |
| ReLU | relu | Activation ReLU(z) = max(0, z): giữ số dương, đổi số âm thành 0. | | 01 |
| Residual Connection | residual-connection | Lối tắt cộng input của một khối vào output của nó: y = F(x) + x; giúp train mạng sâu. | | 03 |
| ResNet | resnet | Họ CNN rất sâu (tới 152 layer) dùng residual connection; thắng ILSVRC 2015. | | 03 |
| Reward | reward | Điểm thưởng (một con số) cho biết hành động/câu trả lời tốt đến đâu. | | 09 |
| Reward Hacking | reward-hacking | Khi mô hình tìm cách đạt reward cao bằng lỗ hổng của hàm chấm điểm thay vì thực sự tốt hơn. | | 09 |
| Reward Model | reward-model | Mạng chấm điểm câu trả lời, học từ việc con người so sánh câu nào tốt hơn. | | 09 |
| RLHF | rlhf | Reinforcement Learning from Human Feedback: dùng reward model học từ sở thích con người để tối ưu mô hình bằng RL. | | 09 |
| Router | router | Mạng nhỏ trong MoE chấm điểm các expert và chọn expert nào xử lý mỗi token. | | 10 |
| Saddle Point | saddle-point | Điểm có gradient bằng 0 nhưng không phải cực tiểu: dốc lên theo hướng này, dốc xuống theo hướng khác. | | 02 |
| Scale | scale | Hệ số dùng để đổi qua lại giữa số thực và số nguyên khi lượng tử hoá. | ŵ = q·s. | 10 |
| Scaled Dot-Product Attention | scaled-dot-product-attention | Attention tính bằng softmax(QKᵀ/√d_k)V. | | 06 |
| Scaling Laws | scaling-laws | Quy luật thực nghiệm cho biết loss giảm thế nào khi tăng parameter, dữ liệu và compute. | Kaplan 2020, Chinchilla 2022. | 08 |
| Self-Attention | self-attention | Cơ chế cho mỗi token nhìn mọi token trong cùng chuỗi và lấy trung bình có trọng số thông tin của chúng. | | 06 |
| Self-supervised Learning | self-supervised-learning | Học từ dữ liệu không nhãn bằng cách tự tạo nhãn từ chính dữ liệu (ví dụ token tiếp theo). | | 07 |
| SGD | sgd | Stochastic Gradient Descent: gradient descent dùng gradient ước lượng trên một mẫu hoặc mini-batch. | | 02 |
| Sigmoid | sigmoid | Hàm σ(z) = 1/(1+e^(−z)) nén mọi số về khoảng (0, 1). | | 01 |
| Skip Connection | skip-connection | Đường nối bỏ qua một số layer, đưa thẳng input tới sau; residual connection là một dạng. | | 03 |
| Softmax | softmax | Biến một dãy điểm số thành xác suất dương có tổng bằng 1; điểm cao → xác suất cao. | | 01 |
| Stride | stride | Bước trượt của kernel mỗi lần (ví dụ 4 ô); stride lớn làm output nhỏ hơn. | | 03 |
| Subword | subword | Mảnh của từ (ví dụ "low" + "er"); đơn vị token phổ biến của LLM. | | 05 |
| Supervised Fine-tuning | supervised-fine-tuning | Fine-tune trên cặp (prompt, câu trả lời mẫu do người viết) bằng loss đoán token. | SFT — bước 1 của RLHF. | 09 |
| Temperature | temperature | Hệ số chia logits trước softmax: nhỏ → chọn chắc chắn hơn, lớn → ngẫu nhiên hơn. | | 07 |
| Token | token | Mảnh văn bản nhỏ nhất mô hình xử lý: có thể là từ, một phần từ, ký tự hoặc byte. | | 05 |
| Token ID | token-id | Số thứ tự của một token trong vocabulary; bản thân số này không mang nghĩa. | | 05 |
| Tokenization | tokenization | Quá trình cắt văn bản thành chuỗi token và đổi thành chuỗi ID. | | 05 |
| Tokenizer | tokenizer | Công cụ thực hiện tokenization với một vocabulary cố định đã xây trước. | | 05 |
| Top-5 Error | top-5-error | Tỉ lệ ảnh mà đáp án đúng không nằm trong 5 dự đoán xác suất cao nhất. | | 03 |
| Top-k Routing | top-k-routing | Router của MoE chỉ chọn k expert điểm cao nhất cho mỗi token (Switch: k = 1, Mixtral: k = 2). | Vài mô hình mới chọn nhiều hơn. | 10 |
| Transformer | transformer | Kiến trúc mạng dựa trên self-attention, FFN, residual và LayerNorm; nền của gần như mọi LLM hiện đại. | Vaswani et al. 2017. | 06 |
| Transformer Block | transformer-block | Một layer của Transformer (khối được xếp chồng N lần): attention + FFN, mỗi phần có residual connection và LayerNorm. | | 06 |
| Undertrained | undertrained | Mô hình train trên quá ít dữ liệu so với kích thước của nó (theo tiêu chí compute-optimal). | Chinchilla: GPT-3, Gopher bị undertrained. | 08 |
| Value | value | Vector "nội dung" mỗi token đóng góp vào output attention, theo attention weight. | V = XW_V. | 06 |
| Vanishing Gradient | vanishing-gradient | Gradient nhỏ dần khi lan ngược qua nhiều layer, làm các layer đầu gần như không học. | Sigmoid có đạo hàm ≤ 0.25 nên tích qua nhiều layer tiến về 0. Chữa: ReLU, khởi tạo đúng, normalization, residual. | 03 |
| Vocabulary | vocabulary | Danh sách cố định mọi token mà tokenizer biết, mỗi token một ID. | GPT-2/3: 50,257. | 05 |
| Weight | weight | Con số "mức quan trọng" nhân với mỗi input của neuron; được học từ dữ liệu. | | 01 |
| Weight Sharing | weight-sharing | Dùng cùng một bộ weight ở nhiều vị trí (ví dụ cùng kernel cho mọi chỗ trong ảnh). | | 03 |
| XOR | xor | Phép "hoặc loại trừ": đúng khi đúng một trong hai input là 1; một neuron đơn không giải được. | | 01 |
| Zero-shot | zero-shot | Yêu cầu mô hình làm tác vụ chỉ bằng mô tả, không kèm ví dụ mẫu. | | 07 |
| BLEU | bleu | Điểm 0–100 đo bản dịch máy giống bản dịch của người tới đâu, dựa trên các cụm từ trùng nhau. | Transformer big: 28.4 BLEU Anh→Đức (WMT 2014). | 06 |
| Causal Mask | causal-mask | Che các token phía sau: mỗi token chỉ được nhìn chính nó và các token đứng trước, để không "nhìn trộm" đáp án. | Đặt điểm bằng −∞ trước softmax nên weight bằng 0. | 06 |
| Instruction Tuning | instruction-tuning | Fine-tune mô hình trên nhiều cặp (yêu cầu, câu trả lời mẫu) để nó quen làm theo lời dặn. | SFT trên dữ liệu dạng hướng dẫn. | 09 |
| IsoFLOP | isoflop | Một nhóm mô hình cùng tổng compute nhưng chia khác nhau giữa kích thước và dữ liệu; dùng để tìm cách chia tốt nhất. | Chinchilla, cách 2. | 08 |
| Latent Vector | latent-vector | Vector nhiễu ngẫu nhiên đưa vào generator; mỗi vector khác nhau cho ra một mẫu khác nhau. | Ký hiệu z. | 04 |
| RNN | rnn | Recurrent Neural Network: mạng đọc chuỗi từng phần tử một, mang theo một "bộ nhớ" nhỏ cập nhật sau mỗi bước. | Tuần tự nên khó chạy song song; Transformer thay nó. | 06 |
| Sampling | sampling | Chọn token tiếp theo bằng cách rút ngẫu nhiên theo xác suất mô hình đưa ra, thay vì luôn lấy token cao nhất. | Mỗi lần chạy có thể ra kết quả khác. | 07 |
| Word2Vec | word2vec | Phương pháp (2013) học embedding của từ từ các từ hay đi cùng nó; tiền thân của embedding trong LLM. | Mikolov et al. 2013; king − man + woman ≈ queen. | 05 |
