import TennisCore

/// Everything the screens say differently of a session that is only a copy of the web. It cannot be changed on this phone, so no sentence here asks for that.
enum CopyWords {
    static let title = "Bản xem từ web"

    static func notice(isFilmOnly: Bool) -> String {
        isFilmOnly ? "Có giờ và độ dài từng đoạn có bóng. Video không nằm trên web, nên ở máy này không xem lại được."
            : "Có đủ số liệu từng cú. Video và bản ghi gốc không nằm trên web, nên ở máy này không sửa được. Muốn sửa loại cú hay kết quả, mở Tennis Dashboard trên máy tính."
    }

    /// Before it is taken off this phone.
    static let removal = "Buổi vẫn còn trên web, hiện lại được ở trang Tài khoản. Nếu xoá cả trên Tennis Dashboard mà không máy nào còn bản ghi gốc thì mất hẳn."

    static let noDrill = "Buổi này không có tên bài tập nên không so với buổi khác được."
    static let unnamedStroke = "Cú này chưa rõ loại nên không so với cú khác được."

    static func unscored(_ kind: StrokeKind) -> String {
        "Chưa chấm đủ \(Format.percent(TennisConfig.adviceScored)) số cú \(kind.title.lowercased()) có hình nên app chưa nói chỗ nào hỏng bao nhiêu."
    }

    static let kindNotes = [
        StrokeKind.note, "“Chưa rõ” là cú app chưa đủ chắc. Chọn loại cho cú ấy trên Tennis Dashboard.",
        "Thuận tay và trái tay bị đổi chỗ cho nhau? Sửa tay cầm vợt trên iPhone đã ghi buổi này.",
    ]
}
