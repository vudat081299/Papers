# Verify: RHW86 + ch.01 Neural Network + ch.02 Learning
Phương pháp: PDF 1986 không tải được → đối chiếu qua nguồn thứ cấp (mục E); mọi số tính lại bằng `tools/numbers/ch01.py`, `ch02.py`.

## A. Claims gắn với bài 1986 (RHW86)
| Claim | Verdict | Ghi chú |
|---|---|---|
| Unit logistic, x_j=Σ y_i w_ji, E=½ΣΣ(y−d)², backward, Δw=−ε∂E/∂w, momentum | added (flagged) | Thêm vào mục Bài báo gốc, nhãn "tóm tắt từ kiến thức chuẩn, chưa đối chiếu PDF" |
| Ví dụ symmetry / family trees | OK, softened | Không nêu số unit cụ thể (24 input, 6-unit, 2 hidden) vì chưa đối chiếu PDF |
| Local minima hiếm gặp | added (cautious) | |
| "không ai biết cách huấn luyện hidden unit" | fixed | overclaim → "chưa có thủ tục được áp dụng rộng rãi" |
| 1986 không phát minh backprop; Linnainmaa 1970, Werbos 1974 | OK, refined | Werbos 1974 thesis, áp dụng cho NN rõ hơn 1982; gắn nhãn chưa đối chiếu |
| Ghi chú nguồn | fixed | dùng đúng nhãn |

## B. Toán / số (tính lại bằng Python)
| Mục | Verdict | Bằng chứng |
|---|---|---|
| Neuron đi chơi: z, σ, 4 tình huống, bias +0,5 → 0,646 | OK | khớp |
| XOR 2 hidden ReLU, y=h1−2h2 | OK | bảng đúng; y=h1−h2 cho (1,1)→1 (sai) như quiz |
| 1 neuron không giải XOR | OK | brute-force lưới 61³: tối đa 3/4 |
| Softmax(2,1,0,1)=(0,659;0,242;0,099); 784→128→10=101.770 | OK | |
| σ′≤0,25; tanh′; ReLU′; GELU min≈−0,17; Xavier/He; Cybenko/Leshno | OK | |
| GD (w−3)²: 1,71; 3,000; 2,50; −9,90 | OK | 1,7086; 3,0000; 2,4967; −9,8995 |
| Ngưỡng η | fixed | thiếu η=1 (hệ số −1, dao động mãi) và vùng dao động 0,5<η<1 → đã bổ sung |
| Line fit: 29,725; 0,862; 0,0753; 0,0463; 0,0206; OLS (1,94; 0,15) | OK | sau 200 bước w,b=1,93; 0,17 |
| Backprop 1 neuron (0,6; 0,6457; 0,0628; −0,3543; 0,2288; −0,0811; 0,881; −0,119; 0,0506; finite-diff) | OK | |
| Quiz 3: 1,4; 0,802; −0,0314; −0,0628 | OK | |
| 2-layer ReLU: 1, −1, 4, −4, −4, 4, 8 | OK | |
| Chain rule theo layer; code NumPy; Kaplan 6N | OK | |
| Hyperparameter AlexNet/Transformer/GPT-1 | OK (kiến thức chuẩn; chương khác kiểm) | |

## C. Lịch sử
McCulloch–Pitts 1943, Rosenblatt 1958: OK. Minsky–Papert 1969: OK, diễn đạt lại "perceptron một layer, XOR là ví dụ" (không quy hết cho XOR). Linnainmaa/Werbos: OK với nhãn thận trọng.

## D. Đề xuất cho sources.md (không sửa theo luật)
- Ch.2: thêm "công thức chi tiết (logistic, E=½ΣΣ, momentum α), symmetry/family trees: kiến thức chuẩn, chưa đối chiếu PDF; số unit cụ thể chưa khẳng định".
- Thêm nguồn "kiến thức chung": Minsky–Papert 1969, McCulloch–Pitts 1943, Rosenblatt 1958, Linnainmaa 1970, Werbos 1974/1982.
- Ghi script verify cho ch.01–02.

## E. Đối chiếu RHW86 qua nguồn thứ cấp
| Điều trên trang | Nguồn thứ cấp | Verdict |
|---|---|---|
| Thủ tục chỉnh weight, hidden unit học đặc trưng có ý nghĩa | abstract qua WebSearch; Schmidhuber 2015 §5.5 | OK |
| Momentum | Wikipedia *Stochastic gradient descent* | OK |
| Cây gia phả, mã hoá phân tán | lời Hinton trích ở arXiv:2212.08989 | OK |
| Symmetry với rất ít hidden unit; local minima hiếm khi thành vấn đề | bản tóm tắt của WebSearch | khớp, nguồn yếu |
| Dạng in của các phương trình (logistic, $x_j$, $E$, ε, α) | không có | **cần bản gốc** |

Quiz 3 ch.02: phương án "gấp đôi" ghi 0.162 (2 × 0.08107 = 0.1621; bản cũ 0.1622 là nhân số đã làm tròn).
