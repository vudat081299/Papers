# Vẽ một hình

Cách chọn loại hình, làm chuyển động giải thích, và kiểm. Luật: `CLAUDE.md`, mục Hình. Lệnh chạy từ gốc repo; đường dẫn file tính từ `common/ui/`.

Sửa hình đang có: file JS của nó là `grep -rln '<id của khối viz>' --include='*.js' .` Không ra thì xem các `<script src>` cuối trang. Rồi bắt đầu từ bước 4.

## Các bước

1. Viết một câu: "Xem xong, người đọc trả lời được câu …". Câu ấy thành `goal`. Không viết được thì không vẽ.
2. Chọn loại hình ở bảng dưới, rồi tìm component có sẵn ở mọi bộ, tiếng Việt hoặc tiếng Anh: `node common/ui/tools/kit-catalog.cjs --find '<từ khoá>'`, kết quả ghi sẵn khối JSON hoặc `name`.
   - Component vẽ từ dữ liệu (`chart`, `data-figure`, khối nội dung): viết JSON là xong, sang bước 6.
   - Hình `demo-…`: chép phần JS trong `<script>` của file `demo/snippets/…` ghi ở `CATALOG.md`.
   - Không có gì gần giống: chép `templates/viz.js`.
3. Chọn tĩnh hay động ở mục Tĩnh hay động.
4. Viết lời vào khối `viz` của file JSON, `id: "viz-<tên>"`. Các trường: `grep -n '#viz' common/ui/CONTENT-SCHEMA.md`.
5. Viết JS trong `KIT_READY.push(function (Kit) {…})`, gắn bằng một `<script src>` ở cuối trang:
   - Tìm figure theo `id`. Gọi `V.ui(fig, {head: …, ui: …})` để dựng nút, thanh trượt, số đọc ra; sau đó mới `fig.querySelector(…)`. Mẫu: `grep -n '#visualization' common/ui/README.md`.
   - Vẽ khung tĩnh ở trạng thái mặc định trước, chụp, xem. Đạt rồi mới thêm chuyển động.
6. Làm hết mục Xong khi.

## Câu hỏi nào, hình nào

Tên có tiền tố ngành (`stat-`, `hist-`…) là `name` của khối `data-figure`. Trang nào cũng dùng được: gắn thêm hai dòng `<head>` của ngành, `grep -n '#field-kits' common/ui/README.md`.

| Người đọc hỏi | Dùng | Đừng dùng |
|---|---|---|
| Cái nào lớn hơn? | `chart` bar; tên dài thì `horizontal`, xếp theo giá trị | pie |
| Thay đổi theo thời gian ra sao? | `chart` line; các phần của một tổng: area | bar khi nhiều mốc |
| Số đo phân bố ra sao? | `chart` histogram (một nhóm), box (từ hai nhóm) | bar của trung bình |
| Hai đại lượng có liên quan không? | `chart` scatter, thêm `trend` | line |
| Chiếm bao nhiêu phần? | `units` khi đếm được từng thứ; donut tối đa 6 phần; so nhiều nhóm: bar `stacked: "percent"` | hai donut cạnh nhau |
| Trong những người dương tính, bao nhiêu người thật sự có bệnh? | `stat-frequency` | nhân phần trăm bằng chữ |
| Con số này chắc tới đâu? | ghi khoảng vào `table`, vì `chart` chưa vẽ được khoảng; giải thích khoảng tin cậy là gì: `stat-intervals` | bar không nói khoảng |
| Đường cong đổi thế nào khi đổi tham số? | `demo-curves`, `demo-tangent`, `demo-gd` | bảng số |
| Các bước là gì? | `flow` để thấy cả chuỗi; `stepper` khi mỗi bước cần đọc kỹ | chuyển động tự chạy |
| Khi nào xảy ra? | `flow` khi vài mốc; `hist-timeline` khi khoảng cách giữa các mốc có nghĩa | line |
| Cái gì gây ra cái gì? | `hist-causes`, mỗi chặng tối đa ba mục | `flow` |
| Ai gửi gì cho ai? | `crypto-protocol`, mọi tin đều tới nơi; tin bị mất, rẽ nhánh, việc tự làm: `uml-sequence`; tới trễ: tự vẽ bằng `Kit.viz` | `flow` |
| Hệ thống gồm khối nào? | `demo-arch`, `demo-blocks`; vài máy gửi dữ liệu cho nhau: `uml-map` | ảnh chụp |
| Hệ thống làm được việc gì, cho ai? | `uml-usecase` | danh sách dài |
| Quy trình qua tay những ai, rẽ ở đâu? | `uml-activity` có làn; một chuỗi điều kiện: `uml-decision` | `flow` |
| Đang ở trạng thái nào, vì sao chuyển? | `uml-state` | `flow` |
| Các lớp, các bảng nối với nhau thế nào? | `uml-class` | `table` |
| Dữ liệu có cột gì, giới hạn gì, ai chặn? | `contract`; của từng đường trong `uml-map`: trường `contract` | `table` chép tay |
| App chia tầng ra sao, phần nào gọi phần nào? | `uml-layers` | `flow` |
| Lặp lại theo vòng? | `bio-cycle` | `flow` |
| Các nhóm chồng nhau ra sao? | `stat-venn` | bảng |
| Hai thứ khác nhau chỗ nào? | `compare`, `table` | hai hình tách xa |

- Neural network, token, ma trận: nhóm Machine learning ở `CATALOG.md`.
- Hai nhóm cần so thì chung một `chart` nhiều chuỗi. Hai `chart` cạnh nhau tự chọn hai thang khác nhau.

## Tĩnh hay động

Đi từ trên xuống, dừng ở dòng đầu tiên đúng.

| Điều người đọc phải thấy | Làm |
|---|---|
| Một quan hệ, một so sánh, một cấu trúc | hình tĩnh |
| Hai tới bốn trạng thái, khác nhau ở đâu | các khung nhỏ cạnh nhau, cùng thang |
| Một chuỗi bước, mỗi bước có lý do riêng | `stepper`: bấm từng bước |
| Kết quả đổi theo một con số người đọc muốn thử | thanh trượt |
| Chính sự vận động: nhanh chậm, cùng lúc, lan ra, ngẫu nhiên tích lại | nút Play |

- Trước khi làm Play, điền câu: "Chuyển động này cho thấy …, hình tĩnh không cho thấy được". Bỏ trống thì quay lên dòng trên.
- Một hình một cách điều khiển chính. Có cả Play và thanh trượt thì kéo thanh trượt sẽ dừng Play.
- Kết quả trái với điều người ta thường nghĩ: đặt một `quiz` hoặc `numeric` hỏi đoán ngay trước hình.

## Làm chuyển động

Một hàm `draw()` vẽ cả hình từ trạng thái. Cho **con số** chạy rồi gọi lại `draw()`: phần tử bị xoá và vẽ lại nên `transition` của CSS không có tác dụng.

```js
var AT = [1, 2.5, 4], at = 0, now = AT[0], prev = null, run = null;   // now: số đang vẽ; prev: trạng thái vừa rời, để draw() vẽ vết
function show(v) { now = v; draw(); }
function go(i, still) {                                               // still: lúc mới dựng, không chuyển động
  if (run) run.cancel();                                              // lần chuyển đang dở dừng hẳn
  if (i !== at) prev = AT[at];
  at = i;
  if (still) show(AT[i]); else run = V.tween(now, AT[i], 500, show);
}
Kit.on('step', function (d) { if (fig.contains(d.el)) go(d.index, d.initial); });
V.onResize(stage, draw);                                              // gọi draw lần đầu, và mỗi khi bề rộng đổi
```

- Đi tới một đích rồi dừng: `V.tween`. Bấm Reset, Next, kéo thanh trượt giữa chừng thì gọi `cancel()` trước.
- Chạy liên tục: `V.loop(fn, fig)`. Luôn truyền `fig`: hình cuộn khuất hay tab ẩn thì vòng lặp tự nghỉ, hiện lại thì chạy tiếp.
- Mẫu đủ Play, Pause, thanh thời gian, phím mũi tên: `P.play` ở `fields/physics/js/base.js`.

### Nút điều khiển

| Kiểu | Bắt buộc có |
|---|---|
| Từng bước | `stepper` trong trường `body` của khối `viz`: có sẵn Previous, Next, số bước |
| Chạy liên tục | Play đổi thành Pause; Reset, hoặc thanh thời gian kéo được. Một lượt dài quá chừng 5 giây thì phải có thanh thời gian |
| Mô phỏng ngẫu nhiên | nút thêm một mẫu, nút thêm nhiều mẫu, Reset |

- Pause rồi Play thì đi tiếp từ chỗ dừng. Chạy hết thì dừng ở khung cuối; Play lần nữa là chạy lại từ đầu.
- Khung mở đầu đã có nghĩa, không trống. Khung cuối là kết luận, xem riêng vẫn hiểu.
- Thứ bấm được trong SVG phải bấm được bằng phím: `V.heatmap` có `onClick` và `f.hot` của `Kit.dataFigure` đã lo sẵn.

### Nhịp

Số dưới là kinh nghiệm. Có lý do thì được lệch.

| Việc | Thời gian |
|---|---|
| Nút, ô chọn phản hồi | `--dur` (`css/tokens/motion.css`) |
| Kéo thanh trượt | ngay, không chuyển tiếp |
| Một vật mang nội dung dời chỗ | 400–600 ms; đi hết khung thì 800 ms |
| Bước lặp giống nhau khi đang Play | 350–500 ms một bước |
| Bước có câu mới phải đọc | không tự chạy: dùng `stepper` |

- Dời chỗ thì vào chậm ra chậm: `V.ease.inOut`, mặc định của `V.tween`.
- Thời gian trong hình khác thời gian thật thì ghi ra: "chậm 10 lần", "1 giây = 1 năm".

### Giảm chuyển động

- `V.tween` tự nhảy tới đích. `V.loop` vẫn chạy, nên chỉ `start()` khi người đọc bấm Play.
- Đừng giấu nút hay nội dung khi `V.reduced` đúng: mọi kết quả vẫn phải xem được.

## Dẫn mắt

- Mỗi bước đúng một chỗ mang màu điểm (`c2`, class `k-halo`): thứ vừa đổi. Bước nào cũng có, kể cả bước khó nhất.
- Mỗi lúc một nhóm chuyển động. Nhiều vật phải đi thì đi cùng lúc, cùng hướng, như một khối.
- Trong một khung, một màu một nghĩa. "Vừa xong" và "sắp tới" là hai nghĩa.
- Thứ mang nghĩa không được chỉ hiện khi rê chuột, vì màn cảm ứng không có rê. `k-dash-flow` chỉ chạy khi rê: chỉ để trang trí. Ngoại lệ: bộ `uml-*`, nét chảy ngay khi mở trang vì chiều chảy là chiều gửi dữ liệu; chiều ấy vẫn có mũi tên và chữ nói.

## Giữ vết

- Đổi trạng thái bằng nút: giữ bản mờ của trạng thái trước (màu `viz-axis`, nét đứt hoặc chấm rỗng), hoặc cho chính vật ấy chạy sang chỗ mới.
- Trục không tự co giữa hai trạng thái cần so. Buộc phải đổi thì ghi trên hình.
- Việc cộng dồn (mẫu, bước, tuyến đường): cái cũ ở lại, nhạt hơn.
- Thanh tự vẽ: số âm mọc về phía kia của vạch 0.

## Lời theo trạng thái

- Câu chỉ đúng ở một trạng thái: đặt ở `texts`, JS lấy bằng `V.ui.text(fig, key)`, giữ chỗ bằng `V.hold`.
- Tiêu đề hứa điều gì thì hình phải cho thấy điều đó, đủ rõ để không cần đọc số.

## Kỹ thuật vẽ

Tra một hàm (tên không kèm `V.`): `grep -nE '\b<tên>\(' common/ui/README.md`.

| Cần | Dùng |
|---|---|
| Bề rộng | vẽ ở bề rộng thật: `V.svg(stage, {w: V.innerW(stage), h: …, minFont: true})`, vẽ lại bằng `V.onResize` |
| Nhãn tự tránh nhau | `V.labels`, đưa mọi nhãn vào một lần gọi. Tự đặt nhãn thì thử ở giá trị nhỏ nhất; không đủ chỗ thì đưa nhãn ra ngoài hoặc ẩn đi |
| Dấu, chấm, mũi tên cạnh chữ | cách chữ gần nhất ít nhất 4px, kể cả số trên trục |
| Nền màu trong khung bo góc | lùi vào 4px, góc trong = góc khung trừ 4px |
| Ô, vạch lặp đều | bước và khe là số nguyên điểm ảnh thật, khe ≥ 2px: `Kit.px`; svg: `Kit.snap`; CSS: `round(down, …, var(--px))` |
| Hình đi theo chuột | listener `pointermove`, `pointerenter` hỏi `Kit.follow(e)` trước (`#follow`) |
| `transform` trên phần tử SVG | kèm `transform-box: fill-box` và `transform-origin` |
| Điện thoại | `.k-controls` tự dính đáy màn; khối cao thì bọc `div.k-viz__dock` |

## Xong khi

- [ ] Trang chứa hình qua hết các lệnh kiểm (`grep -n '#tools' common/ui/README.md`). Repo có lệnh gộp thì dùng lệnh ấy. Máy bắt được hình rỗng và hình tự chạy khi chưa bấm; các mục dưới thì không.
- [ ] Chụp khung đầu, một khung giữa, khung cuối, ở 1280 và 390, sáng và tối, rồi mở ra xem. Chữ không đè nét; che lời đi vẫn chỉ ra được chỗ vừa đổi.
- [ ] Bấm từng nút, đọc lại tiêu đề, caption, chú giải: câu nào sai ở trạng thái ấy thì chuyển sang `texts`.
- [ ] Đang chạy thì bấm Reset, rồi Next hai lần liền: hình về đúng trạng thái, không giật lại.
- [ ] Bật giảm chuyển động: bấm hết các nút, không lỗi console, vẫn tới được mọi kết quả.
- [ ] Thanh trượt ở nhỏ nhất, lớn nhất: hình vừa khung. Số lúc mở hình khớp số tính tay trong bài.

Chụp giữa lúc chuyển động (cần Playwright và server ở cổng 8000); thử giảm chuyển động thì thêm `reducedMotion: 'reduce'` cạnh `viewport`:

```bash
NODE_PATH=$(npm root -g) node - <<'EOS'
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 900 }, colorScheme: 'light' });
  p.on('pageerror', e => console.log('js: ' + e.message));
  await p.goto('http://127.0.0.1:8000/pages/PAGE.html');
  await p.waitForSelector('html.k-ready'); await p.waitForTimeout(300);
  const fig = p.locator('#viz-main'), shot = n => fig.screenshot({ path: `/tmp/fig-${n}.png` });
  await shot('start');
  await fig.getByRole('button', { name: 'Next' }).click();
  await p.waitForTimeout(150); await shot('mid');
  await p.waitForTimeout(900); await shot('end');
  await b.close();
})();
EOS
```
