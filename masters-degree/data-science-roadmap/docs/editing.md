# Sửa trang này thế nào

File này trả lời hai câu: đổi cái này thì phải đổi gì nữa, và thêm một bài, chặng, hình, câu hỏi thì gõ ở đâu.
Luật ở [CLAUDE.md](../CLAUDE.md); cách viết ở [writing.md](writing.md); trông thế nào ở [design.md](design.md);
cổng ở [gates.md](gates.md).

Chữ ở `data/`: bài `<id>` là `data/lessons/<id>.json`, các bảng của khoá là `data/course.json` (mọi file: CLAUDE.md §2).
Tìm một bài, popup, ngăn phải: `node tools/gate.mjs --where <id>` (file, dải dòng) hoặc `--show <id>` (in nội dung).

## Khuôn của `html`

Bài, popup và ngăn phải đều có trường `html`: mảng các dòng HTML, trang nối lại bằng xuống dòng.

```json
{
  "html": [
    "",
    "  <p>Một dòng HTML là một phần tử.</p>",
    "  <p>Dấu nháy kép của thuộc tính: <span class=\"wb-cap\">chữ</span>.</p>",
    ""
  ]
}
```

- JSON thuần: `"` viết `\"`, `\` viết `\\` (công thức `$\frac{a}{b}$` là `$\\frac{a}{b}$`), không chú thích `//`, không phẩy cuối.
- Sửa dòng nào chỉ sửa dòng đó, giữ thụt lề 2 dấu cách; dải dòng của `--where` dựa vào khuôn này.
- Sửa nhiều chỗ thì dùng script đọc JSON, nối, sửa, tách lại; đừng gõ escape bằng tay. Sai khuôn thì `G-DATA` chặn.
- Mở trang qua `python3 -m http.server`: `file://` không nạp được `data/`.

## Khuôn của `figures.json` và `ui.json`

```text
figures.json   "clock": { "label": "…", "distance": "Từ {a} tới {b} là …" }     code: VIZ.clock = (el, t) => … t.label, fill(t.distance, { a, b })
ui.json        "home": { "title": "…", "hours": "{h} giờ" }                     code: UI.home.title, fill(UI.home.hours, { h })
                                                                                  HTML tĩnh: <p data-ui="notes.hint"></p>
```

- Câu chữ trọn vẹn nằm trong JSON; code tính, định dạng con số rồi đưa vào chỗ `{khoá}` bằng `fill`. Câu có hai nhánh thì mỗi nhánh một khoá.
- Khoá: tiếng Anh, nói nó là gì. Thẻ trong câu (`<b>`, `<code>`) ở JSON, khung (`<div>`, `<svg>`) ở code.
- Khoảng trắng ở đầu, cuối một chuỗi là cố ý.
- `G-DATA` chặn khi code và JSON lệch khoá; khoá sâu hơn bậc một, hoặc `{khoá}` không được điền, thì `tools/viz-check.mjs` bắt.

## Đổi cái này thì phải đổi cái kia

Cột cuối cho biết ai bắt; "mắt" là không cổng nào canh.

| vừa đổi | phải đổi theo | ai bắt |
|---|---|---|
| thêm một bài | `TREE` · `data/lessons/<id>.json` · `PAYOFF` của bài mới và của bài đứng ngay trước · `WEEKS[].ids` · `ACCEPT` khi cần (việc 1, bước 5) · câu hỏi ở `data/quiz.json` · tóm tắt ở `tools/roadmap-summaries.json` | cổng, trừ `PAYOFF` bài trước (`G-NEXT` chỉ nhắc) |
| xoá một bài | như trên (xoá cả file bài), cộng `DAYS` · `SCOPE` · `DELIV_MIN` · `READONLY_OK` · `COMPS[].lessons` và `.key` · `PORTFOLIO[].id` · `tools/concepts.json` · mục của bài ở `data/quiz.json` và `tools/roadmap-summaries.json` · mọi `data-goto="id"`, `href="#/id"` | cổng, phần tham chiếu |
| dời bài trong chặng | vị trí trong `TREE` · `PAYOFF` các bài kề · `WEEKS`/`DAYS` nếu tuần, ngày đổi | `G-NEXT` |
| dời bài sang chặng khác | như trên; giữ nguyên `id` của bài | như trên |
| đổi tên, thời lượng, ưu tiên bài | chỉ `TREE`, rồi sinh lại `TOC.md`; ngày 6 fast track là ngày deliverable, cố ý nhẹ nhất: đừng cắt giờ của bài trong đó | `G-TOC-STRUCT`; `G-PLAN` nếu một ngày dưới 3,5 giờ |
| dời một chặng | [việc 3](#việc-3--dời-thêm-hoặc-xoá-một-chặng) | một phần |
| thêm nhánh phụ (popup, ngăn phải) | khoá của nó ở `data/popups.json` hoặc `data/asides.json`, cộng một chip mở nó | `G-ORPHAN` |
| thêm lớp phủ mới | id vào `LAYER_IDS`, không thì Esc và bấm ra ngoài không đóng được, phím `[` `]` không bị chặn; dock `Notes` cố ý không có trong đó | mắt: mở rồi bấm Esc |
| thêm nút bật/tắt | `wb-btn wb-btn--sm ds-lvlbtn`, bật thì thêm `is-active`, một class trạng thái (design.md §4) | mắt |
| cần nút có trạng thái kit không có | class riêng của trang; đừng chồng hai variant `wb-btn--*` cùng đặt một thuộc tính (design.md §3) | mắt, kiểm cả hover |
| thêm một cổng | [gates.md](gates.md), mục *Thêm một cổng* | `G-DOC`, `gate.test.mjs` |
| thêm một lệnh vào `tools/` | bảng lệnh ở CLAUDE.md §3 · một ca "chạy được" trong `gate.test.mjs` | mắt |
| đổi khuôn dòng của `LEARNING-LOG.md` | `RE_ENTRY`/`RE_GROUP` trong `tools/learn.mjs` và `N_RE_ENTRY`/`N_RE_GROUP` trong HTML (trang không import được `.mjs`) | mắt; chỗ dễ lệch nhất |
| cần cao, rộng bằng cửa sổ | `--ds-vh`/`--ds-vw`, không `vh`/`vw`/`dvh` trần; media query cũng vậy (design.md §0.4) | `gate.test.mjs` |
| đặt cỡ chữ cho khối trong `#main` | một bậc `--ds-t-*` (design.md §0.2); loại nội dung chưa có bậc thì thêm bậc ở `:root`; px cứng chỉ ở lớp vỏ | mắt, đếm lại cỡ chữ |
| thêm component `wb-*` vào bài | kit ghi `font-size` px cứng thì thêm một dòng vào khối `#main .wb-*` để kéo về thang | đếm lại cỡ chữ: ≤ ~10 |
| nới cột, đổi khổ chữ | `--ds-measure` và `--ds-fs` cùng lúc, hỏi chủ trang trước (DS-014); sửa số đo ở chú thích đầu `<style>` và design.md §0.3 | `G-MEASURE`; đo lại, đừng chép số cũ |
| đổi bề rộng dock `Notes` | `--ds-dock-w` ở `:root` là mặc định fluid; JS chỉ ghi đè khi người dùng kéo; reset là xoá `localStorage['ds.dockW']` | mở dock, kéo, F5 |
| đổi tên file ghi chú tải về | `a.download` trong HTML và `PAT_EXPORT` trong `tools/learn.mjs` | `gate.test.mjs`; `learn.mjs --sync` sau khi tải |
| đổi chữ của hình, hoặc mục `quiz` ở `ui.json` | sinh lại `roadmap.html`: nó nhúng các chữ này | `G-ROADMAP` |
| đổi một từ ở lớp vỏ | cùng từ đó trong bài (CLAUDE.md §11) | `grep -rn '<từ cũ>' data-science-roadmap.html data/` ra 0 |
| thêm ô vào thanh trên | `height: var(--ds-navctl)`, `box-sizing: border-box`, nhãn, `title`, `aria-label` tiếng Anh (design.md §0.1) | mắt: mọi ô cùng mép trên và mép dưới |

Ba chỗ không cổng nào bắt, vì là văn xuôi:

- câu "bài sau dùng nó để…" trong `PAYOFF[id][1]` (`G-NEXT` chỉ biết bài sau đã đổi);
- câu giữa bài nói "bài X dạy Y" mà không có link (có link thì `G-REF` bắt);
- mục *Vì sao bài đứng ở đó* dưới đây.

Thêm, xoá, dời bài thì không phải sửa `PRIO`, `SCOPE_LABEL`, `ACC_META`, `PF_TAG`, `SYN`, `VIZ`: chúng không đánh theo tên bài.

## Các khối dữ liệu trong `data/course.json`

Tìm bằng `grep -n '^  "TREE"' data/course.json`; đừng tin số dòng ghi trong tài liệu.

| khối | giữ gì | đánh theo | bài nào cũng phải có? |
|---|---|---|---|
| `TREE` | mục lục: id, tiêu đề, `r`/`x`/`d` (phút, cho người đã lập trình được), `p` (core/good/skim) | bài và chặng | có |
| `PAYOFF` | `[kết quả, dẫn đi đâu]`, hiện ở đầu và cuối bài | bài | có |
| `WEEKS` | lịch 8 tuần: `ids`, `out`, `needs`, `proof`, `next`, `mile` | bài | có, phải phủ hết bài |
| `DAYS` | lịch 14 ngày: `ids`, `out`, `proof`, `note`, `mile` | bài | không, chỉ bài vào fast track |
| `ACCEPT` | tiêu chí đạt: `k` là loại (`file`, `cmd`, `test`, `result`, `ask`), `v` là HTML | bài | không; khi nào cần: việc 1, bước 5 |
| `QUIZ` | câu hỏi, nằm ở `data/quiz.json` (việc 7) | bài | nên có (`G-QUIZ-COV`) |
| `SCOPE` | nhãn phạm vi (`aware`/`skeleton`/`weeks`), chữ của nhãn ở `SCOPE_LABEL` | bài | không |
| `DELIV_MIN` | sàn phút cho cột `d`, khi thân bài ghi deliverable mất tối thiểu bấy nhiêu | bài | không |
| `READONLY_OK` | bài bắt buộc được phép chỉ đọc (bài tra cứu) | bài | không |
| `COMPS` | 9 nhóm năng lực: `lessons`; `key` là bài mang deliverable quyết định, mức của nhóm lấy thấp nhất trên các bài này; `cap` là trần (2 giải thích được, 3 có deliverable, 4 có bằng chứng tự làm); `evid` | bài | không, chỉ bài tiêu biểu; bài thuộc nhóm nào lấy theo chặng, ở `COMP_PHASE` |
| `PORTFOLIO` | sản phẩm hiện trên trang chủ; `tag`: `accept` (bài có tiêu chí đạt), `guided`, `suggest` | bài | không |
| `PHASE_OUTCOME` | một câu "xong chặng này làm được gì" | chặng | theo chặng |
| `COMP_PHASE` | chặng → số hiệu nhóm năng lực | chặng | theo chặng |
| `SYN` | từ đồng nghĩa của ô tìm kiếm: cụm người đọc gõ (viết thường, không dấu) → từ cần tìm thêm; gồm cả thông báo lỗi hay gặp | cụm từ | không |

- `mile` (ở `WEEKS` và `DAYS`) phải đi kèm `proof`, và mọi bài trong `proof` phải có `ACCEPT`; thiếu
  thì mốc không bao giờ báo "đã đạt". `G-PLAN` chặn cả hai, trừ một chỗ phải tự soi: bài trong `proof` của `DAYS` thiếu `ACCEPT`.
- Tiến độ của người học lưu trong trình duyệt theo `id` bài: đổi `id` là họ mất tiến độ bài ấy.
- Bài mới: đặt `id` theo tiền tố của chặng ở bảng dưới. Bài đã dời giữ `id` cũ, như `d-framing` ở `p0`.
- `id` chặng có thể khác số trên tiêu đề: `p3` hiện là "2 · Vòng đời dữ liệu".

| `id` chặng | `p0` | `p1` | `p2` | `p3` | `p4` | `p5` | `p6` | `p7` | `p8` | `p9` | `p10` |
|---|---|---|---|---|---|---|---|---|---|---|---|
| tiền tố | `s-` | `t-` | `m-` | `d-` | `f-` | `ml-` | `dl-` | `q-` | `pr-` | `th-` | `r-` |

### Vì sao bài đứng ở đó

Đọc trước khi dời bài hoặc đổi `r`, `p`.

- `s-how`: `r` 15, không phải 10, vì bài gần như toàn đoạn văn (hơn 1.500 từ).
- `d-framing` ở `p0`: không cần công cụ hay công thức nào, và đề bài phải xong trước khi mở notebook.
- `p3` (dữ liệu) trước `p2` (toán): các bài dữ liệu dùng pandas, gần như không dùng toán; toán đứng ngay trước bài đầu tiên cần nó.
- `d-data` đầu `p3`: tiêu chí đạt của `d-eda` cần datacard và schema của nó.
- `d-leak` trước `d-split`: tiêu chí đạt của `d-split` đòi nhận ra cột rò rỉ, đảo lại thì `G-FWD` chặn. `d-split` trước `d-clean`.
- `m-bayes` là `core`: nó là tiền đề của một tiêu chí đạt trong `ml-metrics`, và của `ml-imb`.
- `ml-linear` và `ml-metrics` liền nhau, cùng ngày 6: bài trước ra `y_prob`, bài sau biến nó thành PR-AUC. Tiêu chí của `ml-linear`
  không được đòi PR-AUC.
- `ml-map`, `ml-linear` ở tuần 3 để notebook baseline có một con số validation; lệnh train dạng module ở tuần 6, sau `pr-code`.
- `m-infer` sau `ml-cv`: nó trả lời câu `ml-cv` để ngỏ, là chênh lệch giữa hai mô hình có thật không.
- `p8` (sản phẩm) trước `p6` (deep learning): sản phẩm chạy bằng LightGBM. `p6` trước `p7`: `q-nlp`, `q-cv` cần embedding và Transformer.
- `pr-cost` là `core`: trang gọi nó là bài có giá trị trên công sức cao nhất.
- Mỗi bài của `p7` trả lời bốn câu: giữ gì từ dự án gian lận, đổi gì, đo bằng gì, hỏng ở đâu.

## Việc 1 · Thêm một bài

Trước khi gõ, trả lời bốn câu ở CLAUDE.md §6. Rồi:

1. `TREE`: thêm vào đúng chặng, đúng vị trí trong chặng. `★` đánh dấu bài xương sống; `r`/`x`/`d` là phút
   đọc, thực hành, làm ra sản phẩm, ba số riêng.
   ```json
   { "id": "f-newthing", "t": "★ Tên bài", "r": 30, "x": 15, "d": 20, "p": "core" },
   ```
2. `data/lessons/f-newthing.json`: tên file là `id`, khuôn ở mục *Khuôn của `html`*. Thứ tự bài chỉ do `TREE` quyết.
3. `PAYOFF`: `[0]` là kết quả cầm được (hiện ở đầu bài), `[1]` nói bài sau dùng nó làm gì. Rồi sửa `PAYOFF`
   của bài đứng trước: câu "bài sau…" của nó giờ trỏ sai bài.
   ```json
   "f-newthing": ["Sản phẩm cụ thể người học cầm được.", "Bài sau dùng nó để…"],
   ```
4. `WEEKS`: thêm id vào `ids` của một tuần (`G-PLAN` chặn nếu bài không ở tuần nào); deliverable tuần nào
   cần bài này thì thêm vào `needs` của tuần đó.
5. `ACCEPT`: phải có khi bài nằm trong `proof` của một mốc, hoặc bài `core` không có cả `x` lẫn `d` (trừ bài tra cứu
   thật, khai ở `READONLY_OK`). Bài khác: thêm khi nó ra một sản phẩm kiểm được.
   ```json
   "f-newthing": [
     { "k": "file", "v": "<code>src/x.py</code> tồn tại" },
     { "k": "cmd", "v": "<code>python -m src.x</code> chạy không lỗi" },
     { "k": "test", "v": "assert … pass" },
     { "k": "result", "v": "in ra … khớp …" },
     { "k": "ask", "v": "Tự giải thích được vì sao …" }
   ],
   ```
6. `data/quiz.json`: thêm câu hỏi cho bài (việc 7).
7. `tools/roadmap-summaries.json`: thêm tóm tắt vào `summaries`, cùng các trường với bài khác; bài `core` cần đủ
   bốn vật (gates.md, mục *Roadmap*). Rồi `node tools/build-roadmap.mjs --stamp`.
8. `node tools/gate.mjs --write`: sinh lại `TOC.md` và `roadmap.html`; mọi cổng chặn phải qua.

## Việc 2 · Dời hoặc xoá một bài

Dùng bảng đầu file làm danh sách kiểm. Dời xong hay xoá xong thì `node tools/gate.mjs --write`. Hai điều dễ quên nhất:

- sửa `PAYOFF` của cả bài trước và bài sau, không chỉ bài vừa dời;
- giữ nguyên `id` của bài khi dời, kể cả sang chặng khác.

Xoá bài thì ghi vào mục của phiên ở [HISTORY.md](../HISTORY.md) là mất gì.

## Việc 3 · Dời, thêm hoặc xoá một chặng

Số hiệu chặng nằm trong tiêu đề: `{ "id": "p7", "t": "8 · Các họ bài toán khác — chuyển giao kiến thức", "kids": […] }`,
và `TOC.md` in `t` nguyên văn.

| phải đổi | vì sao |
|---|---|
| vị trí khối chặng trong `TREE` | việc chính |
| số ở đầu `t` của mọi chặng bị xê dịch | dời chặng 7 xuống sau chặng 8 thì hai số đầu đổi chỗ |
| `WEEKS` | tuần đi theo thứ tự chặng |
| `DAYS` nếu chặng có bài trong fast track | `G-PLAN` chặn nếu giờ mỗi ngày ra ngoài 3,5–6,5 |
| `PAYOFF` của bài cuối hai chặng liên quan | câu "bài sau…" ở ranh giới trỏ sai |

- Giữ nguyên `id` chặng dù nó đổi vị trí: `PHASE_OUTCOME` và `COMP_PHASE` đánh theo `id`, nên khỏi sửa.
- Chặng mới phải khai đủ ba chỗ, thiếu một là `G-PLAN` chặn; rồi chọn tiền tố id cho bài và thêm bài vào `WEEKS`.
  ```text
  TREE          → { "id": "p11", "t": "11 · Tên chặng", "kids": […] }
  PHASE_OUTCOME → "p11": "Xong chặng này bạn làm được…"
  COMP_PHASE    → "p11": [số hiệu nhóm năng lực]
  ```

## Việc 4 · Thêm một nhánh phụ

Popup là mặc định; ngăn phải chỉ khi người đọc cần thấy mạch chính trong lúc đọc nhánh phụ (CLAUDE.md §7).

- Popup (công thức, đào sâu, danh mục): thêm một khoá vào `data/popups.json`, rồi mở từ bài bằng chip.
  ```text
  "khoa": { "title": "Tiêu đề trên popup", "html": ["<p>…</p>"] }
  <button class="ds-math" data-math="khoa">Nhãn chip</button>
  ```
- Ngăn phải: thêm một khoá vào `data/asides.json`, có thêm `sub` (dòng phụ dưới tiêu đề). `title`, `sub` là chữ thường, không HTML.
  ```text
  "cmp-x": { "title": "…", "sub": "…", "html": ["…"] }
  <button class="ds-aside" data-aside="cmp-x">Nhãn chip</button>
  ```
- Bảng so sánh công cụ `cmp-*` có cột "Chạy online?" và kết bằng một dòng chọn thay cho người có máy yếu.
- `G-ORPHAN` chặn nhánh phụ không bài nào mở; `G-REF` chặn chip trỏ tới khoá không có.

## Việc 5 · Thêm một hình tương tác

1. Thêm mục `tenhinh` vào `data/figures.json`: mọi chữ người đọc thấy hoặc nghe (khuôn ở trên).
2. Thêm hàm vẽ cạnh các hình khác (`grep -n "^VIZ\."`): `VIZ.tenhinh = (el, t) => { /* dựng SVG + nút vào el */ };`, kết bằng `};` ở đầu dòng.
3. Gọi từ bài: `<div class="ds-viz" data-viz="tenhinh"></div>`.
4. Bắt buộc có `.ds-viz__alt`: mô tả bằng chữ chứa mọi thông tin của hình, cho trình đọc màn hình và bản in.
5. Mô tả nói hình dạng, hai đầu mút và kết luận, không đọc lại từng số (`G-DUMP`); số thô, nếu cần, để trong `<desc>` của SVG.
6. Màu lấy từ token (`var(--wb-fg)`, `var(--wb-border-strong)`…), không gõ mã màu; SVG dùng `width:100%`.
7. `node tools/gate.mjs --write`, rồi `node tools/viz-check.mjs`.

## Việc 6 · Thêm một cổng

Xem [gates.md](gates.md), mục *Thêm một cổng*, và bảng thoát cửa ở đó.

## Việc 7 · Thêm hoặc sửa câu hỏi trắc nghiệm

Câu hỏi ở `data/quiz.json`: khoá là id bài, giá trị là mảng câu. Cả hai trang fetch
đúng file này lúc chạy, nên sửa JSON là cả hai đổi ngay; `tools/` đọc nó qua `read-html.mjs` → `readQuiz()`.
Carousel trông và hành xử thế nào: [design.md §10](design.md).

```json
"f-cyclic": [
  { "q": "Vì sao mã hoá giờ bằng sin/cos thay vì để số 0–23?",
    "o": ["Để giảm số cột", "Để 23h và 0h nằm cạnh nhau trong không gian feature",
          "Vì cây quyết định bắt buộc", "Để chuẩn hoá về [0,1]"],
    "a": 1,
    "why": "23 và 0 xa nhau trên trục số nhưng liền nhau trong ngày; sin/cos đặt chúng cạnh nhau." }
]
```

- JSON thuần; file ghi một câu một dòng để diff đọc được.
- `q`: HTML inline `<code>`, `<b>`, `<i>` được, không `$…$` (popup roadmap không có KaTeX) — ký hiệu toán
  viết bằng Unicode. `o`: 2–6 lựa chọn. `a`: chỉ số 0-based, trong `0..o.length−1`. `why`: bắt buộc.
- Chỉ hỏi thứ có trong bài; phủ kiến thức chính, không mẹo vặt; đúng một đáp án đúng; mồi nhử là hiểu
  nhầm thật, lý tưởng là cái bài nêu ra để sửa.
- Bao phủ (DS-010): mỗi mục `h2`/`h3` của mạch chính ít nhất một câu, mỗi tiêu chí `ACCEPT` ít nhất một câu.
  Số câu theo bài, không theo định mức (`G-QUIZ-COV`).
- Phạm vi dừng ở mạch chính: không hỏi nội dung popup hay ngăn phải. Khối `data-viz` thì có hỏi — trường
  `wrong:` của nó chính là hiểu nhầm bài muốn gỡ.
- Không hỏi con số phải nhớ (phiên bản thư viện, số lớp của GPT-3), cú pháp thuần tuý, danh mục tra cứu. Bài
  tra cứu (`r-*`) hỏi quyết định và phân biệt, không hỏi thuộc lòng.
- Câu hỏi buộc người đọc hiểu mới trả lời được (DS-011): hỏi tình huống phải áp dụng, không hỏi lại chữ trong bài.
- Sửa câu nào chỉ sửa câu đó. Đừng chuẩn hoá escape cả file, và đừng `sed` cụm "theo bài": phần lớn câu có
  cụm đó đã là câu tình huống.
- Rải vị trí đáp án đúng về ~25% mỗi ô. Giải thích gọi lựa chọn bằng nội dung, không bằng vị trí (`G-QUIZ-POS`).
- Độ dài lựa chọn và các cổng quiz khác: [gates.md](gates.md), mục *Quiz*.
- Xong: `node tools/gate.mjs`, rồi mở trang xem carousel chạy hết một vòng (chọn → chấm → làm lại) ở cả hai
  chế độ. Chỉ build lại `roadmap.html` khi số câu của một bài đổi (nút trong ngăn tóm tắt in số đó) hoặc khi
  sửa module carousel.

## Class CSS hay dùng

Class riêng của trang (`ds-*`). Component `wb-*` của kit: [design.md §3](design.md).

| việc | class |
|---|---|
| khối code | `<div class="ds-code">` (nút sao chép tự thêm) |
| nhãn ngay dưới khối code | `<p class="ds-codecap">` |
| chip mở popup, mở ngăn phải | `<button class="ds-math" data-math="…">`, `<button class="ds-aside" data-aside="…">` |
| hình tương tác, mô tả bằng chữ | `<div class="ds-viz" data-viz="…">`, `<p class="ds-viz__alt">` |
| loại phát biểu | `<span class="ds-claim ds-claim--fact\|quota\|judgment">` |
| nguồn | `<ul class="ds-srclist">`, `<p class="ds-srcline">` |
