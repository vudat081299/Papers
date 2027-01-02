# HANDOFF — việc dở của tennis-tracking/

Điều chưa kiểm được và giới hạn đã biết: `docs/REPORT.md`.

## ĐANG LÀM

## CHƯA LÀM

- App iPhone chưa có các câu chỉ web trả lời (kiểu nào vào nhiều hơn, cú mới sửa, tháng này, vung mạnh) và chưa có đường chạy từng pha. Muốn có thì viết phần ấy của `tennis-dashboard-ask.js`, `tennis-dashboard-facts.js` lần nữa bằng Swift (`DECISIONS.md`, mục 15).

## NỢ

## CHỜ CHỦ TRANG

Chọn có làm hay không: chấm đỏ mờ trên màn đen; hai máy tự so đồng hồ (vỗ tay vẫn giữ); xuất video dọc bám theo người chơi; nút tự tìm vạch sân khi chưa kéo góc nào.

Chạy lại `backend/schema.sql` trên Supabase (`backend/README.md`, mục Cập nhật máy chủ đang chạy). Chưa chạy thì buổi đã xoá trên web vẫn lên lại khi cài lại app. Chạy rồi: xoá một buổi thử trên web, xoá app rồi cài lại, đăng nhập, gửi lại buổi ấy từ Watch; buổi ấy không được tự lên web, và nút ba chấm của nó phải có “Gửi lại lên web”. Chưa chạy thì ô sửa cú trên Dashboard cũng không hiện.

Chạy rồi thì thử đồng bộ hai chiều trên máy thật, app bản mới:

- Sửa kết quả một cú trên Dashboard, mở app: cú ấy trên iPhone phải đổi theo, và chip “Waiting for iPhone” trên web phải mất.
- Sửa cùng một cú khác nhau ở web và iPhone lúc iPhone mất mạng, rồi bật mạng: app phải hỏi chọn bên nào.
- iPhone thứ hai, hay xoá app rồi cài lại: đăng nhập, chọn “Chỉ tải về xem”; các buổi phải về, không có video.

Thử trên iPhone và Watch thật, theo thứ tự:

1. Cài app theo mục Cài app của `README.md`.
2. Ở nhà: Watch ghi 15 phút, tắt màn hình, gửi sang iPhone. Xem số mẫu và khoảng trống app báo.
   - Hướng đồng hồ: vung chậm 10 cú thuận giống nhau, ghi buổi, mở trang Swing trên web. Chiếc đồng hồ ở góc hình phải quay như đồng hồ thật lúc chạm bóng. Làm lại với Cài đặt Watch › Digital Crown bên trái: núm xoay vẽ sai phía thì ghi thêm cài đặt ấy vào khối thiết bị.
   - Mở Cài đặt lần đầu: iOS hỏi quyền đọc Sức khoẻ một lần, rồi bốn mục tự điền. Gõ chiều cao khác: nút đồng bộ hiện, hộp hỏi ghi đúng chỗ khác. Từ chối quyền: các ô trống, gõ tay vẫn được.
   - Lần mở đầu, Watch xin quyền ghi buổi tập và đọc nhịp tim. Máy đã cho quyền từ bản cũ cũng phải được hỏi lần nữa.
   - Quãng đường: đi bộ 100 m trong lúc ghi rồi so `distance_m`. Từ chối quyền ấy thì buổi vẫn ghi, trang Thể lực hiện –. Ghi tiếp một buổi: quãng đường phải cộng lại.
   - Mở Xem trực tiếp trên iPhone: Start từ iPhone, vung vài cú, mang Watch ra xa 10 giây rồi quay lại, Stop. Xem đường vẽ có mượt, cú hiện chậm bao lâu, buổi có đủ mẫu không. Lúc xem trực tiếp Watch chưa gửi file: đóng màn thì file phải tới ngay. Mở iPhone khi Watch đã ghi sẵn một mình, thử lại.
   - Khoá màn Watch, hạ tay 2 phút lúc chưa bấm Start, rồi lúc đang ghi. Chưa Start: iPhone báo “Watch chưa trả lời”, bấm Start trên iPhone thì Watch phải tự dậy và ghi; thử cả nút ghi tiếp buổi vừa dừng. Đang ghi: iPhone phải vẫn nói “Watch đang ghi” và đường vẽ trực tiếp vẫn chạy; không thì là lỗi, gửi `watch-log.txt`.
   - Nhịp gửi trực tiếp (Cài đặt, mục Xem trực tiếp): mở Xem trực tiếp 20 phút ở nhịp 0,2 giây, rồi 1, rồi 5, mỗi lần bắt đầu cùng mức pin. Ghi pin Watch tụt. Xem đường vẽ có chạy đều không, có hay hiện “Đang chờ Watch” không.
     - Số “trễ” có đúng không: quay phim cả cổ tay lẫn màn iPhone, vung một cú, đếm giây tới lúc đường vẽ nhô lên. Số có chữ “khoảng” nghĩa là đồng hồ hai máy lệch nhau hay đường truyền chậm; ghi lại có hay gặp không.
     - Đổi nhịp lúc Watch đang ghi: đóng màn, đổi trong Cài đặt, mở lại. Độ trễ phải đổi theo.
   - Đo độ trễ lên web, ở nhịp 0,2 giây: đăng nhập trên iPhone và trên trang web, mở Xem trực tiếp, vung 20 cú, có lúc vung liền tay không nghỉ. Quay phim cả người vung lẫn màn hình web để đếm giây; phải trong 3 giây.
   - Cùng lúc đọc các dòng `live speed`, `live name` trong `log.txt` của buổi hoặc trong app Console trên Mac (`cloud`): mỗi cú có số giây từ đỉnh vung tới lúc gửi và tới lúc máy chủ nhận. Số này gồm cả độ lệch giờ giữa Watch và iPhone.
   - Gửi sang iPhone (trang Đồng bộ trên Watch; luật đã có test, đường truyền thật thì chưa thử):
     - Các buổi cũ đang kẹt ở “Chờ iPhone xác nhận”: cài bản mới lên cả hai máy, mở trang Đồng bộ cạnh iPhone. Chừng vài giây phải thành ✓ mà không gửi lại từ đầu.
     - Đóng hẳn app iPhone, để iPhone khoá, bấm Đồng bộ trên Watch: phải có câu trả lời trong 30 giây. Hay ra “iPhone chưa trả lời” thì ghi lại, kèm iOS bản nào.
     - Phần trăm có tăng đều trong lúc gửi `jolts.tjlt` không, hay đứng rồi nhảy. Số phút còn lại có gần đúng không.
     - Đang gửi thì mang Watch ra xa vài phút rồi quay lại: thẻ đổi sang “Chưa nối iPhone” rồi tự gửi tiếp, buổi cuối vẫn đủ mẫu.
     - Ghi hai buổi lúc iPhone ở xa rồi mang lại gần: buổi mới hơn phải xong trước.
     - Xoá một buổi trên iPhone khi Watch chưa gửi xong: Watch phải thành ✓, iPhone không hiện lại buổi ấy.
     - Xoá app trên iPhone, cài lại, bấm Đồng bộ trên Watch: các buổi Watch còn giữ phải sang lại.
     - Làm đầy bộ nhớ iPhone tới dưới 200 MB: Watch phải báo “iPhone hết chỗ trống”. Dọn rồi bấm Đồng bộ: gửi tiếp.
   - Từ chối đọc nhịp tim rồi ghi: mọi thứ khác phải như thường.
   - Cú giật (chưa thử trên máy thật, cần thử trước mọi thứ dựa vào đường cổ tay và nhóm cú): 20 cú có bóng và 20 cú vung không bóng, xem cỡ giật ở 100 mẫu/giây. Có bóng mà chỉ 2–4 g thì Apple làm mượt gia tốc: phải hạ `snap_min_g` (SPEC mục 4).
   - Gia tốc 800 mẫu/giây (chưa thử trên máy thật), Watch Series 8, Ultra trở lên. Đọc `motion/jolts.tjlt` bằng `tennis_tracking.jolts`, đo: có đủ nhịp vung như `manifest.json` ghi không; tần số thật; trần đo; giờ của nó và của 100 mẫu/giây có khớp dưới 5 ms không (so chỗ giật trong hai luồng).
   - Cùng Watch ấy, ghi 60 phút có và 60 phút không có luồng 800 mẫu/giây: pin tụt bao nhiêu mỗi bên, 100 mẫu/giây có thêm khoảng trống không. Tốn pin rõ rệt hay làm mất mẫu thì bỏ dòng `catchJolts` trong `Recorder.swift`.
   - Watch đời cũ không có cảm biến ấy: buổi phải ghi như thường, `manifest.json` không có `jolts`.
   - Tay lấy từ Cài đặt của iPhone: đổi cả hai tay trong Cài đặt, bấm Start trên Watch khi iPhone ở xa, gửi buổi về: buổi phải mang hai tay vừa chọn. Watch không được báo gì về tay.
3. Trên sân, phép thử quyết định: đeo ở tay cầm vợt, đánh 10 cú thuận rồi 10 cú trái. Đếm riêng ba loại lỗi: sót cú, “chưa rõ loại”, gọi sai.
   - Đúng từ 18 trên 20: đi tiếp.
   - Đúng 11 tới 17: đánh thêm 20 thuận, 20 trái, rồi tính gộp cả 60 cú. 20 cú quá ít để kết luận.
   - Đúng tới 10, hoặc thuận và trái đổi chỗ cho nhau: dừng. Trước khi nghi model, xem lại tay cầm vợt và tay đeo Watch ở Cài đặt của app trên iPhone: app chỉ tin hai mục ấy.
4. Một buổi 20 phút có quay, vỗ tay đầu, giữa, cuối. Đứng yên vài giây đúng giữa vạch cuối sân rồi xem chỗ đứng trên bản đồ: lệch bao nhiêu, về phía nào.
   - Làm lại với máy ở lưới, cao 2 m rồi 3 m: đứng yên ở vạch cuối, sau vạch 1 m, 2 m. Số trong SPEC mục Chỗ đặt máy là mô phỏng. Xem cả việc app có tìm ra người cao 15% khung hình không.
5. Kiểm việc chấm kết quả từ video: một người đứng cạnh sân ghi kết quả thật của 100 cú thuận tay. Hôm sau bạn chấm 100 cú ấy từ video. Đi tiếp khi “Không rõ” dưới 10%, khớp với người đứng sân từ 90%, và mất dưới 10 phút. Bóng ở vạch xa chỉ cỡ hai điểm ảnh, nên đây là chỗ dễ hỏng nhất. Phép thử này làm được bằng app Camera, chưa cần cài app.
6. Những chỗ máy giả lập không thử được: có cuộc gọi đến khi đang quay; Watch ghi 90 phút, tắt màn hình; đóng hẳn app iPhone khi Watch đang gửi; phân tích một buổi 90 phút mất bao lâu, máy nóng tới đâu.
   - Quay tiết kiệm (mục 9). Chưa thử xong thì đừng bật cho buổi không quay lại được.
   - Bấm Stop rồi khoá máy ngay, mở lại: chấm xanh, chấm cam ở góc màn phải tắt, tức camera và micro đã tắt hẳn.
   - Xuất một đoạn rồi lưu vào Ảnh: máy phải hỏi quyền thêm ảnh rồi lưu được, app không bị tắt.
   - Quay xong, xem lại một cú: tiếng phải ra loa ngoài, không ra loa thoại. Đang nghe nhạc mà mở camera: sau khi quay, nhạc có tự phát tiếp không.
   - Màn tự tối lúc có cảnh báo: đang quay, màn đã đen, tắt app trên Watch. iPhone phải kêu và rung, màn vẫn đen, có một dòng chữ mờ; chạm thì thấy cảnh báo đỏ.
   - Khoá iPhone khi đang xem trực tiếp vài phút rồi mở lại: hình chạy tiếp, có báo đoạn hở, file phần đã lỡ tới đủ.
   - Tắt hẳn app Watch giữa buổi xem trực tiếp: iPhone phải báo “Đang chờ Watch ghi tiếp”, không sang màn kết thúc. Mở lại app Watch: hình chạy tiếp, vẫn một buổi. Stop trên cổ tay thì iPhone phải kết thúc ngay, và Watch còn nút “Ghi tiếp”: bấm rồi thì Watch phải ghi tiếp chứ không tự dừng, mở lại màn xem trực tiếp phải thấy hình.
   - Tạm dừng: bấm giờ từ “Quay tiếp” tới khung hình đầu (giờ đầu của `frames-2.tfrm`); hình trước và sau có nét như nhau không; có cuộc gọi, khoá máy, rời app lúc đang tạm dừng thì camera phải vẫn tắt.
   - Từ Watch: Tạm dừng trên iPhone, đi xuống cuối sân, bấm “Quay tiếp” trên Watch; đo bao lâu thì Watch rung báo đã quay. Khoá màn hình iPhone rồi bấm lại: Watch phải nói vì sao chưa quay. “Dừng cả hai” khi iPhone đang quay, đang tạm dừng, đang khoá, và khi đứng quá xa.
   - Tạm dừng hai lần rồi Stop: ba đoạn phải ghép thành một, cú và video khớp ở cả ba. Báo “khác” thì xem `log.txt`.
   - Máy bị xê dịch (mọi ngưỡng còn là giả định; `log.txt` ghi từng lần so, dòng `place:`, kèm số điểm ảnh):
     - Để yên 30 phút lúc nắng đổi và có người chạy qua: đếm số lần báo nhầm. Bấm “Vạch vẫn khớp” rồi xem chỗ đứng có đủ không.
     - Cúi máy 0.5°, 1°, 2° (đo bằng app Thước đo), rồi xoay ngang chừng 2°: bao lâu thì báo, giờ báo có đúng không, Watch có rung không.
     - Chân máy ngoài gió 10 phút: số dòng `place:` trong `log.txt`.
     - Tạm dừng, không chạm máy, quay tiếp: không được báo. Tạm dừng, dời máy, quay tiếp: phải báo từ lúc tạm dừng.
     - Đánh dấu vạch, Stop, hôm sau đặt lại máy: vạch cũ có được mời không, “Chỉnh lại” nhanh hơn kéo từ đầu bao nhiêu.
     - Kéo vạch ở 1× và 0,5×, và trên video: kéo bốn chấm gần đúng, bấm Dùng vạch này. Đếm bao nhiêu lần app hút được vào sơn, vạch vàng có trùng vạch sơn không, có lần nào hút sai không. Bấm giờ từ lúc bấm tới lúc vạch hiện. Thử cả sân đất nện hay sân có vạch môn khác nếu có.
     - Chỗ đặt: kéo hình iPhone trên sân nhỏ bằng ngón tay, có trúng chỗ muốn không, trang có bị cuộn theo không; ở phần giới thiệu, kéo ngang có lật sang trang khác không. Đặt máy sau giữa vạch cuối, bên hông, cạnh lưới: vạch vẽ sẵn có gần vạch thật không, câu nói về chỗ ấy có đúng không.
     - Hình không thấy hết sân: máy sau góc 3 m, xoay để một góc bị cắt. Kéo chấm ấy ra nền đen: có dễ không, mất bao lâu, vạch vàng có trùng không; app nói thiếu góc nào có đúng không. Đứng ở hai chỗ đã đo bằng thước rồi so với bản đồ. Làm cả ở 1× và 0,5×.
     - Thêm nửa sân đối thủ: vạch nửa sân mình có bị lệch đi không, lúc chấm app phóng vào chỗ bóng rơi có đúng hơn không.
     - Mở lại vạch cũ khi máy chưa dời, rồi khi đã xoay chừng 1°: nút chính có đổi từ “Vẫn khớp” sang “Chỉnh lại” không.
     - Lần đầu mở camera trên máy thật có hỏi quyền chuyển động không.
   - Ghi tiếp buổi này sau 5 phút và 29 phút, cả khi app Watch đã đóng.
   - 120 phút có hai lần tạm dừng: pin tụt bao nhiêu, máy nóng tới đâu, so với quay liền.
   - Quay một buổi không cần Watch: xem đoạn có bóng, xuất một đoạn và cả buổi, rồi bỏ các lúc nghỉ.
   - Bấm giờ từ lúc Stop tới lúc Watch báo “iPhone đã có đủ”, rồi tới lúc iPhone phân tích xong.
   - “Xuất cho máy tính” nhiều buổi, gửi sang máy tính, thả vào Tennis Dashboard.
   - Chấm 60 cú bằng cách chỉ bấm cú hỏng: có hiểu lúc nào nút đang ghi cho cú trước không, có cú hỏng nào lọt vào nhóm “còn lại đã vào” không.
7. Đạt thì thử thêm khoảng 8 người, ít nhất 2 người thuận trái. Sửa nhãn cú gọi sai, nhất là vô-lê và cú cắt, rồi dạy thêm theo `analysis/README.md`.
8. Chấm kết quả từng cú thuận tay. Câu “tôi hỏng khi nào” cần 240 cú dùng được trong ít nhất bốn buổi, và thường phải tới 480 cú mới thấy khác biệt. Trừ cú không rõ kết quả, không rõ chỗ đứng, để đủ 240 cú phải chấm chừng 600 cú ở nửa sân gần máy; cú ở nửa sân xa không tính. Buổi nào chấm chưa tới 80% số cú có hình thì không được tính.
9. Quay tiết kiệm, theo thứ tự:
   - Chỉnh tiếng, chưa cần quay: bật “Tiết kiệm pin và dung lượng”, đặt máy cách biên sân 3 m, nhìn bảng nhận diện. Đánh 20 cú, rồi thử tiếng dễ nhầm: vỗ tay, dậm chân, nói to, đập bóng xuống sân, bóng sân bên. Kéo “Độ to tối thiểu” và “Chắc chắn là tiếng tennis” tới khi bắt đủ cú mà ít nhầm nhất. Ghi lại hai số ấy để làm mặc định.
   - Độ đúng: tắt “Giảm hình lúc nghỉ” và “Giảm số hình khi sân trống”, đánh 20 phút. Đối chiếu video với `log.txt` (dòng `sign:`, `no ball:`, `play begins`, `play is over`): từng nguồn sót mấy pha, báo nhầm mấy lúc nghỉ. Còn sót pha thì chưa bật giảm hình.
   - Đường bóng: đặt máy đứng yên, đánh dấu vạch, đánh 10 phút rồi nghỉ 5 phút. Cộng các dòng `flights:` trong `log.txt`. Lúc nghỉ vẫn nhiều `ball`: siết ngưỡng ở `BallPath`. Lúc đánh ít `ball` mà nhiều `slow`, `jerky`, `lifted`: nới đúng ngưỡng ấy. Cầm máy lên quay cái bàn: không được có vệt vàng, bảng nhận diện ghi lý do.
   - Đèn: quay dưới đèn đã làm hình nhấp nháy, ở 30 rồi 60 hình/giây, cả hai ống kính. Hình xem trước và video đều phải hết nháy; tay và vợt lúc vung có nhoè quá không. Rồi đổi Tốc độ màn chập sang 1/240, 1/500 ngay trên màn camera: hình tối đi, nháy lại tới đâu, vợt nét hơn bao nhiêu.
   - Pin: cùng máy, cùng chỗ, cùng mức pin lúc đầu, mỗi kiểu 20 phút. Ghi pin tụt, độ nóng, cỡ file.

     | Lần | Hình mỗi giây | Màn hình | Tiết kiệm |
     |---|---|---|---|
     | 1 | 60 | sáng | tắt |
     | 2 | 60 | đen | tắt |
     | 3 | 30 | đen | tắt |
     | 4 | 30 | đen | bật, tắt “Bằng hình” |
     | 5 | 30 | đen | bật, có “Bằng hình” |
     | 6 | 30 | đen | bật, sân trống |

     - Lần 5 tốn hơn 4 rõ rệt mà không bắt thêm pha nào: đặt “Bằng hình” mặc định tắt.
     - Lần 6 không đỡ hơn 4 rõ rệt, hoặc có cú bị quay ở FPS thấp: đặt “Giảm số hình khi sân trống” mặc định tắt.
   - Lúc giảm hình đang bật: có cuộc gọi đến, rời app, Stop giữa buổi. Phim phải mở được, đủ hai phút cuối, hình và tiếng khớp.
   - Ô “Đang lưu … hình/giây” lúc quay: so với số khung thật trong `frames.tfrm` ở ba lúc: đang đánh, đang nghỉ, sân trống. Máy nóng thì có hiện “máy không kịp” không.
   - Để sân trống hơn một phút, vẫn có tiếng nói chuyện hay bóng sân bên: `log.txt` phải ghi `the court is empty, 2 fps`, và bảng nhận diện hiện chừng 2 hình/giây. Hiện nhiều hơn là camera không nhận mức ấy.
   - Đang ở mức ấy thì bước vào: bảng nhận diện phải lên đủ hình trong khoảng một giây. Xem hình lúc đổi có bị đen, nhoè hay giật không.
