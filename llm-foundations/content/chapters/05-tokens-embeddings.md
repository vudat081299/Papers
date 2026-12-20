---
id: "05"
slug: tokens-embeddings
nav_title: "Tokenization & Embedding"
subtitle: "Biến chữ thành số: cắt thành mảnh, rồi đổi mỗi mảnh thành một vector"
stars: { "Tokenization": 5, "Embedding": 5 }
concepts: [Token, Tokenization, Tokenizer, Vocabulary, BPE, Subword, Token ID, Embedding, Embedding Matrix, One-hot Vector, Cosine Similarity, Word2Vec]
papers: [BPE]
prev: gan
next: transformer
---

# Tokenization & Embedding {#title}

> Câu hỏi của bài: **Mạng chỉ hiểu số. Làm sao đưa câu "Hà Nội là thủ đô" vào mạng?**

## TL;DR {#tldr}

Bước 1 — [[Tokenization]]: cắt văn bản thành các mảnh nhỏ gọi là [[Token|token]] (có thể là cả từ, một phần từ, hay một ký tự), mỗi token có một số thứ tự ([[Token ID|token ID]]) trong một "từ điển" cố định ([[Vocabulary|vocabulary]]). Bước 2 — [[Embedding]]: đổi mỗi ID thành một dãy số (vector) mà mạng học được, sao cho các token có nghĩa gần nhau thì vector gần nhau.

**Ví dụ đời thường:** thư viện. Tokenization giống việc chia sách thành các trang và đánh số trang; embedding giống việc gắn cho mỗi trang một "toạ độ" trên bản đồ thư viện — trang về cùng chủ đề thì đặt gần nhau. *Giới hạn:* trong LLM, "bản đồ" có hàng nghìn chiều chứ không phải 2 chiều, và vị trí được **học** ra chứ không do thủ thư sắp.

## Trực giác {#intuition}

### Vì sao không cắt theo từ? Cũng không theo ký tự? {#why-subword}

- **Theo từ:** từ điển phải chứa mọi từ → quá lớn, và gặp từ mới (tên riêng, từ lóng, lỗi chính tả) thì bó tay — gọi là từ ngoài từ điển ([[OOV]]).
- **Theo ký tự:** từ điển nhỏ (vài trăm ký tự), không bao giờ gặp OOV, nhưng câu trở nên rất dài, mạng phải tự ghép chữ thành nghĩa từ đầu → tốn tính toán.
- **Theo [[Subword|subword]] (mảnh từ):** từ phổ biến giữ nguyên ("the"), từ hiếm cắt thành mảnh quen ("lower" → "low" + "er"). Cân bằng giữa hai cách trên. [[BPE]] là thuật toán tạo ra các mảnh này.

### BPE: gộp cặp xuất hiện nhiều nhất {#bpe}

Ý tưởng: bắt đầu từ ký tự, **lặp lại**: đếm mọi cặp ký hiệu đứng cạnh nhau, gộp cặp xuất hiện nhiều nhất thành một ký hiệu mới. Mỗi lần gộp thêm một mục vào từ điển.

Ví dụ đồ chơi lấy từ đoạn mã Algorithm 1 của bài báo BPE (Sennrich et al.; hình 1 của bài dùng một từ điển nhỏ khác, {low, lowest, newer, wider}): từ và số lần xuất hiện — *low* ×5, *lower* ×2, *newest* ×6, *widest* ×3. Ký hiệu `</w>` đánh dấu cuối từ.

| Lần gộp | Cặp được gộp | Số lần xuất hiện | Kết quả (các từ sau khi gộp) |
|---|---|---|---|
| 0 | — | — | `l o w </w>` · `l o w e r </w>` · `n e w e s t </w>` · `w i d e s t </w>` |
| 1 | e + s → `es` | 9 (6 newest + 3 widest) | `n e w es t </w>`, `w i d es t </w>` |
| 2 | es + t → `est` | 9 | `n e w est </w>`, `w i d est </w>` |
| 3 | est + `</w>` → `est</w>` | 9 | `n e w est</w>`, `w i d est</w>` |
| 4 | l + o → `lo` | 7 (5 + 2) | `lo w </w>`, `lo w e r </w>` |
| 5 | lo + w → `low` | 7 | `low </w>`, `low e r </w>` |
| 6 | n + e → `ne` | 6 | `ne w est</w>` |
| 7 | ne + w → `new` | 6 | `new est</w>` |
| 8 | new + est`</w>` → `newest</w>` | 6 | `newest</w>` |
| 9 | low + `</w>` → `low</w>` | 5 | `low</w>` |
| 10 | w + i → `wi` | 3 | `wi d est</w>` |

(Khi nhiều cặp hoà số lần, chọn cặp gặp trước khi quét các từ theo thứ tự liệt kê, từ trái sang phải — quy tắc của đoạn mã trong bài báo; đã chạy lại bằng Python.)

**Dùng từ điển đã học để cắt từ mới:** một từ chưa từng thấy vẫn cắt được thành các mảnh đã biết: tách thành ký tự rồi áp lần lượt các luật gộp. Ví dụ "lower" sau 10 lần gộp ở bảng trên → `low e r </w>`. (Bài báo, với từ điển hình 1 {low, lowest, newer, wider}, cho "lower" → "low er·", vì ở đó luật `e r` đã được học.) Chỉ còn "không biết" nếu gặp ký tự chưa từng xuất hiện khi học (chú thích 3 của bài báo); byte-level BPE (mục Deep dive) tránh được chuyện này.

### Token ID {#token-id}

Sau khi có từ điển, mỗi token gán một số nguyên. Câu → dãy số. Ví dụ minh hoạ (ID tự đặt, không phải của tokenizer thật):

| Token | `Hà` | ` Nội` | ` là` | ` thủ` | ` đô` |
|---|---|---|---|---|---|
| ID | 1012 | 2045 | 87 | 3310 | 4721 |

Tokenizer thật có thể cắt tiếng Việt thành nhiều mảnh hơn (ví dụ chữ có dấu bị tách thành nhiều byte), nhất là khi dữ liệu học tokenizer ít tiếng Việt — tuỳ từng tokenizer. Vì vậy cùng một nội dung, số token có thể khác nhau giữa các ngôn ngữ — ảnh hưởng chi phí và độ dài ngữ cảnh.

```viz
id: bpe-stepper
title: "BPE từng bước"
goal: Thấy BPE chỉ là "đếm cặp – gộp cặp nhiều nhất – lặp lại"; từ điển lớn dần và từ được cắt ngắn dần.
draw: |
  Trái: danh sách từ, mỗi từ là chuỗi ô ký hiệu (chip), kèm "×tần suất". Ô vừa được gộp nhấp nháy.
  Giữa: bảng đếm cặp (pair, count) sắp giảm dần; cặp thắng được tô màu; các cặp hoà ghi "hoà".
  Phải: danh sách luật gộp đã học (merge rules) theo thứ tự + kích thước vocabulary hiện tại (= số ký tự gốc + số lần gộp).
  Dưới: ô nhập một từ để thử cắt bằng các luật đã học (mặc định "lower").
controls:
  - Nút Step / Back / Reset ; slider số lần gộp 0..10
  - Select corpus: "Sennrich toy" (mặc định: low×5, lower×2, newest×6, widest×3) | "Tiếng Việt không dấu đồ chơi" (nha×4, nhanh×3, nhan×2)
  - Ô nhập từ để cắt
compute: |
  Biểu diễn mỗi từ là chuỗi ký tự + "</w>". Lặp:
    pairs = đếm (s_i, s_{i+1}) với trọng số = tần suất từ, theo thứ tự quét từ trên xuống, trái sang phải (dùng Map giữ thứ tự chèn)
    best = cặp có count lớn nhất; hoà → cặp được chèn vào Map trước
    thay mọi lần xuất hiện liền kề (s_i, s_{i+1}) == best bằng ký hiệu ghép
  Cắt từ mới: bắt đầu từ ký tự + "</w>", áp các luật theo đúng thứ tự đã học.
  Kiểm (Sennrich toy): thứ tự gộp = es, est, est</w>, lo, low, ne, new, newest</w>, low</w>, wi. Cắt "lower" sau 10 lần gộp → [low, e, r, </w>].
  Kiểm (tiếng Việt đồ chơi, 6 lần gộp): n+h (12), nh+a (9), nha+</w> (4), nha+nh (3), nhanh+</w> (3), nha+n (2) — "nh" (phụ âm ghép) được học đầu tiên.
notice: Cặp phổ biến được gộp trước; đuôi "est" chung cho newest/widest được học sớm; từ mới vẫn cắt được.
constraints: Corpus tiếng Việt chỉ là đồ chơi để thử; không đại diện cho tokenizer thật.
alt: Bảng 10 lần gộp ở mục "BPE" mô tả đầy đủ.
```

### Embedding: mỗi token thành một điểm trong không gian {#embedding}

Một ID như 4721 không mang nghĩa — 4721 không "gần" 4720 về nghĩa. Ta cần cách biểu diễn mà **khoảng cách phản ánh nghĩa**. Embedding gán cho mỗi token một vector, ví dụ 2 chiều để vẽ được:

| Từ | vector (đồ chơi, tự đặt) |
|---|---|
| vua (king) | (3, 3) |
| nữ hoàng (queen) | (3, 1) |
| đàn ông (man) | (1, 3) |
| phụ nữ (woman) | (1, 1) |
| quả táo (apple) | (−2, −1) |

Ở ví dụ này trục ngang giống "mức hoàng gia", trục dọc giống "mức nam tính". Phép tính nổi tiếng: vua − đàn ông + phụ nữ $=(3,3)-(1,3)+(1,1)=(3,1)$ = nữ hoàng.

**Đo độ giống bằng [[Cosine Similarity|cosine similarity]]** (góc giữa hai vector): $\cos(\text{vua},\text{nữ hoàng})=0{,}894$ (gần), $\cos(\text{vua},\text{táo})=-0{,}949$ (ngược hướng).

**Rất quan trọng:** vector ở đây do chúng tôi đặt tay để minh hoạ. Trong mô hình thật, vector có hàng trăm đến hàng nghìn chiều (GPT-3: 12.288), được **học bằng gradient descent** cùng phần còn lại của mạng, và các chiều thường không có nghĩa rõ ràng như "hoàng gia".

```viz
id: embedding-space
title: "Không gian embedding 2D và phép tính analogy"
goal: Thấy từ gần nghĩa nằm gần nhau; phép cộng trừ vector có thể "chuyển" một thuộc tính; cosine đo góc.
draw: |
  Mặt phẳng [−4,5]×[−3,5] có lưới. 5 điểm có nhãn (vua, nữ hoàng, đàn ông, phụ nữ, quả táo) đặt tại toạ độ bảng trên.
  Khi chọn analogy: vẽ mũi tên A→B (ví dụ đàn ông→vua) và mũi tên song song cùng độ dài bắt đầu từ C (phụ nữ); điểm đích đánh dấu ★.
  Bảng bên: cosine và khoảng cách Euclid từ ★ tới mọi từ, sắp xếp; có toggle "loại trừ các từ đầu vào".
controls:
  - Select A, B, C từ 5 từ (mặc định A=đàn ông, B=vua, C=phụ nữ: tính B − A + C)
  - Kéo-thả điểm để đổi vector (cập nhật bảng ngay)
  - Toggle "loại trừ từ đầu vào khỏi kết quả gần nhất"
compute: |
  target = v[B] − v[A] + v[C]
  cos(u,v) = (u·v)/(‖u‖‖v‖) ; dist = ‖u − v‖
  Kiểm: target = (3,1); cos với nữ hoàng = 1.000, vua = 0.894, phụ nữ = 0.894, đàn ông = 0.600, quả táo = −0.990.
notice: Analogy chính xác chỉ vì dữ liệu đặt tay "song song hoàn hảo". Kéo lệch một điểm → kết quả không còn đúng tuyệt đối. Trong embedding thật, phải loại các từ đầu vào thì analogy mới thường cho đúng.
constraints: 2 chiều, vector đặt tay — chỉ minh hoạ hình học, không phải dữ liệu học được.
alt: Bảng vector và các giá trị cosine trong mục "Embedding".
```

## Cách hoạt động {#mechanism}

```steps
- step: "Huấn luyện tokenizer (1 lần, trước khi train mô hình): chạy BPE trên kho văn bản lớn đến khi từ điển đạt kích thước V (ví dụ ~50.000)."
- step: "Mã hoá: văn bản → chuỗi token → chuỗi ID x_1..x_n (mỗi ID trong 0..V−1)."
- step: "Tra bảng embedding: mỗi ID x_t lấy hàng thứ x_t của ma trận E (kích thước V × d_model) → vector e_t."
- step: "(Thêm thông tin vị trí — chương 06.) Chuỗi vector đi vào Transformer."
- step: "Ở đầu ra, mô hình cho xác suất trên V token; chọn ID → giải mã ngược thành chữ."
```

**Embedding là tra hàng ma trận (tương đương nhân one-hot):**

$$\mathbf e_t = E[x_t,:] = \mathbf o_{x_t}^\top E,\qquad E\in\mathbb R^{V\times d_{model}}$$

Đọc là: $x_t$ là ID của token thứ $t$; $E$ là [[Embedding Matrix|ma trận embedding]] có $V$ hàng (mỗi token một hàng) và $d_{model}$ cột (số chiều của vector); $\mathbf o_{x_t}$ là [[One-hot Vector|vector one-hot]] (toàn 0, riêng vị trí $x_t$ bằng 1). Nhân one-hot với $E$ chỉ là lấy ra một hàng — nên trong code ta tra bảng trực tiếp cho rẻ.

**Cosine similarity:**

$$\cos(\mathbf u,\mathbf v)=\frac{\mathbf u\cdot\mathbf v}{\|\mathbf u\|\,\|\mathbf v\|}\in[-1,1]$$

Đọc là: tích vô hướng chia cho tích độ dài; 1 = cùng hướng, 0 = vuông góc, −1 = ngược hướng.

**Embedding được học thế nào?** Các hàng của $E$ chỉ là parameter như mọi weight khác. Khi train mô hình (ví dụ đoán token tiếp theo — ch.07), gradient chảy ngược tới đúng những hàng của các token xuất hiện trong batch và chỉnh chúng (khi embedding đầu vào không dùng chung với layer đầu ra). Token xuất hiện trong ngữ cảnh giống nhau nhận gradient giống nhau → vector dần gần nhau.

## Chi tiết cho người muốn đào sâu {#deep-dive .collapsible}

**BPE (pseudo-code của Sennrich et al., Algorithm 1, rút gọn):**

```python
import re, collections
def get_stats(vocab):
    pairs = collections.defaultdict(int)
    for word, freq in vocab.items():
        s = word.split()
        for i in range(len(s) - 1):
            pairs[s[i], s[i + 1]] += freq
    return pairs
def merge_vocab(pair, v_in):
    bigram = re.escape(' '.join(pair))
    p = re.compile(r'(?<!\S)' + bigram + r'(?!\S)')
    return {p.sub(''.join(pair), w): f for w, f in v_in.items()}
vocab = {'l o w </w>': 5, 'l o w e r </w>': 2, 'n e w e s t </w>': 6, 'w i d e s t </w>': 3}
for _ in range(10):
    pairs = get_stats(vocab); best = max(pairs, key=pairs.get)
    vocab = merge_vocab(best, vocab)
```

**Biến thể dùng trong LLM:**
- **Byte-level BPE** (GPT-2/GPT-3): bắt đầu từ 256 byte thay vì ký tự Unicode → mọi chuỗi đều mã hoá được, không cần token "không biết". GPT-2/GPT-3 có vocabulary 50.257 token (kiến thức chung về GPT-2, gồm 256 byte + 50.000 lần gộp + 1 token đặc biệt; không phải từ bài BPE; bài GPT-3 chỉ ghi dùng cùng "reversible tokenization" như GPT-2).
- **WordPiece** (BERT; Transformer gốc dùng word-piece 32.000 cho EN-FR): chọn cặp gộp theo mức tăng likelihood thay vì tần suất thô. *(Mô tả WordPiece, Unigram và SentencePiece dưới đây là kiến thức chung ngoài các bài báo của khoá.)*
- **Unigram LM / SentencePiece:** bắt đầu từ từ điển lớn rồi tỉa bớt theo xác suất; SentencePiece xử lý dấu cách như ký tự thường (hữu ích cho ngôn ngữ không tách từ bằng dấu cách).
- Số liệu trong khoá: Transformer gốc — BPE ~37.000 token dùng chung Anh–Đức; GPT-1 — BPE 40.000 lần gộp.

**Kích thước và chi phí:** ma trận embedding GPT-3 175B: $50{.}257\times12{.}288\approx617{,}6$ triệu parameter (~0,35% tổng). Nhiều mô hình **chia sẻ weight** giữa embedding đầu vào và layer softmax đầu ra (Transformer gốc, GPT-1: $P(u)=\mathrm{softmax}(h_nW_e^\top)$).

**Trade-off kích thước vocabulary $V$:** $V$ lớn → chuỗi ngắn hơn (rẻ attention, ngữ cảnh "chứa" nhiều chữ hơn) nhưng ma trận embedding/softmax lớn và token hiếm ít được học. $V$ nhỏ → ngược lại.

**Hệ quả kỳ lạ của tokenization (thực hành):** mô hình "nhìn" token chứ không nhìn chữ cái → các tác vụ như đếm chữ cái trong một từ, đảo ngược chuỗi, số học với số dài thường được cho là khó hơn mong đợi một phần vì lý do này (không phải nguyên nhân duy nhất); cùng một từ có/không có dấu cách phía trước là hai token khác nhau.

**Tiền thân của embedding học được:** word2vec (Mikolov et al. 2013) và GloVe (2014) học embedding riêng từ ngữ cảnh đồng xuất hiện; phép analogy king − man + woman ≈ queen nổi tiếng từ word2vec (kiến thức chung ngoài các bài báo của khoá; nó chỉ đúng xấp xỉ, và thường phải loại các từ đầu vào khỏi kết quả). GPT-1 nhắc đến việc dùng word embedding pre-trained là bằng chứng sớm cho lợi ích của học không giám sát. Trong LLM, embedding được học **cùng** mô hình và vector của một token ở layer sâu còn phụ thuộc ngữ cảnh (sau attention, ch.06) — "contextual embedding".

## Lưu ý / hiểu lầm thường gặp {#pitfalls}

- **"1 token = 1 từ."** Nghe hợp lý vì ví dụ tiếng Anh thường như vậy. Thực tế một từ có thể là nhiều token (từ hiếm, tiếng Việt có dấu, số dài), và một token có thể gồm cả dấu cách phía trước.
- **"Token ID mang nghĩa."** ID chỉ là số thứ tự; nghĩa nằm ở vector embedding mà mô hình học.
- **"Phép analogy luôn đúng."** Với embedding thật, quan hệ chỉ *gần* song song; kết quả gần nhất thường lại là một trong các từ đầu vào (ví dụ "vua") nếu không loại trừ chúng. Analogy là xu hướng thống kê, không phải luật.
- **"Embedding là cố định cho mỗi từ."** Embedding *đầu vào* (hàng của $E$) cố định cho mỗi token; nhưng biểu diễn bên trong mô hình sau các layer attention thay đổi theo ngữ cảnh ("bank" bờ sông vs ngân hàng).
- **"Tokenizer được train cùng mô hình."** Thường thì không: tokenizer (BPE) được xây trước, cố định; chỉ embedding và phần còn lại mới học bằng gradient descent.

## Bài báo gốc {#papers}

Danh sách 10 bài báo chính không có bài riêng về tokenization/embedding; các bài dưới đây là **đọc thêm**.

**2016 · Neural Machine Translation of Rare Words with Subword Units** (đọc thêm)
- **Tác giả:** Rico Sennrich, Barry Haddow, Alexandra Birch (ACL 2016)
- **Link:** https://arxiv.org/abs/1508.07909
- **Vấn đề:** dịch máy dùng từ điển từ cố định, không dịch được từ hiếm/từ mới.
- **Ý tưởng chính:** chuyển thuật toán nén BPE thành cách học các đơn vị subword; mạng làm việc trên chuỗi subword.
- **Kết quả:** dịch được từ mới qua các mảnh quen; ví dụ từ OOV "lower" được tách "low er·" (từ điển hình 1); tốt hơn baseline back-off dictionary tới 1,1 BLEU (EN→DE) và 1,3 BLEU (EN→RU).
- **Vì sao quan trọng với LLM:** BPE (dạng byte-level) là tokenizer của GPT-2, GPT-3 và nhiều LLM khác.

**Liên quan trong danh sách chính:** Transformer 2017 (§5.1: BPE 37K / word-piece 32K), GPT-1 2018 (§4.1: BPE 40.000 merges; embedding token $W_e$ và embedding vị trí $W_p$ được học).

## Bảng dữ liệu {#tables}

| Mô hình | Tokenizer | Kích thước vocabulary | $d_{model}$ (số chiều embedding) | Nguồn |
|---|---|---|---|---|
| Transformer (EN-DE) | BPE dùng chung | ~37.000 | 512 (base) / 1024 (big) | Transformer §5.1, Table 3 |
| Transformer (EN-FR) | word-piece | 32.000 | 512 / 1024 | Transformer §5.1 |
| GPT-1 | BPE | 40.000 merges | 768 | GPT-1 §4.1 |
| GPT-3 175B | byte-level BPE (như GPT-2) | 50.257 (kiến thức chung) | 12.288 | GPT-3 §2.1, Table 2.1 |

| Cách cắt | Kích thước từ điển | Độ dài chuỗi | OOV |
|---|---|---|---|
| Theo từ | rất lớn | ngắn | có |
| Theo ký tự | nhỏ | rất dài | không |
| Subword (BPE) | vừa (chọn được) | vừa | không (byte-level) / hiếm |

## Tự kiểm tra {#quiz}

1. Trong ví dụ BPE, vì sao cặp `e s` được gộp đầu tiên?
   **Đáp án:** nó xuất hiện 9 lần (6 trong newest + 3 trong widest) — nhiều nhất, hoà với `s t` và `t </w>`; quy tắc hoà chọn cặp gặp trước.
2. Ma trận embedding có $V=50{.}000$, $d_{model}=768$. Bao nhiêu parameter?
   **Đáp án:** $38{.}400{.}000$ (38,4 triệu).
3. Trắc nghiệm: nhân vector one-hot của token ID 7 với ma trận $E$ cho ra: (A) tổng các hàng của $E$; (B) hàng thứ 7 của $E$; (C) cột thứ 7; (D) số 7.
   **Đáp án:** B. **Giải thích:** one-hot chỉ có 1 ở vị trí 7 nên "chọn" đúng hàng đó; A là nhân với vector toàn 1; C sai chiều.
4. Tính cosine của $(1,0)$ và $(0,2)$.
   **Đáp án:** 0 — vuông góc; độ dài khác nhau không ảnh hưởng cosine.
5. Vì sao byte-level BPE không bao giờ gặp token "không biết"?
   **Đáp án:** mọi văn bản đều là chuỗi byte, và 256 byte đơn đều nằm trong từ điển từ đầu.

## Kết nối {#connections}

- **Trước (01–02):** vector, ma trận weight, học bằng gradient — embedding chỉ là thêm một ma trận weight.
- **Tiếp theo (06):** mỗi token giờ là một vector, nhưng vector của "đô" chưa biết nó đứng sau "thủ". Self-attention cho các vector "nhìn" nhau để hiểu ngữ cảnh.
- **Về sau (07):** layer cuối biến vector thành xác suất trên cả vocabulary để đoán token tiếp theo; (10): số token quyết định kích thước KV cache.
