# Phân tích tennis bằng Python

Đọc thư mục phiên do app ghi, trả lời BQ1–BQ8 (tám câu hỏi của người chơi, danh sách ở mục [Answers của trang](https://vudat081299.github.io/Papers/pages/tennis-tracking.html#answers)), làm EDA, dạy model loại cú và xuất Core ML.
Định dạng file, hằng số, thuật toán: `../docs/SPEC.md`. Hằng số ở `tennis_tracking/config.py`.

## Cài

```bash
cd tennis-tracking/analysis
python3 -m venv .venv && source .venv/bin/activate
pip install -e '.[test]'          # đọc, phân tích, EDA, test
pip install -e '.[train,test]'    # thêm PyTorch, coremltools để dạy và xuất model
```

- Cần Python 3.11 trở lên.
- Đọc tiếng từ `video.mov` cần `ffmpeg`. Không có thì dùng `sync.json` của iPhone.

## Chạy thử từ đầu tới cuối, chưa cần dữ liệu thật

```bash
python -m tennis_tracking synth --out sessions --players 3 --sessions 4 --trial-effect -1
python -m tennis_tracking analyse sessions
python -m tennis_tracking report sessions --out out/report
python -m tennis_tracking eda sessions --out out/eda
python -m tennis_tracking dataset sessions --out out/windows.npz
python -m tennis_tracking train --data out/windows.npz --sessions sessions --personalise --out out/run
python -m tennis_tracking export --model out/run/model.pt --out out/StrokeClassifier.mlpackage
```

**Mọi con số ra từ `synth` là dựng sẵn.** Các loại cú trong đó được vẽ cho khác nhau rõ, nên điểm model gần như tuyệt đối. Điểm đó chỉ chứng tỏ code chạy, không nói gì về cú thật.

- Phiên dựng sẵn có `drill: "synthetic"` và một file `truth.json` ghi đáp án.
- Dấu này đi theo dữ liệu: báo cáo, hình EDA, `metrics.json` và metadata của Core ML đều ghi là dựng sẵn.

## Các lệnh

`<phiên>` là một thư mục phiên, hoặc thư mục chứa nhiều phiên. Xem hết tuỳ chọn: thêm `--help`.

| Lệnh | Làm gì | Ghi ra |
|---|---|---|
| `fixtures` | sinh đáp án chung cho test Swift | `../fixtures/*.json` |
| `synth --out <thư mục>` | dựng phiên giả, cùng `--seed` thì ra cùng dữ liệu | thư mục phiên, thêm `audio.wav`, `truth.json` |
| `recover <phiên>` | đóng các chunk dở sau khi app bị tắt đột ngột | `motion/` |
| `import-recording <file.csv> --device <device.json> --out <thư mục> --player <mã> --racket-hand right` | đổi bản ghi của cảm biến khác thành thư mục phiên | thư mục phiên mới |
| `analyse <phiên> [--model model.pt] [--other-wrist-model model.pt]` | tìm cú, khớp giờ, gọi tên cú, tìm đoạn có bóng khi có tiếng, lập bảng cú | `strokes.json`, `sync.json`, `plays.json`, `shots.csv` |
| `report <phiên>` | trả lời BQ1–BQ8, mỗi người chơi một phần | in ra màn hình; `--out` ghi `report.md`, `answers.json` |
| `export-web <phiên> --out <file.json> [--player <mã>]` | gom các buổi đã `analyse` của một người cho trang web; `answers` chỉ có khi đưa đủ mọi buổi | một file `.json` |
| `web-samples --silent-impact <sessions> --out <thư mục> [--seed 4]` | sinh hai bộ mẫu của trang web, cùng `--seed` thì ra cùng file | `tennis-dashboard-sample.json`, `tennis-dashboard-real.json` |
| `eda <phiên> --out <thư mục>` | trả lời tám câu EDA | PNG, `numbers.json`, `numbers.csv`, `report.md` có sẵn hình |
| `eda --windows <file.npz> --out …` | như trên, cho file đoạn đã cắt | như trên |
| `dataset <phiên> --out <file.npz>` | cắt cửa sổ, gắn nhãn | một file `.npz` |
| `train --data <file.npz> --out <thư mục>` | chấm theo người, rồi dạy bản cuối | `model.pt`, `metrics.json` |
| `train-other-wrist --silent-impact <clips> <sessions> --out <thư mục>` | dạy và chấm model cho tay không cầm vợt | `model.pt`, `metrics.json` |
| `evaluate --model <model.pt> <phiên>` | chấm trên bản ghi liên tục | in ra màn hình |
| `export --model <model.pt> --out <tên>.mlpackage` | đổi sang Core ML | `.mlpackage` |
| `reference --model <model.pt> --other-wrist-model <model.pt>` | ghi đáp án của hai model trong app, để test trong app so | `../fixtures/model.json` |

- `analyse` không sửa mẫu gốc, `labels.json`, `outcomes.json`. Chạy lại thì mỗi cú giữ nguyên `event_id`.
- Có `--model` thì `analyse` xét luôn các cú có hợp với tay đã khai không, và cảnh báo khi không hợp. Nó không đổi `session.json`.
- `sync.json` có sẵn thì giữ, trừ khi nó là `failed`: lúc đó thử khớp lại. Muốn khớp lại từ tiếng vỗ tay và chuỗi cú: `--redo-sync`. Kết quả kém hơn không bao giờ thay kết quả tốt hơn.
- Không đọc được tiếng thì không ghi `sync.json`, và lệnh báo rõ.
- Buổi quay không cần Watch (`without_watch` trong `film.json`): `analyse` chỉ tìm đoạn có bóng.
- `analyse` tìm đoạn có bóng bằng tiếng và cú của Watch. Nó không biết lúc nào trong hình không có ai: `positions.json` chỉ ghi chỗ của người đeo.
- Chạy `analyse` không kèm model: cú đã có giữ nguyên loại cú, cú mới là `unknown`.
- Kết quả trong `outcomes.json` không khớp với cú nào thì lệnh cảnh báo kèm số lượng.
- `recover` từ chối khi thiếu chunk: chép lại từ iPhone trước. File bị thay thì giữ bản cũ `.bak`, chunk hỏng đổi tên `.corrupt`.
- Hai thư mục cùng một `session_id` (ví dụ bản sao lưu để cạnh bản chính): lệnh dừng, vì mỗi cú sẽ bị đếm hai lần.

## Dạy lại model đang nằm trong app

Dữ liệu: [Silent Impact](https://github.com/jyp0802/Silent-Impact), CC BY 4.0. Tải hai file tay cầm vợt theo README của họ, để ngoài repo.

```bash
python -m tennis_tracking dataset --silent-impact Classification_Dominant.pkl Detection_Dominant.pkl --out out/silent.npz
python -m tennis_tracking train --data out/silent.npz --silent-impact-sessions Detection_Dominant.pkl --out out/silent
python -m tennis_tracking export --model out/silent/model.pt --out ../app/Phone/Resources/StrokeClassifier.mlpackage
```

Model cho tay kia, từ hai file `Passive` của họ:

```bash
python -m tennis_tracking train-other-wrist --silent-impact Classification_Passive.pkl Detection_Passive.pkl --out out/other
python -m tennis_tracking export --model out/other/model.pt --out ../app/Phone/Resources/StrokeClassifierOtherWrist.mlpackage
```

Xong thì chạy `reference` với cả hai `model.pt`, để test trong app biết đáp án mới, rồi chạy `xcodegen` trong `../app/`.

- Bước dạy mất khoảng 5 phút trên máy 4 nhân, không cần card đồ hoạ.
- File `.pkl` có thể chứa code. Bộ đọc ở đây chỉ dựng mảng số, gặp thứ khác thì từ chối.
- Muốn thêm cú của bạn: `dataset sessions --silent-impact … --out out/all.npz`, rồi dạy như trên.
- Trong buổi đánh của họ, nhãn 1, 3, 4, 6, 7, 8 chắc chắn: số lượng khớp bài báo. Nhãn 2, 5, 9 không có giải thích. Nhãn 2 và 5 được đoán là cú thuận và cú trái khác (cắt, bỏ nhỏ), chỉ dùng để dạy, không dùng để chấm. Nhãn 9 bỏ.
- Gia tốc của họ còn cả trọng lực dù bài báo gọi là “linear”; người thuận trái đã được lật gương sẵn.

## Hai bộ mẫu của trang web

```bash
python -m tennis_tracking web-samples --silent-impact Detection_Dominant.pkl --out ../../pages/data
python3 ../../pages/tools/verify-tennis-dashboard.py
```

- `tennis-dashboard-real.json`: cú vung thật của một người trong Silent Impact (`websample.py`). Thứ gì họ không đo thì để `null`; ngày chỉ là số thứ tự.
- `tennis-dashboard-sample.json`: một mùa **dựng sẵn** (`season*.py`). Chỉ dáng vung trung bình của từng loại cú là đo thật.
- Thói quen cài sẵn nằm hết ở `Effects` trong `season_play.py`. Đổi thì chỉnh độ lớn, đừng dò `--seed`; `verify-tennis-dashboard.py` kiểm mức của tám câu.

## Dạy và chấm model

- Không bao giờ chia ngẫu nhiên: cú của một người chỉ nằm ở một bên. Từ 10 người trở xuống thì giữ lại từng người; nhiều hơn thì chia 10 nhóm người.
- Chỉ có một người: giữ lại từng buổi. Chỉ có một buổi: không chấm, chỉ dạy.
- Mỗi đoạn được xoay ngẫu nhiên khi dạy, vì không biết đồng hồ sẽ nằm trên cổ tay thế nào. `cnn_turned` là điểm khi đoạn chấm cũng bị xoay: thấp hơn `cnn` nhiều nghĩa là model bám vào hướng trục.
- `metrics.json` có F1 từng loại, từng người, bảng nhầm lẫn, và Extra Trees để so.
- `--sessions` chấm cả chuỗi tìm cú rồi gọi tên, khớp với nhãn trong 0.5 giây, có điểm từng loại. **Đây là con số nên tin**: cú cắt sẵn luôn dễ hơn cú trong buổi đánh. `precision_worst` tính mọi cú không rõ loại là gọi sai. Mỗi bản ghi do model chưa gặp người đó chấm.
- `--personalise` so hai cách trên cùng buổi giữ lại: chỉ học người khác, và học thêm các buổi khác của chính người đó.
- `--classes 5` bỏ lớp “không phải cú”. Chỉ dùng để so với bản thử cũ, không đưa vào app.
- Đỉnh không có nhãn được coi là “không phải cú”. Buổi mới sửa nhãn một phần thì dùng `dataset --unlabelled skip`. Buổi chưa có nhãn nào thì bị bỏ qua, có báo.
- Core ML chỉ chạy được trên macOS. Trên Linux, `export` đổi file và so bản trace với bản gốc; so Core ML với PyTorch trên 300 đoạn chỉ chạy khi ở macOS.

## Nhập CSV có sẵn

Viết một file mapping, mẫu ở `examples/mapping.example.json`, rồi:

```bash
python -m tennis_tracking dataset --csv data/*.csv --mapping my-mapping.json --out out/public.npz
```

| Khoá | Nghĩa |
|---|---|
| `time` | `column`; `unit`: `s`, `ms`, `us`, `ns` |
| `acc` | `columns` x, y, z; `unit`: `g`, `m/s2`; gia tốc phải còn cả trọng lực; `at_rest`: `up` nếu lúc nằm yên nó chỉ lên trời (Xsens, Android), `down` nếu chỉ xuống đất (Core Motion) |
| `gyro` | `columns` x, y, z; `unit`: `rad/s`, `deg/s` |
| `label` | `column`; `map` từ nhãn gốc sang loại cú của spec, `none`, hoặc `skip` để bỏ |
| `person` | cột người chơi, bắt buộc: thiếu thì không chia theo người được |
| `left_handed` | danh sách người thuận trái chưa được lật gương, không bắt buộc; tên không có trong file thì lệnh dừng |
| `session` | cột buổi, không bắt buộc; tên file luôn được ghép vào |
| `segment` | cột mã đoạn, không bắt buộc: mỗi đoạn là một cú, lấy tâm ở đỉnh xoay. Bỏ khoá này nếu bản ghi liên tục |
| `synthetic` | `true` nếu dữ liệu dựng sẵn |

- Mỗi dòng CSV là một mẫu cảm biến. Ô nhãn trống nghĩa là không đánh.
- Dấu trừ trước tên cột (`"-acc_z"`) đổi chiều trục đó. Trục không cần trùng hướng với Apple Watch, nhưng ba trục phải theo quy tắc bàn tay phải và `at_rest` phải đúng. Sai một trong hai thì cú thuận trông như cú trái.
- Nhãn lạ, đơn vị lạ, thiếu cột, ô tên người trống: lệnh dừng và nói rõ chỗ sai.
- Có `segment` mà đoạn không có nhãn: đoạn đó bị bỏ, không coi là “không phải cú”.
- Dữ liệu dưới 20 mẫu/giây bị loại hết, vì hai mẫu cách nhau quá 0.05 giây tính là khoảng trống.
- Bộ nhập CSV chưa thử với file thật nào.

## Nhập bản ghi của thiết bị khác

Khác với mục trên: ở đây cả bản ghi thành một phiên, rồi `analyse`, `report`, `export-web` chạy như phiên của app.

```bash
python -m tennis_tracking import-recording swing.csv --device my-device.json --out sessions --player p1 --racket-hand right
```

`device.json` là khối thiết bị của `../docs/SPEC.md` mục 2, mẫu ở `examples/device.example.json`. Thiếu `id` thì lệnh tự tạo.

| Kênh | Cột trong CSV | `unit` nhận được |
|---|---|---|
| | `t`: giây, tăng dần, dòng nào cũng có | |
| `acceleration` | `acceleration_x`, `_y`, `_z`, đã bỏ trọng lực | `g`, `m/s2` |
| `rotation` | `rotation_x`, `_y`, `_z` | `°/s`, `deg/s`, `rad/s` |
| `gravity` | `gravity_x`, `_y`, `_z` | `g`, `m/s2` |
| `attitude` | `attitude_x`, `_y`, `_z`, `_w` | `quaternion` |
| `heart_rate`, `energy`, `distance` | cùng tên; chỉ điền ở dòng có số mới, `energy` và `distance` cộng dồn từ đầu buổi | `bpm`; `kcal`; `m` |

- Thiết bị không đo kênh nào thì bỏ kênh ấy khỏi `device.json` và khỏi CSV. Lệnh ghi là vắng mặt, không điền 0.
- Cột và `channels` lệch nhau thì lệnh dừng và nói rõ cột nào.
- Dòng thiếu một số của cảm biến chuyển động bị bỏ, thành khoảng trống.
- `placement` phải là `right_wrist`, `left_wrist` hoặc `racket_handle`.
- `axes` chỉ ghi `core_motion` khi trục đúng như Apple Watch. `unknown` thì vẫn tìm cú và đo tốc độ vung, nhưng mọi cú là `unknown`: đoán loại cú trên trục lạ sẽ sai.
- Lệnh này mới thử với dữ liệu dựng sẵn, chưa thử với thiết bị thật nào.

## Kiểm

```bash
python -m pytest
```

Kiểm cả hằng số và test Swift: `bash tennis-tracking/tools/check.sh` từ gốc repo.
