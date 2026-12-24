# common/ui — luật của bộ UI Kit

Luật chung của repo: `CLAUDE.md` ở gốc. API từng component: `README.md` cùng thư mục. File này: luật thiết kế, cách thêm hoặc sửa component, bảng chọn component.
Bộ theo ngành: `fields/CLAUDE.md`.

## Dáng chuẩn

- Hình mini trong `kit.html` là chuẩn về màu, nét, độ chi tiết. Hình mở ra phải khớp hình mini của nó, đẹp ngang nhau.
- Mỗi hình một màu điểm, chỉ cho thứ đang nói tới; phần còn lại dùng thang ngọc và xám.
- Một vai trò một kiểu: ô đánh dấu, nút, chip, bảng… luôn dùng component có sẵn, kể cả bên trong component khác.

## Chuyển động

- Nên kết hợp hình SVG với chuyển động của web. Kết hợp thế nào thì tự chọn theo hình: CSS, JS, Web Animations, hay cả ba; đẹp, mượt, đúng nghĩa là được.
- Hình nào có dòng chảy, hướng đi, trạng thái thì nên có chuyển động.
- Có sẵn trong kit, dùng lại khi hợp:
  - Dòng chảy: nét đứt trôi theo chiều vẽ (`stroke-dashoffset`), class `k-dash-flow`; trong hình mini là `k-th-flow`.
  - Điểm đang nói tới: quầng nở nhẹ khi rê chuột (`transform: scale`), class `k-halo`; trong hình mini là `k-th-halo`.
  - Đổi trạng thái: `transition` cho `transform`, `opacity`, `d`, `width`, để phần tử trượt tới chỗ mới thay vì nhảy.
  - Số tính lại từng khung hình, mô phỏng: `V.tween`, `V.loop`.
- Chuyển động phải nói một điều của nội dung: chiều dữ liệu đi, điểm đang chọn, cái gì vừa đổi. Vạch trục, vạch tham chiếu đứng yên.
- Trang trí chỉ chạy khi rê chuột, chậm và nhẹ. Mô phỏng dài thì chỉ chạy khi bấm Play.
- Thời lượng và nhịp lấy từ `css/tokens/motion.css` (`--dur`, `--ease`). Vòng lặp nét đứt: quãng trôi chia hết cho chu kỳ nét để không giật.
- `transform` trên phần tử SVG cần `transform-box: fill-box` và `transform-origin`.
- Tôn trọng `prefers-reduced-motion`; tắt chuyển động thì hình vẫn đủ nghĩa.
- Chuyển động không làm đổi chiều cao khung hay đẩy phần tử khác.

## Hình đi theo chuột

- Listener `pointermove`, `pointerenter` làm hình đổi phải hỏi `Kit.follow(e)` trước, để trang hay người đọc tắt được việc lướt chuột là hình chạy. README `#follow`.

## Khung và điểm ảnh

- Dấu, chấm, mũi tên cách chữ gần nhất ít nhất 4px, kể cả số trên trục. Nền màu nằm trong khung bo góc: lùi vào 4px, góc trong = góc khung trừ 4px.
- Bấm nút, đổi lựa chọn, mở code: tấm chi tiết giữ nguyên chiều cao, nút không rời khỏi con trỏ.
- Ô, đoạn, vạch lặp đều: bước và khe là số nguyên điểm ảnh thật (`Kit.px(v)`; svg: `Kit.snap(svg, bước)`; CSS: `round(down, …, var(--px))`), khe ≥ 2px, phần dư để ở lề.
  Khe lẻ điểm ảnh sẽ hiện chỗ to chỗ nhỏ.
- Chú thích, thanh nút không có nội dung thì không vẽ khung.

## Hình tự vẽ

- Tỉ lệ: lấy miền giá trị lớn nhất mà thanh trượt cho phép, rồi vẽ vừa khít khung. Hình ở giá trị mặc định chiếm ít nhất nửa khung.
- Nhãn: đặt bằng `V.labels` (tự tránh nhau, tránh nét). Tự đặt thì thử ở giá trị nhỏ nhất: cạnh ngắn hơn nhãn thì đưa nhãn ra ngoài hoặc ẩn.
- `node tools/check-ui.cjs text <trang>` báo chữ đè nhau ở năm mức của mỗi thanh trượt. Nó không thấy hình quá nhỏ, chữ đè nét: chụp rồi xem ảnh.

## Thêm hoặc sửa component chung

- Sửa: mở đúng cặp `css/components/<tên>.css` + `js/components/<tên>.js` (cột File của bảng dưới), đọc mục README của nó. Đổi HTML hay API thì sửa cả README và ô trong `kit.html`.
- Thêm, khi bảng dưới không có thứ cần:
  1. `css/components/<tên>.css` + một dòng `@import` ở `kit.css`.
  2. Có hành vi: `js/components/<tên>.js` gọi `Kit.define`, + một dòng `MANIFEST` ở `js/core/loader.js` (tên, file, selector, `deps`). Khuôn: README `#loader`; thêm dòng vào bảng ở đó.
     Chữ kit tự viết ra: `Kit.t`, README `#strings`. Hình nhận dữ liệu: `Kit.dataFigure`, README `#data-figure`.
  3. Dùng được trong bài viết JSON: trong `js/components/content.js` thêm hàm vào bảng `R` và trường bắt buộc vào `NEED`; mục ở `CONTENT-SCHEMA.md`;
     một khối mẫu ở `demo/content-demo.json`.
  4. `kit.html`: một `<template id data-title data-thumb data-keywords>` trong nhóm hợp (cột nhóm của bảng dưới; hình ở Visualization); câu đầu tiên nói dùng khi nào; `.k-specimen[data-files]`; link `kit-reference.html#<neo>`.
  5. Hình mini cùng tên `data-thumb`: `js/components/ui-thumbs.js` (giao diện) hoặc `gallery-thumbs.js` (hình vẽ).
  6. README: mục `### Tên — css, js <!-- #neo -->` có câu dùng khi nào, HTML, bảng thuộc tính.
  7. Trạng thái hay nét chỉ phân biệt bằng màu nền: thêm vào `css/utilities/forced-colors.css`. Có phần ẩn, cuộn, nút bấm: thêm vào `print.css` cùng chỗ.
  8. `node tools/kit-catalog.cjs` ghi lại bảng dưới; nó báo bước nào còn thiếu.
- Kiểm: `node tools/check.cjs --since HEAD`. Đang sửa dở thì đo riêng ô ấy: `node tools/check-ui.cjs sheet kit.html --only <id>`; chụp: `… shot 'kit.html#<id>' x.png --sheet`.

## Chọn component

Tìm ở bảng này trước khi vẽ thêm bất cứ gì. Bảng do `node tools/kit-catalog.cjs` sinh từ `kit.html`; đừng sửa tay.

- Xem HTML mẫu của một ô: `grep -n 'template id="<id>"' -A40 kit.html`. Đọc mục README: `grep -n '#<neo>' common/ui/README.md` rồi đọc từ dòng ấy.
- Cột Khối JSON: `type` dùng trong file nội dung, cú pháp ở `CONTENT-SCHEMA.md`.
- Khối `viz`: JSON chỉ giữ lời; phần vẽ là JS. Chép từ file `demo/snippets/…` ở cột cuối, hàm ở README `#viz-helpers`.

<!-- catalog:start -->
**Foundations**

| Component (`kit.html#…`) | Là gì, dùng khi nào | Khối JSON | README, hàm | File |
|---|---|---|---|---|
| Design tokens `#tokens` | Dùng khi viết CSS: component chỉ gọi biến, không ghi mã màu thô |  | `#shared-rules` |  |
| Icons `#icons` | Biểu tượng nét có sẵn, màu theo chữ |  | `#page-js` |  |
| Content from JSON `#content` | Kit tải file và dựng các khối trước khi chạy component khác |  | `#content` | `js/components/content.js` |
| Markdown `#markdown` | Đọc một file .md của repo thành trang |  | `#markdown` | `js/components/markdown.js` |

**Page & navigation**

| Component (`kit.html#…`) | Là gì, dùng khi nào | Khối JSON | README, hàm | File |
|---|---|---|---|---|
| Page shell `#shell` | Khung của mọi page, chạy thật ở ba khổ màn: thanh trên dính, vạch tiến độ, bài, mục lục, chân trang |  | `#shell` |  |
| Table of contents `#toc` | Danh sách "On this page" dựng từ h2 / h3: tô mục đang đọc, chữ sẫm cho mục đã qua, bấm thì cuộn tới |  | `#toc` | `toc.css` |
| Sidebar `#sidebar` | Hai loại: cột trái của cả trang, và cột trong một khung của bài |  | `#sidebar` | `sidebar.css` |
| File tree `#tree` | Viết danh sách lồng nhau; mục có ul bên trong là folder | `tree` | `#tree` | `tree.css` |
| Section index `#section-index` | Đứng đầu trang dài, cho thấy cả trang có những nhóm nào |  | `#section-index` | `section-index.css` |
| Pager `#pager` | Cuối trang chương: sang chương trước, chương sau |  | `#pager` | `pager.css` |
| Footer `#footer` | Trang ngắn thì chân trang vẫn nằm sát đáy màn |  | `#footer` | `footer.css` |
| Cards `#cards` | Lộ trình chương dựng từ window.COURSE; thẻ page dựng từ window.HUB. Mục chưa xong có viền đứt |  | `#cards` | `card-grid.css` |
| Hub index `#hub` | Danh mục của trang chủ: khu, mục, môn, ô tìm bỏ dấu, phím tắt, hai kiểu xem |  | `#hub` | `hub.css` |

**Text blocks**

| Component (`kit.html#…`) | Là gì, dùng khi nào | Khối JSON | README, hàm | File |
|---|---|---|---|---|
| Hero `#hero` | Đầu trang: nhãn nhỏ, tên khái niệm, một câu dẫn, hàng thông tin | `hero` | `#hero` | `hero.css` |
| TL;DR `#tldr` | Đọc xong khối này là đủ ý chính: một câu lớn, tối đa ba gạch | `tldr` | `#callouts` | `callout.css` |
| Callouts `#callouts` | Sáu loại, mỗi loại một màu và một dấu | `callout` | `#callouts` | `callout.css` |
| Definitions `#definitions` | Danh sách thuật ngữ và nghĩa, cho vài mục ngắn | `defs` | `#text` | `css/base/elements.css` |
| Term tooltip `#terms` | Rê chuột, Tab tới hoặc chạm để xem nghĩa tiếng Việt |  | `#terms` | `term-tooltip.css` |
| Expand `#expand` | Đặt ngay sau ý nó mở rộng | `details` | `#expand` | `expand.css` |
| Formula `#formula` | Viết TeX trong chữ: $…$ trong câu, $$…$$ thành khối | `formula` | `#formula` | `formula.css` |
| Code `#codeblock` | Khối có nhãn và nút Copy | `code` | `#codeblock` | `code-block.css` |
| Image figure `#figure` | Ảnh có số hình, chú thích, nguồn và giấy phép | `figure` | `#figure` | `figure.css` |
| Quote `#quote` | Câu trích kèm người nói, tác phẩm, năm | `quote` | `#quote` | `quote.css` |
| Footnotes and sources `#footnotes` | Số tự đánh theo thứ tự nhắc tới | `refs` | `#footnotes` | `footnotes.css` |
| Video and audio `#media` | Khung giữ đúng tỉ lệ từ đầu nên trang không nhảy | `media` | `#media` | `media.css` |

**Explain & compare**

| Component (`kit.html#…`) | Là gì, dùng khi nào | Khối JSON | README, hàm | File |
|---|---|---|---|---|
| Table `#sheet` | Tiêu đề dính, cột số canh phải | `table` | `#sheet` | `table-sheet.css` |
| Data check `#data-check` | Bảng dữ liệu có chỗ sai được bôi đỏ | `data-check` | `#data-check` | `js/components/data-check.js` |
| Compare `#blocks` | Hai hoặc ba khối cạnh nhau | `compare` | `#blocks` | `compare.css` |
| Before / after `#before-after` | Hai ảnh cùng góc nhìn chồng lên nhau | `before-after` | `#before-after` | `before-after.css` |
| Flow `#flow` | Chuỗi bước ngắn | `flow` | `#flow` | `flow.css` |
| Stepper `#stepper` | Hiện từng bước một; Show all để đọc liền | `stepper` | `#stepper` | `stepper.css` |
| Tabs `#tabs` | Cùng một ý, vài cách xem | `tabs` | `#tabs` | `tabs.css` |
| Self-check `#quiz` | Bấm một đáp án: tô đúng, sai rồi hiện giải thích | `quiz` | `#quiz` | `quiz.css` |
| Multiple answers `#multi` | Câu hỏi có nhiều đáp án đúng | `quiz` | `#multi` | `multi.css` |
| Numeric answer `#numeric` | Người học gõ số; kit nhận sai số cho phép và đổi đơn vị | `numeric` | `#numeric` | `numeric.css` |
| Matching `#match` | Bấm một ô bên trái rồi một ô bên phải, hoặc kéo từ ô này sang ô kia | `match` | `#match` | `match.css` |
| Ordering `#order` | Kéo hàng, hoặc bấm mũi tên lên xuống | `order` | `#order` | `order.css` |
| Fill in the blank `#cloze` | Gõ thẳng vào câu, hoặc chọn từ trong ngân hàng từ | `cloze` | `#cloze` | `cloze.css` |
| Flashcards `#flashcards` | Bấm thẻ để lật, rồi chọn Again hoặc Got it | `flashcards` | `#flashcards` | `flashcards.css` |
| Exercise set `#exercise` | Gom nhiều câu thuộc mọi dạng vào một thẻ, có thanh tiến độ và tổng điểm | `exercise` | `#exercise` | `exercise.css` |
| Labelled diagram `#labelled` | Ảnh hoặc SVG có chấm đánh số, nối hai chiều với danh sách tên | `data-figure` | `#labelled` | `js/components/labelled.js` |
| Paper card `#papers` | Năm, tên bài có link, tác giả, một câu đóng góp, khái niệm liên quan | `papers` | `#papers` | `paper-card.css` |
| Thumbnail gallery `#gallery` | Nhiều mẫu tốn chỗ thì để hình thu nhỏ trong lưới; chi tiết mở trong tấm đáy, có Previous / Next và link riêng |  | `#gallery` | `gallery.css` |

**Controls & labels**

| Component (`kit.html#…`) | Là gì, dùng khi nào | Khối JSON | README, hàm | File |
|---|---|---|---|---|
| Button `#buttons` | Một nút chính cho mỗi vùng; còn lại là nút viền hoặc nút không viền |  | `#buttons` | `button.css` |
| Dropdown `#dropdown` | Mọi <select> tự thành nút và danh sách nổi; phần tử gốc vẫn giữ giá trị và phát change |  | `#dropdown` | `dropdown.css` |
| Text field `#controls` | Nhãn luôn đứng trên ô |  | `#controls` | `controls.css` |
| Slider `#slider` | Chọn một số trong khoảng khi con số chính xác không quan trọng bằng việc thấy kết quả đổi theo |  | `#controls` | `range.css` |
| Checkbox, radio, switch `#choice` | Ô đánh dấu cho nhiều lựa chọn, nút tròn khi chỉ chọn một, công tắc khi có tác dụng ngay |  | `#choice` | `choice.css` |
| Search and empty state `#search-field` | Ô tìm cho danh sách dài; khối rỗng nói rõ vì sao không có gì và làm gì tiếp |  | `#search` | `search.css` |
| Popup `#modal` | Nội dung dài là tấm đáy, cuộn bên trong; nội dung ngắn tự thành hộp giữa | `modal` | `#modal` | `modal.css` |
| Badges `#badges` | Nhãn nhỏ đứng cạnh chữ, không bấm được |  | `#badges` | `badge.css` |

**Visualization**

| Component (`kit.html#…`) | Là gì, dùng khi nào | Khối JSON | README, hàm | File |
|---|---|---|---|---|
| Neural network `#demo-neural-net` | Neuron xếp thành lớp; lõi đậm là activation lớn, cạnh đậm là đóng góp lớn | `viz` | `V.graph` | `demo/snippets/neural-net.html` |
| Computational graph `#demo-comp-graph` | Giá trị đi tới, gradient đi lùi | `viz` | `V.graph` | `demo/snippets/comp-graph.html` |
| Routing graph `#demo-routing` | Mỗi token nối tới vài expert; hộp cho thấy tải | `viz` | `V.graph` | `demo/snippets/routing.html` |
| Block diagram `#demo-blocks` | Chồng khối theo luồng dữ liệu | `viz` | `.k-arch` | `demo/snippets/blocks.html` |
| Encoder–decoder `#demo-arch` | Nhiều cột, tô khối theo từng bước | `viz` | `V.arch`, `.k-stepper` | `demo/snippets/arch.html` |
| Bar chart `#demo-chart-bar` | Viết số liệu vào một bảng HTML, không viết JS | `chart` | `#chart` | `chart.css` |
| Grouped, stacked `#demo-chart-groups` | Thêm cột vào bảng là thêm chuỗi | `chart` | `#chart` | `chart.css` |
| Line chart `#demo-chart-line` | Cột 1 là số thì trục x đúng tỉ lệ | `chart` | `#chart` | `chart.css` |
| Area chart `#demo-chart-area` | Một chuỗi thì tô vùng dưới đường; nhiều chuỗi thì chồng lên nhau | `chart` | `#chart` | `chart.css` |
| Scatter plot `#demo-chart-scatter` | Hai cột số là x và y, cột chữ cuối là nhóm | `chart` | `#chart` | `chart.css` |
| Pie and donut `#demo-chart-donut` | Quá sáu phần thì các phần nhỏ nhất gộp thành Other; bảng số vẫn đủ | `chart` | `#chart` | `chart.css` |
| Histogram `#demo-chart-histogram` | Đưa số đo thô, hình tự chia khoảng và đếm | `chart` | `#chart` | `chart.css` |
| Box plot `#demo-chart-box` | Mỗi cột một nhóm, mỗi ô một lần đo | `chart` | `#chart` | `chart.css` |
| Function and moving point `#demo-gd` | Điểm nhảy từng bước trên một đường cong | `viz` | `V.axes`, `V.line`, `V.loop` | `demo/snippets/gd.html` |
| Curve family `#demo-curves` | Nhiều đường, kèm con trỏ, dải, vạch tham chiếu, điểm mốc | `viz` | `V.cursor`, `V.region`, `V.refLine` | `demo/snippets/curves.html` |
| Log scale, grouped bars `#demo-log-log` | Trục log có vạch phụ, lớp hình cắt trong vùng vẽ, cột theo nhóm | `viz` | `V.log`, `V.clip`, `V.groupedBars` | `demo/snippets/log-log.html` |
| Tangent `#demo-tangent` | Độ dốc của đường cong tại một điểm | `viz` | `V.tangent` | `demo/snippets/tangent.html` |
| Distributions `#demo-mapping` | Hai mật độ, và ánh xạ từ trục z sang trục x | `viz` | `V.mapArrows`, `V.numberLine` | `demo/snippets/mapping.html` |
| Trade-off curve `#demo-tradeoff` | Điểm chạy giữa hai mục tiêu | `viz` | `V.line`, `V.marker`, `V.bars` | `demo/snippets/tradeoff.html` |
| Calculator `#demo-calculator` | Ô nhập số; bảng và cột cùng cập nhật | `viz` | `V.bars`, `.k-table` | `demo/snippets/calculator.html` |
| Legend `#demo-legend` | Mọi mẫu nét của chú giải | `viz` | `V.legend` | `demo/snippets/legend.html` |
| Recolouring `#demo-palettes` | Đổi màu một vùng, một hình hay một phần tử; mọi hình của kit đều theo | `viz` | `#doi-mau-hinh` | `demo/snippets/palettes.html` |
| Vectors on a plane `#demo-embedding` | Điểm kéo được bằng chuột, ngón tay hoặc phím mũi tên; tên tự tránh nhau | `viz` | `V.scatter`, `V.vector` | `demo/snippets/embedding.html` |
| Scatter and fitted line `#demo-line-fit` | Sai số từng điểm, và loss trên trục log | `viz` | `V.scatter`, `V.line`, `V.marker` | `demo/snippets/line-fit.html` |
| Decision regions `#demo-decision` | Nền tô theo output, đường ranh giới | `viz` | `V.field`, `V.boundary` | `demo/snippets/decision.html` |
| Number line `#demo-quantize` | Giá trị kéo được trên trục, dây nối tới mức gần nhất | `viz` | `V.numberLine`, `V.scatter`, `V.bez` | `demo/snippets/quantize.html` |
| Heatmap and bars `#demo-attention` | Weight của từng cặp token, và xác suất của một hàng | `viz` | `V.heatmap` với bars | `demo/snippets/attention.html` |
| Matrix and arcs `#demo-matrix` | Ma trận sửa được, heatmap che tam giác, cung giữa các token | `viz` | `V.matrix`, `V.heatmap`, `V.arcs` | `demo/snippets/matrix.html` |
| Row lookup `#demo-lookup` | One-hot nhân ma trận lấy đúng một hàng | `viz` | `V.ribbon`, `V.bracket`, `V.seq` | `demo/snippets/lookup.html` |
| Sliding window `#demo-convolution` | Kernel trượt trên ảnh, ra feature map | `viz` | `V.windowGrid`, `V.ribbon` | `demo/snippets/convolution.html` |
| Stride and padding `#demo-stride` | Kernel đặt vừa bao nhiêu chỗ trên một hàng | `viz` | `V.stride` | `demo/snippets/stride.html` |
| Per-layer bars `#demo-log-bars` | Độ lớn theo từng layer, trục log | `viz` | `V.logBars` | `demo/snippets/log-bars.html` |
| Token chips `#demo-tokens` | Hàng token có ID (tokenizer cl100k_base); token chọn được là nút có aria-pressed | `viz` | `.k-token` | `demo/snippets/tokens.html` |
| Token states `#demo-token-states` | Token đang tính, đã có trong cache, vừa sinh ra, qua từng bước | `viz` | `V.card`, `V.seq` | `demo/snippets/token-states.html` |
| Token merging `#demo-bpe` | Chữ cái gộp dần thành token, và số lần gặp của từng cặp | `viz` | `V.card`, `V.ribbon`, `V.bars` | `demo/snippets/bpe.html` |
| Prompt card `#demo-prompt` | Chỉ dẫn, ví dụ, chỗ model viết tiếp | `viz` | `.k-prompt` | `demo/snippets/prompt.html` |
| Ranking list `#demo-rank` | Đổi thứ tự, sinh ra các cặp để so | `viz` | `V.rank` | `demo/snippets/rank.html` |
<!-- catalog:end -->
