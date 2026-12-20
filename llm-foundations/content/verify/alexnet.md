# Fact-check: AlexNet (Krizhevsky, Sutskever, Hinton, NIPS 2012)

| Claim (03-cnn-resnet.md) | Verdict | Evidence |
|---|---|---|
| Tên, tác giả, NIPS 2012 | OK | trang đầu |
| 1,2 triệu ảnh train, 1000 lớp | OK | §2 |
| 5 conv + 3 FC, 60M param, 650.000 neuron, softmax 1000 | OK | Abstract |
| 2 GPU GTX 580 3GB, 5–6 ngày | OK | §1, §5 |
| ReLU nhanh ~6 lần (CIFAR-10, 4 layer, 25% train error) | OK | Fig.1 |
| Dropout p=0,5, 2 FC đầu | OK | §4.2 |
| ILSVRC-2012 top-5 15,3% vs 26,2% | fixed | 15,3% là ensemble 7 CNN (Table 2); 1 CNN = 18,2% val. Đã thêm chú thích |
| ILSVRC-2010 37,5%/17,0%; "trước đó tốt nhất 45,7%/25,7%" | fixed | Table 1: thắng cuộc thi 47,1/28,2; 45,7/25,7 là tốt nhất đã công bố. Đã làm rõ |
| "Dữ liệu lớn đủ để mạng to không học thuộc" | fixed | §1/§4: overfitting vẫn "significant problem" dù 1,2M ảnh. Đã sửa |
| Pre-train/fine-tune "cùng tinh thần GPT" | fixed | §6, §7: là supervised pre-train; bài báo không dùng unsupervised pre-training. Đã thêm |
| Kiến trúc §3.5 (96×11×11×3 s4, 256×5×5×48, 384×3×3×256, 384×3×3×192, 256×3×3×192, FC 4096) | OK | §3.5 |
| 96·11·11·3 = 34.848 weight | OK | tính lại |
| 224 vs 227 không nguyên | OK | (224−11)/4+1=54,25; tính lại; bài báo ghi 224 |
| Overlapping pooling z=3,s=2: −0,4/−0,3 | OK | §3.4 |
| LRN −1,4/−1,2 | OK | §3.3 |
| SGD 128, momentum 0,9, wd 5e-4, lr 0,01 ÷10 ×3, ~90 epoch | OK | §5 |
| Augmentation: crop 224 từ 256 + lật; PCA màu | OK | §4.1 |
| 2/7 CNN pre-train Fall 2011 (15M ảnh, 22K lớp) | OK | §6, Table 2 (lưu ý: thêm conv layer thứ 6) |
| Table 2 số liệu (18,2; 16,4; 16,6; 15,3) | OK | Table 2 |
| Bảng ILSVRC: 28,2 / 25,7 / 26,2 / 15,3 | OK | Table 1, §6 |
| "AlexNet là CNN lớn đầu tiên thắng trên ImageNet nhờ GPU…" | flagged (nhẹ) | Cireşan et al. đã train CNN trên GPU trước (ref [5]); câu đã giới hạn "trên ImageNet", chấp nhận được |
| "~26%" cho phương pháp thủ công | OK (xấp xỉ) | 28,2/25,7/26,2 |

Đề xuất sources.md: ghi rõ 15,3% = ensemble 7 CNN (2 pre-train), 1 CNN = 18,2% val; thêm dòng 47,1%/28,2% (Table 1) cho "thắng cuộc thi 2010" và 45,7%/25,7% = "tốt nhất đã công bố".
