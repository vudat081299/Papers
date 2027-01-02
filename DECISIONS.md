# Quyết định có đánh đổi

Chỉ ghi khi đã chọn giữa nhiều phương án và phương án được chọn có cái giá phải trả. Luật thường thì ghi ở `CLAUDE.md`.
Khuôn: **Chọn** · **Phương án khác** · **Được** · **Mất** · **Xem lại khi**. Đổi quyết định thì sửa mục cũ, đừng thêm mục mới bên cạnh.

## 1. Content nằm ở JSON, tách khỏi HTML và JS

- **Chọn**: chữ ở `data/*.json`, kit dựng ra lúc mở trang.
- **Phương án khác**: viết thẳng trong HTML; viết Markdown.
- **Được**: sửa chữ không đụng code, sửa code không phải đọc chữ; mọi trang dùng chung một cách trình bày; kiểm tự động được.
- **Mất**: phải mở qua HTTP, `file://` không chạy; không có JavaScript thì không có chữ; phải học cú pháp khối.
- **Xem lại khi**: cần máy tìm kiếm đọc được chữ của trang mà không chạy JavaScript.

## 2. Không build, không framework

- **Chọn**: HTML, CSS, JS thường; GitHub Pages phục vụ thẳng thư mục.
- **Phương án khác**: React, Astro hoặc một bộ sinh trang tĩnh.
- **Được**: không phải cài gì, không có bản build cũ hay phụ thuộc hết hạn; mở file nào ra là đúng thứ đang chạy.
- **Mất**: phải tự viết và tự nuôi component; thanh trên, chân trang lặp lại ở từng file HTML.
- **Xem lại khi**: phần khung lặp lại phải sửa ở nhiều trang quá thường xuyên.

## 3. UI Kit gom vào một thư mục `common/ui/`

- **Chọn**: component, khuôn, trang mẫu, công cụ của kit nằm chung một thư mục, chép đi là dùng được.
- **Phương án khác**: để trang mẫu, khuôn, công cụ rải ở gốc repo; tách kit thành repo hay gói npm riêng.
- **Được**: đưa cho người khác chỉ là chép một thư mục; agent chỉ cần đọc một chỗ.
- **Mất**: địa chỉ trang mẫu dài hơn, địa chỉ cũ phải chuyển hướng bằng `404.html`; kit ở nhiều repo thì phải tự chép bản mới.
- **Xem lại khi**: có từ hai repo trở lên cùng dùng kit.

## 4. Làm và push thẳng trên `main`

- **Chọn**: mọi phiên commit và push vào `main`, không nhánh, không pull request.
- **Phương án khác**: mỗi việc một nhánh, gộp qua pull request.
- **Được**: không có nhánh cũ lệch nhau, sửa xong là lên trang ngay.
- **Mất**: lỗi lọt qua thì trang thật hỏng ngay; không có bước duyệt.
- **Xem lại khi**: có thêm người cùng sửa.

## 5. Gate nhẹ trước commit, không CI

- **Chọn**: hook của agent chạy lint tĩnh khoảng một giây, chỉ trên code mới hoặc vừa đổi, cộng kiến trúc của page mới. Đo trên trình duyệt (`tools/check.cjs`) chạy tay khi cần.
- **Phương án khác**: hook lint cả repo; bắt đo đủ trên trình duyệt trước mỗi lần push; chạy CI trên GitHub.
- **Được**: không làm chậm việc, không bị chặn vì lỗi cũ của file khác; lỗi cú pháp, link hỏng, content lẫn vào code, page mới sai chỗ bị chặn chắc chắn.
- **Mất**: lỗi chỉ thấy khi chạy (tràn ngang, lỗi console) phụ thuộc vào việc có nhớ chạy `check.cjs`; commit ngoài Claude Code không qua hook;
  lỗi đã nằm trên `origin/main` không ai nhắc cho tới khi chạy lint không cờ.
- **Xem lại khi**: lỗi hiển thị lọt lên trang nhiều lần.
- Ngoại lệ: app của `tennis-tracking/` build và thử trên máy Mac của GitHub, vì không có cách nào khác.

## 6. Hidden Curriculum dạy tư duy, không dạy luật

- **Chọn**: mỗi mục là một nguyên lý kèm cơ chế, bằng chứng, giới hạn, nhãn độ tin và dòng “Usually learned after”.
- **Phương án khác**: danh sách luật, điều cấm, thủ tục; bài kể chuyện.
- **Được**: dùng lại được ở nhiều tình huống; không cũ theo từng nghị định.
- **Mất**: người cần thủ tục cụ thể phải tra chỗ khác; điều hiển nhiên không có trên trang.
- **Xem lại khi**: một quy định trái trực giác mà làm sai thì mất lớn; khi ấy viết thành một câu việc cần làm.

## 7. Phép tính của Tennis Tracking viết hai lần, Swift và Python

- **Chọn**: `TennisCore` (Swift) chạy trong app, `analysis/` (Python) chạy trên máy tính; hai bên cùng phải ra đúng đáp án trong `fixtures/`.
- **Phương án khác**: chỉ Swift; chỉ Python trên máy chủ; một lõi C++ dùng chung.
- **Được**: app chạy không cần mạng, video không rời điện thoại; EDA và dạy model dùng công cụ quen của Python; một bên sai thì bên kia lộ ra ngay.
- **Mất**: đổi thuật toán phải sửa hai chỗ và sinh lại đáp án.
- **Xem lại khi**: có thêm nền tảng thứ ba (Android) cần cùng phép tính.

## 8. Model loại cú của Tennis Tracking không dựa vào hướng trục cảm biến

- **Chọn**: đưa vào lực riêng còn cả trọng lực; khi dạy, xoay mỗi đoạn theo một hướng ngẫu nhiên; người thuận trái được lật gương về tay phải.
- **Phương án khác**: giữ nguyên trục của bộ dữ liệu; đo một phép đổi trục từ cảm biến của họ sang Apple Watch.
- **Được**: dữ liệu ghi bằng cảm biến khác dùng được cho Apple Watch mà không phải đoán hướng đeo; đeo lệch, đeo ngược vẫn nhận ra.
- **Mất**: bỏ đi thông tin về hướng cổ tay; phải dạy lâu hơn.
- **Xem lại khi**: có đủ cú ghi bằng chính Apple Watch để dạy riêng.

## 9. Watch ở tay không cầm vợt có model riêng, hỏi mỗi 0.1 giây

- **Chọn**: tay cầm vợt thì tìm đỉnh xoay rồi gọi tên; tay kia thì quét một model khác mỗi 0.1 giây và lấy chỗ chắc nhất. Tay kia không gọi vô-lê, không báo tốc độ vung.
- **Phương án khác**: chỉ nhận đồng hồ ở tay cầm vợt; dạy một model chung cho hai tay.
- **Được**: người quen đeo tay kia không phải đổi tay; tìm ra 88% số cú thay vì ghi “chưa rõ” hết.
- **Mất**: hai cách tìm cú phải giữ khớp ở Swift và Python; điểm tay kia thấp hơn rõ.
- **Xem lại khi**: có bản ghi hai tay bằng Apple Watch.

## 10. “Tôi hỏng khi nào” chỉ tính ở các mốc 240, 480, 960 cú

- **Chọn**: tính lại ở mốc, từ bốn buổi trở lên, khoảng tin cậy chặt hơn 95% và rộng ra khi các buổi khác nhau; chỉ gồm những buổi đã ghi kết quả gần đủ.
- **Phương án khác**: tính lại sau mỗi buổi; một lần duy nhất rồi thôi; coi mọi cú là độc lập, không kể buổi.
- **Được**: chừng 2–7% người chơi thấy một kết luận sai qua bốn mốc, kể cả khi thói quen mỗi buổi một khác; coi mọi cú là độc lập thì tới 26% (mô phỏng).
- **Mất**: phải chờ lâu hơn giữa hai lần trả lời; khác biệt nhỏ cần nhiều cú hơn mới thấy.
- **Xem lại khi**: có vài chục người dùng thật để đo hiệu ứng thường lớn chừng nào.

## 11. Luật dựng page nằm trong skill `build-page`

- **Chọn**: luật và các bước dựng trang ở `.claude/skills/build-page/`; `CLAUDE.md` gốc chỉ giữ luật cốt lõi và lời nhắc dùng skill.
- **Phương án khác**: ghi hết trong `CLAUDE.md` gốc; để trong tài liệu của UI Kit.
- **Được**: chỉ nạp khi dựng trang, `CLAUDE.md` nhẹ; UI Kit chỉ còn là thư viện giao diện.
- **Mất**: agent có thể quên gọi skill; bù bằng luật cốt lõi ở `CLAUDE.md` và lint chặn lúc commit.
- **Xem lại khi**: trang mới nhiều lần sai luật mà lint không bắt được.

## 12. UI Kit phục vụ trang, không phải bộ sưu tập

- **Chọn**: component ngành chỉ thêm khi một trang đang dựng cần nó; trang của ngành thứ hai cần thì mới chuyển lên bộ chung.
- **Phương án khác**: dựng sẵn đủ component cho mọi ngành; mở thêm bộ ngành trước khi có trang.
- **Được**: mỗi component được một trang thật thử; ít thứ phải nuôi, tìm ra nhanh.
- **Mất**: trang đầu tiên của một ngành phải tự dựng component còn thiếu; vài bộ ngành trông chưa đủ.
- **Xem lại khi**: kit được đưa cho người khác dùng, hoặc ba trang liền phải dừng để thêm component.

## 13. Cách vẽ hình: tài liệu trong kit, skill mỏng ở gốc

- **Chọn**: nội dung ở `common/ui/FIGURE-GUIDE.md`; `.claude/skills/ui-kit/` chỉ để tự kích hoạt và chỉ đường.
- **Phương án khác**: ghi hết trong skill; chỉ có tài liệu, không skill; đặt skill trong `common/ui/`.
- **Được**: chép kit đi là có đủ cách làm; agent chưa mở kit vẫn được nhắc, và không dùng nhầm skill thiết kế chung.
- **Mất**: thêm một file phải giữ khớp; chép kit sang repo khác phải nhớ chép cả skill.
- **Xem lại khi**: agent vẫn vẽ hình mà không mở `FIGURE-GUIDE.md`.

## 14. Tài khoản và đồng bộ của app tennis: Supabase

- **Chọn**: một dự án Supabase; app iPhone và trang web gọi thẳng REST, phân quyền từng dòng ở database.
- **Phương án khác**: Firebase; CloudKit của Apple; tự dựng máy chủ.
- **Được**: có sẵn đăng nhập, database, chỗ lưu file, gói miễn phí; không máy chủ riêng, không thư viện; điện thoại Android sau này dùng được.
- **Mất**: dự án miễn phí ngủ khi ít dùng trong 7 ngày; email quên mật khẩu cho người ngoài nhóm phải nối thêm dịch vụ gửi thư.
- **Xem lại khi**: số liệu vượt gói miễn phí, hoặc cần đồng bộ cả video.

## 15. Trang web của app tennis tự tính tám câu hỏi

- **Chọn**: tính bằng JS ngay trên trang, từ bảng cú và đường chạy; chỉ BQ7 (thử nghiệm) lấy kết luận của app.
- **Phương án khác**: tính trên iPhone rồi gửi kết quả; tính trên máy chủ.
- **Được**: file xuất từ trước dùng được ngay; thêm câu hỏi không phải cập nhật app; dữ liệu không rời trình duyệt.
- **Mất**: bốn phần có cả trên iPhone (mất bóng ở đâu kèm lời khuyên, đứng đâu thì hỏng, chạy thì hỏng, cuối buổi đuối) phải viết ba lần, bằng JS, Python, Swift, và giữ khớp qua `fixtures/advice.json`, `fixtures/questions.json`. Các câu còn lại chỉ web có. File gửi lên máy chủ vẫn mang kết luận BQ4, BQ5 theo công thức cũ để app cũ đọc được, không màn nào hiện.
- **Xem lại khi**: đưa thêm câu lên iPhone.

## 16. Đường vung của app tennis là vị trí cổ tay, canh ở lúc giật

- **Chọn**: cộng dồn gia tốc hai lần trong 2 giây quanh cú để ra vị trí cổ tay, đặt mọi cú chồng nhau ở lúc gia tốc giật, chỉ so các cú trong cùng một nhóm.
- **Phương án khác**: vẽ hướng cẳng tay quanh khuỷu; canh theo đỉnh xoay; so cả loại cú không chia nhóm.
- **Được**: thấy được phần đường do vai và thân tạo ra; hai cú đặt lên nhau so được bằng cm; trộn nhiều kiểu đánh không còn thành khác biệt giả giữa cú vào và cú hỏng.
- **Mất**: vị trí chỉ tin được từ 0.4 giây trước tới 0.2 giây sau lúc giật, sai 5–12 cm khi người chơi đang tăng tốc; cần thấy cú giật; chưa đủ cú thì chưa biết có mấy kiểu.
- **Xem lại khi**: có mẫu từ Apple Watch thật, trước hết là cỡ của cú giật.

## 17. Đánh dấu vạch sân: app tennis chỉ cần nửa sân người chơi và không hỏi lại điểm nào

- **Chọn**: người chơi kéo bốn chấm ở nửa sân mình; app hút vạch vào sơn khi thấy rõ, không thì dùng đúng như người chơi kéo. Nửa sân đối thủ là tuỳ chọn. Sai số chỉ để báo.
- **Phương án khác**: kéo bốn góc cả sân rồi xác nhận thêm tới tám giao điểm, lệch quá 8 điểm ảnh thì hỏi lại. Đã dùng: trên điện thoại 8 điểm ảnh chỉ chừng nửa mm, nên app hỏi đi hỏi lại, và hình không thấy hết sân thì kẹt.
- **Được**: đặt máy ở đâu cũng đánh dấu được, miễn thấy nửa sân của mình; không ai bị kẹt.
- **Mất**: không hút được vào sơn thì chỗ đứng kém hơn (mô phỏng, sau góc 0.5×, tay lệch 4 điểm ảnh: 0.40 m thay vì 0.29 m); chấm đặt nhầm vạch thì chỉ có mắt người thấy.
- **Xem lại khi**: có số đo ngoài sân cho thấy app hay không hút được vạch, hoặc chỗ đứng sai nhiều.

## 18. Model tên cú của app tennis không dạy thêm với cú nhẹ biến đổi

- **Chọn**: giữ model dạy trên tín hiệu gốc.
- **Phương án khác**: dạy thêm với cú thật thu nhỏ tốc độ xoay và lực; đã thử hai cách, chấm 3 lần mỗi cách.
- **Được**: F1 cả chuỗi trên tín hiệu gốc giữ ở 0.90; hai cách kia làm giảm 0.011 và 0.016, quá mức cho phép 0.010.
- **Mất**: với tín hiệu thu nhỏ nhất (×0.6 / ×0.5), F1 chỉ 0.61, trong khi hai cách kia được 0.87–0.89.
- **Xem lại khi**: có mẫu thật của người đánh nhẹ.

## 19. Tạm dừng buổi tennis: tắt hẳn camera, ghép phim sau Stop

- **Chọn**: “Tạm dừng” đóng file phim và tắt camera, Watch vẫn ghi; sau Stop các đoạn phim được ghép thành một, không nén lại.
- **Phương án khác**: để camera chạy, chỉ thôi ghi; giữ nhiều file và phân tích từng file.
- **Được**: máy được nghỉ thật; file đã đóng thì app bị tắt cũng không mất; mọi khâu sau vẫn chỉ đọc một phim.
- **Mất**: quay lại chậm chừng 1–2 giây (chưa đo); lúc ghép cần thêm chỗ trống bằng cả phim, thiếu chỗ thì chỉ đoạn dài nhất được phân tích.
- **Xem lại khi**: máy thật cho thấy camera mở lại chậm, hoặc ghép không được.

## 20. Máy quay tennis bị xê dịch: để trống chỗ đứng, không tự sửa vạch

- **Chọn**: từ lúc máy đổi chỗ, app không ghi chỗ đứng cho tới khi người chơi đánh dấu lại vạch.
- **Phương án khác**: dời vạch cũ theo độ lệch đo từ hai ảnh.
- **Được**: không có số sai lặng lẽ lẫn vào câu trả lời.
- **Mất**: người chơi không đánh dấu lại thì các cú sau đó không có chỗ đứng.
- **Xem lại khi**: đo được trên sân thật rằng độ lệch từ hai ảnh đủ chính xác.

## 21. Thể lực trên web chỉ nhận nhịp tim tối đa; hai quãng đường để riêng

- **Chọn**: iPhone gửi một con số nhịp tim tối đa, không gửi năm sinh; quãng đường theo Watch và theo video đứng cạnh nhau, không gộp.
- **Phương án khác**: gửi tuổi; tính sẵn các vùng nhịp tim rồi gửi; lấy trung bình hai quãng đường.
- **Được**: dữ liệu rời máy ít nhất; iPhone và web dùng chung một công thức.
- **Mất**: người chưa có năm sinh trong Cài đặt hay app Sức khoẻ thì chưa có vùng nhịp tim.
- **Xem lại khi**: đo được trên sân thật quãng đường nào đúng hơn.

## 22. Quay tennis tiết kiệm: giảm hình lúc nghỉ theo block một phút, không bỏ hẳn

- **Chọn**: hình chờ trong bộ nhớ tới khi Watch kịp gửi, rồi lúc nghỉ chỉ giữ vài hình mỗi giây; tiếng và giờ giữ nguyên.
- **Phương án khác**: bỏ hẳn lúc nghỉ; quyết định sau vài giây, không chờ Watch; nén lại sau buổi.
- **Được**: phim liền một mạch, đúng thời gian thật; cú của Watch tới muộn vẫn được tính; đoán sai thì còn hình thưa và tiếng.
- **Mất**: chờ tới khoảng 200 MB trong bộ nhớ; app bị tắt đột ngột thì mất tới hai phút cuối.
- **Xem lại khi**: đo trên máy thật thấy không đỡ pin hay dung lượng, hoặc máy hết bộ nhớ.

## 23. Camera của app tennis phơi sáng tối đa 1/100 giây, người chơi đổi được

- **Chọn**: trần 1/100 giây, bằng một nhịp sáng tối của đèn điện 50 Hz. Trong Cách quay đổi được sang 1/240, 1/500.
- **Phương án khác**: mặc định 1/240 giây cho tay vợt nét; để máy tự chọn; cố định một mức, không cho đổi.
- **Được**: quay dưới đèn không nhấp nháy, ở 30 lẫn 60 hình mỗi giây; hình trong nhà sáng và ít nhiễu hơn.
- **Mất**: thêm một lựa chọn phải hiểu; ở mặc định, dưới đèn bóng và tay vợt nhoè hơn 1/240 giây. Nơi dùng điện 60 Hz vẫn có thể nháy nhẹ.
- **Xem lại khi**: máy tìm người, tìm bóng dưới đèn kém đi rõ rệt, hoặc có người dùng ở nước điện 60 Hz.

## 24. Chỗ đặt iPhone ở app tennis: một điểm kéo trên sân, không phải danh sách chỗ

- **Chọn**: người chơi kéo hình iPhone trên sân nhỏ tới chỗ đặt; app suy ra máy nhìn từ phía sau hay phía trước, vẽ sẵn vạch để kéo và nói một câu về chỗ ấy.
- **Phương án khác**: chọn sau góc hay ở lưới, trái hay phải, rồi xoay máy cho trùng khung đứt nét. Đã dùng: người đặt máy ở giữa hay bên hông không có gì để chọn, và khung không khớp.
- **Được**: đặt đâu cũng quay được; bốn chấm bắt đầu gần chỗ đúng.
- **Mất**: không còn khung để canh máy trước khi kéo vạch; chỗ kém vẫn dùng được, chỉ có một câu nhắc.
- **Xem lại khi**: người dùng hay đặt ở chỗ kém, hoặc vạch vẽ sẵn lệch nhiều so với vạch thật.

## 25. Nhiều iPhone một tài khoản tennis: gộp `answers` ngay trên iPhone

- **Chọn**: trước khi ghi, iPhone đọc dòng `answers`, giữ thứ nó không biết, và chỉ ghi khi dòng còn như lúc đọc.
- **Phương án khác**: mỗi iPhone một dòng rồi trang web gộp; tính `answers` trên máy chủ từ mọi buổi.
- **Được**: không đổi bảng, không đổi trang web; iPhone mới không xoá nhịp tim tối đa và thử nghiệm của máy cũ.
- **Mất**: mỗi máy chỉ tính từ buổi của nó, nên `miss`, `fatigue` là của máy có nhiều cú hơn, không phải tổng. Cài lại app rồi thì máy không nhận ra thử nghiệm cũ là của mình để xoá.
- **Xem lại khi**: nhiều người dùng hai máy cùng lúc. Bản xem tải từ web không tính vào `answers`, vì nó đã nằm trong phần của máy có bản ghi gốc.

## 26. Nhớ buổi tennis đã xoá trên web: bảng dấu riêng, trigger ghi

- **Chọn**: xoá hẳn dòng `sessions`; một trigger ghi mã buổi vào bảng nhỏ `removed_sessions`, thêm lại buổi thì trigger bỏ dấu.
- **Phương án khác**: giữ dòng và đánh dấu “đã xoá” ngay trong `sessions`; để trang web gửi thêm một yêu cầu ghi dấu.
- **Được**: số liệu mất thật khi xoá; trang web và app cũ chạy tiếp, không cần cập nhật cùng lúc; không có lúc xoá xong mà chưa ghi dấu.
- **Mất**: trigger không biết ai xoá, nên iPhone phải tự bỏ dấu của buổi nó xoá; chủ dự án phải chạy lại `schema.sql`.
- **Xem lại khi**: muốn xoá trên web thì iPhone cũng xoá theo.

## 27. Buổi tennis tải từ web về iPhone là bản xem, không phải buổi thứ hai

- **Chọn**: cất riêng ở `WebCopies`, chỉ để xem; không gửi lên, không phân tích. Bản ghi gốc tới thì bản xem nhường chỗ.
- **Phương án khác**: dựng lại đủ các file của buổi từ dòng `sessions`; gửi cả bản ghi gốc và video lên máy chủ.
- **Được**: bản thiếu không bao giờ đè bản đủ; máy chủ vẫn nhẹ, không giữ video.
- **Mất**: cài lại app thì không lấy lại được video và số đo gốc; muốn sửa cú của bản xem thì sửa trên web.
- **Xem lại khi**: máy chủ giữ bản ghi gốc.

## 28. Sửa cú tennis ở nhiều nơi: gộp ba bên từng cú, iPhone là nơi viết lại buổi

- **Chọn**: trang web ghi phần sửa vào bảng `stroke_edits`; iPhone có bản ghi gốc lấy về rồi gửi lại buổi. Mỗi iPhone nhớ điều đã khớp lần cuối với máy chủ để biết bên nào vừa đổi. Hai bên đổi khác nhau thì giữ của máy và hỏi người chơi.
- **Phương án khác**: trang web sửa thẳng dòng `sessions`; giờ sau thắng; mỗi lần sửa là một sự kiện giữ mãi.
- **Được**: sửa trên web không mất khi iPhone gửi lại buổi; máy không chạm vào cú thì không đè lên máy vừa sửa.
- **Mất**: phần sửa chỉ vào hẳn buổi khi một iPhone có bản ghi gốc đồng bộ; đổi rồi đổi lại đúng giá trị cũ ở nơi khác thì máy không nhận ra.
- **Xem lại khi**: cần sửa buổi mà không iPhone nào còn bản ghi gốc.
