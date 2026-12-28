import TennisCore

/// The system describes its errors in codes and in English. Those go to the log; the player reads what to do.
enum ErrorText {
    static func advice(_ error: Error?) -> String {
        if let error, isDiskFull(error) { return "Bộ nhớ của máy đã đầy. Xoá bớt buổi cũ hoặc app khác rồi thử lại." }
        return "Hãy thử lại. Nếu vẫn lỗi thì khởi động lại máy."
    }
}
