/// How to judge a stroke. The same words wherever results are given.
enum OutcomeRules {
    static let title = "Cách chấm"
    static let short = "chạm vạch là vào"

    static let onlyMisses = "Vào thì để yên, hỏng mới bấm."
    static let everyTap = "Máy đứng trước mặt bạn nên không thấy bóng rơi, nên bấm cho từng cú."

    static let paragraphs = [
        "Vào là bóng qua lưới và nảy trong sân đơn; chạm vạch là vào. Đánh đôi cũng tính theo sân đơn, để buổi nào cũng so được với nhau.",
        "Lưới là bóng vướng lưới. Ngoài là bóng nảy ngoài sân đơn.",
        "Bóng ở vạch xa rất nhỏ: chụm hai ngón, chạm hai lần hoặc bấm nút phóng to, bấm ¼× để xem chậm, bấm nút khung hình để đi từng hình, kéo ngang hình để tua.",
        "Với cú thuận, trái, vô-lê, bạn chỉ cần bấm cú hỏng. Xem hết thì app hỏi các cú còn lại có vào cả không; bạn xác nhận thì app mới ghi.",
        "Máy đứng trước mặt bạn (cạnh lưới, bên hông), hoặc khi bật VoiceOver, thì bấm cho từng cú.",
        "Cú nào nhìn không rõ thì bấm Không rõ, đừng để yên: để yên là bạn sẽ nói cú ấy vào.",
    ]
}
