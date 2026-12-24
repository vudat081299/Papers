# Statistics

Component đặc thù cho trang dạy xác suất, thống kê. Trang gắn kit như thường, thêm hai dòng:

```html
<link rel="stylesheet" href="../common/ui/fields/statistics/kit.css">
<script src="../common/ui/fields/statistics/kit.js"></script>
```

- Mỗi component là `figure.k-viz` + class của nó + dữ liệu trong `<script type="application/json">`. Khung, giữ chỗ, báo lỗi: [Figures from data](../../README.md#data-figure).
- Trong file nội dung JSON: khối `{"type": "data-figure", "name": "stat-tree", …}`.
- Histogram, box plot, scatter, cột, tròn: [Chart from data](../../README.md#chart) của bộ chung.
- Phần tính ở `js/calc.js`, so với scipy.stats: `node common/ui/fields/statistics/tools/check.cjs` (`-v`: sai số từng phân phối). Sửa công thức thì chạy lại. Đổi bộ tham số kiểm: sửa rồi chạy `tools/reference.py` (cần scipy) để ghi lại `tools/reference.json`.
- Số nhỏ hơn 0.0001 ở p-value viết `< 0.0001`. Ô gõ số nhận `0,05`, `0.05`, `3/8`, `5%`.
- Mô phỏng dùng hạt giống cố định: tải lại trang ra đúng các mẫu cũ.
- Lời quanh hình: p-value là xác suất gặp dữ liệu lệch ít nhất như đã thấy khi H₀ đúng, không phải xác suất H₀ đúng. Khoảng tin cậy đã tính xong thì hoặc chứa giá trị thật, hoặc không; muốn nói "xác suất 95%" về tham số thì dùng [Bayesian updating](#bayes).
- Số tự đặt thì ghi "Số minh hoạ" ở `figcaption`; số thật thì ghi nguồn.
- Đổi màu: [Recolouring figures](../../README.md#recolour).

## Components <!-- #components -->

### Probability tree — `css/tree.css`, `js/tree.js` <!-- #tree -->

Demo: [kits/statistics.html#tree](../../../../kits/statistics.html#tree)

Dùng cho biến cố nhiều bước: nhân dọc nhánh, cộng các lá, xác suất toàn phần, hỏi ngược bằng Bayes. Tối đa 12 nhánh mỗi chỗ rẽ.

```html
<figure class="k-viz k-stat-tree">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Probability tree</span>Two balls from an urn of five</h3></header>
  <script type="application/json">
  {
    "stages": ["First ball", "Second ball"],
    "tree": [{"label": "Red", "p": "3/5", "children": [{"label": "Red", "p": "2/4", "result": "Same colour"},
    {"label": "Blue", "p": "2/4", "result": "Different"}]},
    {"label": "Blue", "p": "2/5", "children": [{"label": "Red", "p": "3/4", "result": "Different"},
    {"label": "Blue", "p": "1/4", "result": "Same colour"}]}],
    "event": "Different"
  }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `tree` | danh sách nhánh: `label`, `p` (số `0.3` hoặc phân số `"3/10"`; bỏ trống ở đúng một nhánh trong nhóm thì nhận phần còn lại của 1), `children`, `result` |
| `result` | tên kết quả của lá, mặc định là `label`; nhiều lá trùng tên thì cộng lại được |
| `stages` | tên từng tầng |
| `event` | kết quả đang hỏi lúc mở trang |

- Mọi `p` viết bằng phân số thì tích và tổng cũng ra phân số.
- Các nhánh cùng gốc không cộng thành 1 thì hình báo lỗi ở đúng chỗ.

### Natural frequencies — `css/frequency.css`, `js/frequency.js` <!-- #frequency -->

Demo: [kits/statistics.html#frequency](../../../../kits/statistics.html#frequency)

Dùng cho bài toán xét nghiệm, bộ lọc: đếm người trong 1,000 thay cho nhân phần trăm. Đổi cách gom, từng chấm trượt sang nhóm mới.

```html
<figure class="k-viz k-stat-frequency">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Natural frequencies</span>Mammography screening</h3></header>
  <script type="application/json">
  {
    "prevalence": 0.01, "sensitivity": 0.9, "specificity": 0.91,
    "labels": {"yes": "Cancer", "no": "No cancer"}, "people": "women"
  }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `prevalence`, `sensitivity`, `specificity` | ba xác suất từ 0 tới 1 |
| `counts` | thay cho ba số trên: `[[có và dương tính, có và âm tính], [không và dương tính, không và âm tính]]` |
| `labels` | `{"yes", "no", "positive", "negative"}` |
| `people` | danh từ cho trình đọc màn hình, ví dụ `"women"` |
| `of` | 1000 (mặc định) hoặc 100 chấm |
| `sort` | `"truth"` hoặc `"result"`: cách gom lúc mở trang |

- Số chấm được làm tròn sao cho tổng luôn đúng 1,000 (hoặc 100); phần trăm tính từ số chưa làm tròn.

### Venn diagram — `css/venn.css`, `js/venn.js` <!-- #venn -->

Demo: [kits/statistics.html#venn](../../../../kits/statistics.html#venn)

Dùng cho phép toán trên hai, ba biến cố, xác suất có điều kiện, kiểm tra độc lập. Bấm thẳng vào vùng để tự ghép biến cố.

```html
<figure class="k-viz k-stat-venn">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Venn diagram</span>One roll of a die</h3></header>
  <script type="application/json">
  {
    "sets": ["Even", "At least 4"],
    "regions": {"A": ["2"], "B": ["5"], "AB": ["4", "6"], "none": ["1", "3"]}, "event": "A&B", "when": "B"
  }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `sets` | hai hoặc ba tên; trong hình là A, B, C theo thứ tự |
| `regions` | từng vùng rời nhau: `A` (chỉ A), `AB` (chỉ A và B), `ABC`, `none`…; giá trị là số đếm, xác suất, hoặc danh sách tên phần tử. Ghi bằng xác suất mà bỏ `none` thì phần ngoài nhận phần còn lại của 1 |
| `given` | thay cho `regions`: xác suất của cả vòng và các phần giao, `{"A": 0.5, "B": 0.4, "AB": 0.2}` |
| `event` | `A`, `B`, `A&B`, `A\|B`, `notA`, `A-B`, `one`, `none`; ba vòng có thêm `C`, `A&C`, `B&C`, `A&B&C`, `A\|B\|C`, `A&(B\|C)`, `two`, `atleast2` |
| `when` | điều kiện: `A`, `B` hoặc `C` |

- Vòng không vẽ theo tỉ lệ. Hai biến cố không có phần chung thì vẽ rời nhau, biến cố con thì vẽ lồng nhau; ba vòng thì vùng rỗng được gạch chéo.

### Distribution tables — `css/distribution.css`, `js/distribution.js` <!-- #distribution -->

Demo: [kits/statistics.html#distribution](../../../../kits/statistics.html#distribution)

Thay cho bảng tra cuối sách: kéo ngưỡng để đọc xác suất, gõ xác suất để ra giá trị tới hạn. Ngưỡng là vạch kéo được, có bàn phím.

```html
<figure class="k-viz k-stat-distribution">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Distribution tables</span>Where the middle 95% of z ends</h3></header>
  <script type="application/json">
  { "dist": "normal", "find": "outside", "p": 0.05, "choices": ["normal", "t", "chi2", "f"] }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `dist` | `normal`, `t`, `chi2`, `f`, `binomial`, `poisson`, `geometric`, `negbinomial`, `hypergeometric`, `exponential`, `uniform`, `gamma`, `beta`, `lognormal` |
| `params` | `{"mean", "sd"}` · `{"df"}` · `{"df1", "df2"}` · `{"n", "p"}` · `{"mean"}` · `{"p"}` · `{"r", "p"}` · `{"N", "K", "n"}` · `{"rate"}` · `{"min", "max"}` · `{"shape", "rate"}` · `{"a", "b"}` · `{"mu", "sigma"}`, theo thứ tự ở dòng trên; tên khác thì hình báo lỗi |
| `find` | `"left"` P(X ≤ b), `"right"` P(X ≥ a), `"between"`, `"outside"` (hai đuôi) |
| `a`, `b` | ngưỡng lúc mở trang |
| `p` | thay cho `a`, `b`: tìm ngưỡng ứng với xác suất này |
| `choices` | chỉ cho chọn những phân phối này |
| `xLabel` | tên trục ngang |

- Biến rời rạc: hai đầu mút đều được tính vào. `geometric` đếm số lần thử tới lần thành công đầu, `negbinomial` tới lần thành công thứ `r`.

### Sampling distribution — `css/sampling.css`, `js/sampling.js` <!-- #sampling -->

Demo: [kits/statistics.html#sampling](../../../../kits/statistics.html#sampling)

Dùng cho định lý giới hạn trung tâm, sai số chuẩn và luật số lớn, với tổng thể tuỳ ý.

```html
<figure class="k-viz k-stat-sampling">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Sampling distribution</span>Waiting times at a bus stop</h3></header>
  <script type="application/json">
  {
    "population": {"dist": "exponential", "params": {"rate": 0.2}}, "n": 10, "start": 400,
    "xLabel": "Minutes"
  }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `population` | `{"dist", "params"}` như [Distribution tables](#distribution), hoặc `{"values": [số, …]}`: rút có hoàn lại từ đúng các số ấy |
| `n` | cỡ mẫu, 1 tới 100 |
| `statistic` | `"mean"`, `"median"`, `"max"` |
| `view` | `"many"`: nhiều mẫu cỡ n; `"one"`: một mẫu lớn dần, vẽ trung bình chạy |
| `start` | số mẫu (hoặc số lần rút) có sẵn lúc mở trang |
| `seed` | hạt giống; cùng số thì ra cùng các mẫu |
| `xLabel` | tên trục ngang |

- Tổng thể không có trung bình hoặc phương sai hữu hạn (t với 1, 2 bậc tự do…) thì hình bỏ đường chuẩn và nói rõ.

### Confidence intervals — `css/intervals.css`, `js/intervals.js` <!-- #intervals -->

Demo: [kits/statistics.html#intervals](../../../../kits/statistics.html#intervals)

Dùng để giải thích mức tin cậy: 100 nghiên cứu, khoảng nào trượt giá trị thật, tỉ lệ trúng dồn lại.

```html
<figure class="k-viz k-stat-intervals">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Confidence intervals</span>100 studies of the same population</h3></header>
  <script type="application/json">
  { "mu": 100, "sd": 15, "n": 25, "confidence": 0.95 }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `kind` | `"mean"` (mặc định) hoặc `"proportion"` |
| `mu`, `sd` | trung bình và độ lệch chuẩn thật của tổng thể |
| `p` | tỉ lệ thật |
| `n` | cỡ mẫu của mỗi nghiên cứu |
| `confidence` | mức tin cậy từ 0.5 tới 0.999, mặc định 0.95 |
| `method` | trung bình: `"t"`, `"z"`; tỉ lệ: `"wilson"`, `"wald"` |
| `seed` | hạt giống |

- Đổi mức tin cậy thì mẫu giữ nguyên, chỉ các khoảng rộng hẹp lại.
- Lời quanh hình: mức 95% là của cách làm, không phải xác suất của một khoảng đã tính xong.

### Power and errors — `css/power.css`, `js/power.js` <!-- #power -->

Demo: [kits/statistics.html#power](../../../../kits/statistics.html#power)

Dùng cho sai lầm loại I, loại II, power và chọn cỡ mẫu. Kiểm định z, coi σ đã biết.

```html
<figure class="k-viz k-stat-power">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Power and errors</span>A drug that lowers blood pressure by 5</h3></header>
  <script type="application/json">
  {
    "mu1": -5, "sd": 10, "n": 30, "groups": 2, "alpha": 0.05, "tail": "two", "unit": "mmHg", "maxN": 150
  }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `mu0`, `mu1`, `sd` | trung bình theo H₀, theo H₁, độ lệch chuẩn |
| `n` | cỡ mẫu, hoặc cỡ mỗi nhóm khi `groups` là 2 |
| `groups` | 1 hoặc 2 nhóm |
| `alpha` | mức ý nghĩa, mặc định 0.05 |
| `tail` | `"two"`, `"greater"`, `"less"` |
| `target` | power muốn đạt, mặc định 0.8 |
| `unit` | đơn vị |
| `maxN` | cỡ mẫu lớn nhất của thanh trượt |

### Hypothesis test — `css/test.css`, `js/test.js` <!-- #test -->

Demo: [kits/statistics.html#test](../../../../kits/statistics.html#test)

Dùng để chạy và đọc một kiểm định từ số liệu: thống kê, p-value, khoảng tin cậy, cỡ hiệu ứng, Q–Q plot, câu kết luận.

```html
<figure class="k-viz k-stat-test">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Hypothesis test</span>Extra sleep from two drugs, same 10 patients</h3></header>
  <script type="application/json">
  {
    "test": "paired", "before": [0.7, -1.6, -0.2, -1.2, -0.1, 3.4, 3.7, 0.8, 0, 2],
    "after": [1.9, 0.8, 1.1, 0.1, -0.1, 4.4, 5.5, 1.6, 4.6, 3.4], "unit": "h", "view": "null"
  }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `test` | `"one"`, `"paired"`, `"welch"`, `"proportions"`, `"chi2"`, `"anova"` |
| `sample`, `mu` | `one`: danh sách số và trung bình theo H₀ |
| `before`, `after` | `paired`: hai danh sách dài bằng nhau, tính trên after − before |
| `groups` | `welch`: hai nhóm; `anova`: từ hai nhóm. Mỗi nhóm là danh sách số hoặc `{"n", "mean", "sd"}` |
| `equalVariance` | `true`: t gộp phương sai thay cho Welch |
| `successes`, `trials` | `proportions`: mỗi bên hai số |
| `observed` | `chi2`: bảng số đếm nguyên, không phải phần trăm (độc lập), hoặc một hàng số đếm (phù hợp phân phối) |
| `expected`, `estimated` | khi `observed` là một hàng: tỉ lệ kỳ vọng (mặc định đều nhau), số tham số đã ước lượng từ dữ liệu |
| `names`, `columns` | tên nhóm hoặc hàng, tên cột |
| `confidence` | mức tin cậy từ 0.5 tới 0.999; α = 1 − confidence |
| `tail` | `"two"`, `"greater"`, `"less"` cho t và z |
| `view` | `"data"`, `"null"`, `"qq"` |
| `unit` | đơn vị |

- Dưới câu kết luận luôn có dòng điều kiện áp dụng của kiểm định.
- Bảng 2 × 2 kèm p của Fisher khi tổng số đếm tới 100,000; có ô kỳ vọng dưới 5 thì câu kết luận nhắc.
- Khoảng tin cậy của hiệu hai tỉ lệ là khoảng Wald; khoảng của từng tỉ lệ trong hình là Wilson.

### Bayesian updating — `css/bayes.css`, `js/bayes.js` <!-- #bayes -->

Demo: [kits/statistics.html#bayes](../../../../kits/statistics.html#bayes)

Dùng cho cập nhật niềm tin: prior, likelihood, posterior, khoảng khả tín. Tỉ lệ (Beta–Binomial) hoặc trung bình (Normal, σ đã biết).

```html
<figure class="k-viz k-stat-bayes">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Bayesian updating</span>Does this coin favour heads?</h3></header>
  <script type="application/json">
  {
    "prior": {"a": 4, "b": 4}, "successes": 7, "trials": 10, "compare": 0.5, "xLabel": "Chance of heads θ"
  }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `model` | `"beta"` (mặc định) hoặc `"normal"` |
| `prior` | `{"a", "b"}` hoặc `{"mean", "sd"}` |
| `successes`, `trials` | dữ liệu của mô hình beta |
| `data` | mô hình normal: `{"mean", "sd", "n"}`, `sd` là σ của một quan sát |
| `credible` | mức của khoảng khả tín, mặc định 0.95 |
| `compare` | vẽ một vạch và tính P(θ < giá trị ấy | data) |
| `domain` | `[lo, hi]` của trục ngang |
| `maxPrior` | đầu phải của hai thanh a, b |
| `xLabel`, `unit` | tên trục, đơn vị |

- Likelihood được co cho diện tích bằng 1 để so dáng với hai đường kia.

### Resampling — `css/resample.css`, `js/resample.js` <!-- #resample -->

Demo: [kits/statistics.html#resample](../../../../kits/statistics.html#resample)

Dùng cho kiểm định hoán vị và bootstrap: p-value, khoảng tin cậy không cần công thức phân phối.

```html
<figure class="k-viz k-stat-resample">
  <header class="k-viz__head"><h3 class="k-viz__title"><span class="k-label">Resampling</span>Vitamin C source and tooth growth</h3></header>
  <script type="application/json">
  {
    "mode": "permutation",
    "groups": [[15.2, 21.5, 17.6, 9.7, 14.5, 10, 8.2, 9.4, 16.5, 9.7], [4.2, 11.5, 7.3, 5.8, 6.4, 10, 11.2, 11.2, 5.2, 7]],
    "names": ["Orange juice", "Ascorbic acid"], "start": 1000
  }
  </script>
</figure>
```

| Field | Effect |
|---|---|
| `mode` | `"permutation"` hoặc `"bootstrap"` |
| `groups` | permutation: hai danh sách số; thống kê là nhóm 1 − nhóm 2 |
| `sample` | bootstrap: một danh sách số |
| `names` | tên hai nhóm |
| `statistic` | `"mean"` hoặc `"median"` |
| `tail` | permutation: `"two"`, `"greater"`, `"less"` |
| `confidence` | bootstrap: mức của khoảng phần vị |
| `start` | số lần làm sẵn lúc mở trang |
| `seed`, `unit` | hạt giống, đơn vị |

- p = (b + 1) / (B + 1), nên không bao giờ bằng 0.
- Tối đa 300 số mỗi nhóm, 100,000 lần làm lại.
