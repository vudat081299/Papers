# `cooking/` — luật riêng

Giao diện, ngôn ngữ, nội dung: `../common/ui/CLAUDE.md`. Content tách khỏi code, git, tài liệu: `../CLAUDE.md`.

## Một công thức

- Nằm trong `recipes` của `data/<trang>-recipes.json`. Chép một công thức gần giống rồi sửa.
- `id` là địa chỉ `#<id>` và khoá nhớ của người dùng: đừng đổi, đừng trùng với `id` của mục trên trang.
- `ing`: `q` là số, `u` là đơn vị, `g` là nhóm. `per: [30, "bìa"]` chỉ dùng với g và ml. `fix: true` khi đổi khẩu phần mà lượng không đổi.
- `steps`: `m` phút đứng làm, `r` phút chờ, `heat` mức lửa hoặc `Lò 180 °C`, `d` việc phải làm, `cue` dấu hiệu xong.
- `cue` nói thứ nhìn, ngửi, nghe, sờ được. Không viết “nấu tới khi chín”.
- `dips`: sốt đi kèm và chấm lúc nào. Món không cần chấm thì bỏ trường này.
- Đơn vị: g, ml, lít, thìa canh (15 ml), thìa cà phê (5 ml), °C. Số thập phân dùng dấu chấm.

## An toàn thực phẩm

- Gia cầm ghi 74 °C, thịt xay 71 °C, lợn và cá 63 °C.
- Trứng, thịt, cá chưa chín hẳn thì có `tips` nhắc thai phụ, trẻ nhỏ, người già, người suy giảm miễn dịch.
- Món để lâu ghi rõ cất ở đâu, mấy ngày.

## Mã

- Bốn trang công thức dùng chung `js/recipes*.js` và `css/recipes.css`: sửa thì mở cả bốn trang.
- Nhãn tiếng Việt lấy từ `labels` của file dữ liệu, không viết trong JS.
- Không đổi khoá `localStorage`: `cooking:<id>`, `cooking-timers`.
- Bảng `cuts-pig`, `cuts-cow` ở `data/food-fundamentals.json` là chữ của bản đồ thịt: thứ tự hàng khớp số trên hình.
