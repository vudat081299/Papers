# Fact-check: ResNet (He, Zhang, Ren, Sun, arXiv 1512.03385v1)

| Claim (03-cnn-resnet.md) | Verdict | Evidence |
|---|---|---|
| Plain 56-layer có training error cao hơn 20-layer (CIFAR-10), không phải overfitting | OK | §1, Fig.1 |
| Degradation do khó tối ưu; **không** nêu rằng tác giả cho là khó có thể do vanishing gradient | fixed | §4.1: "unlikely to be caused by vanishing gradients" (BN, gradient norm khỏe); nguyên nhân thật "sẽ nghiên cứu sau", phỏng đoán hội tụ rất chậm. Đã thêm |
| F(x)=H(x)−x, y=F(x)+x; identity shortcut không thêm param | OK (nuance fixed) | §3.1–3.2. "weight→0 là dễ" là *giả thuyết* (hypothesize) → đã sửa; "không thêm param" chỉ đúng cho identity → đã nói rõ |
| Khi đổi số kênh chỉ dùng projection 1×1 | fixed | §3.3: option A (zero-pad, không param) hoặc B (projection). ResNet-34 "(A)" trong bảng là zero-pad. Đã thêm A/B và Table 3: A 25,03 / B 24,52 / C 24,19 (top-1), ResNet-50/101/152 dùng B |
| Table 2: 27,94 / 28,54 / 27,88 / 25,03 | OK | Table 2 |
| Bottleneck 1×1–3×3–1×1; ResNet-50/101/152 | OK | §4.1, Fig.5. Đã thêm: identity quan trọng vì projection làm gấp đôi complexity |
| Độ sâu 18/34/50/101/152 | OK (đã nêu) | Table 1 |
| 34-layer 3,6 tỉ FLOPs = 18% VGG-19 (19,6 tỉ) | OK | §3.3, Fig.3 (số áp dụng cho cả plain-34 và ResNet-34) |
| FLOPs ResNet-50 3,8 tỉ; ResNet-152 11,3 tỉ < VGG-16/19 (15,3/19,6) | added | §4.1 |
| 152 layer, sâu gấp 8 lần VGG, ít phức tạp hơn | OK | Abstract |
| Ensemble top-5 test 3,57%, hạng nhất ILSVRC 2015 | OK | Abstract, Table 5, §4.1 (ensemble 6 mô hình, 2 là 152-layer) |
| ResNet-152 single top-5 val 4,49% | OK | Table 4 |
| CIFAR-10: ResNet-110 6,43%; ResNet-1202 7,93%, 19,4M, overfitting | OK, refined | Table 6, §4.2. 6,43% là *best of 5* (mean 6,61±0,16); train error 1202 <0,1%; đã ghi |
| Viz "residual-gradient": plain g^L, residual (1+g)^L; 0,5^20≈9,5e−7; 1,5^20≈3325 | OK (toán) | tính lại: 0,5^20=9,54e−7; 1,5^20=3325,26. Toán đúng cho mô hình vô hướng |
| "g nhỏ ⇒ residual ≈ 1^L = 1" | fixed | sai nếu L·g không nhỏ ((1+g)^L≈1+Lg). Đã sửa; thống nhất khoảng slider g ∈ [−0,9;1,5] (trước đó mô tả mâu thuẫn [0,1;1,5] vs âm) |
| Viz/giải thích gradient teo → degradation | flagged→labeled | Lập luận gradient qua Jacobian I+∂F/∂x là của He et al. 2016 (Identity Mappings), KHÔNG có trong 2015 — và 2015 còn nói degradation khó có thể do vanishing gradient. Đã gắn nhãn trong goal, constraints và deep-dive. Cũng nêu: phân tích 2016 chính xác cho pre-activation; khối gốc có ReLU sau phép cộng (cả pseudo-code) nên chỉ gần đúng |
| Jacobian I+∂F/∂x, tích chứa số hạng identity | OK | ∏(I+J_i)=I+ΣJ_i+… ; đúng khi không có ReLU sau cộng |
| Transformer giữ residual quanh mọi sub-layer + LayerNorm | OK | Vaswani 2017 §3.1: LayerNorm(x+Sublayer(x)), cite ResNet [11]. Đã thêm công thức & trích dẫn |
| "Mỗi layer Transformer có 2 residual; không có chúng LLM sẽ rất khó train" | fixed | 2 residual đúng cho decoder-only (decoder encoder-decoder gốc có 3). Vế "khó train" là suy luận, không phải kết quả của bài ResNet → đã gắn nhãn |
| GPT-3 96 layer | OK | GPT-3 Table 2.1 |
| Quiz 4 "dễ hơn nhiều" | fixed | đổi thành giả thuyết của tác giả |

## Đề xuất cập nhật sources.md (Ch.3 — ResNet) — chưa sửa
- Thêm: "BN đảm bảo plain net có forward/backward signal khỏe; tác giả cho degradation khó có thể do vanishing gradient" — §4.1.
- Thêm: Table 3 (34-layer: plain 28,54; A 25,03; B 24,52; C 24,19; ResNet-50/101/152: 22,85/21,75/21,43 top-1) — Table 3.
- Thêm: FLOPs 50-layer 3,8 tỉ; 152-layer 11,3 tỉ vs VGG-16/19 15,3/19,6 tỉ — §4.1.
- Sửa dòng CIFAR: 6,43% = best of 5 (mean 6,61±0,16); 1202-layer train error <0,1%.
- Thêm dòng nguồn ngoài: gradient/Jacobian analysis = He et al. 2016 (arXiv:1603.05027), không thuộc bài 2015.
- 00-home.md dòng 72 ("cho phép train mạng 152 layer"): OK, không cần sửa.
