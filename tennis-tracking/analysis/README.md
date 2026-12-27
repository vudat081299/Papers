# Phân tích tennis bằng Python

Đọc thư mục phiên do app ghi, trả lời BQ1–BQ8, làm EDA, dạy model loại cú và xuất Core ML.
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
| `analyse <phiên> [--model model.pt]` | tìm cú, khớp giờ, gọi tên cú, lập bảng cú | `strokes.json`, `sync.json`, `shots.csv` |
| `report <phiên>` | trả lời BQ1–BQ8, mỗi người chơi một phần | in ra màn hình; `--out` ghi `report.md`, `answers.json` |
| `eda <phiên> --out <thư mục>` | trả lời tám câu EDA | PNG, `numbers.json`, `numbers.csv`, `report.md` có sẵn hình |
| `eda --windows <file.npz> --out …` | như trên, cho file đoạn đã cắt | như trên |
| `dataset <phiên> --out <file.npz>` | cắt cửa sổ, gắn nhãn | một file `.npz` |
| `train --data <file.npz> --out <thư mục>` | chấm theo người, rồi dạy bản cuối | `model.pt`, `metrics.json` |
| `evaluate --model <model.pt> <phiên>` | chấm trên bản ghi liên tục | in ra màn hình |
| `export --model <model.pt> --out <tên>.mlpackage` | đổi sang Core ML | `.mlpackage` |

- `analyse` không sửa mẫu gốc, `labels.json`, `outcomes.json`. Chạy lại thì mỗi cú giữ nguyên `event_id`.
- `sync.json` có sẵn thì giữ, trừ khi nó là `failed`: lúc đó thử khớp lại. Muốn khớp lại từ tiếng vỗ tay: `--redo-sync`. Kết quả kém hơn không bao giờ thay kết quả tốt hơn.
- Không đọc được tiếng thì không ghi `sync.json`, và lệnh báo rõ.
- Chạy `analyse` không kèm model: cú đã có giữ nguyên loại cú, cú mới là `unknown`.
- Kết quả trong `outcomes.json` không khớp với cú nào thì lệnh cảnh báo kèm số lượng.
- `recover` từ chối khi thiếu chunk: chép lại từ iPhone trước. File bị thay thì giữ bản cũ `.bak`, chunk hỏng đổi tên `.corrupt`.
- Hai thư mục cùng một `session_id` (ví dụ bản sao lưu để cạnh bản chính): lệnh dừng, vì mỗi cú sẽ bị đếm hai lần.

## Dạy và chấm model

- Không bao giờ chia ngẫu nhiên: cú của một người chỉ nằm ở một bên. Từ 10 người trở xuống thì giữ lại từng người; nhiều hơn thì chia 10 nhóm người.
- Chỉ có một người: giữ lại từng buổi. Chỉ có một buổi: không chấm, chỉ dạy.
- `metrics.json` có F1 từng loại, từng người, bảng nhầm lẫn, và Extra Trees để so.
- `--sessions` chấm cả chuỗi tìm cú rồi gọi tên, khớp với nhãn trong 0.5 giây. Mỗi bản ghi do model chưa gặp người đó chấm.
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
| `acc` | `columns` x, y, z; `unit`: `g`, `m/s2`; `gravity_removed` phải là `true` |
| `gyro` | `columns` x, y, z; `unit`: `rad/s`, `deg/s` |
| `label` | `column`; `map` từ nhãn gốc sang loại cú của spec, `none`, hoặc `skip` để bỏ |
| `person` | cột người chơi, bắt buộc: thiếu thì không chia theo người được |
| `session` | cột buổi, không bắt buộc; tên file luôn được ghép vào |
| `segment` | cột mã đoạn, không bắt buộc: mỗi đoạn là một cú, lấy tâm ở đỉnh xoay. Bỏ khoá này nếu bản ghi liên tục |
| `synthetic` | `true` nếu dữ liệu dựng sẵn |

- Mỗi dòng CSV là một mẫu cảm biến. Ô nhãn trống nghĩa là không đánh.
- Dấu trừ trước tên cột (`"-acc_z"`) đổi chiều trục đó. Trục phải trùng hướng với Apple Watch: vẽ chồng tín hiệu bằng `eda --windows` để kiểm trước khi trộn dữ liệu.
- Nhãn lạ, đơn vị lạ, thiếu cột, ô tên người trống: lệnh dừng và nói rõ chỗ sai.
- Có `segment` mà đoạn không có nhãn: đoạn đó bị bỏ, không coi là “không phải cú”.
- Dữ liệu dưới 20 mẫu/giây bị loại hết, vì hai mẫu cách nhau quá 0.05 giây tính là khoảng trống.
- Chưa thử với Silent Impact hay ML4SCS. Muốn dùng thì mở file của họ, xem tên cột, đơn vị, giấy phép, rồi viết mapping.

## Kiểm

```bash
python -m pytest
```

Đổi thuật toán: chạy `fixtures`, rồi chạy test cả Python lẫn Swift.
