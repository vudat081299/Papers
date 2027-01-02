# Máy chủ: tài khoản và đồng bộ

iPhone gửi số liệu của buổi lên một dự án Supabase; trang [Tennis Dashboard](https://vudat081299.github.io/Papers/pages/tennis-dashboard.html) lấy từ đó. Không gửi video, tiếng, mẫu cảm biến gốc. Hợp đồng: `../docs/SPEC.md`, mục 8.

| File | Là gì |
|---|---|
| `schema.sql` | năm bảng, luật ai đọc được gì, hàm xoá tài khoản |
| `test/run.py` | chạy `schema.sql` với máy chủ đăng nhập và REST thật của Supabase, trên máy này |

## Mở máy chủ

Làm một lần, chừng 10 phút, miễn phí.

1. Vào [supabase.com/dashboard](https://supabase.com/dashboard), đăng ký, tạo dự án mới. Chọn vùng gần bạn (Singapore), đặt mật khẩu database rồi cất đi; app không dùng mật khẩu này.
2. Mở **SQL Editor**, dán toàn bộ `schema.sql`, bấm **Run**. Chạy lại lúc nào cũng được, dữ liệu còn nguyên.
   Đã chạy một bản `schema.sql` cũ: làm mục Cập nhật máy chủ đang chạy.
3. Mở **Authentication → URL Configuration**. Đặt **Site URL** và thêm vào **Redirect URLs** cùng một địa chỉ:
   `https://vudat081299.github.io/Papers/pages/tennis-dashboard.html`
   Link trong email sẽ đưa người dùng về đây.
4. Chọn cách xác nhận email, theo mục dưới.
5. Bấm **Connect** ở đầu trang dự án, chép địa chỉ dự án (`https://….supabase.co`) và khoá **publishable** (`sb_publishable_…`). Mọi khoá cũng nằm ở **Settings → API Keys**. Khoá `anon` kiểu cũ vẫn dùng được.
6. Ghi vào **cả hai file**, cùng nội dung `{"url": "https://….supabase.co", "key": "sb_publishable_…"}`:
   - `tennis-tracking/app/Phone/Resources/cloud.json`
   - `pages/data/tennis-cloud.json`
7. Chạy `python3 tennis-tracking/tools/check-contract.py`, build lại app, push trang.

**Không bao giờ** chép khoá `sb_secret_…` hay `service_role` vào hai file này: khoá ấy đọc được dữ liệu của mọi người, mà repo thì công khai. Khoá publishable được phép công khai, vì mỗi người chỉ chạm được dòng của mình. `check-contract.py` chặn khoá bí mật.

## Cập nhật máy chủ đang chạy

Mỗi khi `schema.sql` đổi:

1. Mở dự án ở [supabase.com/dashboard](https://supabase.com/dashboard), vào **SQL Editor**, mở một query mới.
2. Dán **toàn bộ** `schema.sql` mới, bấm **Run**. Thấy “Success. No rows returned” là xong. Buổi, `answers`, tài khoản còn nguyên.
3. Mở **Table Editor**: phải thấy bảng `removed_sessions` và `stroke_edits`.

Không phải cập nhật app hay trang web cùng lúc. Chưa có `stroke_edits` thì chưa sửa được cú trên Dashboard, mọi thứ khác như thường. Chưa có `removed_sessions` thì buổi đã xoá trên web vẫn lên lại khi cài lại app; buổi xoá **trước** khi chạy không có dấu: muốn nó không lên lại thì gửi lại rồi xoá lần nữa.

## Xác nhận email

Dự án mới bắt người đăng ký bấm link trong email. Bộ gửi thư có sẵn của Supabase chỉ để thử:

- chỉ gửi tới email của **thành viên trong nhóm** dự án; email khác bị từ chối;
- tối đa 2 thư mỗi giờ cho cả dự án, gói trả tiền cũng vậy.

| Khi nào | Làm gì |
|---|---|
| Demo | **Authentication → Sign In / Providers → Email**, tắt **Confirm email**. Đăng ký xong vào được ngay. Quên mật khẩu vẫn cần thư, nên vẫn chỉ chạy với email trong nhóm |
| Có người dùng thật | bật lại Confirm email, nối một dịch vụ gửi thư riêng ở phần SMTP của mục **Authentication** |

Tắt Confirm email thì ai cũng đăng ký được bằng email không phải của mình, và người lạ dễ lập nhiều tài khoản để làm đầy máy chủ. Demo xong thì bật lại.

## Thử khi chưa cài app

[Fake iPhone](https://vudat081299.github.io/Papers/pages/tennis-fake-iphone.html) gửi `live` và `sessions` như iPhone, bằng cú thật rút ngẫu nhiên từ Silent Impact. Dùng một tài khoản riêng; trang có nút xoá mọi buổi giả.

## Demo trực tiếp

Vung vợt xong, cú hiện trên trang web đang mở. Mục tiêu là trong 3 giây.

Hôm trước:

1. Mở dashboard Supabase, xem dự án có đang chạy. Chạy lại `schema.sql` nếu file đã đổi.
2. Trên iPhone: đăng nhập, đồng ý gửi, bật tự đồng bộ. Trên máy tính: đăng nhập cùng tài khoản ở Tennis Dashboard, nhớ thử trên đúng máy sẽ chiếu.
3. Tập trọn một lượt: đánh vài cú, bấm Stop, chờ buổi tự mở trên trang. Lần đầu Watch hỏi quyền Sức khoẻ và chuyển động: cho phép luôn ở buổi tập này.
4. Mở `log.txt` của app: mỗi dòng `live speed`, `live name` ghi cú rời iPhone và tới máy chủ sau bao nhiêu giây.

Lúc demo:

1. Máy tính, iPhone có mạng ổn định. Không chắc Wi-Fi ở đó thì phát mạng từ một điện thoại khác.
2. Mở trang trên máy chiếu, để ở **Overview**, đừng chuyển sang tab khác: tab ẩn thì trang thôi hỏi.
3. Trên iPhone mở **Xem trực tiếp**, bấm **Start**, và giữ màn hình ấy mở: rời app thì trang mất tín hiệu. Phần **Live** tự hiện trên trang.
4. Vung vợt trọn một cú như đánh thật; vẫy tay mạnh cũng có thể bị đếm. Tốc độ hiện trước, tên cú tới sau. Dưới số có ghi “sau … giây”: thời gian từ lúc đánh tới lúc hiện.
5. Bấm Stop. Trang chuyển sang “Đang phân tích”, rồi tự mở buổi khi iPhone gửi xong.

| Thấy | Làm |
|---|---|
| Chỉ có thanh “Đang có một buổi đánh trực tiếp” | bấm **Watch live** |
| “Mất tín hiệu” | xem mạng của iPhone, và màn Xem trực tiếp còn mở không |
| Không có “sau … giây” | đồng hồ hai máy lệch nhau; không ảnh hưởng tới dữ liệu |

## Dự án miễn phí ngủ

- Ít truy vấn trong 7 ngày thì Supabase tạm dừng dự án, có gửi email báo trước. Lúc ấy app và trang báo chưa nối được máy chủ.
- **Trước buổi demo một ngày**: mở dashboard; thấy dự án đang dừng thì bấm **Resume project** và chờ.
- Dừng quá 1 năm thì không mở lại được, chỉ tải được bản sao lưu.
- Buổi trên iPhone không mất khi máy chủ dừng.

## Kiểm trên máy này

Cần Linux x86-64 và Postgres 15 trở lên. Lần đầu tải khoảng 25 MB vào thư mục bạn chọn, đặt ngoài repo.

```bash
python3 tennis-tracking/backend/test/run.py /tmp/tennis-backend
```

Thêm `--serve` để giữ máy chủ chạy mà thử trang web; thư gửi đi được in ra màn hình.

Nguồn: tài liệu Supabase về [gửi thư](https://supabase.com/docs/guides/auth/auth-smtp), [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls), [khoá API](https://supabase.com/docs/guides/getting-started/api-keys), [dự án bị dừng](https://supabase.com/docs/guides/platform/free-project-pausing).
