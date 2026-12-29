# Tennis Tracking — spec kỹ thuật

Hợp đồng chung của ba phần: app Watch, app iPhone, phần phân tích Python. Đổi định dạng, hằng số, tên hàm ở đây trước, rồi mới sửa code.
Vì sao chọn cách này: trang `pages/tennis-tracking.html`. Mã chức năng W1–W6, P1–P19 và BQ1–BQ8 lấy từ trang ấy.

## 1. Cấu trúc

```text
tennis-tracking/
  app/project.yml              XcodeGen: app iOS "TennisTracking", app watchOS "TennisTrackingWatch"
  app/TennisCore/              Swift package thuần Foundation; chạy và test được trên Linux
  app/Watch/  app/Phone/       SwiftUI của từng app
  app/Shared/                  phần chung, biên dịch thẳng vào cả hai app
  app/PhoneTests/              test của app iPhone: Cmd-U trong Xcode, Linux/run.sh trên Linux
  app/PhoneUITests/            mở từng màn hình trên máy giả lập
  analysis/tennis_tracking/    package Python: đọc phiên, phân tích, EDA, dạy model, xuất Core ML
  analysis/tests/
  fixtures/*.json              đáp án chung do Python sinh; Swift phải ra cùng kết quả
```

Nền: iOS 17, watchOS 10, Swift 5.9 trở lên, Python 3.11 trở lên.

## 2. Thư mục một phiên

Tên thư mục là `session_id` (UUID chữ thường). JSON dùng `snake_case`, thời gian là giây dạng số thực. Ghi JSON theo cách thay nguyên file (atomic). `updated_at` là giây Unix.

| File | Ai ghi | Nội dung |
|---|---|---|
| `session.json` | iPhone (Watch tự tạo khi mất kết nối) | `schema: 1, session_id, player_id, racket_hand: "right"/"left", watch_wrist: "right"/"left", started_at` (ISO 8601 UTC)`, watch_model, phone_model, drill` |
| `motion/chunk-00000.tmot` … | Watch | mẫu cảm biến, 100 mẫu/giây, mỗi file 60 giây |
| `motion/manifest.json` | Watch | `session_id, sample_rate, sample_count, first_t, last_t, gaps: [{after_seq, seconds}], marks: [t], chunks: [{index, count, crc32, bytes}]`; có thể có `clock_offset`: giờ Unix trừ đồng hồ cảm biến lúc bắt đầu phiên, chép từ `recording.json`; `device`: khối thiết bị (dưới đây); `heart: [{t, bpm}]`; `energy_kcal` |
| `video.mov`, `frames.tfrm` | iPhone | video H.265 1080p60 có tiếng; giờ từng khung hình |
| `film.json` | iPhone | `device`: khối thiết bị của máy quay; `keeps: "all"/"plays"`; `from_t, to_t`: lúc bấm Start, Stop; `without_watch: true` khi người chơi quay không cần Watch |
| `plays.json` | iPhone | `config`, `hits: [t_video]`, `plays: [{start_t, end_t, hits, strokes, sure}]`, giờ video; xoá làm lại được |
| `curves.json` | iPhone | `from_s, step_s, arm_from_s, arm_step_s, curves: [{event_id, t_watch, curve, arm}]`: đường cong cổ tay và hướng cẳng tay của mọi cú (trừ `none`), như `curve`, `arm` ở mục 7; chỉ có khi Watch ở tay cầm vợt; xoá làm lại được |
| `calibration.json` | iPhone | mảng `{valid_from, image_width, image_height, points: [{name, px, py}], homography: [9 số theo hàng], rms_m}` |
| `sync.json` | iPhone | `a, b, status: "ok"/"unverified"/"failed", holdout_error_s, anchors: [{t_watch, t_video, use: "fit"/"check"}], stroke_offset_s` |
| `strokes.json` | model | `model_version, config` (hằng số đã dùng; đổi thì app gọi tên lại)`, strokes: [{event_id, t_watch, t_video, peak_dps, kind, confidence}]`; xoá làm lại được |
| `labels.json` | người | mảng `{event_id, t_watch, kind, deleted, author, updated_at}`; model không bao giờ ghi vào |
| `outcomes.json` | người | mảng `{event_id, t_watch, outcome: "in"/"net"/"out"/"unsure", updated_at}`; `t_watch` để gắn lại khi `strokes.json` làm lại |
| `positions.json` | iPhone | mảng `{t_video, x, y, seen}`; `seen: false` thì `x`, `y` là `null` |
| `video-2.mov`, `frames-2.tfrm`, … | iPhone | phần quay sau khi app bị rời khỏi màn hình; không phân tích |
| `log.txt`, `watch-log.txt` | iPhone, Watch | nhật ký lỗi, không có dữ liệu cá nhân |
| `recording.json` | Watch | chỉ nằm trên Watch, để ghi tiếp khi app bị tắt |
| `blocks.json` | iPhone | mảng `{block_id, trial_id, start_t, end_t, drill, arm: "old"/"new"/null, planned_strokes, planned_blocks}`; `planned_blocks` là tổng số lượt đã bốc thăm của thử nghiệm; `drill`, `planned_strokes` được phép trống |

- `curves.json` ghi sau khi tìm cú, hoặc khi cần mà chưa có. Thiếu một cú, cú đổi giờ, hay một trong bốn khoá `…from_s`, `…step_s` thiếu hoặc khác bản này thì làm lại; `manifest.json` đổi thì xoá. Mẫu gốc không còn đủ hay không đọc được thì giữ số cũ của những cú chưa đổi giờ, cú không có `arm` để trống. File xuất cho web lấy `curve`, `arm` từ đây.
- Giờ gốc của Watch là đồng hồ của `CMDeviceMotion.timestamp`; của video là host time của khung hình. Hai giờ này chỉ nối với nhau qua `sync.json`.
- Mẫu gốc không bao giờ bị sửa.
- `sync.json` khớp bằng tay: `a = 1`, một hoặc hai `anchors`. Hai cú cách nhau ≥ 60 s và cùng cho một độ lệch (≤ 0.1 s) thì `ok`, còn lại `unverified`.
- `marks`: mỗi dấu chỉ vào cú cuối cùng trong 10 giây trước nó.
- `kind`: `forehand`, `backhand`, `forehand_volley`, `backhand_volley`, `overhead` (giao bóng và đập, gộp ở bản đầu), `none` (không phải cú), `unknown` (chưa rõ).

### Khối thiết bị

Mỗi thiết bị khai đúng một khối cho mỗi phiên, nằm cùng luồng dữ liệu nó ghi: `manifest.json` cho cảm biến, `film.json` cho máy quay. Mẫu dữ liệu không lặp lại thông số của máy.

| Khoá | Nội dung |
|---|---|
| `id` | UUID ngẫu nhiên, app tạo một lần cho mỗi máy; không phải số máy |
| `kind` | `watch`, `phone`, `racket_sensor`, `other` |
| `maker`, `model`, `os` | hãng, đời máy, hệ điều hành; không rõ thì `null` |
| `placement` | `right_wrist`, `left_wrist`, `racket_handle`, `tripod`, `other` |
| `axes` | `core_motion`: trục đúng như Core Motion trên Apple Watch; `unknown`; máy quay thì `null` |
| `note` | mô tả thêm về cảm biến; `null` khi không có |
| `channels` | mảng `{name, unit, rate_hz, limit}`; `name`: `acceleration` (đã bỏ trọng lực, g), `rotation` (°/s), `gravity` (g), `attitude`, `heart_rate` (bpm), `energy` (kcal), `video` (px, chiều cao), `audio` (Hz). `limit`: trần đo; `rate_hz`, `limit` không rõ thì `null` |

- Chưa bấm cho đọc hay từ chối cho đọc nhịp tim thì HealthKit không nói. App khai không có `heart_rate`; số đo đầu tiên tới thì bên ghi tự thêm kênh.
- Kênh không có trong `channels`: thiết bị **không đo được**. Kênh có mà thiếu mẫu: **bị mất**, xem `gaps`. Không bao giờ ghi 0 thay cho thiếu.
- Phiên cũ không có khối này: coi là Apple Watch đủ `acceleration`, `rotation`, `gravity`, `attitude`, trục `core_motion`.
- Phân tích hỏi `Capabilities` trước khi chạy: tìm cú và tốc độ vung cần `rotation`; loại cú cần thêm `acceleration`, `gravity`, trục `core_motion`, và từ 50 mẫu/giây (`kind_min_rate`); chỗ đứng cần `video`; đoạn có bóng cần `audio`; nhịp tim cần `heart_rate`. Thiếu thì phần ấy ẩn và ghi thiết bị nào không đo.
- Thiết bị khác: đổi dữ liệu sang `.tmot` cùng một khối thiết bị (lệnh `import-recording` của Python), rồi mọi bước sau như nhau.

`heart`: giờ cảm biến của phiên, tăng dần, ghi khi Watch có số mới (chừng 5 giây một lần). Người chơi không cho đọc nhịp tim thì không có khoá `heart`, và `heart_rate` không có trong `channels`. HealthKit cho giờ thật; đổi sang giờ cảm biến bằng cách lùi từ bây giờ một khoảng bằng tuổi của số đo.

### `.tmot`

Little-endian, đóng sát, không đệm. Header 32 byte:

| Offset | Kiểu | Trường |
|---|---|---|
| 0 | 4 byte | `TMOT` |
| 4 | u16 | version = 1 |
| 6 | u16 | header_size = 32 |
| 8 | u16 | sample_size = 16 + 12 × số nhóm kênh có mặt; đủ cả bốn thì 64 |
| 10 | u16 | `absent`: bit 0 `acc`, 1 `gyro`, 2 `gravity`, 3 `quat`; bit bật là nhóm ấy không có trong mẫu |
| 12 | u32 | chunk_index |
| 16 | u32 | count (0 khi file chưa đóng) |
| 20 | f64 | first_t |
| 28 | u32 | CRC-32 (IEEE, như zlib) của phần mẫu (0 khi file chưa đóng) |

Mỗi mẫu 64 byte: `t` f64; `seq` u32; `flags` u32 (bit 0: có khoảng trống trước mẫu này; bit 1: con quay chạm trần); `acc` 3×f32 (gia tốc đã bỏ trọng lực, g); `gyro` 3×f32 (rad/s); `gravity` 3×f32 (g); `quat` 3×f32 (x, y, z sau khi đổi dấu cho w ≥ 0; w = √(1 − x² − y² − z²)). Nhóm vắng mặt thì bỏ hẳn, các nhóm sau dồn lên.

- File chưa đóng (app bị tắt đột ngột): số mẫu = phần nguyên của (độ dài − 32) / sample_size; bỏ phần lẻ ở cuối. File đã đóng mà `count` hoặc CRC sai thì báo lỗi.
- Watch ghi xuống đĩa mỗi giây một lần, nên tắt đột ngột mất tối đa khoảng 1 giây.
- Khoảng trống: hai mẫu liền nhau cách trên 0.050 s. Ghi vào manifest, không nội suy che đi.

### `.tfrm`

`TFRM`, u16 version = 1, u16 = 0, u64 count, rồi `count` số f64: host time của từng khung hình đã ghi vào video. `count` = 0 thì suy từ độ dài.

## 3. Watch ↔ iPhone (WatchConnectivity)

| Chiều | Cách gửi | Nội dung |
|---|---|---|
| iPhone → Watch | HealthKit `startWatchApp` | mở app trên Watch; phiên đi theo hai dòng dưới |
| iPhone → Watch | `sendMessage` | `{type: "start", session: <session.json>, by_player}`, `{type: "stop", session_id}`; trả lời `{ok, reason}` |
| iPhone → Watch | `sendMessage` 3 giây một lần; mỗi lần đổi thì thêm `updateApplicationContext` | `{type: "phone", session, recording, camera: "filming"/"paused"/"stopped"/"off", reason, block?, live?, sent_at}`; `off`: phiên này không quay, Watch không cảnh báo và không chờ vỗ tay; `live: true`: iPhone đang mở màn xem trực tiếp; `block`: `{block_id, number, total, title, way, strokes, running}` |
| iPhone → Watch | `transferUserInfo` | `{type: "ack", session_id, sample_count, manifest_crc32}`; `{type: "resend", session_id}` |
| Watch → iPhone | `sendMessage`, 3 giây một lần | `{type: "status", session_id, state, sample_count, rate_hz, battery, queued, watch_wrist, problem, swings?, swings_until?}`; `swings`: giờ Unix của các nhịp vung (`SwingCounter`) trong 12 giây trước `swings_until`, nên mất ba tin liền vẫn không sót nhịp nào; `swings_until`: mọi nhịp trước lúc ấy đã chốt. Hai trường chỉ có khi đang ghi và Watch ở tay cầm vợt |
| Watch → iPhone | `sendMessage`, lặp tới khi `block` của iPhone đổi theo | `{type: "block", session_id, block_id, begin, end?}`, giờ Unix |
| Watch → iPhone | `sendMessageData`, 5 lần một giây, chỉ khi `live: true` | gói `TLIV` dưới đây |
| Watch → iPhone | `transferFile`, từng chunk, manifest sau cùng | metadata `{type: "chunk"/"manifest"/"log", session_id, index, crc32, count, session}` |

Bắt đầu và dừng:

- `recording: false` và `stop` chỉ có khi người chơi bấm Stop trên iPhone. iPhone ngừng quay vì lý do khác thì `camera` đổi, Watch vẫn ghi và báo người chơi.
- iPhone chỉ được nói Watch đang ghi khi có `status` với `state: "recording"` nhận sau lúc bấm Start. Quá 10 giây không có `status` thì là không biết.
- `start` với `session_id` đã có trên Watch là ghi tiếp phiên ấy. Người chơi đã bấm Stop trên Watch thì Watch từ chối, trừ khi `by_player: true` (người chơi vừa bấm "Thử lại").
- Watch ghi phiên riêng vì bắt đầu trước: Stop trên iPhone gửi `stop` cho cả `session_id` trong `status` mới nhất.
- `stop` hoặc `recording: false` tới khi Watch đang bắt đầu thì Watch dừng ngay sau khi bắt đầu xong.
- `watch_wrist` lấy theo Watch: qua `status` khi đang quay, qua `session` của file khi nhận; trừ khi người chơi đã sửa tay trên iPhone.
- `block` nào iPhone đã qua thì bỏ qua. Chỉ có `end` tới nơi vẫn đủ, vì nó mang cả `begin`.

Ghi tiếp sau khi app Watch bị tắt:

- `recording.json` trong thư mục phiên trên Watch: `{isOpen, clock: {offset}, stoppedByPlayer?}`; `offset` là giờ Unix trừ đồng hồ cảm biến lúc bắt đầu phiên.
- Mở lại app trong 15 phút kể từ mẫu cuối thì tự ghi tiếp, lấy lại phiên tập HealthKit còn chạy nếu có.
- Chunk mới và `seq` mới đi tiếp từ số lớn nhất đã có; đoạn ngắt nằm trong `gaps`.
- Đồng hồ cảm biến đứng khi máy ngủ và về 0 khi khởi động lại. Phần thiếu (trên 0,5 giây, so với giờ Unix) được cộng vào `t` của mẫu mới, để cả phiên có một trục giờ. iPhone làm như vậy với giờ khung hình sau khi bị ngắt và khi quay tiếp phiên cũ, luôn so với lần Start đầu tiên của phiên.
- Phiên đã đóng, đã gửi rồi ghi tiếp thì có manifest mới. iPhone nhận manifest khác bản đang có thì tìm lại cú và vị trí; mã cú cũ giữ nguyên.

Video bị ngắt:

- Ngắt mà bộ nén còn sống (cuộc gọi, máy nóng): quay tiếp vào cùng `video.mov`; đoạn trống nằm trong giờ khung hình.
- App bị rời khỏi màn hình thì iOS đóng bộ nén: phần sau nằm ở `video-2.mov`, `frames-2.tfrm`, rồi 3, 4… Khi dừng, phần nhiều khung hình nhất được đổi tên thành `video.mov`; phân tích chỉ đọc file này.
- Quá 3 giây không ghi được khung hình nào mà hệ thống không báo gì: coi là camera lỗi, mở lại tối đa 3 lần rồi dừng quay.

Xem trực tiếp:

- Gói `TLIV`, little-endian. Header 48 byte: 4 byte `TLIV`; u16 version = 1; u16 header_size = 48; 16 byte UUID phiên; f64 `clock_offset`; u32 count; u16 `absent`; u16 bpm (0: chưa có); f64 `sent_at` (Unix). Sau đó là `count` mẫu, cách ghi như `.tmot`.
- Đường này chỉ để xem. Dữ liệu của phiên luôn đến bằng file, nên rớt gói không mất gì; số thứ tự `seq` cho iPhone bỏ mẫu trùng và đếm mẫu chưa tới.
- Mỗi gói tối đa 100 mẫu. Watch còn quá 1 giây mẫu chưa gửi thì bỏ phần cũ nhất khỏi đường này.
- iPhone trả lời từng gói. Watch để tối đa ba gói chưa có trả lời; gói quá 5 giây coi là mất.
- iPhone im 12 giây thì Watch thôi gửi gói.
- iPhone giữ 10 giây mẫu gần nhất trong bộ nhớ, không ghi xuống đĩa.
- Màn xem trực tiếp mở được khi Watch đang ghi một mình, hoặc tự gửi `start` với `camera: "off"`. Đang quay bằng camera thì không mở được màn này. Đóng màn thì Watch vẫn ghi tiếp.
- Buổi không quay đã dừng là hết: iPhone gửi `recording: false`, Start sau đó trên Watch là phiên mới.
- Tốc độ vung hiện ngay khi thấy đỉnh, tên cú tới sau; chưa có tên hoặc thiếu mẫu để đặt tên thì ghi "Cú".
- Đỉnh chốt khi không mẫu nào tới sau đổi được nó nữa: đỉnh cao nhất trong ±0.8 giây chốt lúc có mẫu 0.8 giây sau nó, dù người chơi còn vung tiếp. Danh sách cuối đúng như luật Tìm cú.
- Đỉnh cao hơn của cùng cú vung thay đỉnh chưa chốt thì giữ `id` cũ.
- Cú vung mà model cho là `none` vẫn hiện, ghi "Vung vợt", không tính vào số cú.
- Loại cú trên màn này do cùng model trong app đoán, từ mẫu đã tới. Loại cuối cùng luôn tính lại từ file.

Gửi file:

- iPhone đang mở màn xem trực tiếp của phiên đang ghi: Watch chưa giao thêm file nào cho hệ thống, để Bluetooth dành cho gói `TLIV`; file đang gửi dở thì để yên. Hết xem hoặc Stop thì gửi nốt ngay. Watch không ghi việc hoãn này xuống đĩa.
- Chunk đã đóng thì gửi ngay trong lúc ghi; manifest và chunk cuối gửi sau Stop. Chunk đã đóng không đổi nữa, trừ khi ghi tiếp phiên cũ.
- Ghi tiếp phiên đã gửi: chunk mới tới trước manifest mới. iPhone cất chunk mà manifest đang có không nhắc tới, và chưa ack; manifest mới tới mới xét đủ hay chưa.
- iPhone nhận trùng thì bỏ qua theo `(session_id, index, crc32)`. Chỉ ack khi đủ mọi chunk trong manifest và CRC đều đúng.
- Phiên Watch đang ghi mà iPhone mới có vài chunk thì chưa vào danh sách buổi. Watch báo thôi ghi, hoặc im quá 10 giây, thì hiện là đang chờ Watch.
- Mở app: buổi đã đủ mà chưa từng ack thì ack lại.
- Buổi người chơi đã xoá trên iPhone: bỏ file đến sau, vẫn ack bằng `count` và `crc32` của manifest để Watch thôi gửi và cho xoá.
- File không cất được hoặc hỏng: iPhone gửi `resend` khi còn trên 200 MB trống, tối đa 5 lần một phiên trong một lần mở app.
- Watch chỉ cho xoá phiên sau khi nhận ack khớp `sample_count` và CRC của manifest. Nhận `resend` hoặc bấm "Gửi lại" thì gửi lại những phần chưa ack.
- `crc32` của chunk tính trên phần mẫu (như trong header); của manifest tính trên nguyên file, `index` của manifest là số chunk. `session` là `session.json`, để iPhone biết phiên do Watch tự bắt đầu. `log` không cần ack.
- Watch giữ thêm các file chỉ nó dùng: `motion/marks.partial.json` (dấu Mark trước khi đóng phiên), `motion/vitals.partial.json` (khối thiết bị, nhịp tim, năng lượng trước khi đóng phiên), `outbox.json` (đã gửi tới đâu), `recording.json`.
- Chunk đã đóng mà hỏng khi cứu phiên: đổi tên `.corrupt`, ghi chỗ trống vào `gaps`; phần còn lại vẫn dùng được.
- Watch bắt đầu được khi không có iPhone; phiên ghép sau theo `session_id`. Đang có iPhone quay thì Start trên Watch ghi vào phiên của iPhone.

Watch hiện gì lúc đang ghi:

- Vỗ tay ba cái: ngay sau Start của một phiên mới có iPhone quay. Hết khi đủ ba, khi bấm “Bỏ qua”, sau 60 giây, khi lượt thử bắt đầu, khi có báo động; pin yếu và lượt chưa bắt đầu thì chờ được. Watch ghi một mình hoặc ghi tiếp phiên cũ thì không hiện.
- Vòng buổi chơi: mỗi vạch một phút của phiên, dài theo số nhịp vung; bóng ở phút có Mark. Quá 60 phút thì mỗi vạch hai phút.
- Watch ở tay không cầm vợt: không có số nhịp vung, các vạch như nhau, vẫn có giờ và dấu Mark.
- Ghi tiếp sau khi app bị tắt: Watch đọc lại các chunk đã có để đếm phần trước; chưa đọc xong hoặc không đọc được thì không hiện số nhịp vung.
- Lượt thử: số nhịp vung từ lúc lượt bắt đầu. Watch không biết lúc ấy (iPhone im quá 10 giây, hoặc app vừa mở lại) thì không hiện số. Lượt chỉ kết thúc khi bấm “Xong lượt”.
- Mark: chạm bất kỳ chỗ nào trên trang đầu ngoài các nút, trừ lúc đang chờ vỗ tay. Từ watchOS 11, chụm hai ngón là Mark; đang có lượt thử thì là nút của lượt.
- Buổi vừa xong: vòng đầy đủ và tiến độ gửi, giữ trong bộ nhớ tới lần Start sau.

## 4. Thuật toán

Mọi hằng số nằm ở một chỗ: `TennisCore/Config.swift` và `tennis_tracking/config.py`, cùng tên, cùng giá trị.

| Khâu | Cách làm | Hằng số |
|---|---|---|
| Tốc độ vung | `‖gyro‖ × 180/π` (°/s); đỉnh trong ±0.25 s quanh cú | |
| Tìm cú | cực đại địa phương ≥ ngưỡng; đỉnh cao giữ trước, bỏ đỉnh gần hơn khoảng cách tối thiểu; cao nguyên phẳng lấy mẫu giữa (như `scipy.signal.find_peaks`, `distance` tính theo giờ) | 400 °/s; 0.8 s |
| Cửa sổ cho model | 90 mẫu, 60 mẫu/giây, từ −1.0 s tới trước +0.5 s quanh đỉnh; nội suy tuyến tính theo giờ; 6 kênh: lực riêng `−(gravity + acc)` x y z (g), `gyro x y z` (rad/s). `racket_hand` là `left`: lật gương về tay phải, đổi dấu lực riêng x và gyro y, z. Thiếu dữ liệu hoặc có khoảng trống > 0.05 s trong cửa sổ: `unknown` | 1.5 s |
| Loại cú | 1D CNN: ba lớp `Conv1d(k=7, pad=3) → BatchNorm → ReLU → MaxPool(2)`, 6→32→64→64 kênh; trung bình theo thời gian; `Linear(64, 6)`. Đầu vào chia cho độ lớn trung bình bình phương của tập dạy, một số cho ba kênh lực, một số cho ba kênh gyro; phép chia nằm trong model. Khi dạy, mỗi đoạn được xoay theo một hướng ngẫu nhiên trong không gian, để model không phụ thuộc cách đeo. Thứ tự lớp: 5 loại cú rồi `none` | xác suất cao nhất < 0.6, hoặc là vô lê mà < 0.85: `unknown` |
| Watch đeo tay không cầm vợt | tay ấy không có đỉnh xoay rõ lúc đánh, nên không tìm đỉnh. Model riêng (`StrokeClassifierOtherWrist`, cùng kiến trúc) được hỏi mỗi 0.1 s một cửa sổ; xác suất từng lớp lấy trung bình trượt 5 điểm (ngoài hai đầu và chỗ không có cửa sổ coi là `none`); cực đại của `1 − p(none)` theo luật Tìm cú. Loại là lớp cú cao nhất, độ chắc là phần của nó trong tổng năm lớp cú; dưới 0.6 hoặc là vô lê: `unknown` | bước 0.1 s; ngưỡng 0.5; 0.8 s |
| Đếm nhịp vung trên Watch | luật Tìm cú, chạy trên từng mẫu trong lúc ghi; mỗi lúc cho đúng kết quả của Tìm cú trên phần đã có. Là nhịp vung, chưa phải cú: vung không trúng bóng cũng đếm. Watch đeo tay không cầm vợt thì không đếm | như Tìm cú |
| Khai nhầm tay | chấm mỗi đỉnh của Tìm cú hai lần bằng model tay cầm vợt, dù khai đeo tay nào: cửa sổ theo tay đã khai và cửa sổ ấy lật gương. Độ chắc của một bản là xác suất cao nhất trong năm lớp cú. Kết luận: xem “Khai nhầm tay” bên dưới. App chỉ hỏi, không tự đổi tay | ≥ 20 cú, bản lật chắc hơn ở > 55%; ≥ 100 đỉnh, chắc từ 0.9 ở ≤ 10% hoặc ≥ 22% số đỉnh |
| Khi chưa có model | mọi đỉnh thành `unknown`, người dùng tự gán | |
| Tìm vỗ tay | Watch: đỉnh của `‖acc‖`; video: lọc bỏ tiếng trầm (gió), rồi lấy đỉnh của năng lượng tiếng theo khung 5 ms. Ba đỉnh có khoảng cách khớp nhịp ngắn–dài (0.35–0.75 s rồi 0.85–1.6 s) thành một cụm | acc ≥ 2.5 g; tiếng ≥ 8 × trung vị; lọc thông cao 1 kHz |
| Nghe vỗ tay lúc đang vỗ (Watch) | cùng luật Tìm vỗ tay. Sai nhịp thì tính lại từ cái vỗ mới nhất; quá 0.75 s sau cái đầu hoặc 1.6 s sau cái thứ hai thì về không. Đủ ba khi đã qua 0.25 s sau cái thứ ba. Chỉ là Watch cảm thấy, không nói hai đồng hồ đã khớp | như Tìm vỗ tay |
| Khớp giờ | `t_video = a·t_watch + b`. Vỗ tay phải hợp với chuỗi cú, xem “Chọn giờ” bên dưới. Từ các cụm vỗ tay: trải dưới 600 s: `a = 1`, `b` là trung vị; từ 600 s: bình phương nhỏ nhất, `abs(a − 1)` ≤ 2e-4, quá thì `failed`. Từ ba cụm: cụm giữa để dành kiểm tra; lệch > 0.100 s: `failed`. Không có cụm để kiểm: `unverified` | |
| Khớp bằng chuỗi cú | thử độ lệch mỗi 0.05 s, đếm cặp gần nhau < 0.15 s, lấy đỉnh cao nhất; rồi lấy trung vị độ lệch của các cặp. Mỗi bên cần ≥ 20 cú, và phải có ≥ 20 cặp trùng. **Rõ** khi `nhất − nhì ≥ 1.5·√nhì`; `nhì` là số cặp nhiều nhất ở độ lệch cách chỗ nhất trên 0.5 s | mô phỏng 150 buổi toàn nhiễu: `(nhất − nhì)/√nhì` cao nhất 1.03 |
| Điểm ảnh → mét | DLT có chuẩn hoá Hartley, chỉ dùng cho điểm trên mặt sân; người chơi lấy điểm giữa cạnh dưới khung người | ≥ 4 điểm; giao diện đòi ≥ 8 điểm, ≥ 2 điểm trên vạch cuối gần máy (dồn hết về phía xa thì 8 điểm vẫn lệch hàng mét), và `rms_m` ≤ 0.7 |
| Bám người (chỉ app làm) | Kalman vận tốc không đổi (4 trạng thái) cho người chơi và cho từng người khác; ghép mỗi người với khung gần dự đoán nhất trong bán kính `0.6 + 3.6·Δt` m (`Δt` tối đa 1 s); quá 1 s không thấy thì mất dấu; người khác được nhớ thêm 3 s | nhiễu đo 0.15 m, gia tốc 3 m/s²; phân vân 0.3, sau khi đứt quãng 0.7 |
| Làm mượt | cùng Kalman ấy, chạy xuôi rồi ngược (Rauch–Tung–Striebel) | như trên |
| Tốc độ chạy | khoảng cách giữa vị trí đã mượt ở `t` và `t − 0.5 s`, chia 0.5 | dưới 1 m/s: `standing`; từ 2: `running`; còn lại: `between`; ở nửa sân xa (`x > 11.885`): trống |
| Khung hình cần xem | mức 1: 2 khung/giây suốt buổi; mức 2: 30 khung/giây trong ±0.5 s quanh cú; mức 3: 10 khung/giây trong 1 s khi mất dấu | |

Chi tiết để hai bên ra cùng số:

- Tìm cú: hai đỉnh cao bằng nhau thì giữ đỉnh sau; đỉnh cách nhau đúng 0.8 s thì giữ cả hai.
- Khai nhầm tay, xét lần lượt; “đỉnh rõ” là đỉnh có ít nhất một bản chắc ≥ 0.9; đỉnh thiếu cửa sổ thì bỏ:
  - Khai Watch ở tay kia: dưới 100 đỉnh là `too_few`; đỉnh rõ ≥ 22% là `on_racket_hand`; còn lại `fine`.
  - Khai Watch ở tay cầm vợt: từ 100 đỉnh mà đỉnh rõ ≤ 10% là `not_on_racket_hand`.
  - Không thì xét các cú có ít nhất một bản chắc ≥ 0.6: dưới 20 cú là `too_few`; bản lật chắc hơn hẳn (bằng nhau không tính) ở > 55% số cú là `racket_hand_swapped`; còn lại `fine`.
  - Giữa 10% và 22% là vùng không biết: không hỏi về tay đeo.
- Vỗ tay: đỉnh gần hơn 0.25 s là cùng một cái vỗ; chỉ xét ba đỉnh liền nhau; mỗi đỉnh dùng một lần. Lọc thông cao: Butterworth bậc hai, 1 kHz, coi mẫu trước mẫu đầu bằng mẫu đầu; tần số lấy mẫu ≤ 2 kHz thì không lọc. Năng lượng tiếng là trung bình bình phương của từng khung 5 ms, giờ lấy ở giữa khung.
- Ghép cụm vỗ tay: hai cụm chỉ được ghép khi cả hai khoảng cách giữa ba cái vỗ lệch nhau ≤ 0.06 s; độ lệch giờ của một cặp là trung vị của ba hiệu. Hai cặp hợp nhau khi độ lệch của chúng khác nhau ≤ `0.25 + 2e-4 × |Δt|` s, `Δt` là thời gian giữa hai cặp theo Watch: đồng hồ được phép trôi, càng xa càng lệch. Lấy từng cặp làm mốc, gom các cặp hợp với mốc; mỗi cụm chỉ dùng một lần trong nhóm, trùng thì giữ cặp có độ lệch gần mốc nhất. Chọn nhóm nhiều cặp nhất; bằng nhau mà mốc hợp nhau thì chọn nhóm có tổng khác biệt so với mốc nhỏ nhất. Có hai nhóm cùng số cặp nhiều nhất mà mốc không hợp nhau: `failed`, không đoán. Không ghép được cặp nào: `a = 1, b = 0, failed`. Độ trải tính từ cái vỗ đầu của cụm đầu tới cái vỗ đầu của cụm cuối, theo Watch.
- Cụm để dành là cụm thứ `n / 2` (đếm từ 0) trong các cặp đã ghép, không dùng khi khớp lần cuối; sai số là độ lệch lớn nhất của ba cái vỗ.
- Khớp bằng chuỗi cú: số cặp bằng nhau thì chọn tổng lệch nhỏ nhất.
- Chọn giờ, xét lần lượt:
  - Độ lệch dự kiến là hiệu hai giờ Unix (`clock_offset` và đồng hồ của iPhone lúc Start), cho phép sai 10 s. Thiếu một trong hai thì là hiệu lúc bắt đầu hai bản ghi, cho phép sai 600 s. Cặp vỗ tay ngoài khoảng ấy bị loại; chuỗi cú cũng chỉ tìm trong khoảng ấy.
  - Không đủ cú để khớp chuỗi: chỉ dùng vỗ tay.
  - Chuỗi cú rõ: dùng những cặp vỗ tay lệch ≤ 0.25 s so với nó; không có cặp nào như vậy thì lấy độ lệch của chuỗi cú, `unverified`.
  - Chuỗi cú không rõ (máy bắn bóng, sân bên ồn): nhận vỗ tay khi biết giờ Unix hoặc có ≥ 2 cặp, và số cú trùng ở độ lệch ấy không thua rõ chỗ nhiều nhất (cùng công thức 1.5·√).
  - Còn lại: ba cặp vỗ tay `ok` ở đúng giờ Unix thì nhận, vì micro có thể không nghe được cú nào; không thì `failed`, người chơi khớp bằng tay.
- Kalman: tốc độ đầu là 0, độ lệch chuẩn 3 m/s; nhiễu là gia tốc không đổi trong mỗi bước. Đứt quãng trên 1 s thì bắt đầu đường mới, và không có tốc độ ở trong quãng đứt.
- Khung người chạm mép vùng tìm mà mép ấy nằm trong hình (cách ≤ 2% bề rộng, bề cao của vùng) là khung bị cắt: không dùng để đo chỗ đứng. Người ấy được tìm lại một lần trong vùng quanh họ.
- Mất dấu người:
  - Bộ bám đứng yên ở trạng thái mất dấu tới khi được gọi `reset`.
  - Trong 20 s, app bám lại khi mọi người từng thấy ở nửa sân ấy đều có trong hình và chỉ một người lạ đủ gần. Hai người lạ đủ gần thì hỏi. Thiếu người thì chờ: người duy nhất trong hình có thể là người kia.
  - Quá 20 s mà có người cùng nửa sân, hoặc quá 60 s mà có người trên sân: hỏi.
  - Có người khác cách người được đoán dưới 1.5 m thì chưa hỏi: một câu trả lời sẽ hợp với cả hai.
  - “Từng thấy” là số người nhiều nhất thấy cùng lúc ở nửa sân ấy trong 300 s. Đang bám thì 10 s một lần app tìm trên cả khung hình để biết còn ai.
  - Người mới chỉ được đếm khi thấy lại sau ≥ 0.2 s và cách mọi người khác ≥ 1.5 m: một khung hình có thể ra hai khung cho một người. Trong lúc chờ thấy lại, app coi như có người ấy; quá 1 s không thấy lại mà người đeo vẫn trong hình thì thôi, trừ khi người ấy đã thấy ≥ 0.2 s và đã lẫn (mục dưới).
  - Mới chắc có một người thì hai khung cùng đủ gần chưa phải lý do để hỏi: chờ.
  - Người chắc chắn không phải người đeo: thấy cùng một khung hình với người đeo, hoặc hiện ra ngoài bán kính của người đeo.
  - Người khác được nhận lại mà độ lệch quá 0.3 trong lúc người đeo vắng thì không còn chắc là người khác.
- Lẫn người:
  - Phân vân khi đổi khung giữa hai người mà tổng độ lệch chỉ tăng dưới 0.3; độ lệch của một người là (khoảng cách tới dự đoán / bán kính)².
  - Đang bám mà phân vân: vị trí để trống và bộ bám đứng yên, chờ khung sau. Khung sau thấy đủ số người ở gần và đổi khung làm tổng độ lệch tăng ≥ 0.7 thì bám tiếp, không hỏi.
  - Quá 1 s vẫn phân vân là lẫn. Khi thấy đủ người ở nửa sân ấy (hoặc đã quá 3 s) và họ cách nhau ≥ 1.5 m thì hỏi, rồi bám người đang theo như một phỏng đoán.
  - Mới chắc có một người thì phân vân được ghi nhớ. Người thứ hai hoá ra có thật thì bỏ vị trí từ lúc phân vân và hỏi.
  - Đoạn chờ trả lời mà không có cú nào thì không hỏi.
  - “Đây không phải tôi” ở một thời điểm: bỏ mọi vị trí từ đó, hỏi lại ở đó, giữ các câu trả lời khác.
  - Chỉ câu hỏi đầu tiên của buổi làm phân tích dừng lại. Các chỗ sau, app bám theo người nó đoán nhưng chưa ghi vào `positions.json`, rồi hỏi gộp một lượt khi xong.
  - Đoán đúng thì đoạn ấy được ghi. Đoán sai thì xem lại video từ chỗ sai. “Không có tôi trong hình” thì bỏ cả đoạn app đã đoán.
  - Không tự bám người duy nhất trong khung: có thể là đối thủ.
- Bộ bám trả về đúng vị trí đo được đã chọn, không phải vị trí đã lọc; `positions.json` giữ vị trí đo, làm mượt ở bước sau.
- BQ4: `swing_z` dùng độ lệch chuẩn của cả tập (chia n). BQ7: mỗi lần xáo tiếp từ thứ tự của lần trước; lượt không có cú rõ kết quả thì bỏ.
- `minute` tính theo giờ Watch; giờ trong `blocks.json` là giờ video.
- Cú người chơi tự thêm mà máy không thấy vẫn vào bảng cú; tốc độ vung đo lại từ mẫu gốc.
- Khi chạy phân tích lại, cú gần cú cũ dưới 0.25 s giữ nguyên `event_id`, gần nhất trước; dưới 0.8 s khi `model_version` khác lần trước, vì hai cách tìm cú đặt giờ khác nhau. So với `strokes`, `labels` và `outcomes` cũ.
- Trường trống trong JSON: bỏ hẳn khoá hay ghi `null` đều được.

Toạ độ sân: gốc ở góc sân đôi, `x` dọc sân 0–23.77 m, `y` ngang sân 0–10.97 m. Độ sâu = khoảng cách ra sau vạch cuối gần hơn: `max(−x, x − 23.77)`; số âm là đứng trong sân.

Tên giao điểm: `<vạch ngang>_<vạch dọc>`. Vạch ngang: `near_base` x=0, `near_service` x=5.485, `net` x=11.885, `far_service` x=18.285, `far_base` x=23.77. Vạch dọc: `left_doubles` y=0, `left_singles` y=1.372, `center` y=5.485, `right_singles` y=9.598, `right_doubles` y=10.97. `center` chỉ có ở hai vạch giao bóng và lưới; `doubles` không có ở vạch giao bóng.

### Đoạn có bóng

| Việc | Cách | Hằng số |
|---|---|---|
| Dấu | tiếng bóng (`ClapFinder.onsets`, bỏ dấu cách dấu trước dưới 0.2 s) và cú của Watch khi đã khớp giờ | `play_min_gap` 0.2 |
| Không có ai | có nhìn hình trong ±3 s quanh một tiếng mà lần nào cũng không thấy người: bỏ tiếng ấy. Chưa nhìn thì giữ. Cú của Watch không bao giờ bị bỏ | `play_people_reach` 3 |
| Đoạn | hợp của `[dấu − 3 s, dấu + 3 s]`, cắt theo đầu và cuối phim | `play_before` 3, `play_after` 3 |
| Chắc chắn | `sure`: đoạn có cú của Watch, hoặc từ hai dấu trở lên. Đoạn không chắc vẫn giữ | |

Vừa quay vừa lọc (`keeps: "plays"`): khung hình đã nén và tiếng chưa nén chờ trong bộ nhớ, tối đa 12 giây hay 48 MB, quá mức ấy thì ghi luôn; tới khi biết quanh nó có dấu hay không thì ghi hoặc bỏ. Nghe bằng `HitListener`: như `onsets`, nền tiếng là trung vị 60 giây gần nhất, và chỉ cần to hơn nền 5 lần thay vì 8 (`HitListener.ratio`): cú bỏ sót lúc quay là mất hẳn, còn đoạn giữ thừa thì cắt sau được. Nhịp vung Watch kể trong `status` cũng là dấu: tới muộn, không theo thứ tự giờ, không bị luật “Không có ai” bỏ. iPhone đổi giờ Unix sang giờ phim theo đồng hồ của mình; hai máy lệch dưới một giây là chấp nhận được. Chỉ bỏ một khung khi cả tiếng lẫn nhịp vung đều đã biết tới 3 giây sau nó; Watch im quá 8.4 giây thì chỉ dựa vào tiếng (`PlayFilter.longestWatchSilence`), để kịp quyết định trước trần 12 giây. Chưa có tin nào mang `swings` thì không chờ Watch. 60 giây đầu (`play_keep_first`), lượt thử đang chạy, và lúc không nghe được tiếng thì luôn ghi. Chỗ bỏ là khoảng trống trong giờ khung hình, như khi có cuộc gọi. Ghi lại từ khung hình khoá, nên đoạn dài thêm tối đa 0.5 giây.

Chỗ phim bị ngắt, vì bỏ lúc nghỉ hay vì cuộc gọi, tiếng trong file là khoảng lặng dài đúng bằng ấy: bộ ghi của Apple xếp tiếng nối liền nhau, không chèn thì tiếng sau đó lệch khỏi hình.

`hits` giữ mọi tiếng nghe được. Đổi hằng số, cú hay giờ của Watch thì tính lại `plays` từ `hits`, không nghe lại video.

Python không biết lúc nào trong hình không có ai (`positions.json` chỉ ghi người đeo Watch), nên không bỏ tiếng nào.

### Nhịp tim

Nhịp tim lúc đánh: số đo gần cú nhất, cách không quá 15 giây (`heart_reach_s`); xa hơn thì trống.

### Cẳng tay

Mỗi cú có một đường: cẳng tay chỉ về đâu, mu bàn tay quay về đâu, từ 0.6 s trước tới 0.4 s sau cú. Đây là số **đo**. Vị trí khuỷu, vai và đường của vợt thì không đo được, nên không có ở đâu cả.

| Việc | Cách | Hằng số |
|---|---|---|
| Điều kiện | như điều kiện để gọi tên cú (`rotation`, `acceleration`, `gravity`, trục `core_motion`), và Watch ở tay cầm vợt | |
| Bàn tay ở phía nào | trục x của Watch nằm dọc cẳng tay, nhưng chỉ về bàn tay hay khuỷu thì tuỳ tay đeo và núm xoay. Lấy trung bình lực riêng `−(gravity + acc)` theo x trên cả phiên: âm là x chỉ về bàn tay (`side` = 1), dương là về khuỷu (−1), vì cả buổi bàn tay thường thấp hơn khuỷu. Nhỏ quá thì 0: phiên ấy không có đường nào | `arm_min_hang_g` 0.2 |
| Mẫu cần có | từ mẫu cuối cùng không muộn hơn `cú − 1 s` tới mẫu đầu tiên không sớm hơn `cú + 1 s`; thiếu, hoặc có khoảng trống > 0.05 s: không có đường | `arm_window_s` 1.0 |
| Xoay | mẫu đầu là hướng gốc; `R_k = R_{k−1} · exp((ω_{k−1} + ω_k)/2 · Δt)`, `exp` là phép xoay theo vectơ (Rodrigues). Không dùng `quat`: cách này chạy được với mọi cảm biến có con quay | |
| Phương thẳng đứng | trung bình của `R_k · lực riêng` trên các mẫu ấy, chuẩn hoá; độ dài dưới 0.5 g thì không có đường | `arm_min_up_g` 0.5 |
| Phía trước | cẳng tay `h = side · R x`; lấy `h(+0.1 s) − h(−0.2 s)`, bỏ phần thẳng đứng, chuẩn hoá. Dài dưới 0.5 thì không có đường | `arm_aim_from_s` −0.2, `arm_aim_to_s` 0.1, `arm_min_aim` 0.5 |
| Trục của cú | z lên trời, y phía trước, x = y × z (bên phải) | |
| Lưới giờ | 51 điểm, nội suy tuyến tính `h` và mu bàn tay `b = R z`, chuẩn hoá, bỏ khỏi `b` phần dọc theo `h` | `web_arm_from_s` −0.6, `web_arm_to_s` 0.4, `web_arm_step_s` 0.02 |
| Ba góc | ngang `atan2(−x, y)` của `h`: 0 là phía trước, dương là sang trái. Ngẩng `atan2(z, √(x²+y²))`. Lăn: góc từ `u` tới `b` quanh `h`, `atan2(b·(h × u), b·u)`, `u` là hướng của mu bàn tay khi ngửa lên hết mức: `(sin ngang · sin ngẩng, −cos ngang · sin ngẩng, cos ngẩng)` | |
| Đóng gói | mỗi góc một byte có dấu, đơn vị 1/256 vòng, làm tròn nửa thì ra xa 0, tràn thì quấn vòng; thứ tự ngang, ngẩng, lăn của từng điểm; base64 | |

- “Phía trước” là hướng bàn tay đi lúc vung nhanh, **không phải hướng lưới**: Watch không biết lưới ở đâu. Vì vậy đánh chéo hay dọc dây trông như nhau.
- Người thuận trái không bị lật gương: đường là đúng như đã vung.
- Đo trên 21 buổi đánh thật của Silent Impact (10 người, 2,257 cú, cảm biến Xsens, chưa phải Apple Watch): cả 21 buổi biết đúng phía bàn tay, 98.5% số cú có đường. Hai cú cùng loại của một người lệch nhau trung vị 33°, khác loại 82°; năm cú giống nhất gọi đúng loại 97%. Phương thẳng đứng sai cỡ 5°, phía trước cỡ 7°.
- Bàn tay vẽ từ đường này là bàn tay **so với khuỷu**. So với gia tốc đo được, nó giải thích khoảng 70% chuyển động của bàn tay ở cú thuận, 50% ở cú trái, 30% ở giao bóng; phần còn lại do vai và thân.

### Thống kê

- Bảng cú (`ShotRow`): `event_id, session_id, kind, swing_dps, run_mps` (hoặc trống; luôn trống ở nửa sân xa)`, depth_m` (hoặc trống)`, minute, outcome, recorded_at` (giây Unix). Nhãn của người thắng nhãn của model. `kind` là `none` hoặc đã xoá thì không vào bảng.
- BQ4: lấy cú thuận tay có kết quả `in`/`net`/`out`, `run_mps` thuộc `standing` hoặc `running`, có `depth_m`. Bỏ phiên chỉ có một trong hai nhóm: ở đó không tách được “do chạy” khỏi “do hôm ấy”. `y = 1` khi hỏng. Yếu tố: `running` 0/1, `depth_m`, `swing_z` và `minute_z` (chuẩn hoá trên tập đang xét), và biến giả cho từng phiên trừ phiên đầu (sắp theo id). Khớp bằng Newton có chia đôi bước, tối đa 50 vòng, dừng khi bước < 1e-9, ridge 1e-6 trên mọi hệ số trừ hệ số chặn; `ℓ` ở dưới gồm cả phần ridge.
- Lúc tính BQ4, BQ5:
  - Chỉ tính ở các mốc 240, 480, 960… cú dùng được. Xem lại sau từng buổi thì khoảng 20% người chơi sẽ thấy một kết luận sai.
  - Chỉ tính buổi đã có kết quả ở ≥ 80% số cú thuận tay dùng được (`unsure` cũng là kết quả).
  - Xếp buổi theo lúc ghi kết quả (trung vị `recorded_at` của buổi). Xếp theo ngày chơi, hay tính cả buổi đang ghi dở, thì kết luận đổi sau từng lần bấm và mô phỏng cho 9% sai thay vì 2.4%.
  - Lấy nguyên từng buổi theo thứ tự ấy tới buổi đầu tiên làm tổng đạt mốc và mỗi nhóm có ≥ 30 cú, và có ≥ 4 buổi. Buổi sau đó chờ mốc kế.
- Số đi kèm BQ4, BQ5: `available` là số cú dùng được tới nay, `next_look` là mốc kế (trống khi đã đủ cú mà thiếu nhóm hoặc thiếu buổi), `unfinished` là số cú đang chờ trong các buổi chưa ghi đủ, `without_position` là số cú thuận tay có kết quả rõ mà thiếu `run_mps` hoặc `depth_m` (không thấy người, hoặc người ở nửa sân xa).
- Khoảng tin cậy của một hệ số: profile likelihood, ở mức 97.5% cho một mốc. Hai đầu là chỗ `2·(ℓ_max − ℓ(β cố định)) = max(1, q)·t²`, tìm bằng chia đôi trong [−10, 10] tới 1e-9; không cắt trong khoảng ấy thì đầu đó trống (vô hạn). Không dùng Wald: khi một nhóm hỏng 0% hay 100%, khoảng Wald rộng vô lý và che mất khác biệt rõ nhất.
  - Thói quen của mỗi buổi một khác, nên số buổi mới nói kết luận chắc tới đâu. `t` là phân vị hai phía 2.5% của Student với `S − 1` bậc tự do, `S` là số buổi.
  - `q = Σ_s(U_s²/I_s)/(S − 1)`, đo các buổi khác nhau nhiều hơn may rủi bao nhiêu lần. `U_s = Σ x̃(y − p)`, `I_s = Σ p(1 − p)x̃²` trên các cú của buổi `s`; `x̃ = X·v/v_j` với `v` là cột `j` của nghịch đảo ma trận thông tin (gồm ridge).
  - Mô phỏng bốn mốc, 60 cú dùng được mỗi buổi: báo nhầm tổng cộng 2–5% (BQ4) và 4–7% (BQ5) khi thói quen dao động theo buổi; 2% khi không dao động. Tỷ lệ hỏng tăng 20% lên 40% khi chạy: thấy ra 12% số lần ở 240 cú / 4 buổi, 82% ở 480 / 8, gần như luôn ở 960 / 16.
- Tỷ lệ hỏng khi chạy, khi đứng: trung bình xác suất dự đoán trên mọi cú của tập, lần lượt đặt `running` = 1 và 0. Chỉ hiện khi kết luận là `more_misses` hoặc `fewer_misses`.
- Kết luận, xét lần lượt: `too_many_unsure` (cú thuận tay ghi `unsure` > 10% số cú thuận tay đã ghi kết quả); `not_enough` (chưa tới mốc đầu, hoặc hai kết quả hỏng / vào không cùng xuất hiện); `more_misses` (cận dưới có và > 0); `fewer_misses` (cận trên có và < 0); `no_difference_seen`.
- BQ5: hệ số của `minute_z` trong chính phép khớp của BQ4, trên các phiên cùng một bài tập. Bỏ phiên không ghi `drill`; so tên sau khi cắt khoảng trắng; chọn bài có nhiều phiên dùng được nhất (bằng nhau thì nhiều cú thuận tay hơn). Đổi bài giữa buổi thì máy không biết, nên câu kết luận phải nhắc điều ấy. Dưới 4 phiên dùng được: `not_enough`, kể cả khi nhiều cú “Không rõ”. BQ4 của tập ấy không khớp được thì BQ5 nhận nguyên lý do của BQ4 (`too_many_unsure` hoặc `not_enough`).
- BQ7: gom lượt theo `trial_id`, mỗi `block_id` lấy bản ghi sau cùng; cú của lượt lấy từ bảng cú, gồm cả cú người chơi tự thêm. Một lượt xong khi mọi cú trong lượt đã có kết quả và có ít nhất một cú rõ. Các bản ghi ghi `planned_blocks` khác nhau thì lấy số lớn nhất; không ghi thì không bao giờ kết luận. Chưa xong đủ `planned_blocks` lượt: `not_enough`, chỉ hiện số lượt; xem sớm rồi dừng lúc đẹp sẽ thấy tác dụng không có thật.
- BQ7, thứ tự lượt trước khi xáo: theo lúc chơi, tức phiên xếp theo `started_at`, trong phiên theo vị trí trong `blocks.json`; lượt đánh lại nằm ở chỗ bản ghi sau cùng.
- BQ7, phép tính: thống kê là hiệu trung bình tỷ lệ vào sân theo lượt (`new − old`). Xáo nhãn giữa các lượt 10,000 lần, `p = (số lần |hiệu| ≥ |hiệu thật| − 1e-12, cộng 1) / 10,001`. Số ngẫu nhiên: SplitMix64, xáo Fisher–Yates từ cuối về đầu, `j = next() % (i + 1)`. Chưa đủ 13 lượt mỗi cách: `not_enough`, không hiện hiệu số. `p` < 0.05: `works` hoặc `worse`; còn lại `unclear`. App vẽ thêm các hiệu số của chính 10,000 lần xáo ấy (`compare`, chỉ có ở Swift): mỗi cột rộng một số lẻ bước, một bước là `(1/lượt mới + 1/lượt cũ) / số cú của lượt dài nhất`, hiệu thật nằm giữa một cột; `p` không đổi.
- Lượt đã đánh mà không có cú nào rõ kết quả thì đánh lại được, giữ nguyên chỗ và cách đánh đã bốc thăm. App không có nút đánh lại cho lượt đã có kết quả rõ.
- Khối lượng tuần: nhắc khi số cú 7 ngày qua, bớt đi một buổi trung bình, vượt 1.5 × trung bình các tuần trọn trước đó.
- BQ6: chỉ so các buổi cùng một bài tập (tên bài cắt khoảng trắng); buổi không ghi bài thì không so. So tỷ lệ vào sân của cú thuận tay và tốc độ vung trung vị của cú thuận tay (app iPhone thêm trái tay). Mỗi buổi, kể cả buổi đang xét, cần ≥ 30 cú cho con số ấy; dưới 10 buổi trước: `not_enough`. Khác thường khi lệch khỏi trung vị các buổi trước quá `max(3 × 1.4826 × MAD, 2 × noise)`. Tỷ lệ tính trên thang logit, `ln((k + 0.5)/(n − k + 0.5))` với `k` cú vào trong `n`, và `noise` chia cho `p(1 − p)`: tính thẳng trên phần trăm thì mốc trên thường vượt 100%, ngày hay không bao giờ được báo. Hai mốc đổi ngược về tỷ lệ của `n` cú, kẹp trong [0, 1]. `noise` của một tỷ lệ: `√(p(1−p)·(1/n + 1/N))`, `p` là trung vị cũ kẹp trong [0.01, 0.99], `n` cú buổi này, `N` tổng số cú các buổi trước. `noise` của tốc độ vung: `1.2533 × (q3 − q1)/1.349 × √(1/n + 1/N)` với q1, q3 của buổi này. Mô phỏng tỷ lệ vào sân, 10 buổi trước, 60 cú mỗi buổi: phong độ không đổi thì báo nhầm 2–3% số buổi; phong độ từng ngày dao động 5 điểm % thì 4–5%, 10 điểm thì 6–8%.
- BQ8: chỉ khi BQ4 ra `more_misses`: `saved` = tổng của `p(running = 1) − p(running = 0)` trên các cú đang chạy.
- BQ2: đầu trang một buổi luôn vẽ từng cú trên sân, dù nhiều hay ít. Phần “Đứng ở đâu” đếm cú theo ô 1 m, chỉ khi có ≥ 30 cú có vị trí. BQ3: dưới 30 cú cùng loại thì ghi “chưa rõ”. Watch không đeo ở tay cầm vợt thì không hiện tốc độ vung và không so buổi bằng tốc độ vung; BQ4 vẫn dùng nó làm yếu tố điều chỉnh.
- Phiên có `sync` là `unverified` vẫn được tính vị trí, nhưng câu trả lời dùng tới nó phải ghi ngay trong câu: bao nhiêu buổi chưa kiểm được giờ. `failed`: không có vị trí, không có giờ video.
- Không thấy khác biệt không có nghĩa là không có: viết “chưa thấy”, không viết “bình thường” hay “không ảnh hưởng”.
- Mọi con số hiện ra đều kèm số cú. Không đủ thì ghi "chưa rõ", không hiện số ước lượng.

## 5. API của TennisCore

Kiểu dữ liệu `Codable, Equatable, Sendable`, khoá JSON theo mục 2. Không import gì ngoài Foundation.

```swift
public enum TennisConfig { … }                                   // mọi hằng số của mục 4
public enum StrokeKind: String { case forehand, backhand, forehandVolley, backhandVolley, overhead, none, unknown }
public enum ShotOutcome: String { case `in`, net, out, unsure }
public struct Vec3 { x, y, z: Float }     public struct Point2 { x, y: Double }
public struct MotionSample { t: Double; seq: UInt32; flags: UInt32; acc, gyro, gravity, quat: Vec3; var gyroDPS: Double }
public struct SessionInfo, MotionManifest, MotionChunkInfo, MotionGap, CalibrationRecord, SyncRecord, SyncAnchor,
              StrokeFile, StrokeEvent, StrokeLabel, OutcomeRecord, PositionRecord, BlockRecord   // mục 2

public enum MotionFile { static func encode(_: [MotionSample], chunkIndex: Int, absent: MotionGroups = []) -> Data   // file đã đóng
                         static func decode(_: Data) throws -> [MotionSample] }
public final class MotionChunkWriter { init(directory: URL, sessionID: String, sampleRate: Double, device: DeviceInfo? = nil, absent: MotionGroups = []) throws
  init(resuming: URL, sessionID: String, sampleRate: Double, device: DeviceInfo? = nil) throws                 // ghi tiếp
  func addHeart(_ t: Double, bpm: Double);  func setEnergy(_ kcal: Double);  var chunks: [MotionChunkInfo]     // đã đóng
  func append(_: [MotionSample]) throws;  func addMark(_ t: Double);  func finish() throws -> MotionManifest
  static func recover(directory: URL, sessionID: String, sampleRate: Double) throws -> MotionManifest }   // sau khi app bị tắt đột ngột
public final class RecordingPipeline { init(writer:, timeShift:, interval:, onChunkClosed:, onProgress:, onFailure:)
  // onChunkClosed: mỗi chunk vừa đóng, và lúc start() mọi chunk có từ trước; chunk cuối đi cùng manifest nên không báo
  func addHeart(_ t: Double, bpm: Double);  func setEnergy(_ kcal: Double)      // t: giờ cảm biến, chưa cộng timeShift; năng lượng của lần tập này
  func startLive(_: ([MotionSample]) -> Void);  func stopLive() }               // mỗi 0,2 giây, cho LiveOutlet
public enum FrameTimes { static func encode(_: [Double]) -> Data;  static func decode(_: Data) throws -> [Double] }
public enum CRC32 { static func checksum(_: Data) -> UInt32 }
public struct SessionStore { init(root: URL);  func directory(_ id: String) -> URL;  func list() throws -> [SessionInfo]
  func read<T: Decodable>(_: T.Type, _ name: String, session: String) throws -> T?
  func write<T: Encodable>(_: T, _ name: String, session: String) throws
  func motion(session: String) throws -> [MotionSample];  func delete(session: String) throws }
public struct TransferLedger { mutating func receiveChunk(index: Int, data: Data) throws -> Bool   // false: trùng
  mutating func receiveManifest(_: MotionManifest);  var isComplete: Bool;  var missing: [Int];  func promises(_ index: Int) -> Bool }
public actor TransferQueue { func setRecording(_ id: String?);  func add(_: MotionChunkInfo, of: SessionInfo)   // chunk vừa đóng, rồi pump()
  func refresh() throws -> [String];  func pump();  func finished(_: TransferMetadata, delivered: Bool);  func acknowledge(_: SyncAck) -> Bool
  func setLive(_ id: String?) }   // phiên đang được xem trực tiếp: đang ghi phiên ấy thì pump() không giao file

public enum StrokeDetector { static func peaks(t: [Double], dps: [Double]) -> [Int] }
public enum MotionWindow { static func make(samples: [MotionSample], center: Double, racketHand: Hand) -> [Float]?   // 6 × 90, theo kênh trước
  static func mirrored(_: [Float]) -> [Float] }   // cùng cửa sổ, của người cầm vợt tay kia
public enum StrokeScanner { static func times(first: Double, last: Double) -> [Double]   // tay không cầm vợt
  static func pick(times: [Double], probabilities: [[Double]?]) -> [(t: Double, kind: StrokeKind, confidence: Double)] }
public enum HandVerdict { case fine, racketHandSwapped, notOnRacketHand, onRacketHand, tooFew
  init(declared: [[Double]], mirrored: [[Double]], wornOnRacketHand: Bool) }
public enum Classification { static func kind(probabilities: [Double]) -> (kind: StrokeKind, confidence: Double) }
public enum ClapFinder { static func watch(samples: [MotionSample]) -> [[Double]]
  static func audio(samples: [Float], sampleRate: Double, startTime: Double) -> [[Double]] }
public struct SwingCounter { mutating func add(_: [MotionSample]);  var times: [Double];  var knownUntil: Double? }   // Watch, lúc đang ghi
public struct RecentSwings { init(_ swings: [Double], until: Double);  times, until;  func moved(by: Double) -> RecentSwings }   // trong WatchStatus
public struct ClapListener { mutating func add(_: [MotionSample]);  var rhythm: Rhythm }   // claps 0…3, isComplete
public struct BlockStart { mutating func follow(_: BlockCue?, at: Double);  func count(of swings: [Double]) -> Int? }
public struct MinuteSeries { init(minutes: Double, strokes: [(minute: Double, isMiss: Bool)], marks: [Double]);  let ticks: [Tick] }   // vòng buổi chơi
public struct PlaySummary { init(progress: RecordingProgress, marks: [Double], measuresSwing: Bool);  let swings: Int?;  let series: MinuteSeries }
public enum PlayFace { case marked, claps, block, alarm, playing }   // trang đầu của Watch lúc đang chơi
public enum ClockSync { static func fit(watch: [[Double]], video: [[Double]]) -> SyncRecord
  static func alignStrokes(watch: [Double], video: [Double], maxShift: Double) -> StrokeMatch?   // offset, matches, runnerUp, isClear
  static func resolve(watchClaps: [[Double]], videoClaps: [[Double]], watchStrokes: [Double], videoHits: [Double],
                      expected: Double, knowsRealTime: Bool) -> SyncRecord }
public struct Homography { static func fit(image: [Point2], court: [Point2]) -> Homography?
  func toCourt(_: Point2) -> Point2;  func toImage(_: Point2) -> Point2;  let m: [Double] }
public enum Court { static let points: [(name: String, position: Point2)];  static let lines: [(Point2, Point2)];  static func depth(x: Double) -> Double;  static func isFar(x: Double) -> Bool }
public struct PlayerTracker { init();  mutating func reset(to: Point2, t: Double, among: [Point2]);  mutating func update(t: Double, candidates: [Point2]) -> Point2?
  var isLost: Bool;  var isDoubtful: Bool;  var hasCompany: Bool;  var bystanders: [Point2];  var clearance: Double }
public enum TrackSmoother { static func smooth(t: [Double], points: [Point2]) -> [Point2]
  static func runSpeed(at: Double, t: [Double], points: [Point2]) -> Double?;  static func movement(_ mps: Double) -> Movement }
public enum FrameSampler { static func plan(duration: Double, strokes: [Double]) -> [(time: Double, level: Int)] }

public struct DeviceInfo, DeviceChannel, HeartReading, FilmRecord, PlayFile, PlayRecord, CurveFile   // mục 2
  // CurveFile { init(strokes:, samples:);  func holds(_: [StrokeEvent]) -> Bool }   // false: phải làm lại
public enum Capability { case strokes, kinds, swingSpeed, places, plays, heart }
public struct Capabilities { init(motion: MotionManifest?, film: FilmRecord?, hasVideo: Bool);  func state(_: Capability) -> State;  func has(_: Capability) -> Bool }   // available, notMeasured, lost
public enum PlayFinder { static func plays(hits: [Double], strokes: [Double], looks: [(t: Double, sees: Bool)], from: Double, to: Double) -> [PlayRecord] }
public struct HitListener { init(sampleRate: Double);  mutating func add(_: [Float], at: Double) -> [Double];  var heardUntil: Double? }   // tiếng mới tìm thấy
public struct PlayGate { init(from: Double);  mutating func hit(_: Double);  mutating func look(_: Double, sees: Bool);  mutating func stroke(_: Double);  func verdict(_ t: Double, heardUntil: Double, strokesUntil: Double) -> Verdict }   // keep, drop, wait
public struct LivePacket { sessionID, clockOffset, samples, absent, bpm, sentAt;  static func encode(_: LivePacket) -> Data?;  static func decode(_: Data) throws -> LivePacket }
public struct LiveOutlet { mutating func add(_: [MotionSample]);  mutating func next() -> [MotionSample]? }   // Watch
public struct LiveWindow { mutating func open(now: Double) -> Int?;  mutating func close(_ ticket: Int) }   // Watch: số gói đang trên đường
public struct LiveFeed { mutating func receive(_: LivePacket);  firstT, samples, strokes: [LiveStroke], received, missed, bpm;  func samples(around: LiveStroke) -> [MotionSample]? }   // iPhone; LiveStroke { id, t, peakDPS, isSettled;  static func ids(for: [Double], from: [(id: Double, t: Double)]) -> [Double] }
public struct WebLive { init(info: SessionInfo, state: State, feed: LiveFeed, count: Int, strokes: [Stroke]) }   // `data` của bảng `live`, mục 8
public enum ForearmPath { static func side(_: [MotionSample]) -> Int;  static func make(_: [MotionSample], around: Double, side: Int) -> String? }   // mục Cẳng tay; đã đóng gói
public enum HeartRate { static func at(_: Double, in: [HeartReading]) -> Int? }
public enum SwingCurve { static func make(_: [MotionSample], around: Double) -> [Int?]?;  static func usual(_: [[Int?]]) -> (low, high: [Double?])? }   // một nửa số cú

public struct ShotRow { … }
public enum ShotTable { static func build(session: SessionInfo, strokes: [StrokeEvent], labels: [StrokeLabel], outcomes: [OutcomeRecord],
  positions: [PositionRecord], startT: Double) -> [ShotRow] }
public enum MissAnalysis { static func run(_: [ShotRow]) -> MissReport }          // BQ4, BQ8
  // cũng trong MissAnalysis: static func fatigue(_: [ShotRow]) -> FatigueReport { verdict, n, sessions, coefficient?, ciLow?, ciHigh?, available, nextLook?, unfinished }   // BQ5
public enum TrialAnalysis { static func run(_: [TrialBlock], seed: UInt64) -> TrialReport
  static func compare(_: [TrialBlock], seed: UInt64) -> (report: TrialReport, chance: TrialChance?) }   // BQ7; TrialChance { counts, first, width }
public enum SessionSummary { static func counts(_: [ShotRow]) -> [StrokeKind: Int]; static func swing(_: [ShotRow]) -> SwingSpread?;
  static func unusual(value: Double, noise: Double, history: [Double]) -> UnusualVerdict }       // BQ1, BQ3, BQ6
public struct TrialPlan { static func make(blocksPerArm: Int, seed: UInt64) -> [String] }   // bốc thăm thứ tự "old" / "new"
```

## 6. Fixture chung

Python sinh vào `fixtures/`, Swift đọc và so. Sai số cho phép: 1e-6 (hồi quy 1e-5; float trong cửa sổ 1e-4).

| File | Khoá |
|---|---|
| `motion.json` | `samples: [{t, seq, flags, acc, gyro, gravity, quat}]`, `file_base64`, `crc32` |
| `peaks.json` | `cases: [{t, dps, expected}]` |
| `window.json` | `samples` (như trên), `center`, `expected`, `expected_left` (540 số; tay phải, tay trái) |
| `claps.json` | `watch: {samples: [{t, acc}], expected}`, `audio: {sample_rate, start_time, samples, expected}` |
| `sync.json` | `cases: [{watch, video, expected: {a, b, status, holdout_error_s}}]`, `strokes: {watch, video, max_shift, expected: {offset, matches, runner_up}}`, `resolve: [{watch_claps, video_claps, watch_strokes, video_hits, expected_offset, knows_real_time, expected: {a, b, status, stroke_offset_s, anchors}}]` (`anchors` là số neo) |
| `homography.json` | `image, court, expected_m` (chuẩn hoá cho số cuối bằng 1)`, probes: [{image, court}]` |
| `track.json` | `t, points, smoothed, speeds: [{at, expected}]` |
| `miss.json` | `cases: [{rows, expected: {verdict, n, available, next_look, without_position, unfinished, coefficient, ci_low, ci_high, running_rate, standing_rate, saved}, fatigue}]`; phải có ca một nhóm hỏng 100%, ca phiên chỉ có một nhóm; số trống khi không khớp hoặc cận vô hạn |
| `unusual.json` | `cases: [{value, noise, history, expected}]` |
| `scan.json` | `first, last, times, probabilities` (trống khi không có cửa sổ), `expected: [{t, kind, confidence}]` |
| `hands.json` | `cases: [{name, declared, mirrored, worn, expected}]`; `declared`, `mirrored`: mỗi đỉnh một dòng xác suất |
| `model.json` | `windows` (540 số mỗi cửa sổ), `models: {<tên gói>: {version, probabilities}}`; sinh lại bằng lệnh `reference` mỗi khi đổi model trong app |
| `trial.json` | `cases: [{blocks: [{arm, in, total}], seed, expected: {verdict, diff, p}}]` |
| `web-export.json` | `note`, `input: {sessions: [{session, manifest, film, sync, strokes, plays, labels, outcomes, positions, blocks, samples: {t, gyro_x, gyro_y, gyro_z}}]}`, `expected`: cả file của mục 7 cho các buổi ấy; bỏ qua `exported_at`, `source` khi so. Buổi không cần Watch thì không có `manifest`, `sync`, `strokes`, `samples` |
| `plays.json` | `plays: [{name, hits, strokes, looks: [{t, sees}], from, to, expected}]`, `heart: {readings, probes: [{t, expected}]}`, `usual: {curves, low, high}` |
| `arm.json` | `cases: [{name, samples: {t, acc, gyro, gravity}, center, side, expected}]` (`samples` là các cột, ba kênh sau mỗi mẫu ba số; `expected` là chuỗi đã đóng gói hoặc `null`; so sau khi mở gói, mỗi góc lệch không quá 1 đơn vị, tính theo vòng), `sides: [{force_x, expected}]`, `pack: {degrees, expected}` |

## 7. File xuất cho web

Một file JSON gồm nhiều buổi **đã phân tích**, để mở ở `pages/tennis-dashboard.html`. App iPhone ghi (`source: "iphone"`), lệnh Python `export-web` ghi cùng định dạng (`source: "python"`). Tên file: `tennis-<yyyy-mm-dd>.json`, theo ngày xuất.

- Không có video, tiếng, mẫu cảm biến gốc, `player_id`, nhật ký.
- Kết luận BQ4, BQ5, BQ7 lấy từ `answers`, trang web không tính lại. Trang tự tính những gì ghi ở “Phần trang web tự tính” cuối mục này, từ `strokes` và `track`, nên file cũ vẫn dùng được.
- `t` trong file này là giây tính từ mẫu Watch đầu tiên của buổi (`first_t`). Giờ video đổi sang giờ Watch qua `sync.json`.
- Buổi quay không cần Watch: giờ gốc là `from_t` của `film.json`, `strokes` rỗng, có `plays`.
- Buổi chưa có `strokes.json` (hay `plays.json`, với buổi không cần Watch) không vào file; nơi ghi báo số buổi bị bỏ lại.
- Trường trống ghi `null`. Số làm tròn (nửa thì ra xa 0): `t` và mọi khoá `…_s` 3 chữ số thập phân; mét, m/s, `confidence` 2 chữ số (`confidence` 3); `swing_dps`, `curve` số nguyên. Số trong `answers` không làm tròn.
- Người đọc bỏ qua khoá lạ. `schema` lớn hơn bản mình biết thì báo cập nhật, không đoán.

```text
{
  kind: "tennis-tracking-export", schema: 1,
  exported_at,                    ISO 8601 UTC
  source: "iphone" / "python",
  synthetic,                      true khi có buổi dựng sẵn (drill "synthetic" hoặc có truth.json)
  sessions: [ ... ],              cũ trước, mới sau, theo started_at rồi session_id
  answers: { miss, fatigue, trials } / null
}
```

Một phần tử của `sessions`:

| Khoá | Nội dung |
|---|---|
| `session_id`, `started_at`, `drill`, `racket_hand`, `watch_wrist`, `watch_model`, `phone_model` | như `session.json` |
| `synthetic` | buổi dựng sẵn |
| `duration_s` | `last_t − first_t` của manifest; `null` khi không có dữ liệu Watch |
| `gap_s` | tổng `seconds` của `gaps`; `null` khi không có manifest |
| `measures_swing` | Watch ở tay cầm vợt; `false` thì mọi `swing_dps`, `curve` là `null` |
| `sync_status` | `ok` / `unverified` / `failed` / `null` |
| `strokes` | mảng cú, theo thứ tự `t`; đúng các cú có trong bảng cú (`ShotRow`), nhãn của người thắng nhãn model |
| `curve_from_s`, `curve_step_s` | −1.0 và 0.02 |
| `arm_from_s`, `arm_step_s` | −0.6 và 0.02; file cũ không có hai khoá này |
| `track` | `{step_s: 0.5, from_s, x: [...], y: [...]}` hoặc `null`: đường chạy đã làm mượt, toạ độ sân thật (chưa gập); chỗ không thấy người là `null` ở cả hai |
| `devices` | các khối thiết bị của phiên, bỏ `id`; `[]` khi không biết |
| `heart` | `{t: [...], bpm: [...]}`; không có số nào thì `null` |
| `energy_kcal` | số nguyên hoặc `null` |
| `plays` | mảng `{start_s, end_s, sure}`; `null` khi chưa tìm hoặc không đổi được giờ |
| `film_s` | `to_t − from_t` của `film.json`; `null` khi không quay |
| `blocks` | mảng `{block_id, trial_id, drill, arm, start_s, end_s}`; giờ `null` khi không đổi được |

Một cú:

| Khoá | Nội dung |
|---|---|
| `id`, `t` | `event_id`; giây trong buổi |
| `kind`, `model_kind`, `confidence` | loại sau khi người sửa; loại model đoán (`null`: cú người chơi tự thêm); độ chắc của model, `null` khi `model_kind` là `null` hoặc loại cú lấy từ nhãn của bộ dữ liệu, không phải model |
| `corrected`, `marked` | có nhãn của người; được bấm Mark trên Watch |
| `outcome` | `in` / `net` / `out` / `unsure` / `null` |
| `bpm` | nhịp tim lúc đánh, số nguyên hoặc `null` |
| `swing_dps`, `run_mps`, `depth_m` | như `ShotRow`; cú tự thêm mà không có mẫu trong ±0.25 s thì `swing_dps` là `null` |
| `x`, `y` | chỗ đứng đã gập về một nửa sân theo phép gập của app (`Court.fold`); `null` khi không thấy |
| `curve` | tốc độ xoay cổ tay (°/s) nội suy tuyến tính mỗi 0.02 s từ −1.0 tới +1.0 s quanh cú, 101 số; điểm không có mẫu trong ±0.05 s là `null`, ngoài hai đầu bản ghi mà còn trong ±0.05 s thì lấy mẫu ngoài cùng; cả mảng `null` khi `measures_swing` sai hoặc không đọc được mẫu |
| `arm` | hướng cẳng tay (mục 4, Cẳng tay): chuỗi base64 204 ký tự, 51 điểm × 3 byte; `null` khi không có đường, hoặc buổi có trên 1500 cú (`web_arm_max_strokes`). Thiếu khoá thì như `null`: trang ẩn phần ấy |

`track`: điểm thứ i ở giây `from_s + i · step_s`; `from_s` là bội của 0.5 đầu tiên không nhỏ hơn giờ của điểm thấy đầu tiên. Có giá trị khi hai điểm thấy kề hai bên cách nhau không quá 1.0 s (nội suy tuyến tính), còn lại `null`. Điểm cuối không muộn hơn điểm thấy cuối cùng; không có điểm nào thì cả `track` là `null`.

`answers`: chỉ có khi xuất **mọi buổi**; xuất vài buổi thì `null`, vì kết luận phải dựa trên cả lịch sử. `export-web` coi là thiếu buổi khi cạnh các thư mục được đưa còn buổi khác của cùng người chơi.

- `miss`, `fatigue`: nguyên các trường của kết quả BQ4, BQ5 trong `fixtures/miss.json` (`verdict, n, available, next_look, without_position, unfinished, coefficient, ci_low, ci_high, running_rate, standing_rate, saved`); `miss` có thêm `running_count`, `standing_count`: số cú của mỗi nhóm trong `n`; `fatigue` có thêm `sessions`, `drill`, không có `without_position`, `running_rate`, `standing_rate`, `saved`. Cận vô hạn là `null`. Hai phần này có thêm `unverified_sessions`: số buổi `unverified` trong các buổi phép tính đã dùng (`SessionRows.unverified` của app).
- `trials`: mảng `{trial_id, title, verdict, blocks_done, blocks_planned, diff, p}`; `diff`, `p` là `null` khi `verdict` là `not_enough`. Chỉ thử nghiệm đã chơi ít nhất một lượt, xếp theo `trial_id`; `title` là `drill` của lượt, nơi app ghi tên thử nghiệm.

Đáp án chung: `fixtures/web-export.json` = `{input: {...}, expected: {...}}`, do Python sinh; Swift dựng cùng `input` phải ra cùng `expected`. `input` chứa nguyên nội dung các file JSON của ba buổi nhỏ (một buổi có nhịp tim, một buổi không cần Watch), cùng mẫu cảm biến rút gọn, để test không cần thư mục phiên.

### Phần trang web tự tính

Code: `pages/js/tennis-dashboard-insight.js`. Tính trên **mọi buổi** của nguồn đang mở; bộ lọc không làm đổi.

Cách chung cho mọi câu:

- So **trong từng buổi** trước, và trong cùng loại cú khi loại cú có thể lẫn vào. Mỗi buổi cho một hiệu số `d` và một trọng số `w`; `d` là độ dốc bình phương nhỏ nhất của hỏng (0/1) theo yếu tố đang hỏi, đã trừ trung bình của nhóm rồi trừ tiếp phần đi theo giờ trong buổi (và các thứ ghi ở cột “trừ thêm”); `w` là tổng bình phương của yếu tố sau khi trừ.
- Gộp các buổi: `D = Σwd/Σw`, phương sai `Σw²(d − D)² · S/(S − 1) / (Σw)²`, Student với `(Σw)²/Σw² − 1` bậc tự do. Một buổi là một mẫu: cú trong một buổi không độc lập.
- Bốn mức: `clear` “Đủ chắc”: p < 0.001 và ≥ 6 buổi. `hint` “Mới là gợi ý”: p < 0.05 và ≥ 3 buổi. `none` “Chưa thấy”. `few` “Chưa đủ dữ liệu”, kèm thiếu gì.
- Vì sao 0.001: trang hỏi tám câu và tính lại sau mỗi buổi. Mô phỏng người không có thói quen nào, kể cả khi từng buổi lệch ngẫu nhiên, buổi to nhỏ khác nhau, một loại cú áp đảo hay nhiều bài tập: mở trang một lúc bất kỳ thì không quá 1% thấy một câu “Đủ chắc” sai, 13–32% thấy ít nhất một “gợi ý” sai ở bảy câu đầu (4% khi chỉ có 3 buổi rất lệch cỡ), từng câu 1–8% (`speed` tới 10%). `path` thử riêng trên đường vung thật, gán kết quả ngẫu nhiên: 1–4%, và 10% khi cú hỏng của mỗi buổi lệch hẳn về một hướng riêng; cộng dồn mọi lần xem trong 60 buổi thì 11% từng gặp một câu “Đủ chắc” sai. Trang phải ghi con số của gợi ý.
- **Vai của cú**: chỉ so các cú cùng vai. Cú mở đầu pha (tự thả bóng, trả giao) thường dễ và nhẹ hơn cú giữa pha; quả giao thứ hai (ngay sau một quả giao hỏng) nhẹ và ít hỏng hơn quả một. Không tách thì khi cú mở đầu dễ hơn, `after`, `rally` và `speed` ra “Đủ chắc” sai ở 32–100% số người.
- Câu nào nói ra một con số thì nói cả khoảng. Khoảng 95% phủ đúng 91–98% trong mô phỏng; riêng `path`, lúc có kết luận, phủ khoảng 80–95%. Con số của một “gợi ý” thường lớn hơn thật, vì chỉ những lần lệch to mới thành gợi ý.
- Mọi câu nói hai điều đi cùng nhau, không nói cái nào gây ra cái nào.

| Câu | Yếu tố, trong nhóm nào | Riêng |
|---|---|---|
| `lost` | cú ở ô này hay không, cả buổi | ô là loại cú × khoảng cách sau vạch; chưa tới một nửa số cú có vị trí thì chỉ theo loại cú. Chọn ô có bóng hỏng dư lớn nhất: `n · (tỉ lệ đã kéo − tỉ lệ của phần còn lại)`, tỉ lệ kéo về mức chung `(k + m·p̄)/(n + m)`, `m = p̄(1 − p̄)/a` kẹp trong [10, 2000], `a` là phương sai thật giữa các ô ≥ 30 cú. Ô được chọn vì nổi nhất, nên p và khoảng tính cho mọi ô ≥ 30 cú cùng lúc (Bonferroni), và con số nói ra kéo về 0: `d · T/(T + se²)`, `T` là trung bình của `d² − se²` trên các ô ấy |
| `month` | | tỉ lệ vào sân mỗi buổi (≥ 30 cú rõ kết quả); 30 ngày tới buổi mới nhất so với 90 ngày trước đó, chỉ so các buổi cùng bài tập có tên, t gộp theo bài; mỗi phía ≥ 2 buổi |
| `even` | | như `month`, với nửa độ rộng nửa giữa của tốc độ vung chia trung vị (±%), loại cú có nhiều cú nhất; thấp hơn là đều hơn |
| `speed` | tốc độ vung, chuẩn hoá theo buổi và loại cú (≥ 10 cú), theo loại cú và vai | trừ thêm khoảng cách sau vạch; cần ≥ 150 cú. Nói ra hiệu giữa nhóm một phần năm mạnh nhất và nhẹ nhất |
| `rally` | cú thứ mấy trong pha, **từ cú thứ hai**, từ 6 trở đi gộp một; theo loại cú, bỏ giao bóng và đập | bỏ buổi bóng mớm và buổi chưa biết; cần ≥ 150 cú. Chỉ kết luận khi hỏng nhiều dần. Hỏng ít dần thì là `none`: pha bóng dễ mới kéo dài được, nên điều ấy hiện ra dù không có thói quen gì |
| `back` | cú trước chưa về kịp, theo loại cú | trừ thêm khoảng cách tới chỗ chờ lúc đánh cú trước, để không đổ cho “về chậm” phần khó của pha bị kéo ra xa; mỗi nhóm ≥ 30 cú |
| `after` | pha liền trước kết thúc vì mình hỏng hay không, cách ≤ 60 s, theo loại cú, bỏ giao bóng | sau cú hỏng luôn là cú mở đầu pha, nên **chỉ so cú mở đầu với cú mở đầu**. Bóng mớm: mọi cú, theo cú liền trước. Bỏ buổi chưa biết có mớm không; mỗi nhóm ≥ 30 cú |
| `path` | | hướng cẳng tay của cú vào và cú hỏng, loại cú có nhiều cú nhất, đã trừ trung bình của buổi và vai. Hai phép thử, lấy p lớn hơn: (1) khác biệt lớn nhất trên mọi thời điểm, xáo kết quả trong từng buổi và vai 2,000 lần; (2) các buổi có nói giống nhau không: lấy lúc và hướng lệch nhất ở mọi buổi khác, đo buổi này theo đúng lúc và hướng ấy, rồi gộp như cách chung. Số độ nói ra lấy từ (2). Đoạn khác nhau: chỗ vượt phân vị 95% của các lần xáo. Mỗi nhóm ≥ 30 cú, ≥ 3 buổi |

- `rally`, `after`: so với cú trước trong cùng buổi thì phép đếm tự lệch, nên trừ đi độ lệch trung bình của 60 buổi giả không có gì thật (`after`: xáo thứ tự các pha).
- Trang vẫn không tách được: quãng đánh kém trong buổi (làm `after` ra gợi ý ở 11–16% số người khi sức đánh lên xuống mạnh trong buổi), giao một hay giao hai khi app bỏ sót cú, bóng khó hay dễ của đối thủ, và tỉ lệ các loại cú trong một bài đổi theo tháng (`month`).
- **Pha**: các cú của người chơi cách nhau ≤ 5 s; cú hỏng kết thúc pha. Trong 21 buổi thật, khoảng cách hai cú của một người đông nhất ở 3–3.5 s và thưa hẳn sau 5 s. `plays` không phải pha: nó gồm cả tiếng bóng của người khác và nối các đoạn cách nhau tới 6 s. Đối thủ đánh hỏng, bóng của sân bên, cú app bỏ sót thì trang không biết.
- **Bóng mớm**: buổi có ≥ 10 cú hỏng mà quá nửa có cú kế trong 5 s. Ở đó không có pha; “loạt bóng” chỉ cắt theo giờ. Dưới 10 cú hỏng thì chưa biết.
- **Về kịp**: ở giữa hai cú liền nhau của một pha (gần lúc đối thủ chạm bóng), người chơi cách chỗ hay đứng chờ không quá 1.5 m. Chỗ hay đứng chờ là trung vị vị trí ở những lúc ấy, trên các buổi cùng bài tập, cần ≥ 30 lần. Bỏ nửa sân xa, cặp mà cú sau là vô lê, giao bóng, đập, hay đứng trong sân quá 2 m. Không có video, `sync` là `failed`, hay buổi bóng mớm thì không trả lời.
- **Một buổi so với lịch sử**: chỉ với các buổi trước cùng bài tập có tên, mỗi buổi ≥ 30 cú, luật BQ6. Tỉ lệ vào sân, độ đều, về kịp có hướng tốt: `better`, `worse`. Tốc độ vung, mét chạy mỗi phút, nhịp tim: chỉ `high`, `low`. `noise` của độ đều: `1.17 × giá trị / √n`; của mét chạy và nhịp tim: 0. Chỉ hai loại cú nhiều nhất của buổi.
  - Hai tỉ lệ (vào sân, về kịp) tính luật BQ6 cho tỷ lệ, như app.
  - Còn trong khoảng thường gặp mà cao hay thấp hơn **mọi** buổi trước: `best`, `worst` (không có hướng tốt thì `most`, `least`), nói rõ là chưa vượt mức lên xuống thường ngày. Tay không đổi thì vẫn phải có một buổi cao nhất.
  - Mô phỏng: buổi bình thường có 22, 15, 9% có ít nhất một trong sáu dòng bị báo khi đã có 11, 23, 47 buổi trước; dòng tỉ lệ vào sân báo nhầm 1–4%, và thấy 30–44% số buổi hơn hẳn (thêm khoảng 14 điểm % ở người vào sân 77%), 8–31% số buổi kém hẳn (bớt khoảng 20 điểm). Vì vậy xu hướng nhìn ở `month`.
- “Tốt” chỉ là vào sân nhiều hơn, vung đều hơn, về gần chỗ chờ thường hơn. Vung nhẹ đi hay gặp bóng dễ cũng làm vào sân nhiều hơn; trang phải nói điều này.
- Thấy được gì, khi khác biệt có thật (tỉ lệ ra “Đủ chắc” với 12, 24, 48 buổi, khoảng 100 cú mỗi buổi): mạnh thêm một độ lệch chuẩn hỏng thêm 5 điểm %: 20, 73, 100%. Mỗi cú thêm trong pha hỏng thêm 3.4 điểm: 5, 29, 87%. Sau cú hỏng hỏng thêm 11 điểm: 4, 25, 78%. Về chậm hỏng thêm 16 điểm: 26, 90, 100%. Một ô hỏng thêm 21 điểm: 26, 96, 100%. Tháng này hơn 8–9 điểm: 6, 20, 25%. Cẳng tay lệch 10° trong 0.2 s, khoảng 30 cú mỗi buổi: 5% với 8 buổi, 60–70% với 24 buổi. Tính cả “gợi ý” thì 12 buổi đã thấy 48–93%.

## 8. Tài khoản và đồng bộ lên web

Máy chủ là một dự án Supabase của chủ app; `backend/schema.sql` tạo mọi bảng và luật. App và trang web gọi thẳng REST, không thư viện. Địa chỉ và khoá công khai nằm ở `app/Phone/Resources/cloud.json` và `pages/data/tennis-cloud.json`, hai file cùng nội dung `{url, key}`; `url` rỗng thì phần tài khoản ghi là chưa mở, mọi phần khác vẫn chạy.

| Bảng | Cột |
|---|---|
| `sessions` | `user_id, session_id, started_at, hash, data, updated_at`; khoá chính `(user_id, session_id)`; `data` là một phần tử `sessions` của mục 7 |
| `answers` | `user_id` (khoá chính), `hash, data, updated_at`; `data` là `answers` của mục 7 |

- Mỗi người chỉ đọc, ghi, xoá được dòng của mình (row level security). `rpc/delete_account` xoá tài khoản, mọi dòng của nó và các dòng của nó trong nhật ký đăng nhập (`auth.audit_log_entries`, có email).
- Giới hạn: một buổi 3 MB (tính trên chữ của `jsonb`, dài hơn lúc gửi vì có dấu cách: 1,000 cú trong 2 giờ là khoảng 1.3 MB, 1,500 cú 1.8 MB, mức dài nhất dựng thử 1.92 MB), `answers` 200 KB, `live` 20 KB; mỗi tài khoản khoảng 40 MB buổi, đầy thì không thêm được buổi mới nhưng vẫn sửa được buổi cũ.
- `hash`: 16 ký tự đầu của SHA-256 (hex) của `data` như đã gửi. iPhone gửi buổi có `hash` khác lần gửi trước, bằng upsert theo khoá chính, nên gửi lại không tạo dòng trùng.
- Buổi xoá trên iPhone thì xoá dòng; đang mất mạng thì nhớ lại để xoá sau.
- Buổi thuộc tài khoản gửi nó lần đầu (`owner` trong `SessionWork`, sổ riêng của app); đăng nhập tài khoản khác thì không gửi buổi ấy. Tài khoản bị xoá trong app, hay email ấy đăng ký lại thành tài khoản mới, thì các buổi của nó được gửi bằng tài khoản mới.
- Người chơi đồng ý một lần cho mỗi tài khoản thì iPhone mới gửi.
- Watch không đăng nhập: dữ liệu sang iPhone, iPhone gửi bằng tài khoản đang đăng nhập.
- Web hỏi `session_id, hash` mỗi 20 giây khi trang đang mở, chỉ tải buổi mới hoặc đổi.
- Không gửi video, tiếng, mẫu cảm biến gốc.
- Token nằm trong Keychain (iPhone, không theo bản sao lưu sang máy khác), `localStorage` (web). Mật khẩu không được lưu.
- Link trong email của một tài khoản khác với tài khoản đang mở trên web thì không đổi tài khoản đang mở.

### Trực tiếp lên web

Yêu cầu: vung vợt xong, cú ấy hiện trên trang web đang mở trong **tối đa 3 giây**.

Bảng `live`: `user_id` (khoá chính), `session_id, data, updated_at`; mỗi người một dòng, cùng luật phân quyền. iPhone ghi đè bằng upsert khi màn Xem trực tiếp đang mở, đã đăng nhập, đã đồng ý gửi và đang bật tự đồng bộ.

```text
{ v: 1, session_id, started_at,
  state: "playing" / "over",
  measures_swing, bpm / null, count,
  curve: { to_s, step_s: 0.04, dps: [...] },      3 giây gần nhất, số nguyên hoặc null
  strokes: [{ id, t_s, at, kind / null, confidence / null, swing_dps / null, settled }] }   12 cú gần nhất, cũ trước
```

- `t_s`, `to_s`: giây từ mẫu đầu tiên iPhone nhận được của phiên; `at`: giờ Unix của cú. `id` là chuỗi. `kind: null`: chưa có tên; kèm `settled: true` thì là không đặt được tên, hoặc cú vung mà model không coi là cú đánh. `settled: false`: còn có thể đổi. `id` không đổi khi cú được chốt hay có tên.
- `count`: số cú đã chốt, không tính cú vung mà model không coi là cú đánh.
- iPhone gửi ngay khi có cú mới, cú đổi tốc độ hoặc cú có tên, còn lại 0.5 giây một lần; mỗi lúc chỉ một lần gửi đang chạy, chờ xong thì gửi trạng thái mới nhất. Mỗi lần gửi chứa đủ 12 cú, nên hỏng một lần không mất cú nào.
- Web đang mở hỏi dòng này 2 giây một lần; đang `playing` thì 0.5 giây một lần. `updated_at` cũ hơn 15 giây thì coi là mất tín hiệu, không phải đang đánh.
- Mỗi lần gửi chờ máy chủ tối đa 3 giây; hỏng thì 0.5 giây sau gửi trạng thái mới nhất. Đường này không chờ lượt đồng bộ thường và không chặn nó.
- Đóng màn khi Watch còn ghi thì iPhone thôi gửi, không ghi `over`.
- Dòng `live` bị máy chủ bỏ khi buổi ấy được gửi vào `sessions` hay bị xoá khỏi đó; dòng im quá một giờ thì bỏ ở lần ghi `sessions` kế tiếp của người ấy.
- Hết phiên: iPhone ghi `over`, rồi đồng bộ buổi ấy ngay khi phân tích xong; web thấy `over` thì hỏi danh sách buổi dày hơn cho tới khi buổi tới.
- Ngân sách: chốt cú 0.8 s, gom gói và đường Watch → iPhone 0.6 s, gửi 0.5 s, web hỏi 0.5 s, mạng 0.4 s. Tốc độ vung hiện trước, tên cú tới sau.
