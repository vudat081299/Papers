# Thiết kế hai app

Bản vẽ chủ trang đã chốt: `design/iphone.jpg`, `design/watch.jpg`. Số trong đó là minh hoạ. File này ghi mỗi màn trả lời câu hỏi nào và luật chung khi vẽ.

## Câu hỏi gốc

“Tôi hay hỏng cú trong tình huống nào, và đổi gì thì hỏng ít đi?” Màn nào không giúp trả lời câu này, hoặc không giúp có đủ dữ liệu để trả lời, thì không nên có. Ngoại lệ duy nhất là Thể lực: nó nằm sau một hàng ở Buổi chơi, không có tab riêng.

| Màn iPhone | Câu hỏi của màn |
|---|---|
| Buổi chơi | Trong 10 giây: buổi vừa rồi ra sao, xem lại cú nào, buổi tới thử gì? Kéo xuống: các buổi trước |
| Đang phân tích | Vừa chơi xong, giờ chờ gì? |
| Một buổi | Tôi đánh gì, hỏng ở đâu? Kéo xuống: đứng đâu thì hỏng, nhịp tim ra sao, vung ra sao? |
| Đoạn có bóng; một buổi quay không cần Watch | Lúc nào có bóng để xem lại, bỏ qua lúc nghỉ? |
| Một cú | Cú này khác các cú cùng kiểu của tôi chỗ nào? |
| Chấm kết quả | Cú này có hỏng không? |
| Trả lời | Tôi mất nhiều bóng nhất ở đâu? Chưa đủ cú: còn thiếu gì mới biết? |
| Thể lực | Tôi đã chơi bao lâu, tim đập ra sao, đi bao xa: buổi này, 7 ngày, 30 ngày? |
| Tài khoản | Số liệu của tôi đã lên web chưa, và tôi gửi những gì? |
| Tập | Lượt này đánh cách nào? Xong: đổi cách đánh có đỡ hỏng không? |
| Xem trực tiếp | Cú vừa đánh là gì, vung nhanh cỡ nào? Đọc được khi đưa máy cho người khác hay chiếu lên tường. Bấm Stop rồi: đánh mấy cú, loại gì, đã nhận đủ chưa? |
| Xem trực tiếp, dòng trên đường vẽ | Hình đang chậm hơn thật bao lâu? Số cú, tên cú hiện đúng lúc đường vẽ tới cú ấy; nhịp tim hiện ngay |
| Xem trực tiếp, dòng về web | Người đang mở trang web có thấy không? Thiếu đăng nhập thì bấm vào dòng ấy |
| Chuẩn bị quay, đang quay | Máy đã đặt đúng chưa, còn đứng đúng chỗ không? Hai máy có đang ghi không? |

Watch lo ghi đủ dữ liệu, không trả lời: không có tỷ lệ hỏng, chỗ đứng, kết quả thử giữa chừng. Nó nói rõ có video hay không: dưới nút Start là “Có video” hoặc “Không video”, 15 giây đầu của buổi ghi một mình cũng vậy.

Chữ trên Watch:

- Mỗi dòng nhỏ là một biểu tượng kèm một hai chữ (`DialNote`), không câu.
- Dòng nhỏ giữ chỗ cả khi trống, nút không đổi cỡ: đổi trạng thái thì không gì xê dịch.
- Hình tròn bên trong vòng buổi chơi, như quả bóng sau khi Mark, đứng đúng tâm vòng; chữ treo bên dưới, không đẩy hình lệch lên.
- Lỗi trên Watch chỉ hiện tên. Nghĩa là gì, sửa ra sao thì iPhone nói (`WatchTroubles`), từ các thông số Watch gửi sang. Chỉ lý do Watch không ghi được mới có cả câu ở trang Chi tiết, vì lúc ấy có thể không có iPhone.

Trang Đồng bộ trên Watch trả lời một câu: iPhone đã có đủ chưa, chưa thì vì sao.

- Một thẻ `TransferCard` nói chung cho mọi buổi: tên trạng thái đậm, thanh tiến độ nếu đang gửi dở, một dòng nhỏ.
- Một nút “Đồng bộ” cho mọi buổi, chỉ có khi không gửi, không hỏi. Không có nút riêng cho từng buổi.
- Hàng chỉ có ngày giờ và một dấu: phần trăm, “Chờ”, “…” khi đang hỏi, ✓. Chạm vào thì mở buổi; nút xoá ở đó, khi iPhone đã nhận đủ.
- Nói đúng lý do đang dừng: chưa nối, iPhone chưa mở khoá, chưa có app, hết chỗ, không trả lời. Đừng bảo để gần khi lý do là chuyện khác.
- iPhone có đủ thì rung nhẹ một lần cho cả lượt, không rung cho từng buổi.
- Chưa đo được tốc độ thì chỉ ghi phần trăm, không đoán số phút.

Danh sách trên Watch (Đồng bộ, Buổi, Chi tiết): hàng là `cardRow()`, chữ cách mép trái `Space.l`; tên đậm, giá trị xám ở dưới; biểu tượng nhỏ và đậm, sát chữ (`.labelStyle(.row)`).

## Luật chung

- Lời nhắc trên màn quay: một dòng ngắn nói chuyện gì xảy ra (“iPhone đang nóng”, “Máy đã bị xê dịch”). Không lý do, không giờ giấc, không cách sửa; cách sửa là nút.
- Mọi video, ảnh chụp, hình camera bo góc nhẹ bằng `roundedPicture()`, có lề hai bên. Chỉ hình camera phủ kín màn lúc quay ngang là không bo. Không tự `clipShape` ở từng màn.
- Một màn một câu trả lời, to nhất màn. Một nút chính.
- Đầu Buổi chơi: mỗi loại cú một hàng, tối đa ba, chấm đậm là buổi này, chấm nhạt là các buổi cùng bài tập. Chưa chấm thì hàng là tốc độ vung. Rồi ba cú nên xem kèm lý do, rồi một điều để thử. Vòng buổi chơi nằm ở phần các buổi trước.
- Bốn chữ: Stop trên iPhone kết thúc buổi ở cả hai máy, Stop trên Watch hỏi “Dừng cả hai” hay “Chỉ dừng Watch”; Tạm dừng chỉ tắt camera iPhone; Quay tiếp mở lại camera sau Tạm dừng; Ghi tiếp mở lại buổi đã Stop. Câu hỏi của nút Stop thì trả lời “Không dừng”, không dùng “Ghi tiếp”. Tạm dừng là màn tối, không phải màn báo động; trên Watch, nút Quay tiếp thay chỗ nút Mark, chạm chỗ khác vẫn là Mark.
- Máy bị xê dịch là lời nhắc, không phải báo động: vẫn quay, một nhãn “Máy đã bị xê dịch”, rồi hai nút nhỏ “Vạch vẫn khớp” và “Đánh dấu lại vạch”, ngang hàng nhau. Chỗ đứng từ lúc ấy để trống; không bao giờ hiện chỗ đứng app không chắc.
- Vạch cũ luôn vẽ lên hình đang thấy và hỏi “Vẫn khớp” hay “Chỉnh lại”. App không tự dùng. App thấy vạch cũ lệch thì “Chỉnh lại” lên làm nút chính.
- Đánh dấu vạch chỉ có một cách: kéo bốn chấm của nửa sân mình, vạch chạy theo tay. Nửa sân đối thủ là tuỳ chọn, một nút dưới hình. Chấm ngoài hình thì kéo ra nền đen quanh ảnh. Kéo ở đâu cũng được, chấm gần nhất đi theo, nên ngón tay không che chấm.
- Tay người không chuẩn tới từng điểm ảnh: app không hỏi lại điểm nào và không từ chối vạch nào. App hút được vạch vào sơn thì vẽ ra cho người chơi xem, kèm “Dùng vạch này” và “Kéo lại”; không hút được thì dùng vạch của người chơi.
- Hình thiếu một phần chỗ hay đánh thì một câu nói hậu quả và cách sửa, không chặn.
- Thể lực: số không có là dấu – kèm lý do; vùng nhịp tim một màu từ nhạt tới đậm, không vùng nào là tốt hay xấu; hai quãng đường luôn để riêng.
- Tỉ lệ vào sân luôn đi kèm tên loại cú, không bao giờ gộp nhiều loại.
- Cột của biểu đồ đếm có số 0 vẫn là một vạch mỏng, cùng màu với cột.
- Không có biểu đồ hỏng theo phút. Chỗ đứng đi kèm phần cú hỏng ở từng vùng.
- Chấm: chỉ bấm cú hỏng, cuối cùng người chơi xác nhận các cú còn lại đã vào. App không tự ghi cú nào. Bật VoiceOver hay máy đứng trước mặt người chơi thì bấm từng cú; các loại cú khác cũng vậy.
- Mọi video: chạm là dừng hoặc chạy, kéo ngang trên hình là tua, giữ ngón tay là chạy 2× cho tới khi nhấc. Video dài có thêm thanh tua dưới hình; đang chạy mà tua thì thả tay là chạy tiếp.
- Clip mới bắt đầu 2 giây trước cú, nên tới lúc bóng được đánh, bấm là chấm cho cú trước, và nút nói rõ điều ấy. Sau đó mới là cú đang xem.
- Mỗi lần ghi, một cú hay cả nhóm, đều hiện lại bằng chữ kèm Hoàn tác. Mở câu hỏi hay menu thì clip dừng, câu trả lời thuộc về cú lúc mở.
- Chỗ đặt máy là một điểm người chơi kéo tới trên sân nhỏ, đâu quanh sân cũng được, áng chừng thôi. Không bắt chọn góc hay cột. Mỗi chỗ nhiều nhất một câu: điều quan trọng nhất cần biết ở đó. Chỗ nên đặt là chỗ hình iPhone đứng sẵn.
- Trái phải trong lúc kéo vạch gọi theo hình. Chỗ đứng kém tin thì nói ngay cạnh số, không giấu.
- Máy xoay ngang: nền, đỉnh xanh và trang bên dưới phủ tới hai mép máy, chữ và nút đứng trong vùng không bị tai thỏ che. Dòng đầu cách mép trên ít nhất `Space.l`.
- iPhone: đỉnh màn xanh rất đậm chứa câu trả lời hoặc hình chính, dưới là trang xám ấm. Dùng `HeroPage`, `PagePart`; thẻ không viền chỉ dùng cho các hàng (`CardFrame`).
- Danh sách và cài đặt làm như Cài đặt của iPhone, Telegram: tiêu đề nhóm đứng ngoài thẻ, các hàng trong thẻ lùi vào so với tiêu đề; dấu trắng trên ô màu thành một cột, chữ thành một cột, đường kẻ bắt đầu từ cột chữ; giá trị đang có màu xám ở cuối hàng; lời giải thích dưới thẻ.
- Trong một hàng chỉ có ba kiểu chữ, không lẫn nhau: tên đậm; một điều nói về nó, chữ thường màu xám, ở dòng dưới; giá trị màu xám ở cuối hàng. Cần nói hơn thế thì để ở trang hàng ấy mở ra.
- Các câu trả lời khác: hàng là tên ngắn (“Hỏng khi chạy”) và câu trả lời; còn thiếu thì số đang có trên số cần ở cuối hàng. Câu hỏi đầy đủ, hình và lời dặn nằm ở trang của câu ấy.
- Màn Cài đặt: cái gì phải gõ hay có nhiều mục thì nằm ở trang con, hàng chỉ nói tên và giá trị.
- Buổi thiếu Watch hoặc thiếu video: nhãn “No Watch”, “No Video” (`DataTags`), không viết câu. Trang một buổi có mục Data với nhãn của cả hai máy, đứng đầu trang khi thiếu, cuối trang khi đủ. Ở đỉnh màn chỉ hiện nhãn của cái thiếu; trong danh sách buổi, cái thiếu chỉ là một hình nhỏ cạnh đám mây. Trang web dùng cùng chữ.
- Hàng của một buổi trước (`SessionRow`) luôn ba dòng như nhau: ngày và số cú; bài tập và số phút; rồi một điều đáng nói nhất, việc đang chờ hoặc kết quả, với các hình nhỏ ở cuối dòng. Không nhãn có nền.
- Bản xem tải từ web: nhãn “Từ web” thay cho “No Video”, trong danh sách là hình đám mây có mũi tên xuống; mục Data đứng đầu trang với `CopyNotice`. Lời riêng cho bản này chỉ nằm ở `CopyWords`. Không nút, menu nào sửa được; loại cú là chữ, kết quả là `OutcomeTag`.
- Máy này và web ghi khác nhau: `Notice(.warning)` ngay dưới tên cú, hai nút `.text` bên dưới, như câu hỏi về tay. App giữ bản của máy này tới khi người chơi chọn, nên không hộp thoại nào chặn đường.
- Không nền trắng tinh, không nền hay nút xanh lá vừa. Nút chính xanh rất đậm; trên nền tối thì trắng.
- San hô là cú hỏng, xanh ngọc là cú vào, hổ phách là cảnh báo, vàng bóng tennis là cú đã Mark, đỏ chỉ dùng cho việc quay.
- Trên dải đoạn có bóng, xanh ngọc là lúc có bóng, xám là lúc nghỉ còn trong video.
- Màu không bao giờ là dấu hiệu duy nhất: hỏng có dấu ×, sọc, hoặc khe hở.
- Đang quay mà có nhiều điều cần nói thì xếp theo: việc phải làm, cảnh báo, máy bị xê dịch, rồi mới tới bảng nhận diện.
- Màn quay yên ổn luôn có số hình đang lưu: dòng to là số đang lưu, dòng nhỏ là số đã cài và lý do nếu ít hơn (`RateNote`). App tự giảm thì chữ màu bóng, máy không kịp thì hổ phách.
- Tính năng mới không thêm kiểu ô mới lên màn quay: lỗi của Watch nằm trong chính nhãn “Watch đang ghi” (`WatchNote`): lỗi nhẹ chỉ thêm một dấu nhỏ, lỗi làm hỏng buổi ghi thì nhãn đổi chữ, chạm mới mở lời giải thích và cách sửa; điều cần biết khác là một `FieldPill`, việc bấm được là một nút `fieldGlassCompact`. Màn quay yên ổn chỉ có đồng hồ, nhãn Watch, số hình đang lưu, nhãn pin, nút vạch sân và ba nút dưới cùng.
- Bảng nhận diện (`SensePanel`), và công tắc của nó ở Cách quay: chỉ có khi bật tiết kiệm. Trước Start và đang quay đều thu thành một nhãn (`SenseNote`), chạm mới mở cả bảng. Chữ nhỏ trên nền tối, dòng nào đang thấy thì chữ màu bóng. Khung người và đường bóng vẽ thẳng lên hình.
- Màn đen lúc quay: không viền, không nền màu, nhiều nhất một dòng chữ mờ: cảnh báo nếu có, không thì dòng của bảng nhận diện khi bảng đang bật. Cảnh báo không giữ màn sáng; chỉ camera đã ngừng quay mới hiện cảnh báo lớn. Chạm lần đầu chỉ bật sáng, lúc ấy cảnh báo hiện đầy đủ. Trước khi tối, màn quay đã nói: màn tối vẫn quay, đừng khoá máy.
- Trang Cách quay trong Cài đặt: người chơi chỉ thấy vài mục chính, các số để dò chỉnh nằm sau “Chỉnh kỹ hơn”. Mở từ màn camera thì hiện hết.
- Chữ trên hình camera luôn có nền tối: chữ trắng trên trời sáng không đọc được ngoài nắng.
- Vòng buổi chơi (`SessionRing`) là hình chung của hai máy: mỗi vạch một phút, đầu san hô là cú hỏng đã chấm. Phần giờ chưa chơi luôn là các chấm mờ, kể cả vòng nhỏ cạnh tiêu đề: buổi ngắn mà thiếu chấm thì chỉ còn một vạch lơ lửng. Vòng nhỏ cao bằng hai dòng chữ cạnh nó, hai phút chung một vạch để các vạch không dính nhau.
- So một cú với các cú khác: chỉ với **nhóm** của nó (cổ tay đi cùng một đường, SPEC mục 7), không với mọi cú cùng loại. Cú cùng nhóm trước đó: đường mảnh, xám, tối đa 5; “hay gặp” là dải xám nhạt, một nửa số cú cùng nhóm trong buổi; đường của cú đang xem luôn đậm và có màu.
- Mọi đường chồng nhau ở **lúc giật**, vẽ bằng vạch đứng nét đứt. Gọi là “lúc giật, thường là lúc bóng chạm vợt”, không gọi là lúc chạm bóng. Không so cú nào giật mạnh hơn.
- Dưới hình luôn có một câu nói so với ai, bao nhiêu cú. Cú lẻ, cú không thấy giật, cú thiếu dữ liệu: không vẽ đường khác và nói vì sao. Nhóm chưa tách rõ, dưới 60 cú: vẫn so, nói là còn có thể đổi.
- Số đo lúc đang xem video nằm một dòng dưới hình, không đè lên hình; số đổi mà không xê dịch.
- Màn chờ số giữ sẵn đúng chỗ của hình, số, nút: đường chấm mờ, dấu –, nút xoay. Không số giả; số tới thì không gì xê dịch.
- Tiêu đề trước, câu giải thích ở dưới nó.
- Ô nhập nào cũng có chữ gợi ý bên trong: ví dụ, hoặc “Nhập …” với mật khẩu. Tên ô và điều kiện (từ mấy ký tự, đơn vị) nằm ngoài ô, để lúc gõ vẫn thấy.
- Độ dài dưới mười phút ghi cả giây (`Format.exactDuration`).
- Chữ: chín cỡ của hệ thống, đậm 500, 600, 700. Chữ phụ không mờ hơn `Palette.faint`.
- “Chấm” là ghi vào, ngoài, lưới. “Ghi” chỉ dùng cho việc Watch, iPhone đang thu.
- Không nói nguyên nhân khi chỉ thấy hai điều đi cùng nhau. Chưa đủ cú thì không hiện số ước lượng.
- Nền tối và chữ rất to phải dùng được ở mọi màn; iPhone nhỏ nhất là 375 × 667.

## Component

Cùng một loại giao diện thì dùng cùng một component. Nằm ở `app/Shared/Design/`, `app/Phone/Design/`; mảnh chỉ màn quay dùng ở `Capture/FieldParts.swift`. Chỉ iPhone dùng thì đặt ở `Phone/Design/`.

| Cần vẽ | Dùng |
|---|---|
| Trang chính: đỉnh xanh đậm, dưới là trang xám | `HeroPage`, `PagePart` |
| Màn tối toàn chữ và nút: tạm dừng, xong, lỗi camera | `WordsAndButtons`, `nightPage()` |
| Bảng kéo lên | `SheetPage`; chỉ có lời giải thích thì `TextSheet` |
| Trang con chỉ đọc hay điền | `plainPage()` |
| Nút chính nổi ở cuối trang | `mainAction` |
| Chữ to nhất trang | `bigTitle()` |
| Tên và dòng nhỏ dưới tên | trong hàng của `CardFrame`: `RowWords`; chỗ khác: `TwoLines` |
| Chữ phụ nhỏ | `smallPrint()` |
| Nhóm hàng | `CardFrame`; nút của hàng thì `.buttonStyle(.row)` |
| Hàng có dấu: mở trang, cho biết giá trị | `RowLabel`; nội dung riêng thì `SignRow` |
| Hàng chọn một giá trị từ menu; hàng mở lời giải thích | `ChoiceRow`; `TextRow` |
| Hàng không có dấu | `OpenRow`, `groupRow()`; mũi tên là `RowArrow` |
| Buổi có Watch, có video không | `DataTags`, `DataPart` |
| Chữ mở menu | `MenuArrow` |
| Hàng chọn để xem clip phía trên | `PickRow` |
| Hàng vuốt sang trái thì hiện một nút; vuốt hết cỡ không tự làm, nút vẫn hỏi lại | `SwipeRow` |
| Chọn một trong vài câu trả lời ngắn | `Choice`; ngoài sân hay trên nền tối thì `SegmentBar` |
| Một cài đặt trên thẻ: tên, vài lựa chọn, câu giải thích | `OptionRow` |
| Công tắc bật, tắt | `switchLook()` |
| Nút tròn trên nền tối | `RoundIcon`; trên thanh tiêu đề (`.toolbar`) thì `BarIcon`, vì từ iOS 26 thanh ấy tự vẽ nền kính |
| Ô nhập có tên ở trên | `FieldFrame` |
| Kết quả một cú ở cuối hàng | `OutcomeTag` |
| Độ to của tiếng so với mức tối thiểu | `SoundMeter` |
| Nút bắt đầu, dừng ghi | `RecordLabel` |
| Nút đang chờ | `BusyLabel` |
| Thanh cho biết được bao nhiêu phần | `ShareBar`, cả hai máy |
| Ô trên nền tối | `nightTile()` |
| Chú thích của hình | `LegendRow`, `LegendEntry` |
| Video, ảnh chụp, hình camera | `roundedPicture()` |
| Watch: hộp tự có nền, đứng trong danh sách | `bareRow()` |
| Watch: dòng nhỏ trên mặt tròn | `DialNote` |
| Watch: thẻ nói mọi buổi đã sang iPhone tới đâu | `TransferCard`; nút dưới nó là `cardRow(fill:)` nền sáng hơn |
| Nhãn trên màn quay | `FieldPill`; số hình đang lưu thì `RateNote` |
| Sân nhìn từ trên | `CourtSurface`; kéo chỗ đặt máy thì `PhoneOnCourt` |
