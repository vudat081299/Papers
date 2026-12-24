# Cryptography

Component đặc thù cho trang dạy mật mã. Trang gắn kit như thường, thêm hai dòng:

```html
<link rel="stylesheet" href="../common/ui/fields/cryptography/kit.css">
<script src="../common/ui/fields/cryptography/kit.js"></script>
```

- Chỉ để dạy học: AES, SHA-256, RSA ở đây viết cho dễ xem từng bước, không chống tấn công kênh kề. Đừng dùng cho sản phẩm thật; sản phẩm thật dùng WebCrypto hoặc thư viện đã kiểm định.
- Mỗi component là `figure.k-viz` + class của nó + dữ liệu trong `<script type="application/json">`. Khung, giữ chỗ, báo lỗi: [Figures from data](../../README.md#data-figure).
- Trong file nội dung JSON: khối `{"type": "data-figure", "name": "crypto-aes", …}`.
- Đổi màu: [Recolouring figures](../../README.md#recolour).
- Phần tính nằm ở `js/calc.js`, không đụng tới trang. Sửa nó, hoặc sửa số trong ví dụ, thì chạy `node common/ui/fields/cryptography/tools/check.cjs`.

## Components <!-- #components -->

### XOR rows — `css/xor.css`, `js/xor.js` <!-- #xor -->

Demo: [kits/cryptography.html#xor](../../../../kits/cryptography.html#xor)

Hàng byte thẳng cột, tính XOR thật: one-time pad, dùng lại khoá, sửa bản mã. Bấm một cột để xem từng bit.

```html
<figure class="k-viz k-crypto-xor">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">XOR rows</span>One-time pad</h3></header>
  <script type="application/json">
  { "rows": [
      {"id": "m", "label": "Message", "text": "HELLO", "editable": true},
      {"id": "k", "label": "Key", "random": true},
      {"id": "c", "label": "Ciphertext", "xor": ["m", "k"]} ] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `rows[]` | mỗi hàng `id`, `label` và một trong ba: `text`, `hex`, `random: true` (hiện nút `New key`) |
| `rows[].xor` | mảng id của các hàng phía trên: hàng này là kết quả XOR của chúng |
| `rows[].editable` | ô nhập để sửa hàng |
| `rows[].repeat` | lặp khoá ngắn cho đủ dài |
| `rows[].overlap` | chỉ XOR phần chung khi hai hàng dài khác nhau |
| `show` | `hex` hoặc `text` |
| `at`, `hot` | byte mở sẵn (từ 0); id hàng cần tô nổi, mặc định hàng kết quả cuối |

- Tối đa 48 byte một hàng, 8 hàng.

### Block cipher modes — `css/modes.css`, `js/modes.js` <!-- #modes -->

Demo: [kits/cryptography.html#modes](../../../../kits/cryptography.html#modes)

ECB, CBC, CTR, GCM với AES thật: lật một bit rồi xem khối nào đổi; hoặc mã hoá một ảnh để thấy ECB lộ hình.

```html
<figure class="k-viz k-crypto-modes">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Block cipher modes</span>Flip a bit</h3></header>
  <script type="application/json">
  { "text": "SEND 100 TO BOB. SEND 900 TO EVE", "key": "2b7e151628aed2a6abf7158809cf4f3c",
    "iv": "000102030405060708090a0b0c0d0e0f", "mode": "CBC", "flip": 1 }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `text` hoặc `hex` | thông điệp, 17 tới 95 byte |
| `key` | 16, 24 hoặc 32 byte, viết hex |
| `iv` | 16 byte hex: IV của CBC, bộ đếm đầu của CTR |
| `nonce`, `aad` | cho GCM: 12 byte hex (mặc định 12 byte đầu của `iv`), chữ đi kèm chỉ xác thực |
| `modes`, `mode` | các chế độ được chọn; chế độ mở sẵn |
| `direction` | `encrypt` hoặc `decrypt` |
| `flip`, `bit` | khối (từ 1) và bit (từ 0) bị lật sẵn |
| `image`, `width` | đường dẫn ảnh cùng trang web thay cho `text`; bề rộng tính bằng điểm ảnh, mặc định 160 |

- ECB, CBC đệm PKCS#7, nên thông điệp dài tròn khối có thêm một khối; ở CTR, GCM khối ấy không có và nút của nó mờ đi. Ảnh: ECB, CBC, CTR; ảnh ít màu, mảng phẳng lộ rõ nhất.

### AES state — `css/aes.css`, `js/aes.js` <!-- #aes -->

Demo: [kits/cryptography.html#aes](../../../../kits/cryptography.html#aes)

Trạng thái 4 × 4 trước và sau từng bước của từng vòng, đúng FIPS 197. Bấm một ô để xem phép tính của nó.

```html
<figure class="k-viz k-crypto-aes">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">AES state</span>AES-128</h3></header>
  <script type="application/json">
  { "key": "2b7e151628aed2a6abf7158809cf4f3c", "input": "3243f6a8885a308d313198a2e0370734", "round": 1,
    "op": "MixColumns" }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `key` | 16, 24 hoặc 32 byte hex |
| `input` hoặc `text` | một khối: 16 byte hex, hoặc 16 ký tự |
| `round`, `op` | vòng và bước mở sẵn: `SubBytes`, `ShiftRows`, `MixColumns`, `AddRoundKey` |
| `cell` | `[hàng, cột]` chọn sẵn, từ 0 |

- Vòng 0 chỉ có `AddRoundKey`; vòng cuối không có `MixColumns`.

### Hash function — `css/hash.css`, `js/hash.js` <!-- #hash -->

Demo: [kits/cryptography.html#hash](../../../../kits/cryptography.html#hash)

SHA-256 thật. Hai cách xem: hiệu ứng tuyết lở giữa hai đầu vào; chuỗi khối Merkle–Damgård và length extension.

```html
<figure class="k-viz k-crypto-hash">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Hash function</span>One letter apart</h3></header>
  <script type="application/json">
  {"a": "Transfer 100 to Bob", "b": "Transfer 900 to Bob"}
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `a`, `b` | hai đầu vào, sửa được trong hình |
| `message` | dùng thay `a`, `b`: hiện các khối 64 byte và trạng thái chảy qua chuỗi |
| `secret`, `extend` | phần đầu bị che và phần kẻ tấn công nối thêm; có `extend` thì hiện nút `Length extension` |
| `view` | `extend`: mở sẵn cách xem ấy |

- `secret` + `message` + `extend` tối đa 230 byte.

### Modular arithmetic — `css/modular.css`, `js/modular.js` <!-- #modular -->

Demo: [kits/cryptography.html#modular](../../../../kits/cryptography.html#modular)

Cộng, nhân, luỹ thừa mod n trên mặt đồng hồ và trên trục k; kèm chu kỳ, phần tử sinh, nghịch đảo.

```html
<figure class="k-viz k-crypto-modular">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Modular arithmetic</span>Powers of 3</h3></header>
  <script type="application/json">
  {"n": [17, 23], "a": 3, "k": 5, "op": "power"}
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `n` | một số, hoặc mảng để chọn; từ 2 tới 101 |
| `a`, `k` | giá trị ban đầu của hai thanh trượt |
| `op` | `add`, `multiply`, `power` |
| `ops` | các phép được chọn |

### Public-key arithmetic — `css/pubkey.css`, `js/pubkey.js` <!-- #pubkey -->

Demo: [kits/cryptography.html#pubkey](../../../../kits/cryptography.html#pubkey)

RSA, Diffie–Hellman, ElGamal tính từng dòng với số nhỏ, kèm bảng Euclid mở rộng và bảng bình phương và nhân.

```html
<figure class="k-viz k-crypto-pubkey">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Public-key arithmetic</span>Small RSA</h3></header>
  <script type="application/json">
  {"scheme": "rsa", "p": 61, "q": 53, "e": 17, "m": 65}
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `scheme` | `rsa`, `dh`, `elgamal` |
| `p`, `q`, `e`, `m`, `task` | cho `rsa`; `task`: `encrypt` hoặc `sign` |
| `p`, `g`, `a`, `b` | cho `dh` |
| `p`, `g`, `x`, `r`, `m` | cho `elgamal`: `x` khoá bí mật, `r` số dùng một lần |
| `step` | dòng mở sẵn, từ 0 |

- Số nguyên tới 10^12; `p`, `q` của RSA tới 10^6. Người đọc sửa được số, số sai thì hình nói sai ở đâu và giữ kết quả cũ.

### Protocol — `css/protocol.css`, `js/protocol.js` <!-- #protocol -->

Demo: [kits/cryptography.html#protocol](../../../../kits/cryptography.html#protocol)

Thông điệp đi giữa hai tới bốn bên, và mỗi bên biết gì sau từng bước: trao đổi khoá, bắt tay TLS, chứng minh Sigma, kẻ đứng giữa.

```html
<figure class="k-viz k-crypto-protocol">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Protocol</span>A sealed reply</h3></header>
  <script type="application/json">
  { "parties": [
      {"id": "A", "name": "Alice"},
      {"id": "E", "name": "Eve", "listens": true},
      {"id": "B", "name": "Bob"} ], "steps": [
      {"from": "A", "to": "B", "send": ["nonce"]},
      {"from": "B", "to": "A", "name": "Reply", "send": ["report"], "sealed": "k"} ] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `parties[]` | `id`, `name`, `knows` (biết từ đầu), `listens: true` cho kẻ nghe lén |
| `public` | những gì ai cũng biết |
| `steps[]`, gửi | `from`, `to`, `send`, `name`; `sealed`: tên khoá, chỉ bên nhận và các id trong `opens` đọc được |
| `steps[]`, tính tại chỗ | `at`, `learn`; `at` là danh sách id khi nhiều bên cùng tính ra một thứ |
| `title`, `text` | lời của bước |
| `step` | bước mở sẵn, từ 0 |

- Chữ nhận chỉ số: `g^{ab}`, `k_e`. Tối đa 24 bước.

### Elliptic curve — `css/curve.css`, `js/curve.js` <!-- #curve -->

Demo: [kits/cryptography.html#curve](../../../../kits/cryptography.html#curve)

Cộng điểm trên y² = x³ + ax + b: trên số thực, trên trường hữu hạn, và dãy bội P, 2P, 3P… Kéo P, Q bằng chuột hoặc phím mũi tên.

```html
<figure class="k-viz k-crypto-curve">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Elliptic curve</span>Adding points</h3></header>
  <script type="application/json">
  {"a": -2, "b": 2, "p": 97, "P": [6, 20], "Q": [17, 82], "k": 7, "real": {"P": -1.6, "Q": 0.6}}
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `a`, `b` | hệ số, số nguyên từ −200 tới 200 |
| `p` | số nguyên tố từ 5 tới 199; bỏ thì chỉ có số thực |
| `P`, `Q` | điểm mod p; điểm không nằm trên đường cong thì hình báo và gợi ý vài điểm có thật |
| `real.P`, `real.Q` | hoành độ trên số thực, hoặc `[x, -1]` cho nửa dưới |
| `k` | số lần cộng ở cách xem `multiples` |
| `double` | `true`: mở sẵn 2P |
| `view`, `views` | `real`, `field`, `multiples` |

### Secret sharing — `css/shamir.css`, `js/shamir.js` <!-- #shamir -->

Demo: [kits/cryptography.html#shamir](../../../../kits/cryptography.html#shamir)

Shamir k trên n: góp đủ k mảnh thì nội suy Lagrange ra bí mật, thiếu một mảnh thì mọi giá trị vẫn có thể.

```html
<figure class="k-viz k-crypto-shamir">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Secret sharing</span>Any 3 of 5</h3></header>
  <script type="application/json">
  {"secret": 42, "k": 3, "n": 5, "p": 97, "coefficients": [7, 3], "use": [1, 3, 5]}
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `secret`, `k`, `n` | bí mật, số mảnh cần, số mảnh chia (tối đa 8) |
| `p` | số nguyên tố lớn hơn `secret` và `n`, tối đa 997 |
| `coefficients` | k − 1 hệ số; bỏ thì chọn ngẫu nhiên và có nút `New polynomial` |
| `use` | các mảnh đang góp, từ 1 |
| `names` | tên người giữ mảnh |
| `view` | `picture` hoặc `field` |
