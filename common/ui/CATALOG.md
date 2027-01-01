# common/ui — bảng chọn component

Tìm ở bảng này trước khi vẽ thêm bất cứ gì. Bảng do `node common/ui/tools/kit-catalog.cjs` sinh từ `kit.html` và `kits/`; đừng sửa tay.

- Tìm theo từ khoá **không dấu**, tiếng Việt hoặc tiếng Anh: `grep -in '<từ khoá>' common/ui/CATALOG.md`. Gõ có dấu, hoặc nhiều từ rời nhau: `node common/ui/tools/kit-catalog.cjs --find '<từ khoá>'`.
- Xem HTML mẫu của một ô: `grep -n 'template id="<id>"' -A40 common/ui/kit.html` (bộ ngành: `common/ui/kits/<ngành>.html`). Đọc mục README: `grep -n '#<neo>' common/ui/README.md` rồi đọc từ dòng ấy; bộ ngành: `common/ui/fields/<ngành>/README.md`, cùng neo.
- Cột Khối JSON: `type` dùng trong file nội dung, cú pháp ở `CONTENT-SCHEMA.md`. Tên có gạch nối của cột `name`, và `labelled`: là `name` của khối `data-figure`.
- Khối `viz`: JSON chỉ giữ lời; phần vẽ là JS. Chép từ file `demo/snippets/…` ở cột File, tra hàm (tên không kèm `V.`): `grep -nE '\b<tên>\(' common/ui/README.md`.

<!-- catalog:start -->
**Foundations**

| Component (`kit.html#…`) | Là gì, dùng khi nào | Khối JSON | README, hàm | File | Từ khoá |
|---|---|---|---|---|---|
| Design tokens `#tokens` | Dùng khi viết CSS: component chỉ gọi biến, không ghi mã màu thô |  | `#shared-rules` |  | color colour mau bien css variable font size chu spacing khoang cach radius bo goc theme |
| Icons `#icons` | Biểu tượng nét có sẵn, màu theo chữ. JS: Kit.icon('search') trả về chuỗi SVG |  | `#page-js` |  | bieu tuong svg icon |
| Content from JSON `#content` | Kit tải file và dựng các khối trước khi chạy component khác |  | `#content` | `js/components/content.js` | noi dung json renderer du lieu schema viet bai |
| Markdown `#markdown` | Đọc một file .md của repo thành trang. Mẫu đầy đủ, có tab và ô tìm: API reference |  | `#markdown` | `js/components/markdown.js` | md tai lieu readme docs van ban |

**Page & navigation**

| Component (`kit.html#…`) | Là gì, dùng khi nào | Khối JSON | README, hàm | File | Từ khoá |
|---|---|---|---|---|---|
| Page shell `#shell` | Khung của mọi page, chạy thật ở ba khổ màn: thanh trên dính, vạch tiến độ, bài, mục lục, chân trang |  | `#shell` |  | layout khung trang header nav thanh tren toc muc luc progress theme responsive |
| Language switch `#lang-switch` | Trang viết đủ hai thứ tiếng: nút trên thanh trên đổi ngôn ngữ của cả trang, giữ chỗ đang đọc |  | `#lang-switch` | `lang-switch.css` | ngon ngu tieng anh tieng viet song ngu bilingual translation segmented tab |
| Table of contents `#toc` | Danh sách "On this page" dựng từ h2 / h3: tô mục đang đọc, chữ sẫm cho mục đã qua, bấm thì cuộn tới |  | `#toc` | `toc.css` | muc luc toc on this page scroll spy scrollspy outline contents dang doc muc dang xem |
| Sidebar `#sidebar` | Hai loại: cột trái của cả trang, và cột trong một khung của bài |  | `#sidebar` | `sidebar.css` | cot ben folder explorer thu gon collapse drawer menu trai navigation danh sach chuong side bar |
| File tree `#tree` | Viết danh sách lồng nhau; mục có ul bên trong là folder | `tree` | `#tree` | `tree.css` | folder cay thu muc file explorer directory nested so do cay phan cap hierarchy |
| Part `#part` | Gom vài section của trang dài thành một phần có tên, có số thứ tự | `part` | `#part` | `css/base/layout.css` | phan chuong gom nhom section trang dai chia phan part 1 of 5 danh so phan |
| Section index `#section-index` | Đứng đầu trang dài, cho thấy cả trang có những nhóm nào |  | `#section-index` | `section-index.css` | muc luc dau trang overview tong quan tiles |
| Read mark `#read-mark` | Cuối mỗi mục của một trang dài, đọc nhiều lần mới hết: bấm để nhớ mục nào đã đọc |  | `#read-mark` | `read-mark.css` | danh dau da doc tien do hoan thanh progress done tick |
| Pager `#pager` | Cuối trang chương: sang chương trước, chương sau |  | `#pager` | `pager.css` | previous next chuyen chuong truoc sau phan trang |
| Footer `#footer` | Trang ngắn thì chân trang vẫn nằm sát đáy màn |  | `#footer` | `footer.css` | chan trang |
| Cards `#cards` | Lộ trình chương dựng từ window.COURSE; thẻ page dựng từ window.HUB. Mục chưa xong có viền đứt |  | `#cards` | `card-grid.css` | the luoi grid roadmap lo trinh khoa hoc collection |
| Book cover `#cover` | Bìa sách vẽ bằng chữ và một hoạ tiết, cho danh sách sách |  | `#cover` | `cover.css` | bia sach ke sach shelf book tac gia cover library |
| Hub index `#hub` | Danh mục của trang chủ: khu, mục, môn, ô tìm bỏ dấu, phím tắt, hai kiểu xem |  | `#hub` | `hub.css` | trang chu danh muc home search phim tat |

**Text blocks**

| Component (`kit.html#…`) | Là gì, dùng khi nào | Khối JSON | README, hàm | File | Từ khoá |
|---|---|---|---|---|---|
| Hero `#hero` | Đầu trang: nhãn nhỏ, tên khái niệm, một câu dẫn, hàng thông tin | `hero` | `#hero` | `hero.css` | dau trang tieu de mo dau title header |
| TL;DR `#tldr` | Đọc xong khối này là đủ ý chính: một câu lớn, tối đa ba gạch | `tldr` | `#callouts` | `callout.css` | tom tat summary y chinh |
| Callouts `#callouts` | Sáu loại, mỗi loại một màu và một dấu. Nhãn tiếng Anh; nói rõ thêm thì nối bằng dấu “·” | `callout` | `#callouts` | `callout.css` | ghi chu note tip warning canh bao pitfall mistake analogy notice alert |
| Definitions `#definitions` | Danh sách thuật ngữ và nghĩa, cho vài mục ngắn | `defs` | `#text` | `css/base/elements.css` | thuat ngu nghia dl danh sach |
| Entry with slots `#entry` | Loạt nhiều mục cùng khuôn: số, tên, tên gốc, định nghĩa, rồi các ô có nhãn (Ví dụ, Áp dụng…). Bảng nhãn dùng riêng được | `entry` | `#entry` | `entry.css` | muc danh so the nhan vi du ap dung y chinh lap luan sach nguy bien nguyen tac slots card list |
| Train of thought `#think` | Kể các bước suy nghĩ dẫn tới một quyết định, có đường nối: tự hỏi, nghĩ hoặc thấy, rồi quyết | `think` | `#think` | `think.css` | dong suy nghi tu hoi nghi thay quyet dinh reasoning decision question vi sao quyet dinh ke chuyen |
| Term tooltip `#terms` | Rê chuột, Tab tới hoặc chạm để xem nghĩa tiếng Việt |  | `#terms` | `term-tooltip.css` | chu thich giai nghia hover glossary thuat ngu tooltip |
| Expand `#expand` | Đặt ngay sau ý nó mở rộng. Expand all mở mọi khối của trang để đọc liền | `details` | `#expand` | `expand.css` | accordion details gap mo an hien collapse reveal dap an |
| Formula `#formula` | Viết TeX trong chữ: $…$ trong câu, $$…$$ thành khối | `formula` | `#formula` | `formula.css` | cong thuc toan tex katex math |
| Code `#codeblock` | Khối có nhãn và nút Copy. Đoạn ngắn không cần chép thì dùng <pre><code> trần | `code` | `#codeblock` | `code-block.css` | ma nguon snippet copy pre kbd |
| Image figure `#figure` | Ảnh có số hình, chú thích, nguồn và giấy phép | `figure` | `#figure` | `figure.css` | anh hinh minh hoa image photo caption chu thich nguon giay phep license phong to zoom lightbox gallery bo anh ban do |
| Quote `#quote` | Câu trích kèm người nói, tác phẩm, năm. Nguyên văn và bản dịch đứng cùng một khối | `quote` | `#quote` | `quote.css` | trich dan cau noi blockquote cite tho verse citation nguyen van ban dich danh ngon |
| Footnotes and sources `#footnotes` | Số tự đánh theo thứ tự nhắc tới. Rê hoặc chạm vào số để xem ngay; mũi tên cuối mỗi mục đưa về chỗ đang đọc | `refs` | `#footnotes` | `footnotes.css` | chu thich cuoi trang nguon tham khao tai lieu bibliography reference citation cite footnote danh muc |
| Video and audio `#media` | Khung giữ đúng tỉ lệ từ đầu nên trang không nhảy | `media` | `#media` | `media.css` | video audio am thanh clip phim nghe nhin youtube vimeo nhung embed transcript ban chu phu de player phat |

**Explain & compare**

| Component (`kit.html#…`) | Là gì, dùng khi nào | Khối JSON | README, hàm | File | Từ khoá |
|---|---|---|---|---|---|
| Table `#sheet` | Tiêu đề dính, cột số canh phải. Bảng rộng hơn khung thì cuộn ngang, mép còn nội dung mờ dần | `table` | `#sheet` | `table-sheet.css` | bang du lieu sort filter sap xep loc data table so lieu tra cuu |
| Data check `#data-check` | Bảng dữ liệu có chỗ sai được bôi đỏ. Bấm ô hoặc tiêu đề cột để xem vì sao; đổi giữa Raw, Errors, Fixed | `data-check` | `#data-check` | `js/components/data-check.js` | soi loi du lieu bang boi do cot sai data quality error cell column raw fixed truoc sau kiem tra lam sach |
| Unit strip `#units` | Cho thấy bao nhiêu trên tổng số khi đếm được từng thứ một (cột, người, ngày), tối đa khoảng 200 ô | `units` | `#units` | `units.css` | waffle dai o vuong don vi pictogram dem ty le thanh phan phan loai bao nhieu tren tong so isotype ti le phan tram |
| Compare `#blocks` | Hai hoặc ba khối cạnh nhau. Dùng __good / __bad khi một bên rõ ràng tốt hơn | `compare` | `#blocks` | `compare.css` | so sanh tot xau pros cons versus hai cot so sanh hai phuong an uu nhuoc diem trade off |
| Before / after `#before-after` | Hai ảnh cùng góc nhìn chồng lên nhau. Kéo thanh giữa, hoặc dùng phím mũi tên | `before-after` | `#before-after` | `before-after.css` | truoc sau so sanh anh thanh keo slider compare image juxtapose ban do vien tham phuc che |
| Flow `#flow` | Các bước của một quy trình, dòng thời gian, có mũi tên nối: thấy cả chuỗi cùng lúc | `flow` | `#flow` | `flow.css` | luong buoc quy trinh timeline moc thoi gian pipeline process flowchart luu do so do quy trinh dong thoi gian so do nhan qua chuoi nguyen nhan ket qua |
| Stepper `#stepper` | Đi qua các bước, mỗi lần bấm hiện một bước. Show all để đọc liền | `stepper` | `#stepper` | `stepper.css` | tung buoc wizard next previous step by step flowchart luu do vong lap |
| Tabs `#tabs` | Cùng một ý, vài cách xem. Phím mũi tên chuyển tab; data-k-tab-default chọn tab mở đầu | `tabs` | `#tabs` | `tabs.css` | the chuyen tab segmented |
| Labelled diagram `#labelled` | Ảnh hoặc SVG có chấm đánh số, nối hai chiều với danh sách tên | `labelled` | `#labelled` | `js/components/labelled.js` | chu thich hinh nhan so do anh diem hotspot image annotate label parts bo phan tu kiem figure from data giai phau so do cau tao |
| Paper card `#papers` | Năm, tên bài có link, tác giả, một câu đóng góp, khái niệm liên quan | `papers` | `#papers` | `paper-card.css` | bai bao tham khao reference citation nguon |
| Thumbnail gallery `#gallery` | Nhiều mẫu tốn chỗ thì để hình thu nhỏ trong lưới; chi tiết mở trong tấm đáy, có Previous / Next và link riêng |  | `#gallery` | `gallery.css` | luoi hinh thu nho grid preview xem truoc |

**Practice**

| Component (`kit.html#…`) | Là gì, dùng khi nào | Khối JSON | README, hàm | File | Từ khoá |
|---|---|---|---|---|---|
| Self-check `#quiz` | Bấm một đáp án: tô đúng, sai rồi hiện giải thích | `quiz` | `#quiz` | `quiz.css` | cau hoi trac nghiem tu kiem quiz dap an |
| Multiple answers `#multi` | Câu hỏi có nhiều đáp án đúng. Sau khi chấm, đáp án bị bỏ sót hiện viền đứt | `quiz` | `#multi` | `multi.css` | nhieu dap an dung checkbox trac nghiem cau hoi multiple select bai tap |
| Numeric answer `#numeric` | Người học gõ số; kit nhận sai số cho phép và đổi đơn vị | `numeric` | `#numeric` | `numeric.css` | dien so dap so sai so don vi unit tolerance tinh toan numeric input bai tap |
| Matching `#match` | Bấm một ô bên trái rồi một ô bên phải, hoặc kéo từ ô này sang ô kia | `match` | `#match` | `match.css` | ghep cap noi cot matching pairs keo tha drag drop bai tap |
| Ordering `#order` | Kéo hàng, hoặc bấm mũi tên lên xuống. Viết các mục theo thứ tự đúng, kit tự trộn; năm chỉ hiện sau khi chấm | `order` | `#order` | `order.css` | sap xep thu tu truoc sau dong thoi gian ranking sort keo tha drag bai tap |
| Fill in the blank `#cloze` | Gõ thẳng vào câu, hoặc chọn từ trong ngân hàng từ | `cloze` | `#cloze` | `cloze.css` | dien tu vao cho trong cloze gap fill ngan hang tu word bank dien khuyet bai tap |
| Flashcards `#flashcards` | Bấm thẻ để lật, rồi chọn Again hoặc Got it. Hết bộ thì ôn lại riêng các thẻ chưa nhớ | `flashcards` | `#flashcards` | `flashcards.css` | the ghi nho flash card lat the hoc tu vung on tap anki spaced repetition bai tap |
| Exercise set `#exercise` | Gom nhiều câu thuộc mọi dạng vào một thẻ, có thanh tiến độ và tổng điểm | `exercise` | `#exercise` | `exercise.css` | bai tap tong diem phieu cham diem worksheet score kiem tra de thi |

**Controls & labels**

| Component (`kit.html#…`) | Là gì, dùng khi nào | Khối JSON | README, hàm | File | Từ khoá |
|---|---|---|---|---|---|
| Button `#buttons` | Một nút chính cho mỗi vùng; còn lại là nút viền hoặc nút không viền |  | `#buttons` | `button.css` | nut bam cta icon toggle group loading |
| Dropdown `#dropdown` | Mọi <select> tự thành nút và danh sách nổi; phần tử gốc vẫn giữ giá trị và phát change |  | `#dropdown` | `dropdown.css` | select menu chon danh sach combobox |
| Text field `#controls` | Nhãn luôn đứng trên ô. Lỗi báo bằng màu viền và một dòng chữ, không chỉ bằng màu |  | `#controls` | `controls.css` | form input o nhap textarea number loi error bieu mau |
| Slider `#slider` | Chọn một số trong khoảng khi con số chính xác không quan trọng bằng việc thấy kết quả đổi theo |  | `#controls` | `range.css` | range thanh truot keo |
| Checkbox, radio, switch `#choice` | Ô đánh dấu cho nhiều lựa chọn, nút tròn khi chỉ chọn một, công tắc khi có tác dụng ngay |  | `#choice` | `choice.css` | chon cong tac bat tat toggle form tick tay danh dau checkmark |
| Search and empty state `#search-field` | Ô tìm cho danh sách dài; khối rỗng nói rõ vì sao không có gì và làm gì tiếp |  | `#search` | `search.css` | tim kiem o tim loc filter rong khong co ket qua empty |
| Popup `#modal` | Nội dung dài là tấm đáy, cuộn bên trong; nội dung ngắn tự thành hộp giữa | `modal` | `#modal` | `modal.css` | dialog modal sheet hop thoai tam day overlay |
| Badges `#badges` | Nhãn nhỏ đứng cạnh chữ, không bấm được |  | `#badges` | `badge.css` | nhan huy hieu chip tag sao stars level kbd phim |

**Visualization**

| Component (`kit.html#…`) | Là gì, dùng khi nào | Khối JSON | README, hàm | File | Từ khoá |
|---|---|---|---|---|---|
| System map `#uml-map` | Dùng khi hệ thống gồm vài máy hoặc vài khối, và cần biết chúng gửi gì cho nhau | `uml-map` | `#uml-map` | `js/components/uml-map.js` | kien truc he thong ban do architecture system map component block may chu server client app ai gui gi cho ai data flow mui ten |
| Use case diagram `#uml-usecase` | Dùng để kể hệ thống làm được những việc gì, cho ai | `uml-usecase` | `#uml-usecase` | `js/components/uml-usecase.js` | use case ca su dung ca dung actor tac nhan chuc nang phan tich thiet ke he thong uml requirement yeu cau ai lam gi |
| Sequence diagram `#uml-sequence` | Dùng khi thứ tự các tin giữa vài máy là điều cần hiểu | `uml-sequence` | `#uml-sequence` | `js/components/uml-sequence.js` | sequence diagram trinh tu thong diep goi api request response message lifeline tung buoc uml ai gui gi truoc sau tin bi mat |
| Activity diagram `#uml-activity` | Dùng cho một quy trình qua tay nhiều người hoặc nhiều máy, có rẽ nhánh và việc làm song song | `uml-activity` | `#uml-activity` | `js/components/uml-activity.js` | activity diagram hoat dong quy trinh swimlane lan boi workflow luong viec song song re nhanh fork join ai lam viec nao |
| Decision spine `#uml-decision` | Dùng cho một chuỗi điều kiện: trả lời Có thì đi tiếp xuống, trả lời Không thì rẽ ra và dừng ở đó | `uml-decision` | `#uml-decision` | `js/components/uml-decision.js` | decision flow cau hoi co khong dieu kien kiem tra guard checklist luong quyet dinh vi sao bi tu choi nhanh loi validation |
| State diagram `#uml-state` | Dùng khi một thứ có vài trạng thái và cần biết điều gì đưa nó sang trạng thái khác | `uml-state` | `#uml-state` | `js/components/uml-state.js` | state machine trang thai may trang thai chuyen trang thai transition vong doi life cycle status uml su kien |
| Class diagram `#uml-class` | Dùng cho các lớp, các bảng dữ liệu hoặc các file của một hệ thống, và quan hệ giữa chúng | `uml-class` | `#uml-class` | `js/components/uml-class.js` | class diagram so do lop er entity relationship database bang du lieu khoa chinh khoa ngoai schema thuoc tinh quan he module table |
| Layer diagram `#uml-layers` | Dùng cho một app chia theo tầng: tầng trên gọi tầng dưới | `uml-layers` | `#uml-layers` | `js/components/uml-layers.js` | layer diagram so do tang kien truc phan tang layered architecture tang giao dien tang du lieu module package dependency phu thuoc goi xuong clean architecture |
| Data contract `#contract` | Dùng để kể một cấu trúc dữ liệu: có cột gì, kiểu gì, giới hạn gì và ai chặn, kèm một hai dòng mẫu | `contract` | `#contract` | `js/components/contract.js` | data contract schema cau truc du lieu cot kieu gioi han rang buoc khoa chinh null mau json api bang column type limit constraint sample data dictionary tu dien du lieu |
| Bar chart `#demo-chart-bar` | Viết số liệu vào một bảng HTML, không viết JS | `chart` | `#chart` | `chart.css` | bieu do cot thanh ngang bar column chart so lieu csv table data excel so sanh xep hang ranking |
| Grouped, stacked `#demo-chart-groups` | Thêm cột vào bảng là thêm chuỗi. data-stacked xếp chồng, "percent" quy về 100% | `chart` | `#chart` | `chart.css` | bieu do cot nhom chong grouped stacked bar percent so sanh nhieu chuoi simpson |
| Line chart `#demo-chart-line` | Cột 1 là số thì trục x đúng tỉ lệ. Rê chuột hoặc bấm ← → để đọc mọi đường cùng lúc | `chart` | `#chart` | `chart.css` | bieu do duong line chart nhieu duong time series thoi gian xu huong dong thoi gian timeline chuoi thoi gian |
| Area chart `#demo-chart-area` | Một chuỗi thì tô vùng dưới đường; nhiều chuỗi thì chồng lên nhau | `chart` | `#chart` | `chart.css` | bieu do vung area stacked mien chong nang luong thanh phan theo thoi gian |
| Scatter plot `#demo-chart-scatter` | Hai cột số là x và y, cột chữ cuối là nhóm. Số liệu dài thì để ở file CSV | `chart` | `#chart` | `chart.css` | bieu do phan tan scatter tuong quan correlation csv nhom log trend hoi quy kepler phan bo moi quan he hai bien |
| Pie and donut `#demo-chart-donut` | Quá sáu phần thì các phần nhỏ nhất gộp thành Other; bảng số vẫn đủ | `chart` | `#chart` | `chart.css` | bieu do tron pie donut banh phan tram ti le thanh phan ty le co cau |
| Histogram `#demo-chart-histogram` | Đưa số đo thô, hình tự chia khoảng và đếm. Ví dụ này để số liệu ở khối JSON | `chart` | `#chart` | `chart.css` | histogram tan suat phan phoi frequency distribution bins bieu do tan so phan bo |
| Box plot `#demo-chart-box` | Mỗi cột một nhóm, mỗi ô một lần đo. Hộp là nửa giữa của số liệu, vạch đậm là trung vị, vòng nhỏ là điểm lẻ | `chart` | `#chart` | `chart.css` | box plot hop rau tu phan vi trung vi quartile median outlier whisker bieu do hop phan phoi phan tan so sanh nhom boxplot |
| Function and moving point `#demo-gd` | Điểm nhảy từng bước trên một đường cong | `viz` | `V.axes`, `V.line`, `V.loop` | `demo/snippets/gd.html` | loss gradient descent gd sgd duong cong line chart bieu do ham so mat mat plot vong lap lap lai iteration toi uu optimization |
| Curve family `#demo-curves` | Nhiều đường, kèm con trỏ, dải, vạch tham chiếu, điểm mốc | `viz` | `V.cursor`, `V.region`, `V.refLine` | `demo/snippets/curves.html` | line chart bieu do duong nhieu duong plot loss training nguong threshold duong tham chieu reference line |
| Log scale, grouped bars `#demo-log-log` | Trục log có vạch phụ, lớp hình cắt trong vùng vẽ, cột theo nhóm | `viz` | `V.log`, `V.clip`, `V.groupedBars` | `demo/snippets/log-log.html` | bar chart bieu do cot thang log scaling |
| Tangent `#demo-tangent` | Độ dốc của đường cong tại một điểm | `viz` | `V.tangent` | `demo/snippets/tangent.html` | tiep tuyen dao ham derivative |
| Distributions `#demo-mapping` | Hai mật độ, và ánh xạ từ trục z sang trục x | `viz` | `V.mapArrows`, `V.numberLine` | `demo/snippets/mapping.html` | phan phoi xac suat histogram gaussian chuan normal distribution bieu do mat do density xac suat bell curve hinh chuong |
| Trade-off curve `#demo-tradeoff` | Điểm chạy giữa hai mục tiêu | `viz` | `V.line`, `V.marker`, `V.bars` | `demo/snippets/tradeoff.html` | danh doi scatter duong bieu do pareto nguong threshold precision recall |
| Calculator `#demo-calculator` | Ô nhập số; bảng và cột cùng cập nhật | `viz` | `V.bars`, `.k-table` | `demo/snippets/calculator.html` | may tinh uoc luong thanh bar slider |
| Legend `#demo-legend` | Mọi mẫu nét của chú giải | `viz` | `V.legend` | `demo/snippets/legend.html` | chu giai ky hieu mau key legend |
| Recolouring `#demo-palettes` | Đổi màu một vùng, một hình hay một phần tử; mọi hình của kit đều theo | `viz` | `#doi-mau-hinh` | `demo/snippets/palettes.html` | doi mau bang mau palette theme color recolor c1 viz |
| Vectors on a plane `#demo-embedding` | Điểm kéo được bằng chuột, ngón tay hoặc phím mũi tên; tên tự tránh nhau | `viz` | `V.scatter`, `V.vector` | `demo/snippets/embedding.html` | vector mui ten mat phang embedding toa do word2vec cosine vector coordinate plane do thi toa do |
| Scatter and fitted line `#demo-line-fit` | Sai số từng điểm, và loss trên trục log | `viz` | `V.scatter`, `V.line`, `V.marker` | `demo/snippets/line-fit.html` | diem hoi quy regression scatter bieu do phan tan linear tuyen tinh loss tuong quan correlation |
| Number line `#demo-quantize` | Giá trị kéo được trên trục, dây nối tới mức gần nhất | `viz` | `V.numberLine`, `V.scatter`, `V.bez` | `demo/snippets/quantize.html` | truc so luong tu hoa quantization number line thang do |
| Heatmap and bars `#demo-attention` | Weight của từng cặp token, và xác suất của một hàng | `viz` | `V.heatmap` với bars | `demo/snippets/attention.html` | attention softmax heatmap ban do nhiet ma tran cot self weights ma tran tuong quan correlation matrix nhiet do |
| Block diagram `#demo-blocks` | Chồng khối theo luồng dữ liệu. Khung nét đứt là phần lặp; đường bên trái là residual, vào nút cộng | `viz` | `.k-arch` | `demo/snippets/blocks.html` | so do khoi kien truc block architecture flowchart luu do vong lap lap lai sequential pipeline so do khoi |
| Ranking list `#demo-rank` | Đổi thứ tự, sinh ra các cặp để so | `viz` | `V.rank` | `demo/snippets/rank.html` | xep hang thu tu danh sach keo tha drag reorder bang xep hang ranking |

**Machine learning**

| Component (`kit.html#…`) | Là gì, dùng khi nào | Khối JSON | README, hàm | File | Từ khoá |
|---|---|---|---|---|---|
| Neural network `#demo-neural-net` | Neuron xếp thành lớp; lõi đậm là activation lớn, cạnh đậm là đóng góp lớn | `viz` | `V.graph` | `demo/snippets/neural-net.html` | mang neuron network layer so do perceptron mlp |
| Computational graph `#demo-comp-graph` | Giá trị đi tới, gradient đi lùi | `viz` | `V.graph` | `demo/snippets/comp-graph.html` | do thi tinh toan backprop gradient node cay quyet dinh decision tree dag |
| Routing graph `#demo-routing` | Mỗi token nối tới vài expert; hộp cho thấy tải | `viz` | `V.graph` | `demo/snippets/routing.html` | mixture of experts sankey dinh tuyen moe so do luong phan nhanh |
| Encoder–decoder `#demo-arch` | Nhiều cột, tô khối theo từng bước | `viz` | `V.arch`, `.k-stepper` | `demo/snippets/arch.html` | transformer kien truc hai cot encoder decoder |
| Decision regions `#demo-decision` | Nền tô theo output, đường ranh giới | `viz` | `V.field`, `V.boundary` | `demo/snippets/decision.html` | vung phan loai classification ranh gioi quyet dinh perceptron sigmoid nguong threshold decision boundary |
| Per-layer bars `#demo-log-bars` | Độ lớn theo từng layer, trục log | `viz` | `V.logBars` | `demo/snippets/log-bars.html` | bieu do cot tung lop bar chart residual gradient |
| Matrix and arcs `#demo-matrix` | Ma trận sửa được, heatmap che tam giác, cung giữa các token | `viz` | `V.matrix`, `V.heatmap`, `V.arcs` | `demo/snippets/matrix.html` | ma tran cung noi attention causal mask heatmap ban do nhiet |
| Row lookup `#demo-lookup` | One-hot nhân ma trận lấy đúng một hàng | `viz` | `V.ribbon`, `V.bracket`, `V.seq` | `demo/snippets/lookup.html` | tra bang hang ma tran embedding table |
| Sliding window `#demo-convolution` | Kernel trượt trên ảnh, ra feature map | `viz` | `V.windowGrid`, `V.ribbon` | `demo/snippets/convolution.html` | convolution cua so truot tich chap kernel cnn |
| Stride and padding `#demo-stride` | Kernel đặt vừa bao nhiêu chỗ trên một hàng | `viz` | `V.stride` | `demo/snippets/stride.html` | buoc nhay dem convolution cnn |
| Token chips `#demo-tokens` | Hàng token có ID (tokenizer cl100k_base); token chọn được là nút có aria-pressed | `tokens` | `.k-token` | `demo/snippets/tokens.html` | chu mau the token tokenization chip word |
| Token states `#demo-token-states` | Token đang tính, đã có trong cache, vừa sinh ra, qua từng bước | `viz` | `V.card`, `V.seq` | `demo/snippets/token-states.html` | trang thai token sinh chu bang luoi mask |
| Tokens over time `#demo-token-steps` | Chuỗi dài thêm một token mỗi bước: bước nào tính token nào, token nào đọc lại | `viz` | `V.tokenRow`, `V.tokenSteps` | `demo/snippets/token-steps.html` | hang token theo thoi gian bac thang buoc sinh chu kv cache tung buoc timeline |
| Token merging `#demo-bpe` | Chữ cái gộp dần thành token, và số lần gặp của từng cặp | `viz` | `V.card`, `V.ribbon`, `V.bars` | `demo/snippets/bpe.html` | gop token bpe tokenization |
| Prompt card `#demo-prompt` | Chỉ dẫn, ví dụ, chỗ model viết tiếp | `viz` | `.k-prompt` | `demo/snippets/prompt.html` | the hoi dap chat few shot |
<!-- catalog:end -->

## Bộ ngành

Hình dựng từ JSON: khối `{"type": "data-figure", "name": …}`; trang phải gắn thêm `kit.css`, `kit.js` của bộ ấy (README `#field-kits`). Trang ngành khác cũng gắn được.

<!-- fields:start -->
**Biology**: `kits/biology.html`, `fields/biology/`

| Component | Là gì, dùng khi nào | `name` | Từ khoá |
|---|---|---|---|
| Cell diagram `biology.html#cell` | Hai hình tế bào vẽ sẵn, theo theme của trang | `labelled` | te bao bao quan organelle dong vat thuc vat animal plant labelled diagram hinh co nhan cau truc ty the luc lap mang thanh nucleus mitochondria chloroplast membrane |
| Punnett square `biology.html#punnett` | Chọn kiểu gene của bố mẹ, ra các tổ hợp và tỉ lệ ở đời con | `bio-punnett` | lai di truyen mendel gene allele kieu hinh kieu gene ti le genetics cross nhom mau blood abo dihybrid x linked bang phep troi lan tinh trang dong hop phan li giao tu dominant recessive genotype phenotype |
| Pedigree chart `biology.html#pedigree` | Ký hiệu chuẩn của di truyền người. Genotypes suy ra kiểu gene của từng người từ chính phả hệ | `bio-pedigree` | pha he gia dinh benh di truyen hereditary family tree carrier x linked recessive lien ket gioi tinh haemophilia so do cay mang gene mau kho dong autosomal dominant |
| Sequence viewer `biology.html#sequence` | DNA, mRNA và protein thẳng hàng theo codon. Khai nhiều biến thể thì chỗ khác bản đầu được đánh dấu | `bio-sequence` | dna rna mrna protein amino acid codon dich ma phien ma dot bien translation transcription mutation gene adn arn axit amin trinh tu nucleotide base lech khung doc mat them frameshift deletion insertion missense nonsense silent point |
| Codon table `biology.html#codons` | Mã di truyền chuẩn, 64 codon. Bấm một codon, các codon cùng nghĩa sáng theo | `bio-codons` | bang ma di truyen genetic code amino acid 64 bo ba aug stop adn arn axit amin mo dau ket thuc triplet start codon |
| Phylogenetic tree `biology.html#phylo` | Cây dựng từ chuỗi Newick. Bấm hai loài để thấy tổ tiên chung gần nhất | `bio-phylo` | cay phat sinh tien hoa cladogram newick to tien chung evolution mrca loai phan ho hang phylogram phylogeny common ancestor |
| Life cycle `biology.html#cycle` | Các giai đoạn đi theo chiều kim đồng hồ; màu cung cho biết lưỡng bội hay đơn bội | `bio-cycle` | vong doi chu trinh song giai doan meiosis fertilisation giam phan thu tinh duong xi buom fern butterfly ky bien thai sinh san life cycle metamorphosis |
| Food web `biology.html#foodweb` | Mũi tên đi từ thức ăn tới kẻ ăn. Bấm một loài để thấy nó ăn gì và loài nào chỉ sống nhờ nó | `bio-foodweb` | luoi thuc an chuoi thuc an sinh thai ecology he sinh thai trophic bac dinh duong nam cuc antarctic vat san xuat tieu thu con moi thit food chain producer consumer predator prey |
| Species card `biology.html#taxa` | Bậc phân loại và tình trạng bảo tồn. Hai, ba loài đứng cạnh nhau thì bậc chung được tô màu | `bio-taxa` | phan loai sinh vat classification taxonomy loai ho su tu soi saola iucn sach do red list bac phan loai the gioi nganh lop bo chi danh phap ten khoa hoc bao ton kingdom phylum genus species conservation |

**Chemistry**: `kits/chemistry.html`, `fields/chemistry/`

| Component | Là gì, dùng khi nào | `name` | Từ khoá |
|---|---|---|---|
| Periodic table `chemistry.html#periodic` | Bấm một nguyên tố để xem số liệu. Đổi Colour by để thấy độ âm điện, năng lượng ion hoá | `chem-periodic` | bang tuan hoan nguyen to hoa hoc nhom chu ki do am dien ban kinh nang luong ion hoa element electronegativity family group period he thong mendeleev kim loai phi khi hiem periodic table metal noble gas |
| Molecule `chemistry.html#molecule` | Viết phân tử bằng SMILES, kit tự vẽ công thức khung và công thức Lewis, tính khối lượng mol và điện tích hình thức | `chem-molecule` | phan tu cong thuc cau tao khung lewis smiles nhom chuc dong phan lien ket electron huu co structure skeletal functional group isomer hoa hoc cuc molecular bond polar |
| Reaction equation `chemistry.html#equation` | Bấm − + để chỉnh hệ số. Bảng dưới đếm từng nguyên tố ở hai vế | `chem-equation` | phuong trinh phan ung can bang he so nguyen tu dien tich oxi hoa khu thuan nghich balance balancer stoichiometry hoc cong thuc dinh luat bao toan khoi luong chemical reaction redox |
| Electron configuration `chemistry.html#electrons` | Ô orbital xếp theo thứ tự điền, điền theo cấu hình thật | `chem-electrons` | cau hinh electron orbital o luong tu phan lop spin hund aufbau pauli ngoai le cr cu ion shell subshell obitan hoa tri doc than thuan nghich valence unpaired |
| Energy profile `chemistry.html#energy` | Từ chất đầu lên đỉnh là Ea, chênh hai đầu là ΔH | `chem-energy` | gian do nang luong hoat hoa xuc tac enthalpy entanpi toa nhiet thu nhiet trang thai chuyen tiep activation energy catalyst transition state arrhenius toc phan ung bieu exothermic endothermic reaction rate |
| Titration curve `chemistry.html#titration` | pH tính thật tại từng giọt. Đổi chỉ thị để xem nó đổi màu ở đâu so với điểm tương đương | `chem-titration` | duong cong chuan do ph axit bazo diem tuong duong chi thi mau dem buffer pka phenolphtalein metyl da cam indicator equivalence trung hoa manh yeu acid base strong weak curve |
| Hazard label `chemistry.html#hazard` | Nhãn theo GHS. Bấm hình đồ để xem nghĩa và câu H đi cùng nó | `chem-hazard` | nhan hoa chat ghs hinh do canh bao nguy hiem doc an mon de chay an toan phong thi nghiem pictogram safety clp sds bieu tuong ky hieu hai no warning symbol |
| Phase diagram `chemistry.html#phase` | Kéo điểm trên hình, hoặc hai thanh trượt, để đi qua các pha | `chem-phase` | gian do pha trang thai ran long khi diem ba diem toi han soi nong chay thang hoa ap suat nhiet do triple critical supercritical bieu su chuyen the bay hoi ngung tu dong dac nuoc da kho melting boiling sublimation |

**Physics**: `kits/physics.html`, `fields/physics/`

| Component | Là gì, dùng khi nào | `name` | Từ khoá |
|---|---|---|---|
| Free-body diagram `physics.html#forces` | Vẽ mọi lực lên một vật theo đúng độ lớn và hướng, tách thành phần, cộng ra hợp lực | `phys-forces` | luc phan luc ma sat trong luc hop luc mat phang nghieng can bang newton free body diagram force friction incline tension so do bieu dinh luat luong cang day he gravity weight |
| Motion graphs `physics.html#motion` | Vị trí, vận tốc, gia tốc theo thời gian, chung một con trỏ | `phys-motion` | chuyen dong thang van toc gia toc quang duong do thi x t v t a t roi tu do duoi kip kinematics velocity acceleration position time hoc deu nhanh dan cham doi displacement graph |
| Projectile motion `physics.html#projectile` | Quỹ đạo của vật bị ném, vận tốc và hai thành phần ở từng lúc | `phys-projectile` | nem xien nem ngang quy dao parabol tam xa do cao cuc dai van toc goc nem projectile trajectory range launch angle chuyen dong ban phao parabola |
| Energy bars `physics.html#energy` | Vẽ đường trượt bằng vài điểm; động năng, thế năng, nhiệt tính ở từng lúc | `phys-energy` | dong nang the nang co nang bao toan nang luong ma sat nhiet tau luon cong energy conservation kinetic potential friction roller coaster dinh luat trong truong dan hoi |
| Circuit diagram `physics.html#circuit` | Mạch một chiều vẽ từ danh sách phần tử, theo ký hiệu IEC | `phys-circuit` | mach dien dien tro noi tiep song song dinh luat ohm cuong do dong dien hieu dien the ampe ke von ke pin bong den cong tac circuit resistor series parallel current voltage so mot chieu trong nguon suat law battery lamp switch power |
| Field lines `physics.html#field` | Đường sức và đường đẳng thế của các điện tích điểm | `phys-field` | dien truong duong suc dien tich dang the dien the coulomb luong cuc electric field charge dipole equipotential potential pho cuong do luc hieu electrostatics |
| Ray diagram `physics.html#rays` | Dựng ảnh qua thấu kính mỏng hoặc gương cầu bằng ba tia đặc biệt | `phys-rays` | thau kinh hoi tu phan ky guong cau lom loi tieu cu anh that anh ao tia sang quang hinh hoc lens mirror focal length image optics khuc xa cua vat lup may refraction reflection magnifier |
| Wave `physics.html#wave` | Sóng sin chạy trên trục x, kèm dao động của một điểm trên sóng | `phys-wave` | song co buoc song tan so chu ky bien do giao thoa song dung chong chat nut bung pha wavelength frequency interference standing wave superposition dao dong van toc truyen hoc am ngang amplitude period |

**Calculus**: `kits/calculus.html`, `fields/calculus/`

| Component | Là gì, dùng khi nào | `name` | Từ khoá |
|---|---|---|---|
| Limit `calculus.html#limit` | Giới hạn hai phía, giới hạn vô cực, giới hạn ở vô cực | `calc-limit` | gioi han epsilon delta lien tuc gian doan hai phia vo cuc limit continuity discontinuity jump removable squeeze ham diem tiem can lan |
| Linked graphs `calculus.html#graphs` | f, f′, f″ hoặc F và f xếp chồng, chung một con trỏ | `calc-graphs` | dao ham do thi tiep tuyen cat tuyen ti so sai phan nguyen ham dinh ly co ban derivative secant tangent accumulation fundamental theorem doc he goc f phay line slope antiderivative |
| Variation table `calculus.html#variation` | Bảng biến thiên tự lập từ công thức, kèm cực trị, tiệm cận và đồ thị | `calc-variation` | bang bien thien xet dau cuc tri tiem can loi lom gia tri lon nhat nho nhat khao sat ham so sign table extrema asymptote dong nghich dai tieu diem uon increasing decreasing maximum minimum inflection |
| Riemann sums `calculus.html#riemann` | Năm cách xấp xỉ một tích phân, so với giá trị đúng | `calc-riemann` | tong riemann tich phan xac dinh hinh thang simpson trung diem sai so dien tich integral trapezoid midpoint error nguyen ham duoi duong cong trai phai area under curve |
| Taylor polynomial `calculus.html#taylor` | Đa thức Taylor bậc n quanh a, sai số tại từng x và khoảng hội tụ | `calc-taylor` | chuoi taylor maclaurin da thuc xap xi ban kinh hoi tu sai so series radius of convergence khai trien luy thua phan ky approximation polynomial expansion |
| Solid of revolution `calculus.html#revolve` | Quay miền phẳng quanh một trục, cắt thành đĩa, vòng hoặc vỏ trụ, so tổng với thể tích đúng | `calc-revolve` | khoi tron xoay the tich dia vong vo tru quay quanh truc disk washer shell volume vat rotation |
| Slope field `calculus.html#slope` | Trường hướng của y′ = f(x, y). Kéo điểm đầu để đổi nghiệm, so Euler với Runge–Kutta 4 | `calc-slope` | truong huong phuong trinh vi phan euler runge kutta nghiem dieu kien dau differential equation ode initial value duong cong tich rieng direction field |
| Contour map `calculus.html#contour` | Đường mức và mặt z = f(x, y), gradient tại điểm kéo được, điểm tới hạn, điều kiện Lagrange | `calc-contour` | ham hai bien duong muc gradient dao ham rieng dao ham theo huong diem yen ngua cuc tri lagrange level curve partial saddle surface co dieu kien nhan tu ban do dong multivariable constraint |
| Worked steps `calculus.html#steps` | Lời giải từng dòng, mỗi bước gọi tên quy tắc | `calc-steps` | loi giai tung buoc quy tac tich thuong ham hop day chuyen tich phan tung phan step by step product quotient chain rule integration by parts tinh dao nguyen bai tap derivative antiderivative substitution |

**Statistics**: `kits/statistics.html`, `fields/statistics/`

| Component | Là gì, dùng khi nào | `name` | Từ khoá |
|---|---|---|---|
| Probability tree `statistics.html#tree` | Nhân dọc nhánh, cộng các lá. Bấm một lá để thấy phép nhân; chọn một kết quả để cộng các lá và hỏi ngược về nhánh đầu | `stat-tree` | cay xac suat xac suat co dieu kien quy tac nhan cong xac suat toan phan bayes rut bi khong hoan lai conditional total probability monty hall branch so do cay cay quyet dinh decision tree probability tree |
| Natural frequencies `statistics.html#frequency` | Đếm người thay cho nhân phần trăm. Trong những ai dương tính, bao nhiêu người thật sự có bệnh: chỉ cần nhìn số chấm | `stat-frequency` | tan suat tu nhien bayes sang loc xet nghiem duong tinh gia am tinh gia do nhay do dac hieu bang 2x2 confusion matrix ma tran nham lan prevalence sensitivity specificity ppv npv base rate bieu do cham dem nguoi ti le mac benh dot plot icon array screening test diagnostic |
| Venn diagram `statistics.html#venn` | Hai hoặc ba biến cố. Chọn phép toán, chọn điều kiện, hoặc bấm thẳng vào từng vùng để tự ghép biến cố | `stat-venn` | venn bien co giao hop phan bu xung khac doc lap co dieu kien khong gian mau tap hop bao ham loai tru sample space union intersection complement conditional independent mutually exclusive inclusion exclusion so do ven bieu do ven vong tron euler diagram set theory |
| Distribution tables `statistics.html#distribution` | Thay cho bảng tra ở cuối sách. Kéo ngưỡng để đọc xác suất; gõ xác suất để ra giá trị tới hạn | `stat-distribution` | phan phoi bang tra gia tri toi han xac suat duoi normal chuan student t chi square chi binh phuong f binomial nhi thuc poisson geometric hypergeometric sieu boi exponential mu uniform deu gamma beta lognormal critical value cdf quantile phan vi z table p value phan phoi xac suat probability distribution density mat do ham phan phoi duoi trai duoi phai hai duoi one tailed two tailed percentile p value |
| Sampling distribution `statistics.html#sampling` | Tổng thể ở trên, một mẫu ở giữa, trung bình của mọi mẫu ở dưới | `stat-sampling` | dinh ly gioi han trung tam clt luat so lon lay mau trung binh mau phan phoi mau sai so chuan standard error simulation mo phong law of large numbers central limit theorem running mean phan bo mau dinh li gioi han trung tam histogram bell curve hinh chuong sampling |
| Confidence intervals `statistics.html#intervals` | Làm cùng một nghiên cứu 100 lần. Mỗi vạch là một khoảng tin cậy; vạch đỏ cam có dấu × là khoảng trượt giá trị thật | `stat-intervals` | khoang tin cay lap lai 100 lan do phu coverage margin of error sai so t z wald wilson ti le trung binh confidence level khoang uoc luong uoc luong khoang confidence interval ci error bar |
| Power and errors `statistics.html#power` | Hai thế giới: H₀ đúng và H₁ đúng. Kéo mức khác biệt, cỡ mẫu, α để thấy báo nhầm đổi lấy bỏ sót ra sao | `stat-power` | kiem dinh gia thuyet power do manh sai lam loai 1 loai 2 alpha beta co mau h0 h1 mien bac bo muc y nghia type i type ii error sample size effect size cohen luc kiem dinh hypothesis testing power analysis duong tinh gia am tinh gia ab test a b test |
| Hypothesis test `statistics.html#test` | Đưa số liệu, chọn tên kiểm định. Hình tính thống kê, p-value, khoảng tin cậy, cỡ hiệu ứng, rồi đọc kết quả thành một câu | `stat-test` | kiem dinh gia thuyet t test welch paired bat cap anova chi binh phuong ti le p value p value khoang tin cay co hieu ung cohen fisher q q plot bac tu do doc lap goodness of fit significance kiem dinh thong ke hypothesis testing ab test a b test t test so sanh hai nhom phan tich phuong sai ket qua thi nghiem statistical test |
| Bayesian updating `statistics.html#bayes` | Điều tin trước, bằng chứng, điều tin sau. Thêm từng dữ kiện để thấy posterior trượt dần về phía dữ liệu và hẹp lại | `stat-bayes` | bayes prior likelihood posterior tien nghiem hau nghiem beta binomial normal khoang kha tin credible interval cap nhat conjugate dinh ly bayes bayesian inference suy luan bayes niem tin |
| Resampling `statistics.html#resample` | Không cần công thức phân phối: xáo nhãn hai nhóm nhiều lần để có p-value | `stat-resample` | permutation test hoan vi xao tron bootstrap rut lai co hoan lai khoang tin cay p value mo phong phi tham so randomization lay mau lai kiem dinh hoan vi monte carlo shuffle resampling |

**Cryptography**: `kits/cryptography.html`, `fields/cryptography/`

| Component | Là gì, dùng khi nào | `name` | Từ khoá |
|---|---|---|---|
| XOR rows `cryptography.html#xor` | Các hàng byte xếp thẳng cột, XOR tính thật. Chọn một byte để xem tám bit của nó | `crypto-xor` | xor one time pad otp khoa dung mot lan stream cipher prg ma hoa dong dung lai khoa two time pad malleability sua ban ma bit byte hex nhi phan vigenere phep xor cong bit ma dong exclusive or keystream bitwise |
| Block cipher modes `cryptography.html#modes` | Bốn chế độ chạy AES thật. Bấm một khối để lật một bit rồi xem khối nào đổi, cả khi mã hoá lẫn khi giải mã | `crypto-modes` | che do ma hoa khoi block cipher mode ecb cbc ctr gcm aead iv nonce counter toan ven lat bit malleability anh lo hinh padding pkcs7 dem aes ma hoa khoi so do khoi encryption mode block diagram |
| AES state `cryptography.html#aes` | Trạng thái 16 byte đi qua từng bước của từng vòng AES | `crypto-aes` | aes rijndael fips 197 trang thai state subbytes shiftrows mixcolumns addroundkey s box vong round key khoa vong ma khoi tieu chuan ma hoa tien tien advanced encryption standard ma hoa doi xung symmetric cipher tung buoc |
| Hash function `cryptography.html#hash` | SHA-256 tính thật trong trang. So hai đầu vào gần giống nhau, hoặc mở chuỗi khối bên trong | `crypto-hash` | ham bam sha 256 hieu ung tuyet lo avalanche merkle damgard length extension noi dai hmac mac dem padding khoi digest birthday bam ma bam sha256 sha 256 checksum fingerprint dau van tay hash function |
| Modular arithmetic `cryptography.html#modular` | Cộng, nhân, luỹ thừa trên mặt đồng hồ n số. Kéo a và k, xem đường đi và dãy giá trị | `crypto-modular` | so hoc mo dun modulo dong ho dong du cong nhan luy thua phan tu sinh generator order cap cua phan tu nghich dao logarit roi rac discrete log phep chia lay du chia du mod clock arithmetic vong tron so |
| Public-key arithmetic `cryptography.html#pubkey` | RSA, Diffie–Hellman, ElGamal tính từng dòng với số nhỏ | `crypto-pubkey` | rsa diffie hellman elgamal khoa cong khai khoa bi mat euclid mo rong nghich dao luy thua mo dun binh phuong va nhan chu ky so square and multiply phi mat ma khoa cong khai ma hoa bat doi xung asymmetric public key signature trao doi khoa |
| Protocol `cryptography.html#protocol` | Thông điệp đi qua kênh công khai và mỗi bên biết gì sau từng bước | `crypto-protocol` | giao thuc alice bob eve ke nghe len server trao doi khoa diffie hellman tls bat tay man in the middle schnorr sigma zero knowledge so do tuan tu sequence diagram handshake tcp ip three way handshake bat tay ba buoc ssl https oauth api request response message flow luong tin nhan so do trinh tu bieu do tuan tu client server uml mang network |
| Elliptic curve `cryptography.html#curve` | Cộng hai điểm trên đường cong, trước trên số thực cho dễ thấy, rồi trên trường hữu hạn như dùng thật | `crypto-curve` | duong cong elliptic ecc ecdh ecdsa cong diem tiep tuyen truong huu han logarit roi rac nhan vo huong scalar multiplication secp256k1 x25519 duong cong elip elliptic curve cryptography mat ma duong cong finite field |
| Secret sharing `cryptography.html#shamir` | Chia một bí mật thành n mảnh, góp đủ k mảnh mới mở được | `crypto-shamir` | chia se bi mat shamir da thuc noi suy lagrange threshold k tren n manh nguong tinh toan nhieu ben mpc chia khoa bi mat shamir secret sharing nguong k n da thuc noi suy polynomial interpolation |

**History**: `kits/history.html`, `fields/history/`

| Component | Là gì, dùng khi nào | `name` | Từ khoá |
|---|---|---|---|
| Timeline `history.html#timeline` | Đặt nhiều vùng cạnh nhau trên cùng một trục năm | `hist-timeline` | dong thoi gian moc su kien nam the ky truoc cong nguyen bce ce lan song song phong to loc khoang cach can chi chronology truc thoi gian lich su nien bieu bien nien moc thoi gian time line milestones events roadmap lo trinh |
| Eras side by side `history.html#eras` | Các triều đại, thời kỳ của nhiều vùng xếp cạnh nhau, đời chồng lấn thì tách hàng | `hist-eras` | trieu dai thoi ky song song chong lan dong dai vua chua nam bac trieu dynasty period empire contemporaries bieu do gantt gantt chart cac thoi dai giai doan so sanh thoi ky parallel timeline swimlane |
| Historical map `history.html#map` | Vùng, thành phố, tuyến đi vẽ từ kinh độ, vĩ độ | `hist-map` | ban do lich su tuyen duong hanh quan chien dich thuong mai vung lanh tho thanh pho campaign route trade empire dia ly hanh trinh duong di chien tranh bien dat lien geography war map journey historical atlas |
| Primary source `history.html#source` | Tư liệu gốc có chú giải ngay tại chỗ, kèm lai lịch, bối cảnh và câu hỏi đọc | `hist-source` | tu lieu goc van ban chu giai nguon boi canh cau hoi doc tai lieu hinh anh hien vat bia document annotation provenance su lieu trich dan tai lieu goc phan tich van ban excerpt primary document archive |
| Sources compared `history.html#versions` | Đặt hai, ba nguồn cạnh nhau, xem chỗ nào khớp, chỗ nào lệch, chỗ nào không ai nhắc | `hist-versions` | so sanh nguon doi chieu tu lieu mau thuan khac nhau hai phia bang chung corroborate evidence disagree bang so sanh nguon hai ban ke doi chieu comparison table historiography bias thien kien |
| Cause and effect `history.html#causes` | Nguyên nhân xa, nguyên nhân gần, ngòi nổ, sự kiện, hệ quả | `hist-causes` | nhan qua nguyen nhan he qua xa gan ngoi no chien tranh cai cach chuoi su kien causes consequences trigger so do nhan qua nguyen nhan ket qua quan he nhan qua cause and effect diagram causal chain causal diagram causality flowchart so do luong xuong ca fishbone |
| Family tree `history.html#lineage` | Cây huyết thống, người trị vì có số thứ tự. Đi theo mũi tên để thấy ngôi báu chuyển từ ai sang ai | `hist-lineage` | pha he dong ho cay gia dinh vua noi ngoi trieu dai hoang toc hoang de genealogy dynasty succession king queen cay pha he gia pha so do gia dinh to tien con chau family tree ancestry pedigree hierarchy |
| Figure card `history.html#person` | Một người, một dải cuộc đời. Tuổi ở mỗi mốc được tính từ năm sinh, nên thấy ngay ai còn rất trẻ khi việc lớn xảy ra | `hist-person` | nhan vat lich su tieu su cuoc doi danh nhan tuoi chan dung biography life portrait the nhan vat ho so nhan vat profile bio card timeline of a life |

**Economics**: `kits/economics.html`, `fields/economics/`

| Component | Là gì, dùng khi nào | `name` | Từ khoá |
|---|---|---|---|
| Supply and demand `economics.html#market` | Kéo hai đường, hoặc bật thuế, trợ cấp, giá trần, giá sàn | `econ-market` | cung cau can bang gia thi truong thue tro cap gia tran gia san thang du ton that vo ich equilibrium tax subsidy price ceiling floor deadweight loss elasticity market cung va cau duong cung duong cau do co gian tran gia supply demand curve thang du tieu dung thang du san xuat |
| Production possibilities `economics.html#ppf` | Muốn thêm một thứ thì phải bỏ bao nhiêu thứ kia | `econ-ppf` | ppf duong gioi han kha nang san xuat chi phi co hoi loi the so sanh opportunity cost comparative advantage ricardo trade thuong mai tang truong duong gioi han kha nang san xuat trade off danh doi production possibility frontier curve |
| Cost curves `economics.html#costs` | Hãng nên làm bao nhiêu: tới chỗ MR = MC, miễn là giá còn bù được AVC | `econ-costs` | chi phi bien trung binh mc atc avc mr doanh thu loi nhuan toi da canh tranh hoan hao doc quyen monopoly perfect competition shut down dong cua hang firm duong chi phi chi phi co dinh chi phi bien doi hoa von break even marginal cost average cost revenue profit |
| Payoff matrix `economics.html#payoff` | Hai người cùng chọn một lúc. Hình tô phản ứng tốt nhất của từng bên và tìm cân bằng Nash; bấm một ô để xem ai muốn đổi ý | `econ-payoff` | ly thuyet tro choi game theory nash equilibrium can bang best response chien luoc troi dominant tu nhan prisoners dilemma mixed strategy hon hop ma tran loi ich the luong nan nguoi tu tro choi chicken game strategy matrix decision |
| Lorenz curve `economics.html#lorenz` | Nhóm nghèo nhất giữ bao nhiêu phần của tổng thu nhập | `econ-lorenz` | lorenz gini bat binh dang thu nhap phan phoi inequality income distribution quintile thue tax redistribution duong cong lorenz he so gini gini coefficient giau ngheo phan phoi thu nhap wealth |
| Financial statement `economics.html#statement` | Ghi các dòng, trang tự cộng tổng. Số âm nằm trong ngoặc, bảng cân đối tự đối chiếu hai vế | `econ-statement` | bao cao tai chinh ket qua kinh doanh bang can doi ke toan luu chuyen tien income statement balance sheet cash flow profit loss assets liabilities equity loi nhuan gop bao cao thu nhap lai lo p amp l bctc bang can doi bao cao luu chuyen tien te accounting |
| Cash-flow timeline `economics.html#cashflow` | Tiền ở hai thời điểm khác nhau không cộng thẳng được | `econ-cashflow` | dong tien gia tri hien tai tuong lai lai kep chiet khau npv irr pv fv present value future value compound interest discount annuity du an tiet kiem time value of money gia tri thoi gian cua tien so do dong tien lai suat interest rate net present value savings dau tu investment vay tra gop loan |
| Circular flow `economics.html#circular` | Chi tiêu của người này là thu nhập của người kia | `econ-circular` | vong chu chuyen kinh te vi mo ho gia dinh doanh nghiep chinh phu gdp tieu dung dau tu xuat khau nhap khau households firms government macro income expenditure so do vong tuan hoan kinh te luong tien flow diagram dong chay tien te tong san pham circular flow of income |

**Languages**: `kits/languages.html`, `fields/languages/`

| Component | Là gì, dùng khi nào | `name` | Từ khoá |
|---|---|---|---|
| Vocabulary entry `languages.html#vocab` | Một từ với phiên âm, trọng âm, nghĩa, ví dụ. Nút loa đọc bằng giọng có sẵn trên máy | `lang-vocab` | tu vung tu dien muc tu phien am ipa trong am nghia vi du phat am dictionary word pronunciation stress the tu vung hoc tu moi flashcard cach doc vocabulary word card |
| Parallel text and dialogue `languages.html#parallel` | Câu gốc và bản dịch thẳng hàng. Bấm một cụm có gạch chân để thấy cụm tương ứng ở bên kia | `lang-parallel` | song ngu ban dich hoi thoai dialogue conversation translation pinyin furigana ruby bilingual tieng trung tieng a rap song song hai ngon ngu ban dich doi chieu doan hoi thoai chat subtitle phu de |
| Annotated text `languages.html#annotated` | Đoạn thơ hoặc văn có chú giải bên cạnh. Mỗi loại chú giải một màu và một kiểu gạch; bấm chữ hay bấm lời giải đều được | `lang-annotated` | chu giai doan tho doan van bien phap tu tu an du nhan hoa dao ngu phan tich tac pham poem metaphor device truyen kieu shakespeare phan tich van ban danh dau highlight ghi chu ben le close reading literary analysis tho van |
| Verse scansion `languages.html#verse` | Dấu trên từng tiếng: trọng âm cho thơ tiếng Anh, bằng trắc cho thơ Việt | `lang-verse` | ngat nhip luat tho luc bat bang trac van trong am meter metre rhyme iambic pentameter sonnet prosody luat bang trac tho luc bat gieo van poetry poem scansion rhythm nhip tho |
| Interlinear gloss `languages.html#gloss` | Ba dòng theo quy ước Leipzig: hình vị, gloss, bản dịch | `lang-gloss` | leipzig hinh vi ngon ngu hoc morpheme glossing linguistics clitic case tieng nhat tho nhi ky latin dich tung tu tung hinh vi word by word gloss phan tich hinh vi tieng nhat |
| Syntax tree `languages.html#tree` | Viết câu bằng ngoặc vuông, cây tự dựng. Bấm một nút để thấy cụm từ nó bao | `lang-tree` | cay cu phap cau truc cau thanh phan cau ngoac vuong bracket phrase structure generative grammar np vp x bar movement cay cau truc cau so do cay ngu phap grammar tree parse tree sentence diagram phan tich cau |
| Paradigm table `languages.html#paradigm` | Bảng chia động từ, biến cách. Đuôi được tô, chỗ bất quy tắc nổi lên; bấm một dạng để thấy nó còn ở ô nào | `lang-paradigm` | bang chia dong tu bien cach thi ngoi duoi conjugation declension tense case verb tieng tay ban nha tieng duc chia dong tu bang bien doi tu conjugation table grammar table ngu phap bat quy tac irregular verb |
| Tone contours `languages.html#tones` | Đường cao độ của từng thanh trên thang năm bậc | `lang-tones` | thanh dieu cao do ngu am tieng viet tieng trung mandarin vietnamese pitch chao tone sandhi bien dieu thanh dau thanh huyen sac hoi nga nang ngu dieu intonation pinyin tone chart |
<!-- fields:end -->
