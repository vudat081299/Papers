# Repo Papers — luật chung

Site tĩnh trên GitHub Pages (`https://vudat081299.github.io/Papers/`): một trang chủ trỏ tới các page tự học và vài app nhỏ.

Bốn luật gốc (luật 1–3 không áp cho trang cũ ở mục Phần độc lập):

1. **Dựng hoặc sửa một trang: dùng skill `build-page` trước**, hoặc đọc thẳng `.claude/skills/build-page/SKILL.md`.
2. Trang mới luôn gắn UI Kit (`common/ui/`), mọi UI lấy từ kit. **Vẽ hình, biểu đồ, animation, sửa giao diện: dùng skill `ui-kit`**, không dùng skill thiết kế chung (dataviz, web-builder, create-visual-explainer, cashy-ui).
3. Content tách khỏi code: chữ ở JSON, khung ở HTML, hành vi ở JS.
4. Làm thẳng trên `main`; mỗi commit là một bản site chạy được.

## Bản đồ

| Đường dẫn | Loại | Là gì |
|---|---|---|
| `index.html` + `data/` | trang chủ | `collection.js`: danh mục page; `hub.json`: chữ đầu trang |
| `common/ui/` | UI Kit | thư viện giao diện dùng chung, chép sang repo khác được: component, khuôn trang, trang mẫu, công cụ |
| `llm-foundations/` | page nhiều file | khoá LLM Foundations |
| `english/` | page nhiều file | khoá tiếng Anh học thuật và Sentence bank |
| `cooking/` | page nhiều file | công thức món Việt, Hàn, Âu, bánh và một trang kiến thức bếp |
| `pages/` | bộ sưu tập | page một file HTML (khung) + `pages/data/<tên>.json` (nội dung), JS ở `pages/js/` |
| `step-planner/` | app độc lập | Data Science Step Planner |
| `md-annotate/` | app độc lập | nhận xét lên văn bản markdown, gom thành prompt |
| `tennis-tracking/` | app Watch, iPhone và phân tích | code của `pages/tennis-tracking.html`: Swift, Python, đáp án chung |
| `masters-degree/` | trang độc lập | 8 project cao học (môn học, đồ án, luận văn, lịch học) |
| `web-builder/` | CSS độc lập | một file CSS, ba trang của `masters-degree/` dùng chung |
| `tools/` | công cụ của repo | `check.cjs` kiểm trên trình duyệt mọi trang vừa đổi; `lint.json` cấu hình `common/ui/tools/lint.cjs` |
| `.github/workflows/` | kiểm trên GitHub | `tennis-tracking.yml`: máy Mac, build hai app bằng Xcode, chạy test, so Core ML mỗi khi `tennis-tracking/` đổi; `tennis-tracking-quick.yml`: Ubuntu, phép kiểm nhanh, cả khi các trang tennis đổi |
| `.claude/` | hook, skill | `hooks/guard-git.cjs` chặn commit có lỗi (mục Kiểm); `skills/build-page/` là luật và các bước dựng, sửa một trang; `skills/ui-kit/` chỉ đường tới luật vẽ hình, giao diện |
| `404.html` | chuyển hướng | đưa địa chỉ cũ của kit (`kit.html`, `kits/…`) sang `common/ui/` |

- Luật riêng của một thư mục nằm ở `CLAUDE.md` trong thư mục ấy. `masters-degree/` có một file cho mỗi thư mục con.
- Thư mục mới ở gốc thì thêm một dòng vào bảng này.

## Mỗi file md để làm gì

| File | Để làm gì |
|---|---|
| `CLAUDE.md` | luật cho agent, trong phạm vi thư mục chứa nó |
| `README.md` | là gì, cấu trúc, cách chạy; ở `common/ui/`: tra cứu component |
| `HANDOFF.md` | việc dở |
| `DECISIONS.md` (ở gốc) | lựa chọn có đánh đổi, và khi nào xem lại |
| `.claude/skills/build-page/SKILL.md` | luật và các bước dựng, sửa một trang; `chapter-outline.md` cạnh nó là khuôn một chương |
| `.claude/skills/ui-kit/SKILL.md` | tự kích hoạt khi vẽ hình, sửa giao diện; chỉ trỏ tới file trong `common/ui/` |
| file md khác trong `common/ui/` | xem bảng đầu `common/ui/CLAUDE.md` |
| file md khác trong thư mục page, trong `tennis-tracking/` | xem `README.md` của thư mục ấy |
| file md khác trong phần độc lập | xem `CLAUDE.md` của thư mục ấy |

- Mỗi file một việc. Điều file khác đã ghi thì trỏ tới, đừng chép lại.
- Luật dùng cho nhiều thư mục thì đặt ở thư mục cha chung của chúng.
- Thêm, bỏ một file md thì sửa chỗ liệt kê nó.
- Thư mục page nhiều file phải có đủ `README.md`, `CLAUDE.md`, `HANDOFF.md`. Page một file không cần file md nào.

Cách viết:

- Mỗi dòng một ý, câu ngắn, nói thẳng việc phải làm hoặc không được làm.
- Chỉ ghi điều đang đúng. Không nhật ký, không ngày tháng, không kể việc đã xong.
- Lý do của một luật: tối đa một câu.
- `CLAUDE.md` chỉ ghi luật, tối đa 200 dòng. Các bước làm và bảng tra để ở file khác.
- `HANDOFF.md`: đọc khi tiếp việc dở, ghi khi dừng giữa chừng. Chỉ có bốn mục `ĐANG LÀM`, `CHƯA LÀM`, `NỢ`, `CHỜ CHỦ TRANG`; hết việc thì để trống mục.
- Lựa chọn có đánh đổi thì ghi vào `DECISIONS.md` ở gốc, không tạo file này ở thư mục khác.

## Bắt đầu một việc

Lệnh chạy từ gốc repo. Thư mục đang sửa có `CLAUDE.md` riêng thì đọc cả file ấy.

| Việc | Đọc | Xong thì kiểm |
|---|---|---|
| Dựng, sửa một trang: chữ, số, hình, khung, thuật ngữ, chương | skill `build-page` | cột phải bảng đầu của skill |
| Vẽ, sửa hình, biểu đồ, animation | skill `ui-kit`, `common/ui/FIGURE-GUIDE.md` | mục Xong khi của file ấy |
| Sửa trang, app độc lập | `CLAUDE.md` của thư mục ấy | `node tools/check.cjs <trang>` |
| Thêm, giấu, đổi mục ở trang chủ | ghi chú đầu file `data/collection.js` | `node tools/check.cjs index.html` |
| Thêm, sửa component | skill `ui-kit`, `common/ui/COMPONENT-GUIDE.md` | `node tools/check.cjs --since HEAD`, mất vài phút nên chạy nền; sửa `js/viz/` thì thêm `--full` |
| Đổi màu, cỡ, token | `common/ui/CLAUDE.md`; `grep -n '#brand' common/ui/README.md`; file ở `common/ui/css/tokens/` | `node tools/check.cjs --full`, chạy nền |
| Thêm thư viện, font ngoài | `grep -n '#libs' common/ui/README.md`; file `common/ui/js/core/libs.js` | `node tools/check.cjs <trang dùng nó>` |
| Sửa code app tennis | `tennis-tracking/CLAUDE.md` | `bash tennis-tracking/tools/check.sh` |
| Sửa hook, công cụ kiểm | ghi chú đầu file ấy | `node tools/check.cjs --since HEAD` |
| Tiếp việc dở | `HANDOFF.md` ở gốc và ở thư mục ấy | |
| Chụp, đo giao diện | mở server: `python3 -m http.server 8000`; chụp: `node common/ui/tools/check-ui.cjs shot <trang> <out.png>`; khổ, theme, phép đo khác: ghi chú đầu file ấy | mở ảnh ra xem |

## Phần độc lập (step-planner, md-annotate, masters-degree, web-builder)

- Các trang này có trước UI Kit, dùng CSS, JS, link CDN riêng. Không áp luật của kit và skill `build-page`; làm theo `CLAUDE.md` của từng thư mục.
- Trang mới thì vẫn dùng kit và skill `build-page`, kể cả khi đặt trong các thư mục này. Đừng thêm trang vào `standalone` của `tools/lint.json`.
- Không đổi khoá `localStorage`: người dùng đang có dữ liệu.
- `DECISIONS.md`, `HISTORY.md` đang có ở đây thì giữ.
- Mỗi app, mỗi trang có mục trong `data/collection.js` và link về trang chủ của repo.
- Sửa `web-builder/web-builder.css` thì xem lại cả ba trang dùng nó.

## Kiểm

- Khi agent `git commit`, `git push`, hook tự chạy `common/ui/tools/lint.cjs` và chặn nếu code mới có lỗi. Sửa rồi commit lại, đừng tìm cách tránh hook.
- Lint không mở trình duyệt. Trước khi báo xong, chạy lệnh ở cột phải của bảng Bắt đầu một việc.
- Đang sửa dở thì thêm `--quick` vào `tools/check.cjs` cho nhanh. Nó vẫn bắt hình rỗng; nó bỏ qua phép đo hình tự chạy, nhảy trang, chữ đè nhau.

## Git

- Bắt đầu: `git fetch origin main && git checkout main && git pull --ff-only`. Phiên cloud hay mở sẵn ở một nhánh `claude/…` cũ hơn `main`.
- Mọi phiên commit và push thẳng `main`. Không nhánh phụ, không worktree.
- Yêu cầu nhiều phần: mỗi phần một commit.
- Push bị từ chối vì `main` có commit mới: `git pull --no-rebase` rồi push lại.
- Đã push thì đừng amend. Force-push phải hỏi chủ repo. Hook giữ hai luật này.
- Repo public: không ghi tên người thật, nơi làm việc, thông tin riêng, kể cả trong commit message.
