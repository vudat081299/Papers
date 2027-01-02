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
| `session.json` | iPhone; buổi bắt đầu trên Watch thì Watch tạo, iPhone điền người chơi và hai tay | `schema: 1, session_id, player_id, racket_hand: "right"/"left", watch_wrist: "right"/"left", started_at` (ISO 8601 UTC)`, watch_model, phone_model, drill` |
| `motion/chunk-00000.tmot` … | Watch | mẫu cảm biến, 100 mẫu/giây, mỗi file 60 giây |
| `motion/manifest.json` | Watch | `session_id, sample_rate, sample_count, first_t, last_t, gaps: [{after_seq, seconds}], marks: [t], chunks: [{index, count, crc32, bytes}]`; có thể có `clock_offset`: giờ Unix trừ đồng hồ cảm biến lúc bắt đầu phiên, chép từ `recording.json`; `device`: khối thiết bị (dưới đây); `heart: [{t, bpm}]`; `energy_kcal`; `distance_m`; `jolts: {count, crc32, bytes}` khi có file dưới đây, `crc32` tính trên nguyên file |
| `motion/jolts.tjlt` | Watch có gia tốc kế nhanh | lực trên cổ tay 800 mẫu/giây, chỉ một đoạn quanh mỗi nhịp vung; không có thì mọi thứ khác vẫn đủ |
| `video.mov`, `frames.tfrm` | iPhone | video H.265 1080p, 30 hay 60 hình mỗi giây, có tiếng; giờ từng khung hình |
| `film.json` | iPhone | `device`: khối thiết bị của máy quay; `keeps: "all"/"plays"/"thinned"`: đủ hình, đã bỏ hẳn lúc nghỉ, hay chỗ nào cũng có hình nhưng lúc nghỉ hoặc lúc sân trống thưa hơn; `from_t, to_t`: lúc bấm Start đầu tiên, Stop cuối cùng; có thể có `paused_s`: tổng số giây ở giữa mà người chơi đã tạm dừng hay đã dừng rồi ghi tiếp; `options`: cách quay người chơi đã chọn, xem mục 4, Quay tiết kiệm; `without_watch: true` khi người chơi quay không cần Watch |
| `plays.json` | iPhone | `config`, `hits: [t_video]`, `plays: [{start_t, end_t, hits, strokes, sure}]`, giờ video; xoá làm lại được |
| `curves.json` | iPhone | `from_s, step_s, wrist_from_s, wrist_step_s, wrist_hold_s, curves: [{event_id, t_watch, curve, snap_s, wrist, height_deg, roll_deg, face, top}]`: đường cong tốc độ, lúc giật, đường cổ tay và tư thế tay của mọi cú (trừ `none`), như ở mục 7; chỉ có khi Watch ở tay cầm vợt; xoá làm lại được |
| `calibration.json` | iPhone | mảng `{valid_from, image_width, image_height, points: [{name, px, py}], homography: [9 số theo hàng], rms_m, place, snapped}`; `snapped: true` khi app đã kéo vạch vào vạch sơn: `points` là bốn chấm kéo được, nằm trên các vạch ấy, không phải chỗ người chơi kéo, nên `rms_m` gần 0 và không nói gì; không kéo thì không có khoá này, và `points` là các chấm người chơi đã kéo, bốn điểm thì `rms_m` luôn bằng 0; điểm trong `points` có thể nằm ngoài hình; `place` là `corner` (máy nhìn từ phía sau người chơi) hay `net` (nhìn từ phía trước), thiếu là `corner`; mục báo máy đã đổi chỗ có thêm `unknown`, `settled_t`, xem mục 4, Máy bị xê dịch |
| `sync.json` | iPhone | `a, b, status: "ok"/"unverified"/"failed", holdout_error_s, anchors: [{t_watch, t_video, use: "fit"/"check"}], stroke_offset_s` |
| `strokes.json` | model | `model_version, config` (hằng số đã dùng; đổi thì app gọi tên lại)`, strokes: [{event_id, t_watch, t_video, peak_dps, kind, confidence}]`; xoá làm lại được |
| `labels.json` | người | mảng `{event_id, t_watch, kind, deleted, author, updated_at}`; `author` là `player`, hay `web` khi sửa trên trang web (mục 8); model không bao giờ ghi vào |
| `outcomes.json` | người | mảng `{event_id, t_watch, outcome: "in"/"net"/"out"/"unsure", updated_at}`; `t_watch` để gắn lại khi `strokes.json` làm lại |
| `positions.json` | iPhone | mảng `{t_video, x, y, seen}`; `seen: false` thì `x`, `y` là `null` |
| `video-2.mov`, `frames-2.tfrm`, … | iPhone | các phần quay sau khi file trước đã đóng (mục 3, Video nhiều phần); ghép xong thì không còn |
| `short/` | iPhone | bản phim đang được cắt hay ghép, chờ thay bản chính (mục 3, Video nhiều phần) |
| `log.txt`, `watch-log.txt` | iPhone, Watch | nhật ký lỗi, không có dữ liệu cá nhân |
| `recording.json` | Watch | chỉ nằm trên Watch, để ghi tiếp khi app bị tắt |
| `blocks.json` | iPhone | mảng `{block_id, trial_id, start_t, end_t, drill, arm: "old"/"new"/null, planned_strokes, planned_blocks}`; `planned_blocks` là tổng số lượt đã bốc thăm của thử nghiệm; `drill`, `planned_strokes` được phép trống |

Ngoài thư mục phiên, trên iPhone:

| Ở đâu | Nội dung |
|---|---|
| `SessionWork/<session_id>.json` | sổ riêng của app cho một buổi; có `owner`, `edits` (phần sửa của web đã lấy, theo `stroke_id` và `field`), `clashes` (chỗ hai bên cùng sửa, chờ người chơi xem), `told` (gốc chung với dòng trên web, mục 8) |
| `SessionWork/deleted.json` | các buổi người chơi đã xoá trên máy này, ghi trước khi thư mục bị xoá, bỏ khi web đã xoá theo |
| `WebCopies/` | bản xem: các buổi của tài khoản mà máy này không có bản ghi (mục 8). `owner.json` (tài khoản), `edits.json` (phần sửa phủ lên), mỗi buổi một thư mục với `copy.json` (phần tử `sessions` của mục 7, không có đường cong) và `curves.json` (khuôn như trên). Xoá lúc nào cũng được: lần đồng bộ sau tải lại |

- `curves.json` ghi sau khi tìm cú, hoặc khi cần mà chưa có. Thiếu một cú, cú đổi giờ, hay một trong bốn khoá `…from_s`, `…step_s` thiếu hoặc khác bản này thì làm lại; `manifest.json` đổi thì xoá. Mẫu gốc không còn đủ hay không đọc được thì giữ số cũ của những cú chưa đổi giờ, cú không có `wrist` để trống. File xuất cho web lấy năm số ấy của mỗi cú từ đây.
- Giờ gốc của Watch là đồng hồ của `CMDeviceMotion.timestamp`; của video là host time của khung hình. Hai giờ này chỉ nối với nhau qua `sync.json`.
- Mẫu gốc không bao giờ bị sửa.
- `sync.json` khớp bằng tay: `a = 1`, một hoặc hai `anchors`. Hai cú cách nhau ≥ 60 s và cùng cho một độ lệch (≤ 0.1 s) thì `ok`, còn lại `unverified`.
- `recording.json`: lúc mở để ghi thì `isOpen: true`. Ghi tiếp mà không chạy được thì file về đúng như trước lúc bấm (`SessionOpening`): buổi đã Stop vẫn là đã Stop, buổi bị ngắt vẫn được thử lại.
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
| `channels` | mảng `{name, unit, rate_hz, limit}`; `name`: `acceleration` (đã bỏ trọng lực, g), `rotation` (°/s), `gravity` (g), `attitude`, `heart_rate` (bpm), `energy` (kcal), `distance` (m), `video` (px, chiều cao), `audio` (Hz). `limit`: trần đo; `rate_hz`, `limit` không rõ thì `null` |

- Chưa bấm cho đọc hay từ chối cho đọc nhịp tim thì HealthKit không nói. App khai không có `heart_rate`; số đo đầu tiên tới thì bên ghi tự thêm kênh.
- Quãng đường cũng vậy: kênh `distance` và khoá `distance_m` chỉ có khi HealthKit đã đưa ít nhất một số. Không có thì buổi vẫn ghi như thường.
- Kênh không có trong `channels`: thiết bị **không đo được**. Kênh có mà thiếu mẫu: **bị mất**, xem `gaps`. Không bao giờ ghi 0 thay cho thiếu.
- Phiên cũ không có khối này: coi là Apple Watch đủ `acceleration`, `rotation`, `gravity`, `attitude`, trục `core_motion`.
- Phân tích hỏi `Capabilities` trước khi chạy: tìm cú và tốc độ vung cần `rotation`; loại cú cần thêm `acceleration`, `gravity`, trục `core_motion`, và từ 50 mẫu/giây (`kind_min_rate`); chỗ đứng cần `video`; đoạn có bóng cần `audio`; nhịp tim cần `heart_rate`. Thiếu thì phần ấy ẩn và ghi thiết bị nào không đo.
- Thiết bị khác: đổi dữ liệu sang `.tmot` cùng một khối thiết bị (lệnh `import-recording` của Python), rồi mọi bước sau như nhau.

`heart`: giờ cảm biến của phiên, tăng dần, ghi khi Watch có số mới (chừng 5 giây một lần). Người chơi không cho đọc nhịp tim thì không có khoá `heart`, và `heart_rate` không có trong `channels`. HealthKit cho giờ thật; đổi sang giờ cảm biến bằng cách lùi từ bây giờ một khoảng bằng tuổi của số đo.

`energy_kcal`, `distance_m`: tổng của `activeEnergyBurned` và `distanceWalkingRunning` trong buổi. Buổi ghi tiếp có nhiều lần tập trong HealthKit thì cộng các lần lại. `distance_m` là số mét, một chữ số thập phân.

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

- File chưa đóng (app bị tắt đột ngột): số mẫu = phần nguyên của (độ dài − 32) / sample_size; bỏ phần lẻ ở cuối, rồi bỏ từ mẫu đầu tiên có giờ không lớn hơn mẫu trước nó, kể cả mẫu cuối của chunk trước (mất điện có thể để lại đuôi toàn số 0); bản nguyên vẹn được giữ cạnh đó, Watch đặt đuôi `.corrupt`, Python đặt `.bak`. File đã đóng mà `count` hoặc CRC sai thì báo lỗi.
- Watch ghi xuống đĩa mỗi giây một lần, nên tắt đột ngột mất tối đa khoảng 1 giây.
- Khoảng trống: hai mẫu liền nhau cách trên 0.050 s. Ghi vào manifest, không nội suy che đi.

### `.tjlt`

Vì sao có: ở 100 mẫu/giây, cú giật khi chạm bóng chỉ rơi vào một hai mẫu, nên không biết đúng lúc nào và mạnh bao nhiêu. Hiện chỉ lưu; chưa phép tính nào dùng.

Little-endian, đóng sát. Header 8 byte: `TJLT`, u16 version = 1, u16 header_size = 8. Rồi từng nhịp vung, cũ trước: f64 `center` (đỉnh xoay, giờ phiên), f64 `first_t`, u32 `count`, u32 CRC-32 của phần mẫu, và `count` mẫu 8 byte: u16 giờ từ `first_t` (đơn vị 0.00002 s), 3×i16 lực (đơn vị 1/512 g, kẹp ở ±64 g).

- Lực là số đọc thẳng của gia tốc kế, gồm cả trọng lực: bằng `gravity + acc`, tức `−f` của mục 4.
- Nguồn: `CMBatchedSensorManager` (watchOS 10), chỉ khi `isAccelerometerSupported` và đang có buổi tập; Apple nêu Apple Watch Series 8 và Ultra, 800 mẫu/giây, mỗi giây giao một lần. Tần số thật tính từ giờ của mẫu. Không ghi khi buổi khai Watch ở tay kia.
- Đoạn: từ 0.35 s trước tới 0.25 s sau mỗi nhịp vung đã chốt (`SwingCounter`): trùm khoảng tìm lúc giật của mục 4, mỗi đầu thêm 0.1 s. Nhịp vung ở khoảng một giây cuối buổi có thể không có đoạn.
- Cỡ: 480 mẫu, 3.9 KB mỗi nhịp vung; 1,000 nhịp là 3.9 MB, so với 46 MB của mẫu gốc trong 2 giờ. Ghi cả buổi ở 800 mẫu/giây sẽ là 46 MB nữa.
- Không đi đường `TLIV`, không gửi lúc đang ghi: nhịp vung mới còn nối vào cuối file. Bị cắt ngang thì giữ các nhịp vung còn nguyên.
- Cảm biến này không có, báo lỗi, hay file không ghi được: thôi ghi file này, buổi vẫn chạy như thường.

### `.tfrm`

`TFRM`, u16 version = 1, u16 = 0, u64 count, rồi `count` số f64: host time của từng khung hình đã ghi vào video. `count` = 0 thì suy từ độ dài.

## 3. Watch ↔ iPhone (WatchConnectivity)

| Chiều | Cách gửi | Nội dung |
|---|---|---|
| iPhone → Watch | HealthKit `startWatchApp` | mở app trên Watch; phiên đi theo hai dòng dưới |
| iPhone → Watch | `sendMessage` | `{type: "start", session: <session.json>, by_player, resume?}`, `{type: "stop", session_id}`; trả lời `{ok, reason, code?}`; `resume: true`: iPhone đã có buổi này từ trước; `code: "gone"`: Watch không còn buổi ấy |
| iPhone → Watch | `sendMessage` 3 giây một lần; mỗi lần đổi thì thêm `updateApplicationContext` | `{type: "phone", session, recording, camera: "filming"/"paused"/"stopped"/"off", reason, by_player?, moved?, resume?, block?, live?, live_every?, sent_at}`; `resume: true`: như trong `start`; `by_player: true` đi với `paused`: người chơi tự tạm dừng; `moved: true`: máy đã bị xê dịch và chưa đánh dấu lại vạch; `off`: phiên này không quay, Watch không cảnh báo và không chờ vỗ tay; `live: true`: iPhone đang mở màn xem trực tiếp; `live_every`: Watch gửi một gói mỗi 0.2, 1, 2 hay 5 giây, lạ thì là 1; thiếu (app iPhone bản cũ) thì là 0.2; `block`: `{block_id, number, total, title, way, strokes, running}` |
| iPhone → Watch | `transferUserInfo` | `{type: "ack", session_id, sample_count, manifest_crc32}`; `{type: "resend", session_id}` |
| Watch → iPhone | `sendMessage`, 3 giây một lần | `{type: "status", session_id, state, sample_count, rate_hz, battery, queued, problem, last_session?, swings?, swings_until?, troubles?, gap_count?, gap_seconds?}`; `troubles`: điều đang hỏng trên Watch, nặng nhất trước, gồm `no_samples`, `battery_low`, `storage_low`, `slow_samples`, `gaps`; iPhone giải thích và chỉ cách sửa, từ lạ thì bỏ qua; `gap_count`, `gap_seconds`: số đoạn không có số đo và tổng giây; `last_session`: `session_id` của buổi vừa dừng mà Watch còn giữ và ghi tiếp được, chỉ có khi Watch không ghi; `swings`: giờ Unix của các nhịp vung (`SwingCounter`) trong 130 giây trước `swings_until`, nên mất sóng hai phút vẫn không sót nhịp nào; `swings_until`: mọi nhịp trước lúc ấy đã chốt. Hai trường chỉ có khi đang ghi và buổi không khai Watch ở tay kia; khai tay kia thì iPhone bỏ qua |
| Watch → iPhone | `sendMessage`, lặp tới khi `block` của iPhone đổi theo | `{type: "block", session_id, block_id, begin, end?}`, giờ Unix |
| Watch → iPhone | `sendMessage` | `{type: "request", session_id, action: "go_on"/"stop"}`; trả lời ngay `{ok, reason}`: iPhone có làm hay không, chưa phải đã làm xong |
| Watch → iPhone | `sendMessage`, khi cần biết iPhone còn thiếu gì | `{type: "have", sessions: [{session_id, sample_count, manifest_crc32}]}`, tối đa 10 phiên đã đóng mỗi câu, mới nhất trước; trả lời `{ok: true, full?, sessions: [{session_id, state, …}]}`, xem Hỏi phần thiếu |
| Watch → iPhone | `sendMessageData`, một gói mỗi `live_every` giây, chỉ khi `live: true` | gói `TLIV` dưới đây |
| Watch → iPhone | `transferFile`, từng chunk, rồi manifest, rồi `jolts.tjlt` | metadata `{type: "chunk"/"jolts"/"manifest"/"log", session_id, index, crc32, count, session}` |

Người chơi và hai tay:

- Chỉ chọn ở Cài đặt của iPhone. Watch không hỏi, không so, không báo gì về tay.
- Buổi bắt đầu trên Watch có `player_id` rỗng (`SessionInfo.begunOnWatch`), hai tay là `right` tạm. File đầu tiên tới thì iPhone điền `player_id`, `racket_hand`, `watch_wrist` từ Cài đặt lúc ấy. Cho người khác mượn: đổi tay trong Cài đặt trước khi buổi được gửi; quên thì sửa ở buổi ấy.
- Buổi bắt đầu từ iPhone mang sẵn hai tay của Cài đặt lúc Start; Watch giữ nguyên.
- `device.placement` của Watch trong `manifest.json` chỉ là giá trị tạm; app và file xuất lấy theo `watch_wrist` của buổi (`DeviceInfo.worn`).

Bắt đầu và dừng:

- `recording: false` và `stop` chỉ có khi người chơi bấm Stop trên iPhone, hay “Dừng cả hai” trên Watch. iPhone ngừng quay vì lý do khác thì `camera` đổi, Watch vẫn ghi và báo người chơi.
- Watch có app hay chưa: hỏi lại iOS mỗi 5 giây. iOS nói chưa cài (`isWatchAppInstalled`) mà Watch đang nối được hoặc đã gửi `status` thì coi là đã cài; iOS báo app vừa bị gỡ thì quên `status` cũ ấy.
- iPhone chỉ được nói Watch đang ghi khi có `status` với `state: "recording"` nhận sau lúc bấm Start. Quá 10 giây không có `status` thì là không biết.
- `start` với `session_id` đã có trên Watch là ghi tiếp phiên ấy. Người chơi đã bấm Stop trên Watch thì Watch từ chối, trừ khi `by_player: true` (người chơi vừa bấm trên iPhone).
- `start` có `resume: true` mà Watch không còn buổi ấy: Watch từ chối với `code: "gone"`, không tạo buổi mới. Tin `phone` có `resume: true` cũng vậy: Watch được iPhone mở, hay người chơi bấm Start trên Watch, đều không tạo lại buổi ấy; bấm Start thì Watch ghi một buổi riêng. Nhờ vậy một `session_id` không bao giờ có hai chunk 0 khác nhau.
- Watch bỏ qua tin `phone` có `sent_at` không mới hơn lần Stop mà một `start` sau đó đã huỷ.
- Watch ghi phiên riêng vì bắt đầu trước: Stop trên iPhone gửi `stop` cho cả `session_id` trong `status` mới nhất.
- `stop` hoặc `recording: false` tới khi Watch đang bắt đầu thì Watch dừng ngay sau khi bắt đầu xong.
- `block` nào iPhone đã qua thì bỏ qua. Chỉ có `end` tới nơi vẫn đủ, vì nó mang cả `begin`.

Tạm dừng, dừng, ghi tiếp:

- Trên iPhone, “Tạm dừng” chỉ ngừng quay; Stop kết thúc buổi ở cả hai máy.
- Stop trên Watch, khi iPhone còn mở buổi ấy: chọn “Dừng cả hai” hoặc “Chỉ dừng Watch”.
- “Dừng cả hai”: Watch gửi `request` `stop`; iPhone đóng phim rồi dừng Watch bằng `stop`, y như Stop trên iPhone. iPhone đã nhận lời mà 20 giây sau Watch chưa được dừng thì Watch tự dừng.
- “Quay tiếp” trên Watch: gửi `request` `go_on`. iPhone từ chối khi app không ở trên màn hình (iOS không cho mở camera), máy quá nóng, gần hết pin hay hết chỗ. Đã quay rồi thì vẫn trả lời `ok`.
- iPhone từ chối, không nối được, hay quá 20 giây không trả lời: Watch rung, nói lý do và vẫn ghi. Với “Dừng cả hai” thì cho chọn chỉ dừng Watch.
- **Tạm dừng**: file phim đang ghi được đóng, camera và micro tắt hẳn (`stopRunning`), không chỉ ngừng ghi. Buổi vẫn mở, Watch vẫn ghi vào cùng một lần tập.
- Lúc tạm dừng, ống kính, nét và vạch sân đã đánh dấu được giữ. Chỉ nút “Quay tiếp” mở lại camera: hết cuộc gọi, máy nguội, app về lại màn hình thì vẫn tạm dừng.
- **Quay tiếp**: khoá lại nét ở vị trí cũ, mở file phim mới trong cùng buổi, rồi kiểm máy có bị xê dịch không (mục 4). Watch đã thôi ghi thì iPhone gọi lại bằng `start` với `by_player: true`. `resume: true` có trong mọi `start` và tin `phone` của buổi mà Watch từng ghi; Watch chưa từng ghi buổi ấy thì không có, để nó còn bắt đầu được.
- Từ lúc bấm “Quay tiếp” tới khung hình đầu tiên chừng 1–2 giây (giả định, chưa đo). Cú đánh trong lúc ấy có số của Watch nhưng không có video. Màn hình ghi “Đang mở camera” cho tới khi khung hình đầu tiên đã ghi xong, rồi mới báo đang quay.
- Máy quá nóng, gần hết pin hay hết chỗ lúc đang tạm dừng: buổi không bị kết thúc. Bấm “Quay tiếp” mà vẫn thế thì iPhone nói lý do và vẫn tạm dừng.
- App bị tắt lúc đang tạm dừng: không mất gì, vì file đã đóng. Watch còn ghi buổi ấy thì ghi tiếp được như dưới đây.
- Lúc tạm dừng xem lại được file phim vừa đóng, nhảy tới từng nhịp vung (đúng chừng 1 giây). Chưa có danh sách cú, tên cú, chỗ đứng: chúng cần manifest của Watch, chỉ có sau Stop.
- Lượt thử đang chạy thì không có nút Tạm dừng.
- Stop lúc đang tạm dừng: `to_t` là lúc bấm Tạm dừng.
- Đang tạm dừng mà vẫn đánh: từ 4 nhịp vung trong 60 giây thì cả hai máy nhắc là iPhone không quay. Không tính 10 giây đầu; nhắc lại sớm nhất sau 120 giây. Không có Watch, hay Watch ở tay không cầm vợt, thì không nhắc được. Ba số này là giả định, chưa đo.
- Watch thấy `paused` với `by_player: true` thì ghi “Tạm dừng”, không báo động, kể cả khi iPhone im, tới 30 phút. Trong 30 phút ấy Start trên Watch vẫn vào buổi của iPhone.
- **Ghi tiếp buổi này**: mở lại buổi đã Stop, từ lúc bấm Stop (không có Stop thì từ cuối phim) tới 30 phút sau. Nút có ở màn sau Stop và ở màn chuẩn bị quay. Cần đủ: buổi quay mới nhất của iPhone này; video chưa xoá; chưa tới 100 phần; đủ chỗ như một buổi mới; không máy nào đang ghi buổi khác; và tin `status` mới nhất nhận sau lúc Stop có `last_session` đúng buổi ấy, trừ buổi quay không cần Watch.
- Watch còn đang ghi buổi ấy thì ghi tiếp được dù đã quá 30 phút.
- Watch trả lời `gone` cho một buổi vừa mở lại: iPhone nói rằng Watch không ghi tiếp được và khuyên Stop rồi bắt đầu buổi mới. Phần đã có của hai máy không đổi.
- Buổi Watch ghi một mình: Watch có nút “Ghi tiếp”, cùng hạn 30 phút, sau Stop trên cổ tay, kể cả khi buổi đã được xem trực tiếp. Buổi có iPhone quay thì chỉ mở lại từ iPhone; buổi dừng bằng Stop trên iPhone thì không có nút. Bấm rồi thì mọi lệnh dừng iPhone gửi trước lúc bấm không còn tính (`PhoneMemory.goOn`).
- Mở lại sau khi đã rời màn quay, hay app bị tắt rồi bấm Start vào buổi Watch đang ghi: vạch cũ không được tự dùng cho đoạn mới. Vừa đánh dấu ở màn chuẩn bị thì dùng vạch ấy; chưa thì iPhone ghi một mục `unknown: "reopened"` từ đầu đoạn mới, tới khi người chơi xác nhận vạch.

Ghi tiếp sau khi app Watch bị tắt:

- `recording.json` trong thư mục phiên trên Watch: `{isOpen, clock: {offset}, stoppedByPlayer?}`; `offset` là giờ Unix trừ đồng hồ cảm biến lúc bắt đầu phiên.
- Mở lại app trong 15 phút kể từ mẫu cuối thì tự ghi tiếp, lấy lại phiên tập HealthKit còn chạy nếu có. Không xét pin, chỉ cần còn 20 MB (`StartRule`).
- Chunk mới và `seq` mới đi tiếp từ số lớn nhất đã có; đoạn ngắt nằm trong `gaps`.
- Đồng hồ cảm biến đứng khi máy ngủ và về 0 khi khởi động lại. Phần thiếu (trên 0,5 giây, so với giờ Unix) được cộng vào `t` của mẫu mới, để cả phiên có một trục giờ. iPhone làm như vậy với giờ khung hình sau khi bị ngắt và khi quay tiếp phiên cũ, luôn so với lần Start đầu tiên của phiên.
- Phiên đã đóng, đã gửi rồi ghi tiếp thì có manifest mới. iPhone nhận manifest khác bản đang có thì tìm lại cú và vị trí; mã cú cũ giữ nguyên.

Video nhiều phần:

- Ngắt mà bộ nén còn sống (cuộc gọi, máy nóng): quay tiếp vào cùng một file; đoạn trống nằm trong giờ khung hình.
- Tạm dừng, rời khỏi màn hình (iOS đóng bộ nén) hay ghi tiếp buổi cũ: phần sau nằm ở `video-2.mov`, `frames-2.tfrm`, rồi 3, 4…, tối đa 100 phần. Mọi phần dùng chung một trục giờ.
- Buổi đã Stop mà có từ hai phần: việc đầu tiên của phân tích là ghép chúng thành một `video.mov` và một `frames.tfrm`, theo giờ khung hình đầu của từng phần. Hình chép nguyên, không nén lại; chỗ ngắt là khoảng trống trong giờ khung hình, tiếng ở đó là khoảng lặng.
- Bản ghép nằm trong `short/`: `video.mov`, `frames.tfrm`, `film.json`, rồi `ready` ghi sau cùng. `ready` chứa số của các phần phải xoá, cách nhau bằng dấu cách; trống thì không xoá phần nào.
- Có `ready` thì thay bản chính theo thứ tự: chuyển từng file ra ngoài; nếu `ready` có số thì xoá các số liệu phải làm lại (dưới đây) rồi xoá các phần ấy; cuối cùng xoá `short/`. Bị cắt ngang ở đâu cũng làm lại được từ đầu. Không có `ready` thì xoá `short/`, bản chính chưa bị đụng tới.
- Mở lại một buổi: làm xong hoặc bỏ `short/` trước, rồi mới mở phần mới. Nếu không, phần mới có thể trùng số với một phần đang chờ xoá.
- Trước khi ghi `ready`: bản ghép phải mở được, đủ số khung hình của mọi phần.
- Ghép xong: xoá `plays.json`, `positions.json` và làm lại; câu trả lời của người chơi về ai là mình được giữ. `sync.json` được giữ, trừ khi `failed`.
- Không ghép khi: thiếu chỗ (cần thêm bằng tổng các phần cộng 500 MB), các phần khác cỡ hình hay cách nén, giờ của hai phần chồng nhau, hay một phần đọc không được. Khi ấy mọi phần được giữ, phần nhiều khung hình nhất là `video.mov` và chỉ phần ấy được phân tích; app nói rõ điều này, và ghép lại khi đủ chỗ hoặc khi người chơi bấm “Ghép lại”.
- Phần không mở được và dài không quá 10 giây chưa từng có hình xem được (iPhone ghi đuôi phim mỗi 10 giây): nó không cản việc ghép và bị xoá sau khi ghép. Chỉ còn một phần đọc được thì phần ấy thành `video.mov`, không phải chép.
- Đổi phần làm `video.mov`: danh sách các lần đổi tên được ghi vào file `swap` trước, bị cắt ngang thì làm nốt; bản chính cũ nhận một số chưa dùng. Vì vậy số của phần không cho biết thứ tự quay; thứ tự lấy theo giờ khung hình.
- Mở lại một buổi đã ghép: phần mới là `video-2.mov`, Stop xong thì ghép lần nữa.
- Chỉ sửa đuôi phim bị cắt dở ở buổi chưa được đóng đúng cách.
- Quá 3 giây không ghi được khung hình nào mà hệ thống không báo gì: coi là camera lỗi, mở lại tối đa 3 lần rồi dừng quay.

Xem trực tiếp:

- Gói `TLIV`, little-endian. Header 48 byte: 4 byte `TLIV`; u16 version = 1; u16 header_size = 48; 16 byte UUID phiên; f64 `clock_offset`; u32 count; u16 `absent`; u16 bpm (0: chưa có); f64 `sent_at` (Unix). Sau đó là `count` mẫu, cách ghi như `.tmot`.
- Đường này chỉ để xem. Dữ liệu của phiên luôn đến bằng file, nên rớt gói không mất gì; số thứ tự `seq` cho iPhone bỏ mẫu trùng và đếm mẫu chưa tới. Hai mẫu cách nhau quá 1 giây theo `t` mà `seq` vẫn liền, như khi app Watch khởi động lại, thì chỗ trống tính theo `t`: Watch không đo lúc ấy.
- Nhịp gửi do người chơi chọn ở Cài đặt của iPhone, mặc định 1 giây. Màn mở lần sau thì dùng nhịp mới; Watch đang gửi thì đổi ngay khi nhận `live_every` mới, không mất mẫu.
- Mỗi gói tối đa 600 mẫu (5 giây là 500 mẫu, 32 KB); nhịp 0.2 giây thì tối đa 100 mẫu, để dồn lại cũng không thành gói lớn. Watch bỏ khỏi đường này các mẫu chưa gửi cũ hơn 2 nhịp, ít nhất 2 giây. Watch dừng ghi thì phần chưa gửi bị bỏ.
- iPhone trả lời từng gói. Watch để tối đa ba gói chưa có trả lời; gói quá 2 nhịp, ít nhất 5 giây, coi là mất.
- iPhone im 12 giây thì Watch thôi gửi gói.
- iPhone giữ 20 giây mẫu gần nhất trong bộ nhớ, không ghi xuống đĩa.
- Tìm cú, gọi tên cú, nhịp tim và dòng `live` lên web dùng gói gốc ngay khi tới. Mỗi cú gọi tên một lần.
- Phần vẽ: `LiveDrip` chia gói thành phần 0.2 giây theo giờ của mẫu (gói 5 giây thành 25 phần); `LivePlayhead` giữ một mốc giờ chạy đều là mép phải của hình; phần nào được đưa cho hình 0.2 giây trước khi mép tới nó. Chỉ có một chỗ quyết định độ trễ là `LivePlayhead`. Số cú, tên cú, tốc độ hiện khi mép tới cú.
- Mép phải đi sau mẫu mới nhất 1.5 nhịp cộng thời gian gói đi; gói tới không đều thì lùi thêm, tối đa 2 nhịp, nhanh chậm không quá 10%. Nhịp 0.2: 0.3 giây, tới 2 giây, 20%; gói đưa thẳng cho hình, cú hiện ngay khi thấy đỉnh, không chờ mép.

  | Nhịp gửi | Hình trễ so với lúc vung |
  |---|---|
  | 0.2 giây | chừng 0.5 giây |
  | 1 giây | 1–2 giây |
  | 2 giây | 2–4 giây |
  | 5 giây | 5–10 giây |

- Các số này tính khi gói đi mất dưới 0.3 giây; chưa đo trên máy thật.
- Gói mất hay tới quá muộn: hình không lùi, không đứng, chỗ thiếu là khoảng hở. Quá 1.5 nhịp không có gói: “Đang chờ Watch” (nhịp 0.2 thì không báo). Quá 2 nhịp cộng 1 giây, ít nhất 2 giây: “Mất sóng”. Vậy mất đúng một gói không bị báo mất sóng.
- Độ trễ trên màn: giờ Unix của iPhone trừ (`t` ở mép phải cộng `clock_offset`). Chỉ tin khi mẫu mới nhất của gói đi nhanh nhất gần đây có tuổi 0–0.5 giây theo cách tính ấy: số âm là hai đồng hồ lệch, số lớn là lệch hoặc đường truyền chậm, không phân biệt được. Không tin được thì ghi “trễ khoảng”, là phần trễ do nhịp gửi và để dành, chưa gồm thời gian gói đi. Hai đồng hồ lệch dưới nửa giây thì không phát hiện được, và số hiện ra lệch theo chừng ấy.
- Đóng màn lúc Watch đang mở app: iPhone không hỏi gì thêm; Watch lỡ đã ghi thì iPhone bảo dừng.
- Màn xem trực tiếp mở được khi Watch đang ghi một mình, hoặc tự gửi `start` với `camera: "off"`. Đang quay bằng camera thì không mở được màn này. Đóng màn thì Watch vẫn ghi tiếp.
- iPhone bị khoá hay app xuống nền lúc đang xem: gửi `PhoneState` không có `live`, thôi gửi dòng `live` lên web; Watch vẫn ghi và gửi file. Mở lại thì xin gói lại, đoạn thiếu là khoảng hở; buổi đã dừng trong lúc ấy thì sang màn kết thúc.
- App Watch bị tắt giữa buổi: `status` là `failed` hoặc `starting` mà `last_session` không phải buổi ấy, tức buổi còn mở trên Watch. iPhone không gửi `recording: false`, báo “Đang chờ Watch ghi tiếp”, và cho máy tự khoá. Watch ghi lại buổi ấy thì nối tiếp. Quá 15 phút (`RecordingState.resumeWithinSeconds`, đếm từ tin đầu tiên như vậy) thì kết thúc.
- Buổi dừng thật thì `status` là `saving`, hoặc `last_session` là buổi ấy: kết thúc ngay. Mất liên lạc thì chỉ báo mất sóng, không kết thúc, vì Watch có thể vẫn đang ghi; màn cũng được tự khoá.
- Buổi không quay đã dừng là hết: iPhone gửi `recording: false`, Start sau đó trên Watch là phiên mới. Chỉ nút “Ghi tiếp” trên Watch mở lại được buổi ấy; mở lại màn xem trực tiếp thì xem tiếp được.
- Tốc độ vung có ngay khi thấy đỉnh, tên cú tới sau; chưa có tên hoặc thiếu mẫu để đặt tên thì ghi "Cú".
- Đỉnh chốt khi không mẫu nào tới sau đổi được nó nữa: đỉnh cao nhất trong ±0.8 giây chốt lúc có mẫu 0.8 giây sau nó, dù người chơi còn vung tiếp. Danh sách cuối đúng như luật Tìm cú.
- Đỉnh cao hơn của cùng cú vung thay đỉnh chưa chốt thì giữ `id` cũ.
- Cú vung mà model cho là `none` vẫn hiện, ghi "Vung vợt", không tính vào số cú.
- Loại cú trên màn này do cùng model trong app đoán, từ mẫu đã tới. Loại cuối cùng luôn tính lại từ file.

Gửi file:

- iPhone đang mở màn xem trực tiếp của phiên đang ghi: Watch chưa giao thêm file nào cho hệ thống, để Bluetooth dành cho gói `TLIV`; file đang gửi dở thì để yên. Hết xem hoặc Stop thì gửi nốt ngay. Watch không ghi việc hoãn này xuống đĩa.
- Chunk đã đóng thì gửi ngay trong lúc ghi; chunk cuối, manifest rồi `jolts.tjlt` gửi sau Stop. iPhone phân tích ngay khi đủ chunk và manifest; `jolts.tjlt` chậm hay hỏng chỉ giữ lại ack, nên Watch chưa xoá phiên. Chunk đã đóng không đổi nữa, trừ khi ghi tiếp phiên cũ.
- Ghi tiếp phiên đã gửi: chunk mới tới trước manifest mới. iPhone cất chunk mà manifest đang có không nhắc tới, và chưa ack; manifest mới tới mới xét đủ hay chưa.
- iPhone nhận trùng thì bỏ qua theo `(session_id, index, crc32)`. Chỉ ack khi đủ mọi chunk, và `jolts.tjlt` nếu có, trong manifest và CRC đều đúng. Phiên ghi tiếp rồi dừng lại thì `jolts.tjlt` mới thay file cũ.
- Phiên Watch đang ghi mà iPhone mới có vài chunk thì chưa vào danh sách buổi. Watch báo thôi ghi, hoặc im quá 10 giây, thì hiện là đang chờ Watch.
- Mở app: buổi đã đủ mà chưa từng ack thì ack lại.
- Buổi người chơi đã xoá trên iPhone: bỏ file đến sau, vẫn ack bằng `count` và `crc32` của manifest để Watch thôi gửi và cho xoá.
  - iPhone nhớ mã buổi (`deletedSessions`) và số mẫu lúc xoá (`deletedSampleCounts`). Chưa biết số mẫu thì lấy số đầu tiên Watch nói ra.
  - Manifest, hay câu hỏi `have`, có nhiều mẫu hơn số ấy: Watch đã ghi tiếp sau khi xoá. Buổi thôi là đã xoá, iPhone không ack mà xin lại cả buổi, gồm cả phần cũ.
  - Chunk của phần ghi tiếp tới trước manifest thì vẫn bị bỏ; lần xin lại ấy lấy chúng về.
- Watch đang ghi buổi nào thì iPhone không cho xoá buổi ấy.
- iPhone giữ ack trong `waitingAcks` tới khi hệ thống báo đã giao (`didFinish userInfoTransfer`); giao hỏng thì gửi lại ở lần nối sau, hoặc sau một phút.
- App iPhone bị tắt khi đang cất một file: lần mở sau bỏ phần dở và xin lại phiên ấy. Mỗi lần mở app, phiên chưa ack, thiếu chunk, manifest hay `jolts.tjlt`, mà 10 phút không nhận gì thì được xin lại một lần.
- File không cất được hoặc hỏng, và hai trường hợp trên: iPhone gửi `resend` khi còn trên 200 MB trống, tối đa 5 lần một phiên trong một lần mở app.
- Watch chỉ cho xoá phiên khi iPhone đã xác nhận đúng `sample_count` và CRC của manifest, bằng `ack` hoặc bằng câu trả lời `have`.
- Nhận `resend`: nối được thì Watch hỏi `have`; không nối được, phiên đang ghi, hoặc app iPhone bản cũ thì coi như iPhone chưa có phần nào và gửi lại.
- Thứ tự gửi: phiên mới nhất trước; trong một phiên là chunk, manifest, `jolts.tjlt`. Lúc không ghi, file của phiên cũ đã xếp hàng mà chưa bắt đầu đi thì nhường chỗ cho phiên mới hơn.
- Tiến độ tính theo byte: `bytes` trong manifest của phần đã giao, cộng phần đang đi theo `WCSessionFileTransfer.progress`. Chưa có xác nhận thì nhiều nhất là 99%.
- `crc32` của chunk tính trên phần mẫu (như trong header); của manifest tính trên nguyên file, `index` của manifest là số chunk. `session` là `session.json`, để iPhone biết phiên do Watch tự bắt đầu. `log` không cần ack.
- Watch giữ thêm các file chỉ nó dùng: `motion/marks.partial.json` (dấu Mark trước khi đóng phiên), `motion/vitals.partial.json` (khối thiết bị, nhịp tim, năng lượng trước khi đóng phiên), `outbox.json` (đã gửi tới đâu), `recording.json`.
- Chunk đã đóng mà hỏng khi cứu phiên: đổi tên `.corrupt`, ghi chỗ trống vào `gaps`; phần còn lại vẫn dùng được.
- Watch bắt đầu được khi không có iPhone; phiên ghép sau theo `session_id`. Đang có iPhone quay thì Start trên Watch ghi vào phiên của iPhone.

Hỏi phần thiếu (`have`):

- Watch hỏi khi: nối lại được iPhone, mở app, giao xong file cuối mà chưa có ack, nhận `resend`, gửi mãi không nhúc nhích, hoặc người chơi bấm “Đồng bộ”. Tự hỏi thì chỉ hỏi các phiên chưa xác nhận, hai lần cách nhau ít nhất 10 giây, không hỏi lúc đang ghi. Bấm nút thì hỏi mọi phiên. Không hỏi định kỳ.
- iPhone cất nốt file đang chờ rồi đọc lại từ đĩa, không dựa vào sổ cũ, kể cả khi app ở nền. `state` là một trong ba:
  - `whole`: manifest đúng CRC được hỏi, đủ mọi chunk và `jolts.tjlt`. Kèm `sample_count`, `manifest_crc32` đọc từ đĩa.
  - `deleted`: người chơi đã xoá phiên trên iPhone, và Watch không có nhiều mẫu hơn lúc xoá. Kèm lại hai số được hỏi; Watch coi như đã xác nhận.
  - `parts`: còn lại, gồm cả phiên iPhone chưa biết. Kèm `manifest_crc32`, `jolts_crc32` nếu có, và `chunks`: Data, mỗi chunk 8 byte: `index` rồi `crc32`, UInt32 little-endian.
- `full: true`: iPhone còn dưới 200 MB. Watch thôi giao file cho tới câu trả lời không còn `full`.
- Giới hạn của `sendMessage` là 65,536 byte: iPhone dừng ở 40,000 byte `chunks`, phiên không có trong câu trả lời, hoặc quá 10 phiên, thì Watch hỏi tiếp câu nữa. Mỗi câu chờ tối đa 30 giây.
- Watch chỉ gửi phần iPhone không có hoặc có với CRC khác. File giao xong, ack tới sau lúc hỏi thì vẫn được tính. Hỏi bằng nút mà iPhone không còn giữ một phiên đã xác nhận thì phiên ấy trở lại chưa xác nhận và được gửi lại.
- Phần đã giao mà iPhone vẫn nói thiếu thì tự gửi lại tối đa 3 vòng liền không thêm được phần nào; sau đó chờ người chơi bấm “Đồng bộ”.
- iPhone trả lời không có `sessions` là app bản cũ: bấm nút thì gửi lại mọi phần của phiên chưa xác nhận, iPhone cũ bỏ phần trùng và ack lại; tự hỏi thì không làm gì. Watch bản cũ không hỏi, vẫn dùng `ack` và `resend`.
- Không byte nào đi trong 120 giây, cộng 1 giây cho mỗi 20 KB của file lớn nhất đang chờ, thì Watch tự huỷ, hỏi và giao lại một lần; thêm một quãng như vậy nữa thì báo “Chưa gửi được”. Chỉ đếm khi đang nối và không ghi.

Trang Đồng bộ trên Watch: một thẻ trạng thái chung, một nút “Đồng bộ” cho mọi buổi, các buổi mới nhất trước chỉ hiện trạng thái. Chọn trạng thái theo thứ tự (`TransferStatus`): đang hỏi; đã có đủ; iPhone chưa có app; iPhone khởi động lại chưa mở khoá; chưa nối; iPhone hết chỗ; iPhone không trả lời; chưa gửi được; chờ xác nhận (cũng là đang hỏi); đang gửi. Chỉ lúc đang hỏi và đang gửi là không có nút.

Watch hiện gì lúc đang ghi:

- Vỗ tay ba cái: ngay sau Start của một phiên mới có iPhone quay. Hết khi đủ ba, khi bấm “Bỏ qua”, sau 60 giây, khi lượt thử bắt đầu, khi có báo động; pin yếu và lượt chưa bắt đầu thì chờ được. Watch ghi một mình hoặc ghi tiếp phiên cũ thì không hiện.
- Vòng buổi chơi: mỗi vạch một phút của phiên, dài theo số nhịp vung; bóng ở phút có Mark. Quá 60 phút thì mỗi vạch hai phút.
- Buổi bắt đầu từ iPhone và khai Watch ở tay không cầm vợt: không có số nhịp vung, các vạch như nhau, vẫn có giờ và dấu Mark.
- Ghi tiếp sau khi app bị tắt: Watch đọc lại các chunk đã có để đếm phần trước; chưa đọc xong hoặc không đọc được thì không hiện số nhịp vung.
- Lượt thử: số nhịp vung từ lúc lượt bắt đầu. Watch không biết lúc ấy (iPhone im quá 10 giây, hoặc app vừa mở lại) thì không hiện số. Lượt chỉ kết thúc khi bấm “Xong lượt”.
- Mark: chạm bất kỳ chỗ nào trên trang đầu ngoài các nút, trừ lúc đang chờ vỗ tay. Từ watchOS 11, chụm hai ngón là Mark; đang có lượt thử thì là nút của lượt.
- Buổi vừa xong: vòng đầy đủ và tiến độ gửi, giữ trong bộ nhớ tới lần Start sau.
- iPhone tạm dừng: một dòng “Tạm dừng” ở trang đầu, không rung, không đổi màu báo động. Vẫn đánh thì đổi thành lời nhắc và rung một lần.
- `moved: true`: một dòng “Bị xê dịch”, rung nhẹ một lần. Watch vẫn ghi như thường.

## 4. Thuật toán

Mọi hằng số chung nằm ở một chỗ: `TennisCore/Config.swift` và `tennis_tracking/config.py`, cùng tên, cùng giá trị. Ngưỡng chỉ app dùng nằm cạnh luật dùng nó.

| Khâu | Cách làm | Hằng số |
|---|---|---|
| Tốc độ vung | `‖gyro‖ × 180/π` (°/s); đỉnh trong ±0.25 s quanh cú | |
| Tìm cú | cực đại địa phương ≥ ngưỡng; đỉnh cao giữ trước, bỏ đỉnh gần hơn khoảng cách tối thiểu; cao nguyên phẳng lấy mẫu giữa (như `scipy.signal.find_peaks`, `distance` tính theo giờ) | 400 °/s; 0.8 s |
| Cửa sổ cho model | 90 mẫu, 60 mẫu/giây, từ −1.0 s tới trước +0.5 s quanh đỉnh; nội suy tuyến tính theo giờ; 6 kênh: lực riêng `−(gravity + acc)` x y z (g), `gyro x y z` (rad/s). `racket_hand` là `left`: lật gương về tay phải, đổi dấu lực riêng x và gyro y, z. Thiếu dữ liệu hoặc có khoảng trống > 0.05 s trong cửa sổ: `unknown` | 1.5 s |
| Loại cú | 1D CNN: ba lớp `Conv1d(k=7, pad=3) → BatchNorm → ReLU → MaxPool(2)`, 6→32→64→64 kênh; trung bình theo thời gian; `Linear(64, 6)`. Đầu vào chia cho độ lớn trung bình bình phương của tập dạy, một số cho ba kênh lực, một số cho ba kênh gyro; phép chia nằm trong model. Khi dạy, mỗi đoạn được xoay theo một hướng ngẫu nhiên trong không gian, để model không phụ thuộc cách đeo. Thứ tự lớp: 5 loại cú rồi `none` | xác suất cao nhất < 0.6, hoặc là vô lê mà < 0.85: `unknown` |
| Watch đeo tay không cầm vợt | tay ấy không có đỉnh xoay rõ lúc đánh, nên không tìm đỉnh. Model riêng (`StrokeClassifierOtherWrist`, cùng kiến trúc) được hỏi mỗi 0.1 s một cửa sổ; xác suất từng lớp lấy trung bình trượt 5 điểm (ngoài hai đầu và chỗ không có cửa sổ coi là `none`); cực đại của `1 − p(none)` theo luật Tìm cú. Loại là lớp cú cao nhất, độ chắc là phần của nó trong tổng năm lớp cú; dưới 0.6 hoặc là vô lê: `unknown` | bước 0.1 s; ngưỡng 0.5; 0.8 s |
| Đếm nhịp vung trên Watch | luật Tìm cú, chạy trên từng mẫu trong lúc ghi; mỗi lúc cho đúng kết quả của Tìm cú trên phần đã có. Là nhịp vung, chưa phải cú: vung không trúng bóng cũng đếm. Buổi khai Watch ở tay không cầm vợt thì không đếm; buổi bắt đầu trên Watch thì luôn đếm, nên đeo tay kia số ấy không đáng tin | như Tìm cú |
| Khai nhầm tay | chấm mỗi đỉnh của Tìm cú hai lần bằng model tay cầm vợt, dù khai đeo tay nào: cửa sổ theo tay đã khai và cửa sổ ấy lật gương. Độ chắc của một bản là xác suất cao nhất trong năm lớp cú. Kết luận: xem “Khai nhầm tay” bên dưới. App chỉ hỏi, không tự đổi tay | ≥ 20 cú, bản lật chắc hơn ở > 55%; ≥ 100 đỉnh, chắc từ 0.9 ở ≤ 10% hoặc ≥ 22% số đỉnh |
| Khi chưa có model | mọi đỉnh thành `unknown`, người dùng tự gán | |
| Tìm vỗ tay | Watch: đỉnh của `‖acc‖`; video: lọc bỏ tiếng trầm (gió), rồi lấy đỉnh của năng lượng tiếng theo khung 5 ms. Ba đỉnh có khoảng cách khớp nhịp ngắn–dài (0.35–0.75 s rồi 0.85–1.6 s) thành một cụm | acc ≥ 2.5 g; tiếng ≥ 8 × trung vị; lọc thông cao 1 kHz |
| Nghe vỗ tay lúc đang vỗ (Watch) | cùng luật Tìm vỗ tay. Sai nhịp thì tính lại từ cái vỗ mới nhất; quá 0.75 s sau cái đầu hoặc 1.6 s sau cái thứ hai thì về không. Đủ ba khi đã qua 0.25 s sau cái thứ ba. Chỉ là Watch cảm thấy, không nói hai đồng hồ đã khớp | như Tìm vỗ tay |
| Khớp giờ | `t_video = a·t_watch + b`. Vỗ tay phải hợp với chuỗi cú, xem “Chọn giờ” bên dưới. Từ các cụm vỗ tay: trải dưới 600 s: `a = 1`, `b` là trung vị; từ 600 s: bình phương nhỏ nhất, `abs(a − 1)` ≤ 2e-4, quá thì `failed`. Từ ba cụm: cụm giữa để dành kiểm tra; lệch > 0.100 s: `failed`. Không có cụm để kiểm: `unverified` | |
| Khớp bằng chuỗi cú | thử độ lệch mỗi 0.05 s, đếm cặp gần nhau < 0.15 s, lấy đỉnh cao nhất; rồi lấy trung vị độ lệch của các cặp. Mỗi bên cần ≥ 20 cú, và phải có ≥ 20 cặp trùng. **Rõ** khi `nhất − nhì ≥ 1.5·√nhì`; `nhì` là số cặp nhiều nhất ở độ lệch cách chỗ nhất trên 0.5 s | mô phỏng 150 buổi toàn nhiễu: `(nhất − nhì)/√nhì` cao nhất 1.03 |
| Điểm ảnh → mét | DLT có chuẩn hoá Hartley, chỉ dùng cho điểm trên mặt sân; người chơi lấy điểm giữa cạnh dưới khung người | 4 điểm trở lên; app lấy bốn chấm ở nửa sân người chơi, xem “Đánh dấu vạch” bên dưới |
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
  - Không nghe được phim (file hỏng, thiếu `frames.tfrm`): `a = 1, b = 0, failed`. Cú vẫn được tìm từ số đo của Watch, không có giờ video; mỗi lần người chơi cho thử lại thì app nghe lại.
- Kalman: tốc độ đầu là 0, độ lệch chuẩn 3 m/s; nhiễu là gia tốc không đổi trong mỗi bước. Đứt quãng trên 1 s thì bắt đầu đường mới, và không có tốc độ ở trong quãng đứt.
- Máy ở phía trước (`net`): khung người chạm mép dưới của cả hình (cách ≤ 1% bề cao) thì không thấy chân, không dùng để đo chỗ đứng, vì người chơi có thể đứng gần máy hơn mép hình nhiều mét. Máy ở phía sau (`corner`): chỉ lấy mép hình làm chân khi chỗ ấy trên sân nằm sau vạch cuối, sát chỗ người chơi lùi lại; mép rơi vào trong sân thì cũng bỏ.
- Khung người chạm mép vùng tìm mà mép ấy nằm trong hình (cách ≤ 2% bề rộng, bề cao của vùng) là khung bị cắt: không dùng để đo chỗ đứng. Người ấy được tìm lại một lần trong vùng quanh họ.
- Mất dấu người:
  - Bộ bám đứng yên ở trạng thái mất dấu tới khi được gọi `reset`.
  - Trong 20 s, app bám lại khi mọi người từng thấy ở nửa sân ấy đều có trong hình và chỉ một người lạ đủ gần. Hai người lạ đủ gần thì hỏi. Thiếu người thì chờ: người duy nhất trong hình có thể là người kia.
  - Quá 20 s mà có người cùng nửa sân, hoặc quá 60 s mà có người trên sân: hỏi.
  - Có người khác cách người được đoán dưới 1.5 m thì chưa hỏi: một câu trả lời sẽ hợp với cả hai.
  - Máy ở lưới: thấy lần cuối ở phía trước vạch giao bóng (`x > 5.485`) rồi vắng quá 3 s thì không tự bám lại mà hỏi: có thể đã đổi sân, và người mới vào hình là đối thủ.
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

Tên giao điểm: `<vạch ngang>_<vạch dọc>`. Vạch ngang: `near_base` x=0, `near_service` x=5.485, `net` x=11.885, `far_service` x=18.285, `far_base` x=23.77. Vạch dọc: `left_doubles` y=0, `left_singles` y=1.372, `center` y=5.485, `right_singles` y=9.598, `right_doubles` y=10.97. `center` ở vạch cuối là dấu ngắn giữa vạch; `doubles` không có ở vạch giao bóng. Có 21 điểm.

### Chỗ đặt máy

`near_*` luôn là nửa sân người chơi đứng, dù máy ở đâu; `left`, `right` luôn là trái, phải của người đứng sau vạch cuối ấy và nhìn về lưới. Vì vậy vùng đứng, độ sâu, `isFar` và trang web không cần biết máy đặt ở đâu. Máy ở phía trước người chơi thì giao diện gọi trái phải theo hình người dùng thấy rồi ghi tên theo toạ độ sân. Đổi sân thì phải quay máy và đánh dấu lại vạch.

Người chơi kéo hình iPhone trên một sân nhỏ tới chỗ đặt (`PhoneOnCourt`), đâu quanh sân cũng được, áng chừng. App nhớ một điểm theo toạ độ sân (`AppSettings.phoneSpot`); chưa kéo lần nào thì là sau góc sân phía tay cầm vợt, 6 m ở 0.5×, 7 m ở 1×. Code: `CourtGuide.Stand`.

| Từ điểm ấy | Cách |
|---|---|
| Điểm nằm trên sân | đẩy ra cạnh sân gần nhất, cách 0.5 m; xa nhất 8 m sau vạch cuối, 4.5 m ngoài biên |
| Hướng nhìn | coi như máy quay về (2; 5.485), giữa nửa sân người chơi gần vạch cuối |
| `place` | `x` ≤ 2: `corner`; hơn: `net`. Cũng là lúc trái của sân còn nằm bên trái hình hay không |
| Vạch vẽ sẵn để kéo | bốn chấm mà camera lỗ kim đứng ở đó, cao 2 m, sẽ thấy. Chấm nào rơi quá 20% ngoài hình thì vẽ như máy lùi ra xa hơn, để tay với tới |
| Cách chỗ lúc đánh dấu hay kiểm người hơn 3 m, hoặc `place` đổi | coi như máy đã mang đi: bỏ vạch đang có và lần kiểm người |
| Bên kia lưới hơn 1.5 m | cảnh báo chỗ đứng có thể lệch 1–3 m (từ hình học: 6 điểm ảnh ở giữa vạch cuối phủ 0.7–3.5 m), không chặn |
| Hình có thể không thấy đủ nửa sân và 2 m sau vạch cuối | nhắc lùi máy, hoặc dùng 0.5× |
| `net` | nhắc khó thấy bóng rơi bên kia, nên cao 2–3 m; đang 0.5× mà 1× cũng thấy đủ thì mời dùng 1× |

Hai chỗ nên đặt:

| | Sau góc sân (`corner`) | Cạnh cột lưới (`net`) |
|---|---|---|
| Chỗ đặt | sau góc sân 6 m (0.5×), 7 m (1×), cao 2 m | cạnh cột lưới, cao 3 m nếu dựng được, ít nhất 2 m, trên chân máy hay gậy nối (cột chỉ cao 1.07 m), nhìn về giữa vạch cuối; nên 1× |
| Giao điểm thấy được | gần hết 21 điểm | 8: năm trên vạch cuối, ba trên vạch giao bóng |
| rms của các điểm `near_…` quá mức này thì báo “Chưa đạt”, không chặn | 0.35 m | 0.25 m |

`rms_m` trong file vẫn tính trên mọi điểm. Điểm nửa sân xa không dùng để chặn: ở 0.5× lệch một điểm ảnh ở đó đã hơn nửa mét mà không đổi chỗ đứng của người chơi.

#### Đánh dấu vạch

Màn hình thu nhỏ ảnh trên nền đen và vẽ vạch của **nửa sân người chơi** với bốn chấm kéo được: hai đầu vạch cuối (biên đôi), hai đầu vạch giao bóng (biên đơn), ở mọi chỗ đặt (`CameraPlace.handles`). Bắt đầu từ vạch vẽ sẵn theo chỗ đặt và ống kính; đã có vạch thì từ vạch ấy.

- Chấm ngoài hình thì kéo ra nền đen. Nền luôn chừa 12% bề rộng ảnh quanh ảnh và các chấm; thả tay thì ảnh tự nhỏ lại nếu cần (`PictureBoard`).
- “Thêm nửa sân đối thủ”, không bắt buộc: thêm hai góc xa, đặt sẵn ở chỗ bốn chấm kia chỉ tới; phép đổi là bình phương tối thiểu trên sáu điểm. Máy ở phía trước người chơi thì không có; máy ở hông mà hai góc ấy nằm quá xa ngoài hình cũng không. Không thêm thì chỉ vẽ vạch tới lưới (`CalibrationRecord.fitsFarHalf`): từ bốn chấm lệch 4 / 8 điểm ảnh, góc xa lệch chừng 12–16 / 24–32 điểm ảnh ở mức giữa (mô phỏng), đủ thấy bằng mắt.
- “Dùng vạch này”: thử `snap` (mục Dò vạch sân). Chắc thì hiện vạch đã kéo để người chơi xem, bấm lần nữa là dùng; “Kéo lại” là về vạch của mình, và app không kéo nữa. Không chắc thì dùng ngay vạch người chơi kéo.
- Không hỏi lại điểm nào, không đòi số điểm, không chặn theo sai số: ngón tay lệch vài điểm ảnh là thường, và hình không cần thấy hết sân.
- Khung bị lật hay chéo (có chấm nằm sau camera) thì không đi tiếp được.
- Giới hạn: bốn điểm luôn khớp nhau, nên chấm đặt nhầm vạch (biên đơn thay biên đôi) mà `snap` không chắc thì app không biết. Các vạch bên trong được vẽ theo để mắt thấy.

Hình thiếu từ 10% chỗ hay đánh (x từ −2 tới 4 m, cả bề ngang) thì app nói thiếu góc nào và sửa thế nào: xoay máy, 0.5×, lùi hay nâng máy (`MissingGround`). Chỉ báo, không chặn.

Cái giá của việc không xác nhận thêm điểm, **mô phỏng**: máy cao 2 m, chân người lệch 8 điểm ảnh, sai chỗ đứng (cả hai chiều) giữa / p95, mét. Dòng cuối của mỗi chỗ là cách cũ. `snap` chắc thì sai số kéo tay không còn.

| Chỗ đặt | Bốn chấm, tay lệch 4 điểm ảnh | Bốn chấm, tay lệch 8 | Tám giao điểm, tay lệch 2.5 |
|---|---|---|---|
| Sau góc 6 m, 0.5× | 0.40 / 1.28 | 0.59 / 1.88 | 0.29 / 1.14 |
| Sau góc 6 m, 1× | 0.21 / 0.68 | 0.31 / 0.88 | 0.15 / 0.61 |
| Sau giữa vạch cuối 6 m, 0.5× | 0.33 / 0.93 | 0.48 / 1.30 | 0.21 / 0.79 |
| Bên hông sân, 0.5× | 0.36 / 1.76 | 0.48 / 2.29 | 0.31 / 1.56 |
| Cột lưới, 1× | 0.34 / 1.19 | 0.42 / 1.50 | 0.31 / 1.09 |

Sai chỗ đứng, **mô phỏng**. Nhiễu chân người chỉnh cho khớp số đo thật sau góc sân (giữa 0.15 m, p95 0.40 m), bằng hai cách: 8 điểm ảnh ở mọi khoảng cách, hoặc 2.5% chiều cao người trong hình. Số thật ở lưới chưa đo; nó có thể nằm giữa hai cách. Sai chạm vạch 2–3 điểm ảnh, hình 1920 × 1080. Số mô phỏng chỉ tính chiều dọc sân (độ sâu); số đo thật 0.15 / 0.40 m tính cả hai chiều, nên hai bên không so thẳng với nhau được. “Sai vùng” là phần cú bị xếp sang vùng đứng khác.

| Chỗ đặt | Độ sâu: giữa (m) | Độ sâu: p95 (m) | Sai vùng |
|---|---|---|---|
| Sau góc, 2 m, 1× | 0.11–0.12 | 0.37–0.39 | 12% |
| Sau góc, 2 m, 0.5× | 0.09–0.14 | 0.28–0.48 | 9–15% |
| Cột lưới, 1.07 m, 1× | 0.36–0.65 | 1.1–2.1 | 37–55% |
| Cột lưới, 2 m, 1× | 0.19–0.35 | 0.6–1.1 | 21–37% |
| Cột lưới, 3 m, 1× | 0.13–0.24 | 0.4–0.8 | 14–27% |
| Cột lưới, 2 m, 0.5× | 0.21–0.67 | 0.6–2.2 | 23–56% |

- Sáu điểm so với đủ tám, sai chạm 2 điểm ảnh, cao 2 m, 1×: riêng phần sai do chạm vạch tăng 1.2 lần ở mức giữa, 1.3 lần ở p95; tính cả nhiễu chân thì chỉ 1.00–1.04 lần, bộ sáu điểm xấu nhất 1.04–1.07 lần.
- Ở 0.5× người chơi chỉ cao 8% khung hình (1×: 15%), mà 1× đã thấy đủ tám điểm và chỗ đứng sau vạch, nên ở lưới nên dùng 1×; chọn 0.5× thì app nhắc, không chặn.
- App ước sai số của từng buổi từ `homography`: số mét mà 6 điểm ảnh theo chiều dọc phủ ở giữa vạch cuối. Tới 0.25 m: không nói gì. Tới 0.4 m: báo tới một phần ba số cú có thể sai vùng. Hơn nữa: báo tới một nửa, và đòi nâng máy. Báo ở màn chuẩn bị quay, ở phần đứng đâu thì hỏng và ở độ tin dữ liệu.
- Xếp sai vùng không phụ thuộc cú vào hay hỏng nên làm mờ khác biệt giữa các vùng chứ không tạo ra khác biệt giả. Lời khuyên vì thế vẫn dùng các buổi ấy.
- Máy ở phía trước (`net`), hình không thấy bóng rơi đâu: màn chấm nhắc điều ấy và không tự coi cú không bấm là vào. Trên sân thì bấm Mark khi vừa hỏng.

### Máy bị xê dịch

Máy nghiêng thêm 1° làm chỗ đứng gần máy sai 0.5–0.9 m. App báo khi máy đổi chỗ và để trống chỗ đứng từ lúc ấy, không ghi số sai. **Mọi ngưỡng trong mục này là giả định, chưa đo trên máy thật.** Chỉ app dùng, nên chúng nằm cạnh luật dùng chúng.

| Việc | Cách | Ngưỡng |
|---|---|---|
| Mốc so sánh | ảnh mà vạch đã được đánh dấu trên đó; chưa có vạch thì một ảnh lấy ngay sau Start. Kèm hướng trọng lực lúc ảnh khớp lần gần nhất. Chỉ giữ trong bộ nhớ | |
| Nghi máy động | `CMDeviceMotion`: trung bình 2 giây của trọng lực lệch khỏi mốc, hoặc tốc độ xoay vọt lên. Xoay ngang quanh trục đứng thì trọng lực không đổi, chỉ thấy qua cú vọt | 10 mẫu/giây; 0.3°; 5°/s |
| Khi nào so ảnh | máy đã yên 2 giây sau khi nghi; mỗi 5 phút; lúc Quay tiếp; khi camera mở lại sau lúc ngắt | không lúc nào yên thì sau 30 giây vẫn so |
| Gió làm rung mãi | nghi vì tốc độ xoay mà so thấy đứng yên: lần so sau phải đợi, mỗi lần đợi gấp đôi. Trọng lực lệch thì không phải đợi | 60 giây, tới 5 phút |
| Lúc Stop | so hai hình của chính phim, trước khi tay chạm vào máy | 8 và 4 giây trước cuối phim |
| So ảnh | Vision tìm phép biến đổi 3 × 3 từ ảnh mốc sang ảnh mới (rộng 1920). `d` là trung vị quãng dời của một lưới điểm ở hai phần ba dưới của hình | đứng yên: `d` ≤ 4; đã dời: `d` ≥ 8 điểm ảnh; ở giữa, hay phép biến đổi vô lý: chưa rõ |
| Kết luận | 2 trên 3 lần so cách nhau 2 giây cùng nói một điều. Chưa rõ mà trọng lực lệch nhiều, như khi máy đổ: đã dời. Chưa rõ: mời người chơi nhìn vạch vàng, một lần | 1° |

Tính theo hình học của camera, `d` của 1° là 14 (cúi) tới 19 (xoay ngang) điểm ảnh ở 0.5×, 25 tới 28 ở 1×.

`calibration.json` chỉ được thêm mục, không sửa, không xoá mục cũ. Máy đã dời thì thêm một mục không có vạch: `points: []`, `homography: []`, `rms_m: 0`, `unknown: "moved"`/`"reopened"`, và

- `valid_from`: từ lúc này không tin vạch cũ nữa. Là lúc máy bắt đầu động; chỉ thấy qua lần so định kỳ thì là lúc của lần so tốt cuối cùng.
- `settled_t`: từ lúc này máy đứng yên ở chỗ mới. Với `reopened` thì bằng `valid_from`.

Người chơi đánh dấu lại lúc đang quay mà hình ấy không khớp mốc cũ: thêm một mục `unknown: "moved"` từ lúc bắt đầu nghi (không nghi thì từ lần so tốt cuối cùng) tới hình ấy, rồi mới thêm vạch mới.

iPhone báo một lần, một tiếng nhẹ, không ngừng quay. Nút “Đánh dấu lại” và “Vạch vẫn khớp”; để sau thì trang của buổi mời làm trên video, từ `settled_t` + 1 giây. Bấm nút làm máy rung, nên app đợi 0.7 giây rồi mới chụp hình để đánh dấu.

Vạch nào dùng cho giờ `t` (`CalibrationSpans`):

- Lấy mục có `valid_from` lớn nhất không quá `t`; bằng nhau thì mục thêm sau. Mục ấy có `unknown`: không biết chỗ đứng.
- Trước mọi mục: dùng mục sớm nhất nếu nó có vạch; nó là `unknown` thì không biết.
- Đánh dấu trên hình nằm trong đoạn `unknown`: mục mới có `valid_from` bằng `settled_t` của đoạn ấy; hình trước `settled_t` thì không cho đánh dấu. Trong đoạn đã có vạch: `valid_from` là lúc của hình ấy.
- Người chơi xem và thấy vạch cũ vẫn khớp: chép lại mục có vạch gần nhất trước đó cho mọi mục `unknown` từ mục ấy tới hình đang xem, `valid_from` bằng của từng mục `unknown`. Máy đã dời thật thì không về lại đúng chỗ cũ, nên các lần báo ấy đều nhầm. Chỗ đứng khi ấy giống hệt như chưa từng báo.
- Chỉ đánh dấu ở đoạn sau, còn đoạn trước lần dời đầu tiên chưa có vạch: app hỏi cả đoạn ấy.

Khung hình trong đoạn không biết thì bỏ qua: không có dòng nào trong `positions.json`. Phân tích chỉ dừng để hỏi vạch khi cả buổi không có mục nào có vạch.

### Dùng lại vạch sân

- iPhone nhớ một lần đánh dấu gần nhất, ngoài thư mục phiên, không theo bản sao lưu: mục `calibration.json`, ống kính, độ xoay hình, vị trí nét, đời máy, lúc đánh dấu và một ảnh. Lần đánh dấu trên video ở nhà không được nhớ, vì không biết ống kính và nét. Xoá một buổi hay video của nó thì ảnh ấy cũng bị xoá; khi ấy chỉ còn mắt người chơi so.
- Chỉ mời dùng lại khi cùng máy, cùng `place`, ống kính, cỡ hình và độ xoay.
- Vạch cũ vẽ lên hình đang thấy, kèm nó cũ bao lâu. Người chơi chọn “Vẫn khớp” hoặc “Chỉnh lại” (kéo tiếp từ vạch cũ). Không bao giờ tự dùng. “Chỉnh lại” mà chưa kéo góc nào thì chưa đi tiếp được.
- Ở 1× app còn xét vạch cũ với vạch sơn trong hình mới (`check`, mục Dò vạch sân). `moved` thì “Chỉnh lại” là nút chính, “Vẫn khớp” lùi xuống sau. `fits`, `unsure` thì “Vẫn khớp” là nút chính.
- So ảnh cho thấy đã dời thì không có “Vẫn khớp”, dù `check` nói gì. So ảnh chưa rõ thì vẫn có, vì nắng và bóng đổ khác nhau giữa hai ngày.
- “Vẫn khớp” ghi `calibration.json` của buổi mới bằng một mục có `valid_from` của buổi ấy.
- Máy nhấc đi rồi đặt lại gần như không bao giờ khớp; “Chỉnh lại” là đường thường gặp.
- Tạm dừng rồi quay tiếp mà không ai chạm máy: vạch được giữ, không hỏi.

### Dò vạch sân

Kéo các vạch vẽ còn lệch về đúng vạch sơn trong một ảnh xám, hoặc xét vạch cũ còn khớp ảnh mới không. Chỉ app dùng. Code: `TennisCore/Analysis/CourtLines/`, gọi qua `CourtLineFinder`; hằng số nằm cạnh luật dùng chúng.

| Bước | Cách |
|---|---|
| Đọc ảnh (`PaintedLines`, `StripeTable`) | rải điểm cách nhau 14 điểm ảnh trên từng vạch thấy được; ở mỗi điểm, dọc theo pháp tuyến, dải rộng bằng vạch sơn phải sáng hơn **cả hai** bên |
| Tìm chỗ bắt đầu (`CameraFit`, `CourtSearch`) | máy thật gần bản vẽ nhất; 4,800 máy quanh đó, và bản vẽ trượt, xoay, phóng; giữ ba cách tốt nhất mỗi loại. Danh sách thử cố định, không ngẫu nhiên |
| Kéo vào vạch (`LineLock`) | mỗi vạch nhận dải sáng gần nó, giải 8 số bằng bình phương tối thiểu bớt tin điểm lạc; lặp lại, cửa sổ hẹp dần từ 24 xuống 3 điểm ảnh |
| Chấm (`LineJudgement`) | “chắc” khi: khớp ≥ 80% vạch thấy được, ≥ 50% vạch cuối của người chơi, bản vẽ lệch khỏi máy thật ≤ 6%, máy cao 0.8–3.5 m |

- `snap`: trả vạch đã kéo khi chắc, `nil` khi không.
- `check`: kéo vạch cũ rồi so hai bản vẽ ở vùng từ 2 m sau tới 4 m trong vạch cuối, phần thấy được. Lệch nhiều nhất ≤ 0.3 m là `fits`, hơn là `moved`; không chắc là `unsure`. Đây là gợi ý, người chơi quyết.
- Gọi lúc người chơi bấm “Dùng vạch này”, xem “Đánh dấu vạch”.
- Lúc camera mở: tiêu cự lấy từ góc nhìn camera báo, sau khi camera đã nắn thẳng hình. Đánh dấu trên video thì không biết ống kính: thử tiêu cự của cả 0.5× lẫn 1×, lấy bản chắc và khớp hơn. Chỉ 1× đã đo trên ảnh thật; 0.5× mới thử trên ảnh vẽ, nên người chơi luôn xem lại vạch đã kéo.
- Chỉ kéo từ: góc lệch tới chừng 20 điểm ảnh, máy bị xoay tới chừng 80 điểm ảnh, máy đặt lại trong khoảng 0.3 m. Đã sang chỗ khác thì không kéo từ vạch cũ.
- Cần tiêu cự của ống kính, tính bằng điểm ảnh của ảnh ấy, sai không quá khoảng 10%.
- Không tìm vạch từ ảnh trống: ở cột lưới cách ấy sai mà vẫn chắc 2.9%, quá mức 2% đã chọn.
- Chậm: chạy một lần cho một lần bấm, không chạy liên tục.
- Đúng tới đâu: `REPORT.md`, mục Dò vạch sân.

### Quay tiết kiệm

Cách quay nằm ở `CaptureOptions` (TennisCore), lưu trong app và chép vào `options` của `film.json` lúc bấm Start. Quay tiếp, ghi tiếp dùng lại đúng bản đã chép: các phần của một buổi được ghép nên phải cùng số hình mỗi giây. Buổi quay bằng bản app cũ, không có `options`, thì ghi tiếp với đủ 60 hình.

| Khoá | Giá trị | Mặc định |
|---|---|---|
| `fps` | 30, 60; 60 hình là 12 Mbit/giây, 30 hình là 8 | 60 |
| `shutter` | 100, 240, 500: mỗi hình lấy sáng lâu nhất 1/100, 1/240, 1/500 giây | 100 |
| `dark_after_s` | 0 (không tự tắt màn hình), 5, 10, 30 | 5 |
| `saves` | công tắc chính; tắt thì không nhận diện gì, giữ đủ hình | tắt |
| `shows_senses` | hiện bảng nhận diện | bật |
| `slows_empty_court`, `look_every_s`, `empty_looks`, `empty_fps` | giảm hình khi sân trống; 1, 5; 1–3; 2, 5 (cài đặt cũ có 1 thì đọc thành 2) | bật, 5, 2, 2 |
| `min_loudness_db`, `background_ratio` | dB dưới mức tối đa, của 5 ms to nhất; 3, 5, 8, 12 lần năng lượng nền | −60, 5 |
| `only_tennis_sounds`, `min_tennis_confidence`, `keeps_unsure_sounds` | bật, tắt; 0–1; bật, tắt | bật, 0.5, bật |
| `finds_plays`, `uses_sound`, `uses_picture`, `uses_watch` | bật, tắt | bật |
| `play_end_s`, `min_signs`, `margin_s`, `watch_wait_s` | 3, 5, 8; 1, 2; 3, 5, 8, 10; 15, 30, 60 | 5, 1, 5, 60 |
| `thins_rests`, `rest_fps` | bật, tắt; 2, 5 (bản app cũ có 1: cài đặt cũ đọc thành 2, `film.json` cũ giữ nguyên) | bật, 2 |

Phơi sáng tự động, mỗi hình lấy sáng lâu nhất 1/`shutter` giây ở mọi FPS. 1/100 là đúng một nhịp sáng tối của đèn điện 50 Hz nên hình không nháy. Ngắn hơn thì tay vợt đỡ nhoè, nhưng dưới đèn hình tối và có thể nháy. Trời nắng thì máy tự chụp ngắn hơn cả ba mức.

Tự tắt màn hình (`ScreenRest`): đủ số giây không ai chạm, đếm từ lúc bắt đầu quay hoặc lần chạm cuối, thì tắt hình xem trước và để màn đen. Cảnh báo không giữ màn sáng và không làm màn sáng lại, vì lúc quay không ai canh máy: mất liên lạc với Watch, Watch đã ngừng ghi, pin yếu, máy xê dịch chỉ còn một dòng chữ mờ trên nền đen; tiếng, rung và báo trên Watch vẫn như cũ. Không tắt khi đang hỏi “Dừng quay?”, có lượt thử, camera đang ngừng, đang chờ Watch lúc đầu hay đang nhắc vỗ tay, và khi máy bật VoiceOver. App không ở trước mặt thì không đếm; trở lại thì đếm từ đầu.

**Nhận diện** (`CourtSenses`, nơi duy nhất nhìn và nghe trong lúc camera mở, cả trước Start). Chỉ chạy phần đang bật; rời màn camera thì dừng.

| Dấu | Cách tìm | Dùng cho |
|---|---|---|
| Người | `VNDetectHumanRectanglesRequest`, mỗi `look_every_s` một lần: cả hình, rồi quanh chỗ thấy lần trước, rồi từng phần phóng to; thấy ai là dừng, nên số người có thể thiếu | sân trống |
| Tiếng | hai bước: `HitListener` tìm tiếng gắt đủ to (`min_loudness_db`, `background_ratio`), rồi bộ phân loại có sẵn của Apple (`SNClassifySoundRequest`, nhãn `playing_tennis`) nghe 1 giây quanh nó. Bộ phân loại lỗi hay quá 3 giây chưa trả lời thì tính là bóng | pha bóng |
| Hình | `VNDetectTrajectoriesRequest`, tối đa 30 khung mỗi giây, bận thì bỏ khung; dừng khi máy nóng hay khi camera đang ở FPS sân trống. Chỉ tìm khi đã đánh dấu vạch sân và máy đứng yên; xem “Đường bóng” dưới đây. Một đường bay là một dấu, giờ là lúc nó bắt đầu | pha bóng |
| Watch | cú vung trong `status`; chỉ giúp thêm cho tiếng và hình | pha bóng |

**Đường bóng** (`BallPath`). Mọi ngưỡng là số đoán, chưa đo trên sân. Độ dài tính theo bề ngang hình.

- Chưa có vạch sân, hay máy vừa bị xê dịch: không tìm, tới khi có vạch mới hay người chơi xác nhận máy vẫn đứng chỗ cũ.
- Máy đang động (`CameraStillness`: xoay từ 5°/giây, hay trọng lực lệch từ 0.3°, trong 2 giây qua): không tìm. Dùng cảm biến chuyển động 10 lần mỗi giây, vốn đã chạy lúc quay; trước Start chỉ bật khi đã đánh dấu vạch.
- Một đường là bóng khi đủ: độ chắc từ 0.6; dài từ 0.04; nhanh từ 0.15 mỗi giây; không quay ngược chiều ngang; không gấp khúc (điểm giữa lệch khỏi hai điểm bên cạnh quá 20% quãng giữa chúng); vồng lên chứ không võng xuống, vì trọng lực kéo bóng xuống; quá nửa số điểm ở trong vùng sân hay phía trên nó.
- Từ 3 đường như thế cùng lúc là hình bị rung: bỏ hết, tìm lại từ đầu.
- Lúc không tìm thì đoạn ấy là “không biết”: tắt tiếng mà chỉ dùng hình thì app giữ đủ hình.
- `log.txt` có một dòng `flights:` mỗi 30 giây: số đường là bóng (`ball`) và số bị bỏ theo lý do (`unsure`, `short`, `slow`, `jerky`, `lifted`, `outside`, `shake`).

**Pha bóng** (`RallyState`): dấu cách dấu trước không quá `play_end_s` thì cùng pha; pha cần đủ `min_signs` cú khác nhau. Cùng một nguồn cách nhau dưới 0.4 giây, hai nguồn khác nhau cách nhau dưới 1 giây (hai đồng hồ lệch nhau) thì là một cú. Tiếng không phải bóng không bao giờ thành pha. Dấu của cách nhận đã tắt (`uses_*`) thì bỏ qua, ở cả bảng nhận diện lẫn lúc giữ hình.

Bảng nhận diện là đoán của lúc ấy; cách giữ hình thì quyết định sau. Mỗi dấu được dùng, mỗi tiếng bị loại, mỗi lần vào và ra pha lúc đang quay được ghi vào `log.txt`.

**Số hình đang lưu** (`FilmRate`, hiện trên màn quay khi màn còn sáng và không có báo động, cả khi tắt tiết kiệm), xét theo thứ tự:

| Khi | Hiện |
|---|---|
| camera đang ở `empty_fps` | `empty_fps`, hoặc `rest_fps` nếu nhỏ hơn và phim cũng đang bỏ bớt lúc nghỉ; “đang giảm vì sân trống” |
| phim đang bỏ bớt lúc nghỉ, phần phim này đã quá 60 giây, không trong lượt thử, lúc này không có pha bóng nào, và cách nhận chính (tiếng, hay hình khi tắt tiếng) còn báo trong 10 giây qua | `rest_fps`, “đang giảm vì nghỉ”. Là đoán của lúc ấy: Watch báo muộn một cú thì đoạn đó vẫn giữ đủ hình |
| 3 giây liền phim nhận dưới 80% `fps` | số đo được, “máy không kịp” |
| còn lại | `fps` |

**Sân trống** (`CameraPace`, chỉ khi đang quay). Camera xuống `empty_fps` khi có đủ mọi điều sau; thiếu một điều thì quay đủ hình:

- `empty_looks` lần nhìn liền nhau không thấy ai, lần cuối cách không quá `look_every_s` + 3 giây. Lần nhìn bị lỗi, hay máy nóng nên thôi nhìn, thì không tính là trống.
- Từ lúc camera mở lần này đã thấy người ít nhất một lần. Góc đặt máy xấu thì không bao giờ thấy ai.
- Đã quay đủ 60 giây (`play_keep_first`), và không trong lượt thử.
- `play_end_s` giây qua không thấy đường bóng nào.

Lúc sân trống nhìn mỗi giây một lần, kể cả khi máy nóng. Thấy người thì lên lại ngay. Không dùng tiếng: sân lúc nào cũng có tiếng nói chuyện và bóng sân bên. Không dùng Watch, vì tin của nó tới muộn. Tạm dừng, camera bị ngắt, Stop: trả camera về đủ hình trước.

Nếu cú đầu tiên tới lúc máy đang ở FPS thấp mà chưa thấy người, cú ấy chỉ có vài khung. Thường thì người vào sân đã bị nhìn thấy trước đó vài giây.

**Lúc nghỉ** (`PlayFilter`, `WaitingFilm`; chỉ khi `finds_plays`, `thins_rests` cùng bật và còn bật tiếng hoặc hình; Watch hay mất sóng khi người chơi chạy xa nên một mình nó không tính). Hình đã nén và tiếng chờ trong bộ nhớ theo block 60 giây, tính từ khung đầu của file. Các trường hợp khác ghi thẳng.

- Block được xử lý khi đã qua `max(watch_wait_s, margin_s + play_end_s + 3)` giây từ lúc nó hết; `uses_watch` tắt thì bỏ số đầu. Mặc định: block 9:00 xử lý lúc 10:59.
- Xử lý theo nhóm từ khung khoá này tới khung khoá kế, 0.5 giây một nhóm (0.2 giây khi `rest_fps` là 5). Nhóm nằm trong pha, cộng `margin_s` hai đầu, thì giữ đủ hình. Tiếng to mà không phải bóng cũng vậy khi `keeps_unsure_sounds` bật.
- Còn lại chỉ giữ khung khoá, tối đa `rest_fps` khung mỗi giây, giữ nguyên giờ của từng khung. Tiếng luôn ghi đủ.
- Luôn giữ đủ hình: 60 giây đầu của mỗi file; lượt thử cộng `margin_s`; lúc không ai canh, tức cách nhận chắc nhất đang bật (tiếng, rồi hình) không có dữ liệu, dù Watch vẫn có tin.
- Quá lâu (thời gian chờ + 5 giây) hay quá 260 MB thì nhóm cũ nhất được ghi đủ hình.
- Stop, tạm dừng, rời app, có cuộc gọi, máy báo thiếu bộ nhớ: ghi ngay mọi thứ đang chờ, đủ hình.
- App bị tắt đột ngột, hay bộ ghi file hỏng, thì mất phần đang chờ: tới khoảng 2 phút cuối. Ghi thẳng chỉ mất vài giây.

Phim `thinned`: hai khung cách nhau tới 1.6 giây vẫn là phim liền (`FilmSpans`); phim khác thì 0.5 giây.

Mặc định của `min_loudness_db`, `min_tennis_confidence`, và các ngưỡng của đường bay (`BallPath`) là số đoán, **chưa thử trên sân**. `playing_tennis` là nhãn cho tiếng một trận tennis; nó tách một cú đánh khỏi tiếng gắt khác tốt tới đâu thì chưa đo.

### Đoạn có bóng

| Việc | Cách | Hằng số |
|---|---|---|
| Dấu | tiếng bóng (`ClapFinder.onsets`, bỏ dấu cách dấu trước dưới 0.2 s) và cú của Watch khi đã khớp giờ | `play_min_gap` 0.2 |
| Không có ai | có nhìn hình trong ±3 s quanh một tiếng mà lần nào cũng không thấy người: bỏ tiếng ấy. Chưa nhìn thì giữ. Cú của Watch không bao giờ bị bỏ. Hiện không chỗ nào trong app dùng luật này | `play_people_reach` 3 |
| Đoạn | hợp của `[dấu − 3 s, dấu + 3 s]`, cắt theo đầu và cuối phim | `play_before` 3, `play_after` 3 |
| Chắc chắn | `sure`: đoạn có cú của Watch, hoặc từ hai dấu trở lên. Đoạn không chắc vẫn giữ | |

Phim `keeps: "plays"` (đã bỏ hẳn lúc nghỉ, sau buổi hay bằng bản app cũ): chỗ bỏ là khoảng trống trong giờ khung hình, như khi có cuộc gọi.

Chỗ phim bị ngắt, vì bỏ lúc nghỉ hay vì cuộc gọi, tiếng trong file là khoảng lặng dài đúng bằng ấy: bộ ghi của Apple xếp tiếng nối liền nhau, không chèn thì tiếng sau đó lệch khỏi hình.

`hits` giữ mọi tiếng nghe được. Đổi hằng số, cú hay giờ của Watch thì tính lại `plays` từ `hits`, không nghe lại video.

Tìm đoạn sau buổi, ở iPhone và Python, không dùng luật Không có ai: `positions.json` chỉ ghi người đeo Watch, nên không bỏ tiếng nào.

### Nhịp tim

Nhịp tim lúc đánh: số đo gần cú nhất, cách không quá 15 giây (`heart_reach_s`); xa hơn thì trống.

### Thể lực

Của một buổi, 7 ngày và 30 ngày, đếm lùi từ bây giờ. iPhone và trang web cho cùng con số khi có cùng dữ liệu. Code: `SessionHealth.swift`, `health.py`, `pages/js/tennis-dashboard-health.js`; đáp án chung `fixtures/health.json`.

| Số | Cách tính cho một buổi | Nhiều buổi |
|---|---|---|
| Thời gian chơi | `duration_s − gap_s`; không có Watch thì `film_s − film_paused_s` | cộng |
| Năng lượng | `energy_kcal`, luôn ghi “ước tính” | cộng |
| Nhịp tim trung bình | trung bình các số đo | trung bình mọi số đo của các buổi |
| Nhịp tim cao nhất | số đo lớn nhất | lớn nhất |
| Thời gian ở từng vùng | mỗi số đo tính tới số kế tiếp, tối đa 15 giây (`heart_reach_s`); số cuối tính 0 | cộng |
| Quãng đường theo Watch | `distance_watch_m` | cộng |
| Quãng đường theo video | tổng quãng giữa hai điểm liền nhau đều thấy của `track` (mục 7, đã làm tròn). Kèm số giây đã cộng: chỉ là lúc thấy người trong hình | cộng cả hai |

- Vùng của một số đo: `z = ⌊10 · bpm / hr_max⌋ − 4`, kẹp trong 0…5, chia số nguyên. Vùng 1 từ 50%, 2 từ 60%, 3 từ 70%, 4 từ 80%, 5 từ 90%; 0 là dưới vùng 1.
- `hr_max`: số người chơi tự gõ (120–230), không có thì 220 − (năm nay − năm sinh). Không có cả hai thì không có vùng, các số khác vẫn có. Mọi buổi dùng số hiện tại.
- Năm sinh, giới tính, chiều cao (cm), cân nặng (kg) là số nguyên, chỉ nằm trên iPhone. Phép tính chỉ dùng năm sinh.
- Mục người chơi chưa gõ thì lấy theo app Sức khoẻ mỗi lần mở app. Mục đã gõ thì giữ; Sức khoẻ ghi khác thì Cài đặt có nút đồng bộ, hỏi lại kèm từng chỗ khác. Đồng bộ xong hay xoá trống thì mục ấy lại theo Sức khoẻ.
- Sức khoẻ không cho biết người chơi từ chối hay chưa điền: cả hai là không có số.
- Hai quãng đường không bao giờ cộng, trung bình hay thay cho nhau.
- Buổi không có một số thì không góp vào tổng của số ấy, và trang ghi bao nhiêu buổi có số. Không buổi nào có thì trống, không phải 0.
- Không khuyên về sức khoẻ, không nói số nào là tốt hay xấu.

### Đường cổ tay

Mỗi cú có một đường: cổ tay đi qua đâu, từ 0.6 s trước tới 0.4 s sau **lúc giật**, tính bằng mét. Người đứng yên hay chạy đều thì cảm biến không phân biệt được, nên đường là so với chính người ấy đang chuyển động đều. Không biết lưới ở đâu, vợt đi đâu, khuỷu gập bao nhiêu.

Điều kiện: như điều kiện để gọi tên cú (`rotation`, `acceleration`, `gravity`, trục `core_motion`), và Watch ở tay cầm vợt. Dưới đây `f = −(gravity + acc)` là lực riêng, đơn vị g.

| Việc | Cách | Hằng số |
|---|---|---|
| Lúc giật | trong `[cú − 0.25, cú + 0.15]`, cỡ giật của mẫu i là `‖f_i − (f_{i−1} + f_{i+1})/2‖`; khoảng trống > 0.05 s thì là 0. Lớn nhất dưới 2 g: **không thấy giật**. Lúc giật là mẫu đầu tiên có cỡ giật ≥ nửa cỡ lớn nhất, không sớm hơn mẫu lớn nhất quá 0.045 s (vợt còn rung sau khi chạm, và rung có thể mạnh hơn) | `snap_before_s`, `snap_after_s`, `snap_min_g`, `snap_onset`, `snap_onset_s` |
| Gốc `c` | lúc giật; không thấy giật thì là đỉnh xoay của cú | |
| Mẫu cần có | từ mẫu cuối cùng không muộn hơn `c − 1 s` tới mẫu đầu tiên không sớm hơn `c + 1 s`; thiếu, hoặc có khoảng trống > 0.05 s: không có đường | `wrist_window_s` 1.0 |
| Xoay | mẫu đầu là hướng gốc; `R_k = R_{k−1} · exp((ω_{k−1} + ω_k)/2 · Δt)`, `exp` là phép xoay theo vectơ (Rodrigues). Không dùng `quat` | |
| Phương thẳng đứng | `g` là trung bình của `R_k f_k` trên các mẫu ấy; độ dài dưới 0.5 g thì không có đường; `u = g/‖g‖` | `wrist_min_up_g` 0.5 |
| Vị trí | gia tốc `R_k f_k − g`, cộng dồn hình thang thành vận tốc (9.80665 m/s² mỗi g); trừ vận tốc trung bình của cả cửa sổ (tích phân của nó chia bề dài); cộng dồn lần nữa thành vị trí. Nội suy tuyến tính ở 51 điểm, trừ vị trí ở `c` | `web_wrist_from_s` −0.6, `web_wrist_to_s` 0.4, `web_wrist_step_s` 0.02 |
| Trục | `y` là hướng cổ tay đi trong 0.06 s cuối trước `c`, bỏ phần thẳng đứng; đi ngang dưới 0.05 m thì không có đường. `z = u`, `x = y × z` (bên phải) | `wrist_aim_s` 0.06, `wrist_min_aim_m` 0.05 |
| Gia tốc của điểm | số lớn hơn của: nội suy tuyến tính `‖R_k f_k − g‖`, và mẫu lớn nhất cách điểm không quá 0.012 s | `web_wrist_reach_s` 0.012 |
| Đóng gói | mỗi điểm bốn byte: ba byte có dấu là bước từ điểm trước (hiệu của hai vị trí đã làm tròn về 0.004 m; điểm đầu là 0; kẹp ±127), một byte không dấu là gia tốc (0.2 g, kẹp 255). Làm tròn nửa thì ra xa 0; base64 | `web_wrist_unit_m`, `web_wrist_unit_g` |
| Bàn tay ở phía nào | trung bình `f` theo x trên cả phiên: âm là x chỉ về bàn tay (`side` = 1), dương là về khuỷu (−1); dưới 0.2 g là 0 | `wrist_min_hang_g` 0.2 |
| Tư thế tay | ở `c − 0.015 s`, nội suy tuyến tính `h = side · R x` (chuẩn hoá) và `b = R z`. Độ cao: `asin(h·u)`, dương là bàn tay cao hơn khuỷu. Độ xoay: `atan2(b·(h × u), b·u − (b·h)(h·u))`, người thuận trái thì đổi dấu: dương là ngửa tay hơn. Không thấy giật, `side` = 0: trống | `wrist_hold_s` 0.015 |
| Hướng đồng hồ | cũng ở `c − 0.015 s`: `face = R z`, `top = R y` (chuẩn hoá), viết theo ba trục trên. Cạnh có núm xoay là `top × face`, tức trục x. Không cần biết bàn tay ở phía nào; không lật gương cho người thuận trái. Không thấy giật: trống | `wrist_hold_s` 0.015 |
| Tốc độ xoay lúc vào bóng | tính từ `curve` và `snap_s`, không ghi trong file: trung bình `curve` nội suy tại `snap_s − 0.02·j`, j = 1…4. Giao bóng, đập: số lớn nhất với j = 1…10. Vô lê, không thấy giật, có điểm trống: không có | `turn_in_points` 4, `turn_in_serve_points` 10 |

Giới hạn, đo trên 21 buổi đánh thật của Silent Impact (10 người, 2,257 cú, cảm biến Xsens hạ xuống 100 Hz, **chưa phải Apple Watch**):

- 98–99% số cú có cú giật. Trong 0.3 s trước đó, chỉ 2–3% số cú thuận, trái có mức giật ấy, nhưng giao bóng thì 27%: giao hụt bóng không nhận ra được. Khung vợt hay chân giậm cũng giật như bóng, nên gọi là “lúc giật”, thường là lúc bóng chạm vợt.
- Lúc giật đọc từ 120 Hz và 100 Hz cách nhau không quá 11 ms ở 91% cú thuận, 86% cú trái, 73% giao bóng. Lệch 10 ms là hướng tay lệch 9–10°: không kết luận gì từ một cú lệch ít hơn thế.
- Nếu Watch làm mượt gia tốc thì cỡ giật giảm còn khoảng một phần ba. Ngưỡng 2 g phải xem lại trên Watch thật trước tiên.
- Cỡ giật không so được giữa hai cú: nó tuỳ bóng chạm giữa hai mẫu ở đâu, và 17% số cú có một trục chạm trần 16 g quanh lúc ấy (giao bóng 61%). Màu của đường chỉ nói giật **ở đâu**. Trang Swing có ghi gia tốc lớn nhất trong ±0.04 s quanh lúc giật (cú không thấy giật: của cả đường) để tham khảo, kèm lời dặn ấy.
- Sai số của vị trí: cảm biến 1–5 cm quanh lúc giật; người chơi đang tăng tốc 2 m/s trong cửa sổ thì 5–12 cm. Tin được trong khoảng −0.4 tới +0.2 s; ở hai đầu có thể lệch 17–34 cm.
- Hướng cẳng tay một mình chỉ giải thích 68, 52, 30% đường đi ấy (thuận, trái, giao bóng); vì vậy đường không vẽ từ khuỷu.
- Độ duỗi khuỷu không đo được: bán kính tính từ gia tốc và tốc độ xoay của hai đoạn 0.04 s liền nhau chỉ khớp 0.4–0.7. Tay duỗi hơn chỉ thấy qua đường dài và rộng hơn.
- Tư thế tay: hai nửa mẫu xen kẽ của cùng một cú khớp nhau 0.78–0.93 ở cú thuận, cú trái; gần 0 ở giao bóng, nên trang không hiện cho giao bóng, đập, vô lê. Độ xoay chỉ dùng khi đã trừ mức giữa của chính buổi ấy, vì đồng hồ mỗi buổi đeo lệch một chút. Nó là độ xoay của cổ tay đeo đồng hồ, không phải góc mặt vợt.
- Hướng đồng hồ gần như một hướng cho cả loại cú: một người, 8 buổi, nửa số cú lệch trung bình dưới 20° (289 cú thuận), 20° (46 cú trái), 18° (226 giao bóng, đập); vô lê 35–43° (44 cú). Vì vậy trang web vẽ một chiếc cho mỗi nhóm, và không vẽ khi con số ấy trên 45°, một phần năm số cú lệch trên 90°, hay dưới 8 cú (`W.watch`, `pages/js/tennis-dashboard-watch.js`).
- Chưa kiểm trên Watch thật: trục x chỉ về phía núm xoay khi Watch cài “Digital Crown bên phải”. Tài liệu của Apple không nói trục có đổi theo cài đặt “bên trái” hay không.

### Lời khuyên

Mất nhiều bóng nhất ở đâu, buổi tới thử gì, ba cú nên xem lại, tỉ lệ vào sân của một buổi. App iPhone và trang web nói cùng một điều khi có cùng dữ liệu. Code: `losses.py`, `pages/js/tennis-dashboard-advice.js`; đáp án chung `fixtures/advice.json`.

Đầu vào: mọi buổi có cú, theo `started_at` rồi `session_id`; mỗi buổi có `racket_hand`, mỗi cú có `t`, `kind` (nhãn của người thắng), `outcome`, `depth_m`, `run_mps` (làm tròn như file xuất), được đánh dấu không, xem lại được không, và `way`. `way` là `id` của nhóm cú (mục 7, Nhóm cú, gom trên chính các buổi ấy) khi loại cú ấy ở trạng thái `split`; là `odd` khi cú không giống nhóm nào; còn lại trống. Buổi trên 1500 cú (`web_wrist_max_strokes`) không góp vào nhóm nào, vì file xuất bỏ đường cổ tay của nó.

Ba định nghĩa dùng chung, mọi màn hình theo:

- **Vùng đứng**: khoảng cách sau vạch cuối, làm tròn về 0.01 m trước: `inside` dưới 0, `near` dưới 1 m, `mid` dưới 2 m, `far` từ 2 m. Không thêm, không gộp vùng.
- **Cú phải chấm**: cú đã có kết quả, hoặc cú có trong phim (`filmed`), kể cả khi video đã bị người chơi xoá: nếu không, xoá video là buổi chấm dở thành buổi chấm đủ. Cú không có hình mà chưa có kết quả thì không ai chấm được nên không tính. Không biết `filmed` thì tính như có hình. Mọi mức 80% dưới đây là phần đã chấm của các cú phải chấm.
- **Tỉ lệ vào sân**: luôn của **một** loại cú, có tên loại cú đi kèm; không bao giờ gộp mọi loại. `in / (in + net + out)`, hiện khi có ≥ 30 cú rõ kết quả và loại ấy đã chấm ≥ 80% số cú phải chấm của buổi (`unsure` cũng là đã chấm); chưa đủ thì chỉ nói số cú. Con số của buổi là loại có nhiều cú rõ kết quả nhất.
- **Tuần**: 7 ngày đếm lùi, không phải tuần theo lịch: nửa tuần theo lịch trông như nghỉ.

| Việc | Cách | Hằng số |
|---|---|---|
| Cú dùng được | rõ kết quả, thuộc loại cú đã chấm ≥ 80% số cú phải chấm trong buổi ấy: người chỉ chấm vài cú thường chọn cú hỏng. Chỉ thuận, trái, hai loại vô lê; không tính giao bóng, đập bóng, vì hỏng quả giao một chưa mất điểm mà máy chưa biết quả nào là quả một. 40 buổi gần nhất còn cú như vậy. Từ một nửa số cú có vị trí thì chỉ giữ cú có vị trí; ít hơn thì bỏ vị trí, không chia vùng | `advice_scored` 0.8, `advice_sessions` 40 |
| Mốc | đếm cú dùng được (có vị trí hay không) của mọi buổi theo thứ tự. Tính lại ở buổi đầu tiên mà tổng đạt 240, 480, 960, rồi cứ thêm 960; mỗi mốc phải có ≥ 3 buổi. Giữa hai mốc: dùng nguyên các buổi tới mốc vừa qua. Trước mốc đầu: tính trên mọi buổi để biết thiếu gì, không nêu kết luận | `advice_look` 240, `advice_enough` 960 |
| Ô | của từng tay cầm vợt, tay phải trước: cả một loại cú; loại × vùng đứng; loại × kiểu. Mỗi ô ≥ 30 cú, cả một loại không quá 80% số cú của tay ấy, và ô hẹp không quá 80% số cú của loại ấy. Thiếu: dưới 60 cú hay không cú nào hỏng là `results`; dưới hai ô là `cells` | `advice_min_strokes` 30, `advice_part` 0.8 |
| Mỗi ô | trong từng buổi: độ dốc của hỏng (0/1) theo “ở ô này” (0/1) sau khi trừ trung bình buổi và phần đi theo `t`; gộp các buổi như “Cách chung” ở mục 7. p nhân với số ô của cả hai tay, và bằng 1 khi ô không hỏng nhiều hơn; khoảng ở mức `0.05 / số ô` | |
| Kéo về 0 | `T` = trung bình của `d² − se²` trên các ô (ô chỉ có một buổi góp 0), không dưới 1e-6; `d' = d · T/(T + se²)`; bóng mất thêm = `số cú · d'` | |
| Chọn ô | trong các ô có p < 0.05 (không có thì mọi ô), ô mất thêm nhiều bóng nhất. Cả một loại cú chỉ được chọn khi mất hơn 1.25 lần mỗi ô hẹp của chính nó, cùng tay. `d` nói ra là `d'`, không dưới đầu dưới của khoảng | `advice_whole` 1.25 |
| Mức | `few` dưới 3 buổi (`sessions`), chưa tới mốc đầu, hay không thấy gì mà mới có dưới 960 cú (`strokes`: chưa đủ cú để biết, khác với đã đủ mà không thấy); `clear` p < 0.001 và ≥ 6 buổi; `hint` p < 0.05; `none` | `ask_clear`, `ask_hint`, `ask_clear_sessions`, `ask_hint_sessions` |
| Buổi tới | `clear`, `hint`: `cell`, kèm một điều để thử: vùng `mid`, `far` → `closer` (đứng lên gần vạch hơn nửa mét); `near` → `back` (lùi thêm nửa mét); `inside` → `early` (đến sớm, bước nhỏ); một kiểu → `other_way` (dùng kiểu kia); cả loại cú → `margin` (đánh cao qua lưới hơn). Mọi `few`: `record`, chấm tiếp, kèm `need` = 960 trừ số cú đã có, không dưới 0. `none`: `keep`, giữ bài đang tập | |
| Xem lại | mỗi lý do góp một cú theo thứ tự, hết lượt chưa đủ 3 thì quay lại từ đầu: `marked` (cú đánh dấu, cú hỏng trước), `lost` (hỏng ở đúng ô vừa nêu, khi mức là `clear`, `hint`), `pair` (cú vào ở cùng ô, gần giờ nhất với cú `lost` vừa nêu, trùng thì cú trước; chỉ một lần: hai cú cạnh nhau mới thấy khác ở đâu), `odd` (thuận, trái hỏng, không giống kiểu nào; buổi chưa chấm cú nào thì không cần hỏng), `running` (hỏng khi chạy ≥ 2 m/s, tốc độ làm tròn về 0.01 trước khi so vì file xuất ghi hai số lẻ; nhanh nhất trước), `miss` (cú hỏng bất kỳ, chỉ khi lượt ấy các lý do khác hết cú). Trong một lý do, cú sau cùng đi trước. Chỉ cú xem lại được | `advice_review` 3 |

- Điều để thử là một ý để bốc thăm hai cách, không phải lời chữa: phép so chỉ thấy hai điều đi cùng nhau.
- Chữ chỉ ghi tay nào khi người chơi có buổi của cả hai tay.
- Đứng đâu thì hỏng (`Advice.places`, `Season.places`, `I.spots`) dùng đúng các buổi của lời khuyên: tới mốc gần nhất, 40 buổi cuối. Mỗi tay có buổi trong ấy (chưa có buổi nào thì tay phải) có hai phần: thuận, trái; mỗi phần đếm cú có chỗ đứng theo bốn vùng, dưới 30 cú ở một vùng thì không ghi tỉ lệ. `why` khác trống thì cả phần ấy không có tỉ lệ nào:
  - `scored`: dưới 3 buổi góp được cú, mà trong mọi buổi của tay ấy có từ 3 buổi chấm dở loại này (dưới 80%), không ít hơn số buổi chấm đủ. Chấm dở hay lệch về cú hỏng, nên vài buổi lọt qua mức 80% cũng không đáng tin.
  - `results`: dưới 30 cú, và có cú biết chỗ đứng hoặc chưa có cú nào dùng được. `video`: dưới 30 cú vì không biết chỗ đứng cú nào.
- Mô phỏng ở mục 7.

### Hai câu hỏi so sánh

`chase`: chạy thì có hỏng nhiều hơn không. `tired`: về cuối buổi có đuối không. App iPhone và trang web cho cùng con số khi có cùng dữ liệu. Code: `questions.py`, `SeasonQuestions` (`ChaseReport.swift`, `TiredReport.swift`), `pages/js/tennis-dashboard-ask.js`; đáp án chung `fixtures/questions.json`. Cách gộp các buổi, bốn mức và ý nghĩa của từng câu ở mục 7, “Phần trang web tự tính”.

Đầu vào như Lời khuyên, lấy **mọi** cú của buổi kể cả `unknown` (để chia pha), thêm:

- `group`: chữ của nhóm cú; `odd` khi không giống nhóm nào; `blind` khi có đường cổ tay mà không thấy giật; còn lại trống. `state` của từng tay + loại cú, không có nhóm nào thì là `none`. Nhóm có nhiều cú nhất là kiểu quen, bằng nhau thì chữ nhỏ hơn. Nhóm gom trên mọi buổi, không chỉ các buổi tới mốc.
- `turn_dps`: tốc độ xoay lúc vào bóng (mục Đường cổ tay), chỉ cú thuận, trái.
- `t` làm tròn 3 chữ số, `depth_m`, `run_mps` 2 chữ số, nửa thì ra xa 0, **trước khi** tính.

| Việc | Cách | Hằng số |
|---|---|---|
| Bóng mớm | trong các cú hỏng có cú theo sau, quá nửa có cú kế trong ≤ 5 giây; dưới 10 cú hỏng thì coi như không | `ask_fed_misses` 10 |
| Vai của cú | cú mở pha là `first`: cú đầu buổi, cách cú trước > 5 giây, hoặc cú trước hỏng mà không phải bóng mớm; còn lại `later`. `second`: cú mở pha là `overhead`, cú trước cũng là `overhead` có vai `first`, bị hỏng, cách ≤ 60 giây | `ask_rally_gap_s` 5, `ask_serve_gap_s` 60 |
| Độ dốc một buổi | mỗi cột trừ trung bình của nhóm so; ô trống tính bằng trung bình. Rồi trừ lần lượt phần đi theo từng cột “trừ thêm” khỏi mọi cột sau nó. `n` là số cú của những nhóm mà yếu tố đang hỏi có đổi | |
| `chase` | mốc và các buổi như `lost`. Cú thuận, trái dùng được, `run_mps` từ 2 (chạy) hoặc dưới 1 (đứng). So trong cùng tay + loại cú + vai, trừ thêm `t` rồi `depth_m`. Cần ≥ 30 cú mỗi bên | `running_from`, `standing_below` |
| `chase`, chia đôi | `same`: thêm `group` vào nhóm so, khoảng ở mức 0.025, p × 2. `style` = hiệu chung − `same`, sai số bằng cách bỏ lần lượt từng buổi, `S − 1` bậc tự do, khoảng ở mức 0.025, p × 2. Chỉ khi mọi loại cú có ≥ 30 cú đều `split` hoặc `one`, và ≥ 3 buổi góp được vào `same` (cùng một kiểu mà có cả chạy lẫn đứng); không thì `parts` trống, không coi phần thiếu là 0 | |
| `chase`, `shift` | phần cú không theo kiểu quen lúc chạy so với lúc đứng, không cần kết quả; ≥ 30 cú `split` mỗi bên | |
| `tired`, các buổi | bài có nhiều buổi dài nhất (bằng nhau thì bài xuất hiện trước); buổi dài: có tên bài, cú cuối cách cú đầu ≥ 1200 giây. Mốc đếm cú thuận, trái của các buổi ấy, kể cả chưa có kết quả; qua mốc thì chọn lại bài trong các buổi tới mốc. Cần ≥ 4 buổi | `tired_span_s` 1200, `tired_sessions` 4 |
| `tired`, ba dấu hiệu | độ dốc theo `t / 600`: `miss` hỏng (lên là xấu); `turn` ln của `turn_dps` trong cùng `group`, loại cú khác `few` (xuống là xấu); `main` phần kiểu quen của loại `split` (xuống là xấu). Mỗi dấu hiệu cần ≥ 150 cú. Khoảng ở mức `0.05 / 3`; p nhân số dấu hiệu còn lại, và bằng 1 khi không theo chiều xấu. Nêu dấu hiệu có p nhỏ nhất, bằng nhau thì theo thứ tự trên | `tired_min_strokes` 150 |
| `tired`, `bins`, `from` | mỗi quãng 10 phút so với 10 phút đầu của chính buổi ấy, tối đa 12 quãng. `from` là quãng sớm nhất có p < 0.05 mà mọi quãng sau cùng chiều xấu | `tired_bin_s` 600, `tired_max_bins` 12 |
| Khoảng | một đầu vượt ±1 (của `turn`: ±1 trên thang ln) thì `lo`, `hi` cùng trống: các buổi chưa đủ đều để nêu khoảng. `d`, `p`, `grade` giữ nguyên. `lost` vẫn dùng `lo` thật để co số về 0 | |
| Sai số gần 0 | sai số ≤ 1e-9 chỉ là nhiễu làm tròn: p = 1. Áp cho cả `lost` | |
| Chưa đủ | `chase`: `video` không biết tốc độ cú nào; `running`, `results` thiếu một bên; `sessions`; `strokes` chưa qua mốc đầu, hay không thấy gì mà dưới 960 cú. `tired`: `short` thiếu buổi dài; `sessions`, `results` không dấu hiệu nào đủ cú; `played` chưa qua mốc đầu. Đổi thành `scored`, `drill` theo mục 7 | |

- iPhone: câu chữ theo đúng mức. `hint` ghi “có dấu hiệu”, không nói như kết luận; `none` kèm khoảng, không nói là không có khác biệt. Khoảng trống thì ghi “chưa đủ đều giữa các buổi để nêu khoảng”. `turn` đổi ra phần trăm bằng `exp(x) − 1`. `style`, `same` mỗi phần nói chiều của chính nó.
- BQ4, BQ5 ở mục Thống kê là công thức cũ. Tab Trả lời không dùng; chúng chỉ còn cho `answers.miss`, `answers.fatigue` (mục 7, 8: khuôn gửi lên máy chủ và luật gộp của các app đang chạy).
- Chấm xong một buổi, app nói còn bao nhiêu cú nữa thì tính lại `chase`, cùng mốc với lời khuyên.

### Thống kê

- Bảng cú (`ShotRow`): `event_id, session_id, kind, swing_dps, run_mps` (hoặc trống; luôn trống ở nửa sân xa)`, depth_m` (hoặc trống)`, minute, outcome, recorded_at` (giây Unix). Nhãn của người thắng nhãn của model. `kind` là `none` hoặc đã xoá thì không vào bảng.
- BQ4 và BQ5 chỉ còn cho file xuất (cuối mục trên). BQ4: lấy cú thuận tay có kết quả `in`/`net`/`out`, `run_mps` thuộc `standing` hoặc `running`, có `depth_m`. Bỏ phiên chỉ có một trong hai nhóm: ở đó không tách được “do chạy” khỏi “do hôm ấy”. `y = 1` khi hỏng. Yếu tố: `running` 0/1, `depth_m`, `swing_z` và `minute_z` (chuẩn hoá trên tập đang xét), và biến giả cho từng phiên trừ phiên đầu (sắp theo id). Khớp bằng Newton có chia đôi bước, tối đa 50 vòng, dừng khi bước < 1e-9, ridge 1e-6 trên mọi hệ số trừ hệ số chặn; `ℓ` ở dưới gồm cả phần ridge.
- Lúc tính BQ4, BQ5:
  - Chỉ tính ở các mốc 240, 480, 960… cú dùng được. Xem lại sau từng buổi thì khoảng 20% người chơi sẽ thấy một kết luận sai.
  - Chỉ tính buổi đã có kết quả ở ≥ 80% số cú thuận tay dùng được và phải chấm (mục Lời khuyên; `unsure` cũng là kết quả).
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
- Khối lượng tuần: nhắc khi số cú 7 ngày qua, bớt đi một buổi trung bình, vượt 1.5 × trung bình các tuần trọn trước đó. Chỉ xét 4 tuần gần nhất, và phải chơi được ít nhất 3 tuần trọn.
- BQ6: chỉ so các buổi cùng một bài tập (tên bài cắt khoảng trắng); buổi không ghi bài thì không so. App iPhone còn đòi cùng `racket_hand`. So tỷ lệ vào sân của cú thuận tay và tốc độ vung trung vị của cú thuận tay (app iPhone thêm trái tay). Mỗi buổi, kể cả buổi đang xét, cần ≥ 30 cú cho con số ấy; dưới 10 buổi trước: `not_enough`. Khác thường khi lệch khỏi trung vị các buổi trước quá `max(3 × 1.4826 × MAD, 2 × noise)`. Tỷ lệ tính trên thang logit, `ln((k + 0.5)/(n − k + 0.5))` với `k` cú vào trong `n`, và `noise` chia cho `p(1 − p)`: tính thẳng trên phần trăm thì mốc trên thường vượt 100%, ngày hay không bao giờ được báo. Hai mốc đổi ngược về tỷ lệ của `n` cú, kẹp trong [0, 1]. `noise` của một tỷ lệ: `√(p(1−p)·(1/n + 1/N))`, `p` là trung vị cũ kẹp trong [0.01, 0.99], `n` cú buổi này, `N` tổng số cú các buổi trước. `noise` của tốc độ vung: `1.2533 × (q3 − q1)/1.349 × √(1/n + 1/N)` với q1, q3 của buổi này. Mô phỏng tỷ lệ vào sân, 10 buổi trước, 60 cú mỗi buổi: phong độ không đổi thì báo nhầm 2–3% số buổi; phong độ từng ngày dao động 5 điểm % thì 4–5%, 10 điểm thì 6–8%.
- BQ8: chỉ khi BQ4 ra `more_misses`: `saved` = tổng của `p(running = 1) − p(running = 0)` trên các cú đang chạy.
- BQ2: đầu trang một buổi luôn vẽ từng cú trên sân, dù nhiều hay ít. Phần “Đứng ở đâu” đếm cú theo ô 1 m, chỉ khi có ≥ 30 cú có vị trí. BQ3: dưới 30 cú cùng loại thì ghi “chưa rõ”. Watch không đeo ở tay cầm vợt thì không hiện tốc độ vung và không so buổi bằng tốc độ vung; BQ4 vẫn dùng nó làm yếu tố điều chỉnh.
- Phiên có `sync` là `unverified` vẫn được tính vị trí, nhưng câu trả lời dùng tới nó phải ghi ngay trong câu: bao nhiêu buổi chưa kiểm được giờ. `failed`: không có vị trí, không có giờ video.
- Không thấy khác biệt không có nghĩa là không có: viết “chưa thấy”, không viết “bình thường” hay “không ảnh hưởng”.
- Mọi con số hiện ra đều kèm số cú. Không đủ thì ghi "chưa rõ", không hiện số ước lượng.

## 5. API của TennisCore

Kiểu dữ liệu `Codable, Equatable, Sendable`, khoá JSON theo mục 2. Không import gì ngoài Foundation.

```swift
public enum TennisConfig { … }                                   // mọi hằng số chung của mục 4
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
  func addHeart(_ t: Double, bpm: Double);  func setEnergy(_ kcal: Double);  func setDistance(_ m: Double);  var chunks: [MotionChunkInfo]     // đã đóng
  func append(_: [MotionSample]) throws;  func addMark(_ t: Double);  func finish() throws -> MotionManifest
  static func recover(directory: URL, sessionID: String, sampleRate: Double) throws -> MotionManifest   // sau khi app bị tắt đột ngột
  static func lastTime(directory: URL) -> Double? }   // giờ mẫu cuối mà recover sẽ giữ; không đổi gì trên đĩa
public struct StartRule { init(minBattery:, minFreeBytes:, minFreeBytesAfterCut:)   // Watch; buổi bị ngắt giữa chừng: không xét pin, chỗ trống chỉ cần mức của buổi đang ghi
  func lack(battery: Double?, isCharging: Bool, freeBytes: Int64?, wasCutOff: Bool) -> Lack? }   // storage, battery; nil: ghi được
public struct SessionOpening { init(_ id: String, clock: ClockAnchor, in: SessionStore) throws;  func takeBack() throws }   // recording.json: mở để ghi; trả lại như cũ khi không ghi được
public final class RecordingPipeline { init(writer:, timeShift:, interval:, onChunkClosed:, onProgress:, onFailure:)
  var now: Double   // giờ phiên lúc này, vẫn chạy khi cảm biến đứng; số mẫu mỗi giây tính từ mẫu đầu tiên, không từ lúc Start
  // onChunkClosed: mỗi chunk vừa đóng, và lúc start() mọi chunk có từ trước; chunk cuối đi cùng manifest nên không báo
  func addHeart(_ t: Double, bpm: Double);  func setEnergy(_ kcal: Double);  func setDistance(_ m: Double)      // t: giờ cảm biến, chưa cộng timeShift; năng lượng, quãng đường của lần tập này
  func startLive(_: ([MotionSample]) -> Void);  func stopLive() }               // mỗi 0,2 giây, cho LiveOutlet, dù nhịp gửi là bao nhiêu
public enum FrameTimes { static func encode(_: [Double]) -> Data;  static func decode(_: Data) throws -> [Double] }
public enum CRC32 { static func checksum(_: Data) -> UInt32 }
public struct SessionStore { init(root: URL);  func directory(_ id: String) -> URL;  func list() throws -> [SessionInfo]
  func read<T: Decodable>(_: T.Type, _ name: String, session: String) throws -> T?
  func write<T: Encodable>(_: T, _ name: String, session: String) throws
  func motion(session: String) throws -> [MotionSample];  func delete(session: String) throws }
public struct TransferLedger { mutating func receiveChunk(index: Int, data: Data) throws -> Bool   // false: trùng
  mutating func receiveManifest(_: MotionManifest);  mutating func receiveJolts(_ data: Data) throws -> Bool   // false: trùng
  var hasMotion: Bool   // đủ chunk và manifest, phân tích được
  var hasPromisedJolts: Bool;  var isComplete: Bool   // cả hai, gửi ack được
  var missing: [Int];  func promises(_ index: Int) -> Bool
  func holding(for: SyncAck, manifestCRC32: UInt32?) -> SessionHolding }   // câu trả lời cho have
public struct TransferPace { mutating func take(_: [TransferQueue.Item], now: Double);  var share: Double;  var secondsLeft: Double? }
public struct TransferStall { mutating func check(_: [TransferQueue.Item], now: Double) -> Verdict }   // moving, tryAgain, stuck
public enum TransferStatus { init?(_: [TransferQueue.Item], reach: PhoneReach, isAsking: Bool, trouble: Trouble?, isStuck: Bool, pace: TransferPace) }   // thẻ của trang Đồng bộ
public struct WaitingAcks { mutating func add(_: SyncAck);  func unsent(_ onTheirWay: [SyncAck]) -> [SyncAck];  mutating func delivered(_: SyncAck) }   // iPhone
public actor TransferQueue { func setRecording(_ id: String?);  func add(_: MotionChunkInfo, of: SessionInfo)   // chunk vừa đóng, rồi pump()
  func refresh() throws -> [String];  func pump();  func finished(_: TransferMetadata, delivered: Bool);  func acknowledge(_: SyncAck) -> Bool
  func sync(_: Reason, ask: (HoldingQuestion) async -> HoldingReply) async -> Outcome   // hỏi iPhone còn thiếu gì, rồi chỉ gửi phần ấy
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
public enum ClockSync { static func fit(watch: [[Double]], video: [[Double]], allowed: (Double) -> Bool = mọi độ lệch) -> SyncRecord
  static func alignStrokes(watch: [Double], video: [Double], maxShift: Double) -> StrokeMatch?   // offset, matches, runnerUp, isClear
  static func resolve(watchClaps: [[Double]], videoClaps: [[Double]], watchStrokes: [Double], videoHits: [Double],
                      expected: Double, knowsRealTime: Bool) -> SyncRecord }
public struct Homography { static func fit(image: [Point2], court: [Point2]) -> Homography?
  func toCourt(_: Point2) -> Point2;  func toImage(_: Point2) -> Point2;  let m: [Double] }
public struct GrayPicture { init?(width: Int, height: Int, pixels: [UInt8]) }   // theo hàng, từ góc trên trái
public struct CourtLineFinder { init(picture: GrayPicture, focal: Double);  func snap(_: Homography) -> Homography?   // nil: không chắc
  func check(_: Homography) -> Check }   // fits, moved, unsure
public enum Court { static let points: [(name: String, position: Point2)];  static let lines: [(Point2, Point2)];  static func depth(x: Double) -> Double;  static func isFar(x: Double) -> Bool }
public struct PlayerTracker { init();  mutating func reset(to: Point2, t: Double, among: [Point2]);  mutating func update(t: Double, candidates: [Point2]) -> Point2?
  var isLost: Bool;  var isDoubtful: Bool;  var hasCompany: Bool;  var bystanders: [Point2];  var clearance: Double }
public enum TrackSmoother { static func smooth(t: [Double], points: [Point2]) -> [Point2]
  static func runSpeed(at: Double, t: [Double], points: [Point2]) -> Double?;  static func movement(_ mps: Double) -> Movement }
public enum FrameSampler { static func plan(duration: Double, strokes: [Double]) -> [(time: Double, level: Int)] }

public struct DeviceInfo, DeviceChannel, HeartReading, FilmRecord, PlayFile, PlayRecord, CurveFile   // mục 2
  // CurveFile { init(strokes:, samples:, hand:, measuresPath:);  func holds(_: [StrokeEvent]) -> Bool }   // false: phải làm lại
public enum Capability { case strokes, kinds, swingSpeed, places, plays, heart }
public struct Capabilities { init(motion: MotionManifest?, film: FilmRecord?, hasVideo: Bool);  func state(_: Capability) -> State;  func has(_: Capability) -> Bool }   // available, notMeasured, lost
public enum PlayFinder { static func plays(hits: [Double], strokes: [Double], looks: [(t: Double, sees: Bool)], from: Double, to: Double) -> [PlayRecord] }
public struct HitListener { init(sampleRate: Double, ratio: Double, minLoudness: Double);  mutating func add(_: [Float], at: Double) -> [Hit];  var heardUntil: Double? }   // tiếng mới tìm thấy
public struct RallyState { init(_: CaptureOptions);  mutating func add(_: BallSign) -> Bool;  func playing(at: Double) -> [BallSign.Source];  func needs(_: ClosedRange<Double>) -> Bool }   // pha bóng từ các dấu
public struct LivePacket { sessionID, clockOffset, samples, absent, bpm, sentAt;  static func encode(_: LivePacket) -> Data?;  static func decode(_: Data) throws -> LivePacket }
public enum LiveInterval: Double { case fifth, second, twoSeconds, fiveSeconds;  static let standard;  var seconds: Double }   // nhịp gửi; PhoneState.live
public struct LiveOutlet { init(every: LiveInterval);  var every;  mutating func add(_: [MotionSample]);  mutating func next() -> [MotionSample]? }   // Watch; next() là nil khi chưa đủ một nhịp
public struct LiveWindow { init(every: LiveInterval);  var every;  mutating func open(now: Double) -> Int?;  mutating func close(_ ticket: Int) }   // Watch: số gói đang trên đường
public struct LiveFeed { mutating func receive(_: LivePacket);  firstT, samples, strokes: [LiveStroke], received, missed, bpm;  func samples(around: LiveStroke) -> [MotionSample]? }   // iPhone; LiveStroke { id, t, peakDPS, isSettled;  static func ids(for: [Double], from: [(id: Double, t: Double)]) -> [Double] }
public struct LiveDrip { mutating func add(_: [MotionSample]);  mutating func next(reached: Double) -> [MotionSample]? }   // iPhone: chia gói thành phần 0,2 giây cho hình
public struct WebLive { init(info: SessionInfo, state: State, every: LiveInterval, feed: LiveFeed, count: Int, strokes: [Stroke]) }   // `data` của bảng `live`, mục 8
public struct WristPath { static func side(_: [MotionSample]) -> Int }                                         // mục Đường cổ tay
public struct WristRecord { init(_: [MotionSample], around: Double, side: Int, hand: Hand);  snapS, wrist, heightDeg, rollDeg }   // bốn khoá của mỗi cú; `wrist` đã đóng gói
public struct StrokeGroups { init?(wrists: [String], ends: [Int]);  let state: State;  let letters: [String?] }   // mục Nhóm cú; một tay × một loại cú, cũ trước
public protocol FastAccelerometer { var isSupported: Bool;  func start(onSamples:, onFailure:);  func stop() }      // Watch; RecordingPipeline.catchJolts(with:, onFailure:)
public enum JoltFile { static func decode(_: Data) throws -> [Jolt];  static func info(_: Data) -> JoltFileInfo? }
public enum HeartRate { static func at(_: Double, in: [HeartReading]) -> Int? }
public struct SessionHealth { init(playedS:, energyKcal:, heart: [HeartReading], distanceWatchM:, track:, hrMax: Int?)   // mục Thể lực; mỗi số một Optional
  init(web: WebSession, hrMax: Int?)   // buổi tải từ web về
  static func total(_: [SessionHealth]) -> HealthTotal;  static func zone(_ bpm: Int, max: Int) -> Int;  static func hrMax(own: Int?, birthYear: Int?, year: Int) -> Int? }
public struct CalibrationSpans { init(_: [CalibrationRecord]);  func record(at: Double) -> CalibrationRecord?;  func validFrom(markedAt: Double) -> Double?;  func restored(at: Double) -> [CalibrationRecord];  var hasLines: Bool }   // mục Máy bị xê dịch
public struct PausedPlay { mutating func pause(at: Double);  mutating func resume();  mutating func add(_ swings: [Double], now: Double) -> Bool }   // true: nhắc bây giờ; giờ Unix
public struct PhoneMemory { state: PhoneState?;  mutating func hear(_: PhoneState) -> Bool;  mutating func forgetStop(of: String) }   // Watch: tin mới nhất của iPhone; false: tin cũ
public struct LastSession { init?(in: SessionStore);  let info: SessionInfo;  func canGoOn(at: Double) -> Bool }   // Watch: buổi mới nhất đã dừng, cho last_session
public enum SwingCurve { static func make(_: [MotionSample], around: Double) -> [Int?]?;  static func usual(_: [[Int?]]) -> (low, high: [Double?])?
  static func centered(_: [Int?], at: Double) -> [Int?];  static func turnIn(_: [Int?]?, snapS: Double?, kind: StrokeKind) -> Double? }   // usual: một nửa số cú; centered: canh lại theo lúc giật

public struct ShotRow { … }
public enum ShotTable { static func build(session: SessionInfo, strokes: [StrokeEvent], labels: [StrokeLabel], outcomes: [OutcomeRecord],
  positions: [PositionRecord], startT: Double, filmed: Set<String>? = nil) -> [ShotRow] }
public struct StrokeEdit { sessionID, strokeID, field, value?, was?, tS, editID, updatedAt, takenAt?;  var time: Double;  var key: String }   // một dòng của `stroke_edits`, mục 8
public struct EditMerge { init(_: [StrokeEdit], strokes: [StrokeEvent], labels: [StrokeLabel], outcomes: [OutcomeRecord], startT: Double, told: [[StrokeWord]], done: [String: Done], clashes: [Clash])
  labels, outcomes, done, clashes, settled }   // mục 8, Phần sửa từ trang web
public struct StrokeWord { id, t, kind?, outcome? }   // điều người chơi nói về một cú; kind "none": đã loại
public struct RowMerge { init(_: WebSession, told: [[StrokeWord]], strokes: [StrokeEvent], labels: [StrokeLabel], outcomes: [OutcomeRecord], startT: Double, clashes: [EditMerge.Clash])
  labels, outcomes, clashes, isAhead }   // mục 8, Hai iPhone cùng giữ một buổi; isAhead: máy có điều dòng chưa có
extension WebSession { func laying(_: [StrokeEdit]) -> WebSession;  var words: [StrokeWord];  func withoutCurves() -> (session: WebSession, curves: CurveFile) }
  // phủ phần sửa để xem; điều người chơi nói về các cú; tách đường cong ra file riêng
public enum MissAnalysis { static func run(_: [ShotRow]) -> MissReport }          // BQ4, BQ8
  // cũng trong MissAnalysis: static func fatigue(_: [ShotRow]) -> FatigueReport { verdict, n, sessions, coefficient?, ciLow?, ciHigh?, available, nextLook?, unfinished }   // BQ5
public struct AdviceStroke { id, t, kind, outcome?, depthM?, runMPS?, way?, isMarked, canWatch, filmed?, hand }                 // mục Lời khuyên; way: id của nhóm, "odd", hoặc trống
public enum Advice { static func lost(_: [[AdviceStroke]]) -> LostReport;  static func next(_: LostReport) -> NextPractice;
  static func review(_: [AdviceStroke], _: LostReport) -> [(id: String, reason: ReviewReason)];  static func rates(_: [AdviceStroke]) -> [KindRate];  static func zone(_ depthM: Double?) -> StandingZone?;
  static func recent(_: [[AdviceStroke]]) -> [[AdviceStroke]];  static func places(_: [[AdviceStroke]]) -> [MissPlaces] }   // recent: các buổi lời khuyên đang dùng; places: đứng đâu thì hỏng
public struct SeasonSession { startedAt, drill?, strokes: [SeasonStroke] }   // SeasonStroke { stroke: AdviceStroke, group?, turnDPS? }
public struct SeasonQuestions { init(_: [SeasonSession], ways: [HandKind: KindWays]);  func chase() -> ChaseReport;  func tired() -> TiredReport }   // mục Hai câu hỏi so sánh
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
| `motion.json` | `samples: [{t, seq, flags, acc, gyro, gravity, quat}]`, `chunk_index`, `file_base64`, `crc32`, `gaps: [{after_seq, seconds}]` |
| `recovery.json` | `cases: [{name, files: [base64 của từng chunk, chunk cuối chưa đóng], expected: {sample_count, first_t, last_t, gaps, chunks: [[count, crc32]]}}]`; phải có ca đuôi toàn số 0, mẫu cuối bị cắt dở, giờ không phải số, giờ chạy lùi |
| `peaks.json` | `cases: [{t, dps, expected}]` |
| `window.json` | `samples` (như trên), `center`, `expected`, `expected_left` (540 số; tay phải, tay trái) |
| `claps.json` | `watch: {samples: [{t, acc}], expected}`, `audio: {sample_rate, start_time, samples, onsets, expected}` |
| `sync.json` | `cases: [{watch, video, expected: {a, b, status, holdout_error_s}}]`, `strokes: {watch, video, max_shift, expected: {offset, matches, runner_up}}`, `resolve: [{watch_claps, video_claps, watch_strokes, video_hits, expected_offset, knows_real_time, expected: {a, b, status, stroke_offset_s, anchors}}]` (`anchors` là số neo) |
| `homography.json` | `image, court, expected_m` (chuẩn hoá cho số cuối bằng 1)`, probes: [{image, court}]`, `extra_cases: [{image, court, expected_m, probes}]`, `landmarks: [{name, x, y}]` |
| `track.json` | `t, points, smoothed, speeds: [{at, expected}]` |
| `miss.json` | `cases: [{rows, expected: {verdict, n, available, next_look, without_position, unfinished, coefficient, ci_low, ci_high, running_rate, standing_rate, saved}, fatigue}]`; phải có ca một nhóm hỏng 100%, ca phiên chỉ có một nhóm; số trống khi không khớp hoặc cận vô hạn |
| `unusual.json` | `cases: [{value, noise, history, expected}]`, `rates: [{value, n, earlier, low, high, expected}]`, `rate_noise: [{history, n, n_history, expected}]`, `swing_noise: [{q25, q75, n, n_history, expected}]` |
| `scan.json` | `first, last, times, probabilities` (trống khi không có cửa sổ), `expected: [{t, kind, confidence}]` |
| `hands.json` | `cases: [{name, declared, mirrored, worn, expected}]`; `declared`, `mirrored`: mỗi đỉnh một dòng xác suất |
| `model.json` | `windows` (540 số mỗi cửa sổ), `models: {<tên gói>: {version, probabilities}}`; sinh lại bằng lệnh `reference` mỗi khi đổi model trong app |
| `trial.json` | `cases: [{blocks: [{arm, in, total}], seed, expected: {verdict, diff, p}}]`, `plans: [{blocks_per_arm, seed, expected}]` |
| `web-export.json` | `note`, `input: {web_player, sessions: [{session, manifest, film, sync, strokes, plays, labels, outcomes, positions, blocks, samples: {t, gyro_x, gyro_y, gyro_z}}]}`, `expected`: cả file của mục 7 cho các buổi ấy; bỏ qua `exported_at`, `source` khi so. Buổi không cần Watch thì không có `manifest`, `sync`, `strokes`, `samples`. Phải có ca `watch_wrist` khác `device.placement` |
| `plays.json` | `plays: [{name, hits, strokes, looks: [{t, sees}], from, to, expected}]`, `heart: {readings, probes: [{t, expected}]}`, `usual: {curves, low, high}` |
| `wrist.json` | `cases: [{name, samples: {t, acc, gyro, gravity}, center, side, hand, expected: {snap_s, wrist, height_deg, roll_deg, face, top}}]` (`samples` là các cột, ba kênh sau mỗi mẫu ba số; so sau khi mở gói: vị trí lệch không quá 0.008 m, gia tốc 1 đơn vị, `snap_s` 0.001, góc 1°, mỗi số của `face`, `top` 0.02), `sides: [{force_x, expected}]`, `pack: {points, pull, expected}` |
| `advice.json` | `cases: [{name, sessions: [{hand?, id, t, kind, way, depth_m, run_mps, outcome, marked, can_watch, filmed?}], expected: {lost: {grade, why, need, n, k, tests, top: {scope: kind / zone / way, hand, kind, zone, way, n, k, score} / null, d, lo, hi, p, sessions, same}, next: {do, need, try, hand, kind, zone, way}, review: [[id, lý do]], rates: [{kind, n, known, in, rate}]}}]` (mỗi buổi là các cột, cũ trước; `hand` của cả buổi, không có là tay phải; `review`, `rates` của buổi cuối; `score` là bóng mất thêm trước khi chặn dưới), `zones: [{depth_m, expected}]` |
| `questions.json` | `cases: [{name, states: [{hand, kind, state, usual}], sessions: [{started_at_ms, hand, drill, t, kind, outcome, filmed, depth_m, run_mps, group, turn_dps}], expected: {chase, tired, places}}]`, mỗi buổi là các cột, cũ trước. Ca đầu ghi đủ; buổi thứ i của các ca sau chỉ ghi khoá **khác** buổi thứ i của ca đầu, có khoá mà là `null` thì là `null`. `chase`: `{grade, why, need, look: {at, have, next, until}, mixed, d, lo, hi, p, n, sessions, same, stand, run: {n, k}, kinds: [{hand, kind, stand, run, other: [lúc đứng, lúc chạy]}], parts: {style, same}, shift}`. `tired`: `{grade, why, need, look, mixed, d, …, drill, measure, worse, from, tests, measures: [{id, n, d, lo, hi, p}], bins: [{from, n, miss, change: {miss, turn, main}}]}`. `places`: `[{hand, kind, why, zones: [{zone, n, k, rate}]}]`. Dung sai 1e-6. Phải có ca cho mỗi lý do chưa đủ, ca hai tay, ca `from` sau quãng đầu, ca `clear` bị hạ vì `mixed`, ca khoảng trống vì quá rộng, ca `style` ngược chiều `same`, ca `parts` trống vì dưới 3 buổi, ca `why` của `places` là `scored`, ca mọi buổi giống hệt nhau |
| `groups.json` | `cases: [{name, wrists, ends, expected: {state, letters}}]`: chuỗi `wrist` của các cú theo thứ tự thời gian, `ends` là số cú tính tới cuối mỗi buổi, `letters` là chữ của nhóm từng cú, `null` là cú lẻ |
| `health.json` | `cases: [{name, hr_max, sessions: [{duration_s, gap_s, film_s, film_paused_s, energy_kcal, distance_watch_m, heart: {t, bpm} / null, track / null}], expected: {sessions: [số], total: số}}]`; một “số” là `{played_s, energy_kcal, bpm_mean, bpm_max, zones_s: [6 số] / null, watch_m, video_m, video_seen_s}`, `total` có thêm `n`: số buổi góp vào từng số; `max: [{own, birth_year, year, expected}]`. Phải có ca buổi cũ thiếu mọi số, ca không có Watch, ca `track` có chỗ trống |
| `court-lines.json` | `pictures: [{name, width, height, focal, picture, picture_sum, start, expected: {answer, sure, fit, own, skew, height, result}}]`, `parts`: số của từng bước nhỏ. `picture` là lời vẽ, không phải ảnh; `start`, `result`, `h`: ma trận sân → ảnh. Ca không chắc chỉ có `answer`, `sure` |

`court-lines.json` không do lệnh `fixtures` sinh: chỉ app dò vạch, nên `analysis/` không có bản Python. Đáp án là của bản numpy đã đo trên ảnh thật; đổi thuật toán thì phải đo lại trên ảnh thật rồi mới thay đáp án.

Cách vẽ ảnh trong `court-lines.json` (`PaintedCourt.swift`): mỗi điểm ảnh là trung bình bốn điểm lệch ±0.25, đưa về mặt sân bằng nghịch đảo của `h`. Trên đường chân trời: 60. Trên vạch sơn: `paint` (205); trong sân: `ground` (110); ngoài: `outside` (90). Dải bóng: `⌊(x + 0.7y) / 1.5⌋` chia hết cho 3 thì nhân `1 − shadow`. `player` là hộp xám 40. Cộng hạt `(73x + 151y + 7xy) mod 11 − 5` rồi làm tròn; `picture_sum` là tổng mọi điểm ảnh.

## 7. File xuất cho web

Một file JSON gồm nhiều buổi **đã phân tích**, để mở ở `pages/tennis-dashboard.html`. App iPhone ghi (`source: "iphone"`), lệnh Python `export-web` ghi cùng định dạng (`source: "python"`). Tên file: `tennis-<yyyy-mm-dd>.json`, theo ngày xuất.

- Không có video, tiếng, mẫu cảm biến gốc, nhật ký, `player_id` của `session.json`.
- `player_id` trong file này là mã khác: một UUID iPhone tạo ngẫu nhiên ở lần đầu cần tới rồi giữ lại, giống nhau ở mọi buổi máy ấy xuất; không suy ra được là ai. File do Python xuất ghi `null`: không rõ của ai.
- `schema` tăng một mỗi khi một buổi có thêm khoá; `FixtureTests` giữ danh sách khoá cạnh số ấy. iPhone thấy buổi đã gửi bằng số cũ thì gửi lại.
- Khoá thêm vào `sessions` phải Optional khi đọc: iPhone đọc lại các buổi trên máy chủ, có buổi do bản app cũ gửi. Thêm khoá mà bản xem cũng cần thì tăng `CopyStore.reader` để máy tải lại.
- Kết luận BQ7 lấy từ `answers`, trang web không tính lại. BQ4, BQ5 có trong file nhưng trang không hiện: `chase` và `tired` ở cuối mục này trả lời thay. Trang tự tính những gì ghi ở “Phần trang web tự tính” cuối mục này, từ `strokes` và `track`, nên file cũ vẫn dùng được.
- `t` trong file này là giây tính từ mẫu Watch đầu tiên của buổi (`first_t`). Giờ video đổi sang giờ Watch qua `sync.json`.
- Buổi quay không cần Watch: giờ gốc là `from_t` của `film.json`, `strokes` rỗng, có `plays`.
- Buổi chưa có `strokes.json` (hay `plays.json`, với buổi không cần Watch) không vào file; nơi ghi báo số buổi bị bỏ lại.
- Trường trống ghi `null`. Số làm tròn (nửa thì ra xa 0): `t` và mọi khoá `…_s` 3 chữ số thập phân; mét, m/s 2 chữ số; `confidence` 3 chữ số; `swing_dps`, `curve` số nguyên. Số trong `answers` không làm tròn.
- Người đọc bỏ qua khoá lạ. `schema` lớn hơn bản mình biết thì báo cập nhật, không đoán.

```text
{
  kind: "tennis-tracking-export", schema: 6,
  exported_at,                    ISO 8601 UTC
  source: "iphone" / "python",
  synthetic,                      true khi có buổi dựng sẵn (drill "synthetic" hoặc có truth.json)
  sessions: [ ... ],              cũ trước, mới sau, theo started_at rồi session_id
  answers: { miss, fatigue, trials, hr_max_bpm } / null
}
```

Một phần tử của `sessions`:

| Khoá | Nội dung |
|---|---|
| `player_id` | mã người chơi ngẫu nhiên; `null` khi không rõ của ai |
| `session_id`, `started_at`, `drill`, `racket_hand`, `watch_wrist`, `watch_model`, `phone_model` | như `session.json` |
| `synthetic` | buổi dựng sẵn |
| `duration_s` | `last_t − first_t` của manifest; `null` khi không có dữ liệu Watch |
| `gap_s` | tổng `seconds` của `gaps`; `null` khi không có manifest |
| `measures_swing` | Watch ở tay cầm vợt; `false` thì mọi `swing_dps`, `curve` là `null` |
| `sync_status` | `ok` / `unverified` / `failed` / `null` |
| `strokes` | mảng cú, theo thứ tự `t`; đúng các cú có trong bảng cú (`ShotRow`), nhãn của người thắng nhãn model |
| `rejected` | mảng `{id, t}`, theo `t`: cú người chơi đã loại, không có trong `strokes`. Thiếu khoá: bản app cũ ghi, không biết cú nào bị loại |
| `curve_from_s`, `curve_step_s` | −1.0 và 0.02 |
| `wrist_from_s`, `wrist_step_s` | −0.6 và 0.02; file cũ không có hai khoá này |
| `track` | `{step_s: 0.5, from_s, x: [...], y: [...]}` hoặc `null`: đường chạy đã làm mượt, toạ độ sân thật (chưa gập); chỗ không thấy người là `null` ở cả hai |
| `devices` | các khối thiết bị của phiên, bỏ `id`; `[]` khi không biết |
| `heart` | `{t: [...], bpm: [...]}`; không có số nào thì `null` |
| `energy_kcal` | số nguyên hoặc `null` |
| `distance_watch_m` | `distance_m` của manifest, làm tròn tới mét; `null` khi không có |
| `plays` | mảng `{start_s, end_s, sure}`; `null` khi chưa tìm hoặc không đổi được giờ |
| `film_s` | `to_t − from_t` của `film.json`, cả lúc tạm dừng; `null` khi không quay |
| `film_paused_s` | `paused_s` của `film.json`; `null` khi không có |
| `blocks` | mảng `{block_id, trial_id, drill, arm, start_s, end_s}`; giờ `null` khi không đổi được |

Một cú:

| Khoá | Nội dung |
|---|---|
| `id`, `t` | `event_id`; giây trong buổi |
| `kind`, `model_kind`, `confidence` | loại sau khi người sửa; loại model đoán (`null`: cú người chơi tự thêm); độ chắc của model, `null` khi `model_kind` là `null` hoặc loại cú lấy từ nhãn của bộ dữ liệu, không phải model |
| `corrected`, `marked` | có nhãn của người; được bấm Mark trên Watch |
| `outcome` | `in` / `net` / `out` / `unsure` / `null` |
| `filmed` | cú có trong phim, kể cả khi video đã xoá (mục 4, Cú phải chấm). Thiếu khoá hay `null`: không biết, tính như có hình |
| `bpm` | nhịp tim lúc đánh, số nguyên hoặc `null` |
| `swing_dps`, `run_mps`, `depth_m` | như `ShotRow`; cú tự thêm mà không có mẫu trong ±0.25 s thì `swing_dps` là `null` |
| `x`, `y` | chỗ đứng đã gập về một nửa sân theo phép gập của app (`Court.fold`); `null` khi không thấy |
| `curve` | tốc độ xoay cổ tay (°/s) nội suy tuyến tính mỗi 0.02 s từ −1.0 tới +1.0 s quanh cú, 101 số; điểm không có mẫu trong ±0.05 s là `null`, ngoài hai đầu bản ghi mà còn trong ±0.05 s thì lấy mẫu ngoài cùng; cả mảng `null` khi `measures_swing` sai hoặc không đọc được mẫu |
| `snap_s` | lúc giật trừ `t`, giây, ba số lẻ; `null`: không thấy giật, đường canh theo đỉnh xoay |
| `wrist` | đường cổ tay (mục 4, Đường cổ tay): chuỗi base64 272 ký tự, 51 điểm × 4 byte; `null` khi không có đường, hoặc buổi có trên 1500 cú (`web_wrist_max_strokes`); khi ấy năm khoá kia cũng `null`. Thiếu khoá thì như `null`: trang ẩn phần ấy |
| `height_deg`, `roll_deg` | tư thế tay 0.015 s trước lúc giật, độ, số nguyên; `null` khi không thấy giật hoặc không biết bàn tay ở phía nào |
| `face`, `top` | mặt và cạnh trên của đồng hồ chĩa về đâu 0.015 s trước lúc giật (mục 4, Hướng đồng hồ): mỗi khoá ba số, hai chữ số thập phân, theo trục của đường cổ tay: phải, trước, lên; `null` khi không thấy giật. File `schema` dưới 5 không có: trang ẩn phần ấy |

`track`: điểm thứ i ở giây `from_s + i · step_s`; `from_s` là bội của 0.5 đầu tiên không nhỏ hơn giờ của điểm thấy đầu tiên. Có giá trị khi hai điểm thấy kề hai bên cách nhau không quá 1.0 s (nội suy tuyến tính), còn lại `null`. Điểm cuối không muộn hơn điểm thấy cuối cùng; không có điểm nào thì cả `track` là `null`.

`answers`: chỉ có khi xuất **mọi buổi**; xuất vài buổi thì `null`, vì kết luận phải dựa trên cả lịch sử. `export-web` coi là thiếu buổi khi cạnh các thư mục được đưa còn buổi khác của cùng người chơi.

- `miss`, `fatigue`: nguyên các trường của kết quả BQ4, BQ5 trong `fixtures/miss.json` (`verdict, n, available, next_look, without_position, unfinished, coefficient, ci_low, ci_high, running_rate, standing_rate, saved`); `miss` có thêm `running_count`, `standing_count`: số cú của mỗi nhóm trong `n`; `fatigue` có thêm `sessions`, `drill`, không có `without_position`, `running_rate`, `standing_rate`, `saved`. Cận vô hạn là `null`. Hai phần này có thêm `unverified_sessions`: số buổi `unverified` trong các buổi phép tính đã dùng (`SessionRows.unverified` của app).
- `trials`: mảng `{trial_id, title, verdict, blocks_done, blocks_planned, diff, p}`; `diff`, `p` là `null` khi `verdict` là `not_enough`. Chỉ thử nghiệm đã chơi ít nhất một lượt, xếp theo `trial_id`; `title` là `drill` của lượt, nơi app ghi tên thử nghiệm.
- `hr_max_bpm`: nhịp tim tối đa đang dùng (mục 4, Thể lực), số nguyên hoặc `null`; Python ghi `null`. Không gửi năm sinh, tuổi, hay số ấy từ đâu ra. Người chơi chưa điền thì trang cho gõ một số, chỉ lưu trong trình duyệt ấy.
- Khoá `distance_watch_m`, `film_paused_s`, `hr_max_bpm` thiếu thì như `null`, nên file `schema` 1, 2 vẫn mở được.

Đáp án chung: `fixtures/web-export.json` = `{input: {...}, expected: {...}}`, do Python sinh; Swift dựng cùng `input` phải ra cùng `expected`. `input` chứa nguyên nội dung các file JSON của ba buổi nhỏ (một buổi có nhịp tim, một buổi không cần Watch), cùng mẫu cảm biến rút gọn, để test không cần thư mục phiên.

### Nhóm cú

Code: `pages/js/tennis-dashboard-groups.js`, `analysis/tennis_tracking/groups.py`, `StrokeGroups.swift`; đáp án chung `fixtures/groups.json`. Mỗi tay cầm vợt × loại cú gom riêng, trên mọi buổi, đọc theo ngày. Người thuận trái và thuận phải không bao giờ chung nhóm. Cú không thấy giật thì không gom.

| Việc | Cách | Hằng số |
|---|---|---|
| Đặc trưng | 15 bước 0.04 s của đường, từ −0.4 tới +0.2 s, mỗi bước ba số (mét); bước sau lúc giật nhân 0.5 | `group_from_s`, `group_to_s`, `group_hop_s`, `group_after` |
| Tách | chiếu lên ba trục chính; mật độ nhân Gauss trên 256 ô (`h = 0.9 · min(σ, IQR/1.349) · n^(−1/5)`). “Độ thưa” là mật độ ở chỗ thấp nhất chia đỉnh thấp hơn trong hai đỉnh hai bên, mỗi bên đủ số cú ít nhất. Dưới 0.7 thì tách ở đó, rồi chỉnh lại theo trục nối hai tâm tới 10 lần. Lặp trên từng nhóm, nhiều nhất 5 nhóm | `group_split` 0.7, `group_most` 5 |
| Cỡ nhóm nhỏ nhất | `max(10, 3% số cú)`; nhóm cũ còn dưới 8 cú thì nhập vào nhóm gần nhất | `group_small`, `group_share`, `group_least` |
| Giữ chữ | xét lại ở cuối buổi khi đã có 30 cú và số cú tăng thêm một phần tư. Nhóm cũ giữ tâm và chữ; hai nhóm cũ chỉ nhập lại khi độ thưa giữa chúng trên 0.9 | `group_min` 30, `group_again` 1.25, `group_keep` 0.9 |
| Cú lẻ | cách tâm gần nhất hơn 2 lần khoảng cách trung vị của nhóm ấy | `group_odd` 2 |
| Trạng thái | `split`: mọi cặp nhóm có độ thưa dưới 0.7. `unsure`: có từ hai nhóm mà có cặp không còn đạt, hoặc một nhóm từ 60 cú mà độ thưa dưới 0.85. `few`: một nhóm, dưới 60 cú. `one`: còn lại | `group_hint` 0.85, `group_enough` 60 |

- Tên nhóm chỉ từ số đo của nhóm: đi lên, ngang, đi xuống (10°); nhanh, chậm; dài, ngắn so với nhóm khác cùng loại. Không gọi là xoáy lên, cắt: đường cổ tay không nói được bóng xoáy thế nào.
- Trên cú thật của Silent Impact, nhãn chỉ dùng để chấm: 92% số cú nằm trong nhóm có đa số cùng nhãn; 187 trên 277 cú đánh kiểu khác (cắt, bỏ nhỏ, bóng cao) ở nhóm riêng. Thêm dần từng buổi thì 94–100% số cú giữ nguyên chữ, trừ hai bộ giao bóng (57, 82%) và một bộ khác (70%).
- Chỉ có một kiểu thật thì tách nhầm ≤ 1%. Có hai kiểu thật mà mới 30, 40, 60 cú thì chỉ 16, 29, 63% số lần thấy; vì vậy phải có trạng thái `few`.
- Thêm độ cao hoặc độ xoay của tay vào đặc trưng không làm nhóm khớp nhãn hơn (91.4% còn 87.3–91.6%); ở các bộ đã tách rõ thì nhóm cũng không ổn định hơn (lấy lại 60% số cú: ARI 0.92–1.00 so với 0.93–0.99). Vì vậy không thêm; hai số ấy chỉ hiện ra để xem.

### Phần trang web tự tính

Code: `pages/js/tennis-dashboard-insight.js` (nền thống kê), `-advice.js` (Lời khuyên, mục 4), `-ask.js` (tám câu; `chase`, `tired` cũng có trên iPhone, từng bước ở mục 4, Hai câu hỏi so sánh), `-facts.js` (Overview, Session). Tính trên **mọi buổi** của nguồn đang mở; bộ lọc không làm đổi.

Cách chung cho mọi câu:

- So **trong từng buổi** trước, và trong cùng loại cú khi loại cú có thể lẫn vào. Mỗi buổi cho một hiệu số `d` và một trọng số `w`; `d` là độ dốc bình phương nhỏ nhất của hỏng (0/1) theo yếu tố đang hỏi, đã trừ trung bình của nhóm rồi trừ tiếp phần đi theo giờ trong buổi (và các thứ ghi ở cột “trừ thêm”); `w` là tổng bình phương của yếu tố sau khi trừ.
- Trong từng buổi còn so **trong cùng kiểu cú** (mục Nhóm cú) khi câu hỏi cần. Người chơi thường có hai kiểu một loại cú, mỗi kiểu mạnh nhẹ và hỏng khác nhau; trộn vào thì “đổi kiểu” trông như “đổi tay”.
- Loại cú nào **chưa tách rõ kiểu** thì câu trả lời ghi `mixed` (`unsure`, `few`, `none`), không bao giờ quá `hint`, và trang nói ra. `power` bỏ hẳn loại cú còn `few`: để lại thì báo “vung mạnh đỡ hỏng” sai ở 100% số người có hai kiểu.
- Chỉ dùng loại cú đã chấm ít nhất 80% số cú phải chấm trong buổi ấy (mục 4, Lời khuyên).
- Khoá của mọi nhóm là **tay cầm vợt + loại cú**; một buổi chỉ so với buổi cùng tay. Có cả hai tay thì chữ ghi tay nào (`hands`).
- `n`, `sessions` trong “Dựa trên …” chỉ đếm cú và buổi có góp vào phép so: nhóm mà yếu tố đang hỏi không đổi thì không đếm.
- Tên kiểu cú trên mọi trang con: tên tiếng Anh theo dáng (“Up, fast”), `U.swingName`. Kiểu có nhiều cú nhất là “kiểu quen”, tiếng Anh “usual swing”. Không gọi “way A”, “new swing”.
- Lý do khi `few` phải chỉ đúng việc cần làm. Chấm dở (≥ 3 buổi có loại cú chấm dưới 80%, và không ít hơn số buổi chấm đủ): `scored`, thay cho `results`, `sessions`, `running`, `months`. Có buổi trên 1500 cú: `long`, thay cho `wrist`. Quá nửa số buổi không có tên bài: `drill`, thay cho `months`, `sides`, `short`.
- Số chênh thấy được trên hình (từ 3 điểm %) mà vẫn là `none` thì câu trả lời nói số ấy kèm “nhưng chưa đủ chắc”, không nói “chưa thấy khác”.
- Gộp các buổi: `D = Σwd/Σw`, phương sai `Σw²(d − D)² · S/(S − 1) / (Σw)²`, Student với `(Σw)²/Σw² − 1` bậc tự do. Một buổi là một mẫu: cú trong một buổi không độc lập.
- Bốn mức: `clear` “Đủ chắc”: p < 0.001 và ≥ 6 buổi. `hint` “Mới là gợi ý”: p < 0.05 và ≥ 3 buổi. `none` “Chưa thấy khác rõ”: đã đủ cú mà không thấy. `few` “Chưa đủ dữ liệu”, kèm thiếu gì và thiếu chừng bao nhiêu cú.
- **Mốc** (`I.looked`): `lost`, `ways`, `path`, `chase`, `power` chỉ tính lại ở các mốc của mục 4, Lời khuyên. `tired` đếm mọi cú của các buổi dài cùng bài, mốc như trên nhưng cần ≥ 4 buổi; không cần kết quả nên chỉ đợi mốc đầu.
  - `month`, `change` tính lại sau mỗi buổi: chúng hỏi về quãng vừa qua, chỉ có vài buổi, đợi mốc thì trả lời cho tháng trước. Trang ghi rõ gợi ý của hai câu này có thể đến rồi đi. `trial` theo lịch lượt của app.
  - Nhóm cú luôn gom trên mọi buổi, chỉ phép so dùng các buổi tới mốc. Vì vậy một con số còn xê dịch rất nhỏ giữa hai mốc, và một “gợi ý” sát 0.05 có thể đổi mức.
  - Mô phỏng nhìn lại sau từng buổi suốt 48 buổi, 100 cú mỗi buổi, 300–400 người. Không có gì thật, tỉ lệ người từng thấy “gợi ý” sai, tính sau mỗi buổi → tính ở mốc: `lost` 14 → 7%, `ways` 33 → 21, `chase` 30 → 20, `power` 29 → 19, `tired` 10 → 6. “Đủ chắc” sai: 0–1% → 0.
  - Có khác biệt thật, tỉ lệ người thấy “gợi ý” rồi bị rút lại: `lost` 16 → 3%, `ways` 27 → 6, `chase` 32 → 8, `power` 17 → 4, `tired` 12 → 3. “Đủ chắc” bị rút lại: 0–2% → 0. `change`, không có mốc: gợi ý bị rút lại ở 24%.
  - Không có mốc, không có gì thật, trong 48 buổi: `month` từng thấy gợi ý sai ở 60% số người, “Đủ chắc” sai 2%; `change` 22% và 1%.
- Vì sao 0.001: trang hỏi nhiều câu. Mô phỏng người không có thói quen nào (100 cú mỗi buổi, 400 người mỗi cỡ), mở trang một lần: từng câu báo “gợi ý” sai 0–7%, “Đủ chắc” sai 0–1%. Cả trang có ít nhất một gợi ý sai: 16, 25, 25, 20% với 6, 12, 24, 48 buổi. Phiên thử không mô phỏng lại: ngưỡng của app cũng là p < 0.05. Trang phải ghi con số này, `texts.ask.intro`.
- Hai kiểu cú trộn lẫn (kiểu thứ hai hỏng gấp đôi, tỉ lệ đổi từng buổi, hay dùng lúc chạy): `power`, `month`, `tired` và phần “cùng kiểu” của `chase` vẫn chỉ báo sai 1–7%. Kiểu thứ hai bớt đi trong 30 ngày cuối: số thô nói khá hơn 5 điểm, `month` nói 0. Vung nhẹ đi nên đỡ hỏng 9 điểm: `month` nói −0.5.
- Thử trên cú thật của bốn người, kiểu do máy tự gom, kết quả dựng: không có gì thật thì 0–5% mỗi câu. Cú cắt hỏng 10%, cú căng 28%, không liên quan sức vung: `month` 4%, `power` 9–11% gợi ý sai, vì nhóm tự gom còn sót lẫn.
- **Vai của cú**: chỉ so các cú cùng vai. Cú mở đầu pha (tự thả bóng, trả giao) thường dễ và nhẹ hơn cú giữa pha; quả giao thứ hai (ngay sau một quả giao hỏng) nhẹ và ít hỏng hơn quả một. Không tách thì khác biệt giữa hai vai bị tính cho yếu tố đang hỏi.
- Câu nào nói ra một con số thì nói cả khoảng. Con số của một “gợi ý” thường lớn hơn thật, vì chỉ những lần lệch to mới thành gợi ý.
- Chỉ `trial` nói được cái gì gây ra cái gì, vì lượt được chia ngẫu nhiên. Các câu khác chỉ nói hai điều đi cùng nhau.
- Chưa đủ kết quả cho `lost` thì các câu không cần kết quả mà đã trả lời được (`early`) đứng trước.

| Câu | So gì | Riêng |
|---|---|---|
| `lost` mất nhiều bóng ở đâu | loại cú × chỗ đứng × kiểu | nguyên phép tính Lời khuyên, mục 4 |
| `ways` mấy kiểu, kiểu nào vào nhiều | một kiểu với các kiểu kia, cùng loại cú và vai | trừ thêm khoảng cách sau vạch, tốc độ chạy. Chỉ thuận và trái tay. p nhân số phép so; kiểu nào và phần còn lại đều ≥ 30 cú có kết quả |
| `path` lớp hai của `ways`: cú vào và cú hỏng khác nhau ở đoạn nào | hai đường cổ tay trong một nhóm cú | chỉ tính khi người xem bấm; cách làm ở dưới |
| `change` cú đang sửa đổi chưa | trung bình mỗi buổi (≥ 15 cú) trước và sau ngày người chơi chọn, chỉ buổi tập, cùng bài | không cần kết quả. Số đo: phần mỗi kiểu; trong kiểu quen: tốc độ cổ tay 0.06 s cuối, độ dốc, độ dài đường vào, độ chếch cẳng tay. p nhân số số đo; mỗi phía ≥ 3 buổi, dưới 6 buổi thì cao nhất là `hint`. Tập hay đấu đoán từ tên bài (trận, đấu, giải, match, game, set), người xem sửa được; ngày và lựa chọn ấy chỉ lưu trong trình duyệt. `held` là `false` khi buổi đấu đổi ít hơn buổi tập với p < 0.05 (mức đổi lúc tập đã kéo bớt về 0), `true` khi buổi đấu cũng đổi cùng chiều với p < 0.05; `match.grade` là mức chắc riêng của điều ấy, cũng theo luật 6 buổi |
| `chase` khi chạy hỏng vì gì | cú lúc chạy (≥ 2 m/s) với lúc đứng (< 1 m/s), theo loại cú và vai, cả trái tay | trừ thêm khoảng cách sau vạch. Chia đôi: `same` là hiệu khi so trong cùng kiểu, `style` là phần còn lại, sai số bằng cách bỏ lần lượt từng buổi; p mỗi phần nhân 2; chỉ chia khi mọi loại cú đã tách rõ. `shift`: kiểu quen bớt đi bao nhiêu, không cần kết quả |
| `month` khá hơn không | vào sân mỗi buổi, 30 ngày tới buổi mới nhất so với 90 ngày trước đó, cùng bài có tên, mỗi phía ≥ 2 buổi, mỗi buổi ≥ 30 cú có kết quả | giữ nguyên tỉ lệ các kiểu của bài ấy (mỗi kiểu trong buổi thêm 5 cú ở mức thường), rồi đưa về cùng sức vung theo độ dốc của hỏng trong từng buổi; sai số của độ dốc cộng vào. `rows`: từng bài × tay × loại cú, ≥ 15 cú mỗi buổi, p nhân số hàng. Chỉ nói hiệu, không nói tỉ lệ vào sân gộp trước và sau: các hàng có mức khác nhau, số buổi cũng khác |
| `trial` cách mới có đỡ hỏng | kết luận BQ7 của app, không tính lại | chưa xong mọi lượt thì không đưa con số nào |
| `power` vung mấy phần lực | tốc độ xoay cổ tay ngay trước lúc giật, chuẩn hoá theo buổi và kiểu (≥ 10 cú) | trừ thêm khoảng cách sau vạch; ≥ 150 cú. Nói ra hiệu giữa nhóm một phần năm mạnh nhất và nhẹ nhất |
| `tired` tập tới lúc nào thì đuối | theo phút trong buổi, bài có nhiều buổi dài ≥ 20 phút nhất, ≥ 4 buổi | ba số đo: hỏng; sức vung trong cùng kiểu; phần kiểu quen. p nhân số số đo, chỉ hỏi chiều kém đi. `from`: quãng 10 phút sớm nhất đã khác 10 phút đầu mà mọi quãng sau cùng chiều |

- `path`: đường cổ tay của cú vào và cú hỏng **trong một nhóm cú** (nhóm có nhiều cú rõ kết quả nhất), canh ở lúc giật, đã trừ trung bình của buổi và vai; 15 điểm cách 0.04 s từ −0.4 tới +0.2 s, bỏ lúc giật vì ở đó mọi đường trùng nhau do cách đặt. Hai phép thử, lấy p lớn hơn: (1) khác biệt lớn nhất trên mọi thời điểm, xáo kết quả trong từng buổi và vai 2,000 lần; (2) các buổi có nói giống nhau không: lấy lúc và hướng lệch nhất ở mọi buổi khác, đo buổi này theo đúng lúc và hướng ấy, rồi gộp như cách chung. Số mét nói ra lấy từ (2). Đoạn khác nhau: chỗ vượt phân vị 95% của các lần xáo. Mỗi phía ≥ 30 cú, ≥ 3 buổi. Code: `pages/js/tennis-dashboard-compare.js`. Trên đường cổ tay thật, gán kết quả ngẫu nhiên: 0 “Đủ chắc”, 3–4% “gợi ý” sai; khi hai kiểu hỏng khác nhau và nhóm tách chưa hết: 0–1% và 9–15%. Lúc có kết luận, khoảng phủ đúng 80–95%.
- Trang vẫn không tách được: quãng đánh kém trong buổi, giao một hay giao hai khi app bỏ sót cú, bóng khó hay dễ của đối thủ.
- **So trong một nhóm** (`TD.compare`, trang Swing): một phần ba đầu và một phần ba cuối mỗi buổi dùng đúng phép thử của `path`. Một buổi so với các buổi trước cùng bài: khoảng cách trung bình tới đường chung, luật BQ6, buổi có ≥ 15 cú cùng nhóm. Cú thật chia ngẫu nhiên vào 12 buổi: báo nhầm 3% và 2% (100 lần). Trong buổi thật, đường trung bình của hai buổi cách nhau 4–12 cm dù không có gì đổi.
- **Pha**: các cú của người chơi cách nhau ≤ 5 s; cú hỏng kết thúc pha. Trong 21 buổi thật, khoảng cách hai cú của một người đông nhất ở 3–3.5 s và thưa hẳn sau 5 s. `plays` không phải pha: nó gồm cả tiếng bóng của người khác và nối các đoạn cách nhau tới 6 s. Đối thủ đánh hỏng, bóng của sân bên, cú app bỏ sót thì trang không biết.
- **Bóng mớm**: buổi có ≥ 10 cú hỏng mà quá nửa có cú kế trong 5 s. Ở đó không có pha; “loạt bóng” chỉ cắt theo giờ. Dưới 10 cú hỏng thì chưa biết.
- **Về kịp**: ở giữa hai cú liền nhau của một pha (gần lúc đối thủ chạm bóng), người chơi cách chỗ hay đứng chờ không quá 1.5 m. Chỗ hay đứng chờ là trung vị vị trí ở những lúc ấy, trên các buổi cùng bài tập, cần ≥ 30 lần. Bỏ nửa sân xa, cặp mà cú sau là vô lê, giao bóng, đập, hay đứng trong sân quá 2 m. Không có video, `sync` là `failed`, hay buổi bóng mớm thì không trả lời.
- **Đứng đâu thì hỏng** (`I.spots`): bốn quãng sau vạch × ba phần ngang sân đôi, thuận và trái riêng. Ô dưới 30 cú không ghi tỉ lệ. Ô đậm: khác các cú còn lại của chính loại ấy trong từng buổi, p nhân số ô, dưới 0.05; không có gì thật thì 5–7% số người vẫn thấy một ô đậm. Các buổi và `why` ở mục 4, Lời khuyên, chung với app iPhone. `lost` nêu được loại cú nào thì loại ấy có tỉ lệ.
- **Buổi này khác mọi khi ở đâu** (`I.unlike`): chỉ với các buổi trước cùng bài tập có tên, luật BQ6. Tỉ lệ vào sân, độ đều, về kịp có hướng tốt: `better`, `worse`. Phần kiểu quen, sức vung, khoảng cách sau vạch, đường cổ tay, mét chạy mỗi phút, nhịp tim: chỉ `high`, `low`. Độ đều (nửa độ rộng nửa giữa chia trung vị) và sức vung chỉ tính trong kiểu quen, mỗi buổi ≥ 15 cú; các số khác ≥ 30. `noise` của độ đều: `1.17 × giá trị / √n`; của mét chạy và nhịp tim: 0. Chỉ hai loại cú nhiều nhất của buổi.
  - Ba tỉ lệ (vào sân, kiểu quen, về kịp) tính luật BQ6 cho tỷ lệ, như app.
  - Còn trong khoảng thường gặp mà cao hay thấp hơn **mọi** buổi trước: `best`, `worst` (không có hướng tốt thì `most`, `least`), nói rõ là chưa vượt mức lên xuống thường ngày. Tay không đổi thì vẫn phải có một buổi cao nhất.
  - Mô phỏng: buổi bình thường có 20, 14, 10% có ít nhất một dòng bị báo khi đã có 11, 23, 47 buổi trước (khoảng 8 dòng; chưa tính đường chạy, nhịp tim, đường cổ tay); từng dòng 0–5%. Vì vậy xu hướng nhìn ở `month`.
- **Pha gãy ở đâu** (`I.breaks`): các pha kết thúc vì mình hỏng và cú cuối của chúng. Một buổi có ít pha nên chỉ kể, không kết luận; phần thường gặp lấy từ các buổi trước cùng bài khi có ≥ 30 pha hỏng.
- “Tốt” chỉ là vào sân nhiều hơn, vung đều hơn, về gần chỗ chờ thường hơn. Gặp bóng dễ cũng làm vào sân nhiều hơn; trang phải nói điều này.
- Thấy được gì, khi khác biệt có thật. Tỉ lệ ra “Đủ chắc” với 12, 24, 48 buổi, 100 cú mỗi buổi, 400 người mỗi cỡ (trong ngoặc: tính cả gợi ý):
  - `lost`, một ô hỏng thêm 10, 21, 30 điểm %: 2 (20), 17 (86), 60 (98)% với 12 buổi; 10 (58), 91 (100), 100% với 24; 51 (97), 100, 100% với 48. Mới 3 buổi: gợi ý 4, 5, 8%; 6 buổi: 8, 22, 54%; 9 buổi: 8, 29, 60%.
  - `ways`, kiểu thứ hai hỏng thêm 15 điểm: 13 (86), 74 (100), 100%.
  - `chase` ở từng mốc, hỏng tăng từ 20% lên 40% lúc chạy, 60 cú dùng được mỗi buổi, thói quen mỗi buổi một khác (lệch chuẩn 0.4 và 0.5 logit), 1,000 người; gợi ý trở lên (trong ngoặc: “Đủ chắc”): 34 (0)% ở 240 cú / 4 buổi, 82 (12)% ở 480 / 8, 99 (72)% ở 960 / 16. Không có gì thật: 4–6%.
  - `chase`, lúc chạy hỏng thêm 14 điểm trong cùng kiểu: 5 (60), 38 (93), 93 (100)%; chỉ đúng phần “cùng kiểu” ở 41, 80, 100%.
  - `chase`, lúc chạy hỏng thêm 9 điểm vì đổi kiểu: 1 (26), 4 (50), 35 (84)%; chỉ đúng phần “đổi kiểu” ở 14, 45, 84%.
  - `power`, nhóm mạnh nhất hỏng hơn nhóm nhẹ nhất 14 điểm: 16 (87), 81 (99), 100%.
  - `month`, chín buổi gần nhất hơn 8 điểm: 6 (61), 51 (97), 66 (99)%.
  - `change`, độ dốc đường tay đổi 8°: 0 (8), 12 (67), 55 (93)%. Khi thấy, trang nói đúng “trận chưa đổi” ở 41, 68% và nói nhầm “chưa đổi” ở 4, 2% số người đã đổi thật (24, 48 buổi).
  - `tired`, buổi dài 260 cú: vung nhẹ đi 3% mỗi 10 phút 62 (94), 100, 100%; hỏng thêm 5 điểm mỗi 10 phút 19 (76), 91 (100), 100%.
  - Cổ tay cú hỏng thấp hơn 4, 8, 12 cm lúc vào bóng, 60 cú mỗi buổi, 12 buổi: 22, 77, 97%; 8 cm với 24 buổi: 96%.

## 8. Tài khoản và đồng bộ lên web

Máy chủ là một dự án Supabase của chủ app; `backend/schema.sql` tạo mọi bảng và luật. App và trang web gọi thẳng REST, không thư viện. Địa chỉ và khoá công khai nằm ở `app/Phone/Resources/cloud.json` và `pages/data/tennis-cloud.json`, hai file cùng nội dung `{url, key}`; `url` rỗng thì phần tài khoản ghi là chưa mở, mọi phần khác vẫn chạy.

| Bảng | Cột |
|---|---|
| `sessions` | `user_id, session_id, started_at, hash, data, updated_at`; khoá chính `(user_id, session_id)`; `data` là một phần tử `sessions` của mục 7 |
| `answers` | `user_id` (khoá chính), `hash, data, updated_at`; `data` là `answers` của mục 7 |
| `removed_sessions` | `user_id, session_id, removed_at`; khoá chính `(user_id, session_id)`: dấu của buổi đã xoá khỏi `sessions` |
| `stroke_edits` | `user_id, session_id, stroke_id, field, value, was, t_s, edit_id, updated_at, taken_at`; khoá chính `(user_id, session_id, stroke_id, field)`; khoá ngoại tới `sessions`: phần người chơi sửa trên web, một dòng cho một trường của một cú |

- Mỗi người chỉ đọc, ghi, xoá được dòng của mình (row level security). `rpc/delete_account` xoá tài khoản, mọi dòng của nó và các dòng của nó trong nhật ký đăng nhập (`auth.audit_log_entries`, có email).
- `stroke_edits`: đọc, thêm, sửa được dòng của mình, không xoá được. Bỏ một phần sửa là ghi `value: null`. Xoá buổi, xoá tài khoản thì phần sửa mất theo; gửi lại buổi bằng upsert thì còn nguyên.
  - `field`: `kind` hoặc `outcome`; `was`: giá trị trong `sessions.data` lúc sửa; `t_s`: `t` của cú. Máy chủ chỉ chặn theo khuôn chữ (`a-z`, `_`, tối đa 32 ký tự; `stroke_id` tối đa 64 byte), không theo danh sách.
  - Máy chủ ghi `edit_id`, `updated_at`. Mỗi lần thêm hay sửa: `edit_id` mới, `taken_at` về `null` (đang chờ iPhone lấy).
  - `PATCH` có `taken_at` mới chỉ đánh dấu đã lấy, bằng giờ máy chủ; mọi trường khác trong thân bị bỏ qua.
  - Mỗi tài khoản tối đa 20,000 dòng; đầy thì không thêm được, vẫn sửa được dòng đã có.
- Giới hạn: một buổi 3 MB (tính trên chữ của `jsonb`, dài hơn lúc gửi vì có dấu cách: 1,000 cú trong 2 giờ là khoảng 1.3 MB, 1,500 cú 1.9 MB), `answers` 200 KB, `live` 20 KB; mỗi tài khoản 40 MB buổi trên đĩa và 5,000 buổi, đầy thì không thêm được buổi mới nhưng vẫn sửa được buổi cũ, tới 45 MB. Dòng không dài ra thì lúc nào cũng sửa được.
- Buổi có sổ riêng trên iPhone bị hỏng thì không gửi, vì không biết nó thuộc tài khoản nào; các buổi khác vẫn gửi.
- `hash`: 16 ký tự đầu của SHA-256 (hex) của `data` như đã gửi. iPhone gửi buổi có `hash` khác lần gửi trước.
- Một lượt đồng bộ (`CloudSyncRun`), theo thứ tự: đọc phần sửa chưa lấy, **rồi mới** đọc `session_id, hash, started_at`; ghi nhận buổi bị xoá ở hai bên; gộp các dòng có `hash` lạ; đưa phần sửa vào buổi; gửi buổi; đánh dấu phần sửa đã lấy; `answers`; tải bản xem. Gộp trước phần sửa, vì người chơi sửa trên web khi đang nhìn dòng ấy. Chưa đồng ý gửi thì chỉ đọc, gộp và tải.
- Danh sách buổi và phần sửa đọc từng trang theo khoá (`session_id`, `edit_id` lớn hơn cái cuối), không theo số thứ tự: dòng thêm hay mất giữa chừng không làm sót dòng khác.
- Ghi buổi có điều kiện: chưa có dòng thì `POST` với `resolution=ignore-duplicates`; có rồi thì `PATCH` chỉ trúng dòng còn `hash` đã biết. Không trúng thì hỏi lại `hash`: không còn dòng nghĩa là vừa bị xoá trên web, ghi `isRemoved`; còn dòng thì gặp `hash` lạ. Tối đa ba lần, rồi để lượt sau.
- `hash` lạ (máy khác ghi, hay máy này mất sổ): gộp dòng ấy vào file của máy (mục Hai iPhone cùng giữ một buổi), rồi mới được ghi đè. Bản xem còn đúng `hash` ấy thì dùng nó, không thì tải dòng. Máy không có gì mới để nói thì chỉ nhớ `hash`, không gửi: hai máy cùng giữ một buổi không ghi đè nhau mãi.
- Trước khi gửi, sổ ghi `tried`: trả lời bị mất thì lượt sau vẫn nhận ra dòng do chính mình ghi.
- Web có bản đủ hơn (`fuller`): dòng trên web có `film_s` mà máy này không có video của buổi ấy, hoặc dòng ấy bản app này không đọc được. Máy không ghi đè, cho tới khi người chơi chọn “Thay bằng bản ở máy này” (`isWanted`). Buổi ấy không tính vào `answers`.
- Gửi lúc nào (`CloudCenter.plan`):
  - Buổi vừa xem trực tiếp: ngay khi phân tích xong. Buổi web chưa có: 4 giây sau thay đổi cuối.
  - Sửa buổi đã có trên web: 30 giây sau lần sửa cuối, để nhiều lần sửa đi chung một lượt; sửa liên tục thì chậm nhất 120 giây sau lần đầu.
  - Rời app, mở app, có mạng lại, bấm Đồng bộ ngay: gửi ngay. Camera hoặc màn Xem trực tiếp đang mở: 30 giây sau xem lại.
- Lỗi khi gửi:
  - 400, 409, 413, 422: máy chủ không nhận riêng buổi ấy; bỏ qua cho tới khi buổi đổi hoặc người chơi bấm Đồng bộ ngay.
  - Từ 500 trở lên: gửi tiếp các buổi khác và `answers`, rồi thử lại buổi ấy như khi mất mạng.
  - Không có trả lời: dừng lượt. Thử lại sau 30 giây, rồi gấp đôi, nhiều nhất một giờ.
- `cloud.json` (sổ đồng bộ) hỏng: đổi tên thành `cloud.json.damaged`, ghi nhật ký, báo phiên đăng nhập đã hết. Đăng nhập và đồng ý lại thì mọi buổi được so và gửi lại từ đầu.
- Buổi xoá trên iPhone thì xoá dòng, rồi bỏ dấu của buổi ấy; đang mất mạng thì nhớ lại để xoá sau. Chỉ xoá khi buổi có trong `deleted.json`: thư mục mất vì lý do khác thì dòng trên web là bản duy nhất còn lại, và nó về máy thành bản xem. Còn dòng chưa xoá được thì lượt ấy không ghi `answers`. Nhờ vậy buổi gửi lại từ Watch vẫn lên web. Buổi đã bị xoá trên web từ trước thì dấu được giữ. Gộp hai buổi cũng xoá một dòng theo cách này.
  - Sổ ghi `isDeleted` trước khi xoá dòng. Đứt trước khi bỏ được dấu thì lượt sau làm nốt, không coi là bị xoá trên web.
  - `deleted.json` chưa ghi được (máy chưa mở khoá) thì thử lại trước mỗi lượt; chưa ghi được thì lượt ấy dừng, để buổi vừa xoá không bị coi là mất thư mục.
  - Hộp hỏi xoá nói web cũng mất khi sổ biết web có, hoặc có thể có, buổi ấy. Sổ không biết (máy khác vừa gửi lại) thì chỉ máy này mất, web giữ nguyên và bản xem bị ẩn.
  - Hai iPhone cùng giữ một buổi: xoá ở máy này thì máy kia coi là đã xoá trên web, giữ buổi và không tự gửi lại.
- Buổi xoá trên web (nút Delete from web ở trang Session) thì chỉ dòng ấy mất, buổi trên iPhone còn nguyên và không tự gửi lại, kể cả từ app vừa cài lại hay iPhone khác, cho tới khi người chơi bấm Gửi lại lên web.
  - Máy chủ tự ghi dấu khi một dòng `sessions` bị xoá, và tự bỏ dấu khi dòng ấy được thêm lại; web không gửi thêm yêu cầu nào. Mỗi tài khoản giữ 5,000 dấu mới nhất. Người dùng chỉ đọc và bỏ được dấu của mình, không tự ghi.
  - Đầu mỗi lần đồng bộ iPhone hỏi mọi `session_id` đang có; buổi máy chủ từng nhận mà nay không còn thì ghi `isRemoved`, không gửi lại và không tính vào `answers`. Dòng có lại (iPhone khác gửi lại) thì bỏ `isRemoved` và đồng bộ như thường.
  - Còn buổi chờ gửi mà sổ của máy này chưa từng ghi là đã nhận thì hỏi thêm `removed_sessions`; buổi có dấu cũng ghi `isRemoved` và thuộc tài khoản này.
  - Gửi lại lên web: sổ ghi `isWanted`, lượt ấy bỏ qua dấu cho tới khi máy chủ nhận.
  - Máy chủ chưa có bảng này (404 với mã `PGRST205` hoặc `42P01`): coi như không có dấu nào, mọi thứ khác như thường.
- Bản xem (`CopyStore`): buổi có trên web mà máy này không có bản ghi thì tải về để xem, mới nhất trước, mỗi lượt tối đa 10 buổi, còn dưới 200 MB trống thì dừng.
  - Chỉ để xem: không sửa, không phân tích, không gửi, không có video, không tính vào `answers` của máy này. Các câu trả lời hiện trong app thì có tính.
  - Chỉ ghi file khi đọc được trọn buổi. Dòng có `synthetic: true` không tải. Dòng không đọc được thì nhớ lại và báo, tải lại khi `hash`, bản app hay `reader` đổi.
  - Phần sửa chưa iPhone nào lấy thì phủ lên bản xem, như trên web.
  - Có bản ghi của buổi ấy (Watch gửi lại, gộp buổi) thì bản xem nhường chỗ ngay; phân tích xong và có mạng thì điều người chơi nói trên web vào bản ghi, rồi bản xem bị xoá.
  - Mất dòng trên web thì mất bản xem. “Bỏ khỏi iPhone này” chỉ ghi vào sổ (`hidden`), web còn nguyên; “Hiện lại” ở trang Tài khoản bỏ hết các ghi ấy.
  - Đăng xuất, đổi tài khoản, xoá tài khoản thì xoá mọi bản xem; đăng xuất bỏ tài khoản khỏi sổ trước rồi mới dọn và báo máy chủ, để không lượt nào tải lại. Phiên đăng nhập tự hết hạn thì giữ.
- `answers` là một dòng chung cho mọi iPhone của tài khoản. Chỉ khi phần của máy mình đổi, iPhone mới đọc dòng ấy, gộp theo bảng dưới rồi ghi. “Của máy này”: bằng đúng giá trị máy này đã gửi, theo sổ (`CloudLedger.SentAnswers.told`). “Thiếu buổi”: máy chủ có buổi mà phần tính của máy này không dùng, như buổi của iPhone khác hay buổi đang phân tích lại.

| Trường | Ghi gì |
|---|---|
| `hr_max_bpm` | máy này có số thì lấy số ấy; không có thì giữ số trên máy chủ, trừ khi số ấy là của máy này: nghĩa là vừa bị xoá, ghi `null` |
| `trials` | gộp theo `trial_id`. Thử nghiệm máy này không có thì giữ, trừ khi là của máy này: nghĩa là vừa bị xoá, bỏ. Cả hai cùng có thì lấy của máy này, trừ khi nó thiếu buổi và bản trên máy chủ không phải của nó mà có `blocks_done` lớn hơn |
| `miss`, `fatigue` | lấy của máy này, trừ khi nó thiếu buổi và bản trên máy chủ không phải của nó mà có `available` lớn hơn. Hai phần xét riêng |

- Máy này không còn cú nào: chỉ rút các thử nghiệm của nó, phần khác giữ nguyên; máy chủ cũng không còn buổi nào khác thì xoá cả dòng `answers`.
- Ghi `answers` có điều kiện: `PATCH`, `DELETE` chỉ trúng dòng còn `hash` vừa đọc; chưa có dòng thì `POST` với `resolution=ignore-duplicates`. Không trúng dòng nào nghĩa là máy khác vừa ghi: đọc và gộp lại, tối đa ba lần, rồi để lượt sau.
- Buổi thuộc tài khoản gửi nó lần đầu (`owner` trong `SessionWork`, sổ riêng của app); đăng nhập tài khoản khác thì không gửi buổi ấy. Tài khoản bị xoá trong app, hay email ấy đăng ký lại thành tài khoản mới, thì các buổi của nó được gửi bằng tài khoản mới.
- Người chơi đồng ý một lần cho mỗi tài khoản thì iPhone mới gửi. Danh sách những gì được gửi dài thêm (`CloudLedger.currentTerms` tăng) thì hỏi lại, chưa đồng ý lại thì không gửi.
- `hr_max_bpm` đi trong `answers`. Cài đặt ghi rõ: chỉ nhịp tim tối đa được gửi lên web, bốn mục sức khoẻ thì không.
- Watch không đăng nhập: dữ liệu sang iPhone, iPhone gửi bằng tài khoản đang đăng nhập.
- Web, mỗi 20 giây khi trang đang mở: hỏi các dòng `stroke_edits` còn `taken_at` null, **rồi mới** hỏi `session_id, hash`, chỉ tải buổi mới hoặc đổi. iPhone gửi buổi rồi mới đánh dấu đã lấy, nên hỏi ngược lại thì giá trị cũ nháy lên. Phần sửa chưa lấy thì phủ lên buổi.
- Web chỉ sửa được buổi của tài khoản. Buổi mẫu, buổi mở từ file, buổi có `synthetic: true` thì không; máy chủ chưa có `stroke_edits` (mã `PGRST205`, `42P01` hoặc `42501`) thì không hiện ô sửa, 10 phút sau hỏi lại.
- Code web: `pages/js/tennis-dashboard-cloud.js` (gọi máy chủ), `-cloud-sync.js` (bản chép của tài khoản), `-edits.js` (phần sửa), `-store.js` (IndexedDB), `-live.js` (trực tiếp).
- Không gửi video, tiếng, mẫu cảm biến gốc.
- Token nằm trong Keychain (iPhone, không theo bản sao lưu sang máy khác), `localStorage` (web). Mật khẩu không được lưu.
- Link trong email của một tài khoản khác với tài khoản đang mở trên web thì không đổi tài khoản đang mở.

### Phần sửa từ trang web

iPhone giữ bản ghi của buổi là nơi duy nhất viết lại dòng `sessions`. Nó lấy phần sửa vào file, gửi lại buổi, rồi mới đánh dấu `taken_at`; đứt giữa chừng thì lượt sau làm lại và ra cùng kết quả. Máy chủ chưa có bảng này (404 với mã `PGRST205` hoặc `42P01`): coi như không có phần sửa nào, không báo lỗi.

Một phần sửa (`StrokeEdit`) đổi một trường của một cú: `field` là `kind` hoặc `outcome`; `value: null` là bỏ phần sửa; `was` là giá trị trong dòng `sessions` lúc sửa; `edit_id` đổi ở mỗi lần sửa. `EditMerge` ghép chúng vào `labels.json`, `outcomes.json`, từ cũ tới mới:

- `field` hay `value` không hiểu (kể cả `kind` là `none`, `unknown`): để yên, không coi là xong.
- `edit_id` đã làm rồi (`done`): không làm lại, dù người chơi đã đổi cú ấy về sau.
- Tìm cú: đúng id; không có thì cú gần `t_s` nhất, cách dưới 0.25 s, mà không phần sửa nào gọi đúng id. Cặp gần nhau nhất ghép trước, mỗi cú một lần; cả hai trường của một cú luôn tới cùng một cú. Khi lấy về máy, id còn lại mà cách một cú dưới 0.25 s thì cũng là cú ấy: iPhone khác đã gửi lại buổi, nên trang gọi cú bằng id khác. Không có nữa thì giữ id cũ; cú thêm đã gỡ trên máy mà web vừa chấm thì có lại.
- Phần sửa kết quả, hay về loại app đoán, của cú máy này không có và gốc cũng không biết loại: để nguyên trên máy chủ cho iPhone có cú ấy lấy.
- Máy đang có đúng `value`: không ghi gì, và chỗ đang chờ người chơi xem (nếu có) hết chờ. Máy chưa có gì, đang có giá trị lấy từ phần sửa trước, hoặc đang có `was` và đó cũng là giá trị ở gốc chung: lấy của web.
- Còn lại là hai bên cùng sửa: giờ sau thắng, bằng giờ thì giữ của máy; giá trị kia nằm trong `clashes` để người chơi chọn lại.
- Người chơi chọn lại ở trang của cú, hay sửa cú ấy theo cách nào cũng được: lưu như vừa sửa trên máy này, và chỗ ấy hết chờ.
- Lấy của web: nhãn có `author: "web"`. `null` thì xoá kết quả, hoặc xoá nhãn để về loại app đoán; cú app không tự tìm ra thì giữ nhãn, vì bỏ nhãn là mất cú.

### Hai iPhone cùng giữ một buổi

Mỗi máy nhớ **gốc chung** (`told` trong `SessionWork`): điều người chơi nói về các cú (loại, kết quả, cú bị loại, cú thêm) trong dòng mà máy và web khớp nhau lần cuối. Ghi lại sau mỗi lần gửi xong hay gộp xong. Trước khi gửi thì ghi thêm điều sắp gửi, vì trả lời có thể mất.

Gặp dòng có `hash` lạ thì `RowMerge` gộp ba bên, từng cú, từng trường:

| Dòng trên web | Máy này | Kết quả |
|---|---|---|
| bằng gốc | bất kỳ | giữ của máy, kể cả khi trống |
| khác gốc | bằng gốc | lấy của dòng, kể cả khi trống |
| khác gốc | đã đổi, khác dòng | giữ của máy, kể cả khi trống, ghi `clashes` |
| khác gốc | đã đổi, giống dòng | giữ nguyên, chỗ đang chờ hết chờ |

- Gốc chỉ đúng với thư mục và dòng mà nó nói tới. Xoá `told`, `edits`, `clashes` khi: thư mục buổi mất mà không qua nút xoá rồi được tạo lại; một lượt đồng bộ thấy thư mục mất; dòng bị xoá trên web rồi máy khác gửi lại. Nhờ vậy thứ không còn trong file không bị coi là người chơi đã bỏ.
- Buổi chờ gửi mà chưa có gốc thì đọc dòng trên web và gộp trước, kể cả khi `hash` là của chính máy này.
- Chưa có gốc (cài lại app, mất thư mục, máy chưa từng khớp với web): coi gốc là trống. Vậy có giá trị thắng trống, hai giá trị khác nhau thì giữ của máy và ghi `clashes`.
- Trả lời của lần gửi trước bị mất: dòng đúng điều vừa gửi thì không có gì mới. Dòng đúng gốc cũ thì không biết lần gửi chưa tới hay đã tới rồi bị sửa lại, nên giữ của máy và ghi `clashes`.
- Bản sao lưu cũ mang theo gốc cũ, nên điều web có sau đó được tính là mới.
- Ghép cú như ở phần sửa: đúng id, không có thì gần nhất dưới 0.25 s.
- Cú người chơi đã nói tới ở máy này mà dòng không có, cũng không nằm trong `rejected`:
  - Gốc không có cú ấy: máy kia không tìm ra nó. Giữ của máy và gửi.
  - Gốc có: máy kia đã gỡ nó. Cú thêm thì gỡ theo; cú app máy này tìm ra thì thành cú bị loại. Máy này vừa sửa cú ấy thì giữ và ghi `clashes`.
  - Cú ấy đang bị loại ở máy này: không có gì để gửi, vì hai bên đều không thấy nó.
- Cú máy này không tìm ra, hay cú thêm đã gỡ ở máy này, mà dòng có điều mới người chơi nói: thành cú thêm. Đã gỡ ở máy này mà dòng vẫn như gốc thì gửi lại.
- Dòng không có khoá `rejected` là của bản app cũ. Bản ấy ghi đè mà không đọc trước, nên giá trị thiếu hay khác trên dòng không lấy đi được gì của máy: giữ và ghi `clashes`.
- Cú bị loại thì kết quả của nó còn trong file, để có lại khi người chơi bỏ loại.
- Mất theo thư mục: kết quả của cú đang bị loại, và việc loại một cú mà máy kia không tìm ra, vì dòng trên web không giữ hai điều ấy.
- Không thấy được: bản app cũ ghi đè, rồi một máy bản mới ghi tiếp trước khi máy thứ ba đọc. Máy thứ ba coi giá trị thiếu là đã bỏ.
- Không thấy được: nơi khác đổi một giá trị rồi đổi lại đúng như gốc, trong lúc máy này cũng đổi nó mà chưa đồng bộ. Khi ấy máy giữ của mình và không hỏi.
- Không thấy được: máy kia phân tích lại và không còn tìm ra một cú đã chấm mà chưa ai đặt tên loại. Dòng trông như người chơi đã gỡ cú ấy, nên máy này loại nó; kết quả còn trong file, bỏ loại là có lại.
- Giá trị lấy từ dòng mang giờ đánh cú ấy, vì dòng không ghi người chơi nói lúc nào.

### Trực tiếp lên web

Yêu cầu: vung vợt xong, cú ấy hiện trên trang web đang mở trong **tối đa 3 giây**. Chỉ bảo đảm ở nhịp gửi 0.2 giây; các nhịp khác cộng thêm tới gần một nhịp, nên cú chậm nhất ở nhịp 1 giây có thể vượt một chút, ở 2 và 5 giây thì chắc chắn có cú vượt.

Bảng `live`: `user_id` (khoá chính), `session_id, data, updated_at`; mỗi người một dòng, cùng luật phân quyền. iPhone ghi đè bằng upsert khi màn Xem trực tiếp đang mở, đã đăng nhập, đã đồng ý gửi và đang bật tự đồng bộ.

```text
{ v: 1, session_id, started_at,
  state: "playing" / "over",
  measures_swing, bpm / null, count, every_s,
  curve: { to_s, step_s: 0.04, dps: [...] },      2 × every_s giây gần nhất, ít nhất 3, số nguyên hoặc null
  strokes: [{ id, t_s, at, kind / null, confidence / null, swing_dps / null, settled }] }   12 cú gần nhất, cũ trước
```

- `t_s`, `to_s`: giây từ mẫu đầu tiên iPhone nhận được của phiên; `at`: giờ Unix của cú. `id` là chuỗi. `kind: null`: chưa có tên; kèm `settled: true` thì là không đặt được tên, hoặc cú vung mà model không coi là cú đánh. `settled: false`: còn có thể đổi. `id` không đổi khi cú được chốt hay có tên.
- `every_s`: nhịp gửi của Watch. Web vẽ đường cổ tay trễ 0.86 + 1.2 × `every_s` giây, để lúc nào cũng còn số để vẽ. Dòng không có trường này là từ app cũ, coi là 0.2.
- `count`: số cú đã chốt, không tính cú vung mà model không coi là cú đánh.
- iPhone gửi ngay khi có cú mới, cú đổi tốc độ hoặc cú có tên, còn lại mỗi khi có gói mới, không quá 0.5 giây một lần; mỗi lúc chỉ một lần gửi đang chạy, chờ xong thì gửi trạng thái mới nhất. Mỗi lần gửi chứa đủ 12 cú, nên hỏng một lần không mất cú nào.
- Web đang mở hỏi dòng này 2 giây một lần; đang `playing` thì 0.5 giây một lần. `updated_at` cũ hơn 15 giây thì coi là mất tín hiệu, không phải đang đánh. Quá 15 giây không hỏi được lần nào (tab bị ẩn, mất mạng) thì lần hỏi sau tính như lần đầu: dòng cũ không được coi là đang đánh.
- Mỗi lần gửi chờ máy chủ tối đa 3 giây; hỏng thì 0.5 giây sau gửi trạng thái mới nhất. Đường này không chờ lượt đồng bộ thường và không chặn nó.
- Đóng màn khi Watch còn ghi thì iPhone thôi gửi, không ghi `over`; gói hay tên cú tới sau đó cũng không gửi.
- Dòng `live` bị máy chủ bỏ khi buổi ấy được gửi vào `sessions` hay bị xoá khỏi đó; dòng im quá một giờ thì bỏ ở lần ghi `sessions` kế tiếp của người ấy.
- Hết phiên: iPhone ghi `over`, rồi đồng bộ buổi ấy ngay khi phân tích xong; web thấy `over` thì hỏi danh sách buổi dày hơn cho tới khi buổi tới.
- Ngân sách ở nhịp 0.2: chốt cú 0.8 s, gom gói và đường Watch → iPhone 0.6 s, gửi 0.5 s, web hỏi 0.5 s, mạng 0.4 s. Tốc độ vung hiện trước, tên cú tới sau.
