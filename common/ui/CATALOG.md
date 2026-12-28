# common/ui — bảng chọn component

Tìm ở bảng này trước khi vẽ thêm bất cứ gì. Bảng do `node common/ui/tools/kit-catalog.cjs` sinh từ `kit.html` và `kits/`; đừng sửa tay.

- Xem HTML mẫu của một ô: `grep -n 'template id="<id>"' -A40 common/ui/kit.html`. Đọc mục README: `grep -n '#<neo>' common/ui/README.md` rồi đọc từ dòng ấy.
- Cột Khối JSON: `type` dùng trong file nội dung, cú pháp ở `CONTENT-SCHEMA.md`.
- Khối `viz`: JSON chỉ giữ lời; phần vẽ là JS. Chép từ file `demo/snippets/…` ở cột cuối, tra hàm (tên không kèm `V.`): `grep -nE '\b<tên>\(' common/ui/README.md`.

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
| Language switch `#lang-switch` | Trang viết đủ hai thứ tiếng: nút trên thanh trên đổi ngôn ngữ của cả trang, giữ chỗ đang đọc |  | `#lang-switch` | `lang-switch.css` |
| Table of contents `#toc` | Danh sách "On this page" dựng từ h2 / h3: tô mục đang đọc, chữ sẫm cho mục đã qua, bấm thì cuộn tới |  | `#toc` | `toc.css` |
| Sidebar `#sidebar` | Hai loại: cột trái của cả trang, và cột trong một khung của bài |  | `#sidebar` | `sidebar.css` |
| File tree `#tree` | Viết danh sách lồng nhau; mục có ul bên trong là folder | `tree` | `#tree` | `tree.css` |
| Part `#part` | Gom vài section của trang dài thành một phần có tên, có số thứ tự | `part` | `#part` | `css/base/layout.css` |
| Section index `#section-index` | Đứng đầu trang dài, cho thấy cả trang có những nhóm nào |  | `#section-index` | `section-index.css` |
| Read mark `#read-mark` | Cuối mỗi mục của một trang dài, đọc nhiều lần mới hết: bấm để nhớ mục nào đã đọc |  | `#read-mark` | `read-mark.css` |
| Pager `#pager` | Cuối trang chương: sang chương trước, chương sau |  | `#pager` | `pager.css` |
| Footer `#footer` | Trang ngắn thì chân trang vẫn nằm sát đáy màn |  | `#footer` | `footer.css` |
| Cards `#cards` | Lộ trình chương dựng từ window.COURSE; thẻ page dựng từ window.HUB. Mục chưa xong có viền đứt |  | `#cards` | `card-grid.css` |
| Book cover `#cover` | Bìa sách vẽ bằng chữ và một hoạ tiết, cho danh sách sách |  | `#cover` | `cover.css` |
| Hub index `#hub` | Danh mục của trang chủ: khu, mục, môn, ô tìm bỏ dấu, phím tắt, hai kiểu xem |  | `#hub` | `hub.css` |

**Text blocks**

| Component (`kit.html#…`) | Là gì, dùng khi nào | Khối JSON | README, hàm | File |
|---|---|---|---|---|
| Hero `#hero` | Đầu trang: nhãn nhỏ, tên khái niệm, một câu dẫn, hàng thông tin | `hero` | `#hero` | `hero.css` |
| TL;DR `#tldr` | Đọc xong khối này là đủ ý chính: một câu lớn, tối đa ba gạch | `tldr` | `#callouts` | `callout.css` |
| Callouts `#callouts` | Sáu loại, mỗi loại một màu và một dấu | `callout` | `#callouts` | `callout.css` |
| Definitions `#definitions` | Danh sách thuật ngữ và nghĩa, cho vài mục ngắn | `defs` | `#text` | `css/base/elements.css` |
| Entry with slots `#entry` | Loạt nhiều mục cùng khuôn: số, tên, tên gốc, định nghĩa, rồi các ô có nhãn (Ví dụ, Áp dụng…). Bảng nhãn dùng riêng được | `entry` | `#entry` | `entry.css` |
| Train of thought `#think` | Kể các bước suy nghĩ dẫn tới một quyết định, có đường nối: tự hỏi, nghĩ hoặc thấy, rồi quyết | `think` | `#think` | `think.css` |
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
| Data check `#data-check` | Bảng dữ liệu có chỗ sai được bôi đỏ | `data-figure` | `#data-check` | `js/components/data-check.js` |
| Unit strip `#units` | Cho thấy bao nhiêu trên tổng số khi đếm được từng thứ một (cột, người, ngày), tối đa khoảng 200 ô | `units` | `#units` | `units.css` |
| Compare `#blocks` | Hai hoặc ba khối cạnh nhau | `compare` | `#blocks` | `compare.css` |
| Before / after `#before-after` | Hai ảnh cùng góc nhìn chồng lên nhau | `before-after` | `#before-after` | `before-after.css` |
| Flow `#flow` | Các bước của một quy trình, dòng thời gian, có mũi tên nối: thấy cả chuỗi cùng lúc | `flow` | `#flow` | `flow.css` |
| Stepper `#stepper` | Đi qua các bước, mỗi lần bấm hiện một bước | `stepper` | `#stepper` | `stepper.css` |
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
| Token chips `#demo-tokens` | Hàng token có ID (tokenizer cl100k_base); token chọn được là nút có aria-pressed | `tokens` | `.k-token` | `demo/snippets/tokens.html` |
| Token states `#demo-token-states` | Token đang tính, đã có trong cache, vừa sinh ra, qua từng bước | `viz` | `V.card`, `V.seq` | `demo/snippets/token-states.html` |
| Tokens over time `#demo-token-steps` | Chuỗi dài thêm một token mỗi bước: bước nào tính token nào, token nào đọc lại | `viz` | `V.tokenRow`, `V.tokenSteps` | `demo/snippets/token-steps.html` |
| Token merging `#demo-bpe` | Chữ cái gộp dần thành token, và số lần gặp của từng cặp | `viz` | `V.card`, `V.ribbon`, `V.bars` | `demo/snippets/bpe.html` |
| Prompt card `#demo-prompt` | Chỉ dẫn, ví dụ, chỗ model viết tiếp | `viz` | `.k-prompt` | `demo/snippets/prompt.html` |
| Ranking list `#demo-rank` | Đổi thứ tự, sinh ra các cặp để so | `viz` | `V.rank` | `demo/snippets/rank.html` |
<!-- catalog:end -->

## Bộ ngành

Component chỉ một ngành cần; trang phải gắn thêm bộ của ngành: README `#field-kits`.

<!-- fields:start -->
| Ngành | Tiền tố | Component (`kits/<ngành>.html#…`) |
|---|---|---|
| `biology` | `bio` | Cell diagram `#cell` · Punnett square `#punnett` · Pedigree chart `#pedigree` · Sequence viewer `#sequence` · Codon table `#codons` · Phylogenetic tree `#phylo` · Life cycle `#cycle` · Food web `#foodweb` · Species card `#taxa` |
| `chemistry` | `chem` | Periodic table `#periodic` · Molecule `#molecule` · Reaction equation `#equation` · Electron configuration `#electrons` · Energy profile `#energy` · Titration curve `#titration` · Hazard label `#hazard` · Phase diagram `#phase` |
| `physics` | `phys` | Free-body diagram `#forces` · Motion graphs `#motion` · Projectile motion `#projectile` · Energy bars `#energy` · Circuit diagram `#circuit` · Field lines `#field` · Ray diagram `#rays` · Wave `#wave` |
| `calculus` | `calc` | Limit `#limit` · Linked graphs `#graphs` · Variation table `#variation` · Riemann sums `#riemann` · Taylor polynomial `#taylor` · Solid of revolution `#revolve` · Slope field `#slope` · Contour map `#contour` · Worked steps `#steps` |
| `statistics` | `stat` | Probability tree `#tree` · Natural frequencies `#frequency` · Venn diagram `#venn` · Distribution tables `#distribution` · Sampling distribution `#sampling` · Confidence intervals `#intervals` · Power and errors `#power` · Hypothesis test `#test` · Bayesian updating `#bayes` · Resampling `#resample` |
| `cryptography` | `crypto` | XOR rows `#xor` · Block cipher modes `#modes` · AES state `#aes` · Hash function `#hash` · Modular arithmetic `#modular` · Public-key arithmetic `#pubkey` · Protocol `#protocol` · Elliptic curve `#curve` · Secret sharing `#shamir` |
| `history` | `hist` | Timeline `#timeline` · Eras side by side `#eras` · Historical map `#map` · Primary source `#source` · Sources compared `#versions` · Cause and effect `#causes` · Family tree `#lineage` · Figure card `#person` |
| `economics` | `econ` | Supply and demand `#market` · Production possibilities `#ppf` · Cost curves `#costs` · Payoff matrix `#payoff` · Lorenz curve `#lorenz` · Financial statement `#statement` · Cash-flow timeline `#cashflow` · Circular flow `#circular` |
| `languages` | `lang` | Vocabulary entry `#vocab` · Parallel text and dialogue `#parallel` · Annotated text `#annotated` · Verse scansion `#verse` · Interlinear gloss `#gloss` · Syntax tree `#tree` · Paradigm table `#paradigm` · Tone contours `#tones` |
<!-- fields:end -->
