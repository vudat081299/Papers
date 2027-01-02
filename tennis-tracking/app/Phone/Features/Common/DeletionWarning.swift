import Foundation
import TennisCore

/// What the player reads before a session, or only its film, is deleted.
enum DeletionWarning {
    static func session(isFilmOnly: Bool, hasMotion: Bool, isOnWeb: Bool) -> String {
        var sentences = ["Không lấy lại được."]
        if isOnWeb { sentences.append("Buổi này cũng mất trên web; iPhone khác còn giữ nó thì không tự gửi lại.") }
        if hasMotion {
            sentences.append("Bản trong Watch, nếu còn, phải xoá trên Watch.")
        } else if !isFilmOnly {
            sentences.append("Watch chưa gửi xong dữ liệu của buổi này; phần còn trong Watch phải xoá trên Watch.")
        }
        return sentences.joined(separator: " ")
    }

    /// The server has it under the account that is signed in, so deleting it here deletes it there too.
    static func isOnWeb(_ id: String, _ ledger: CloudLedger) -> Bool {
        guard let sent = ledger.sessions[id] else { return false }
        return sent.hash != nil && sent.isRemoved != true && sent.owner == ledger.account?.userID
    }

    /// `open`: strokes without a result that only the film can answer.
    static func video(_ state: AnalysisState?, isFilmOnly: Bool, open: Int) -> String {
        var sentences = ["Cú đánh, chỗ đứng và kết quả vẫn còn, vẫn được tính trong mục Trả lời."]
        if isFilmOnly {
            sentences = ["App vẫn nhớ lúc nào có bóng."]
        } else if state != .done {
            sentences = ["Cú đánh và kết quả vẫn còn. Phần app chưa làm xong, như khớp giờ và chỗ đứng, thì không làm được nữa."]
        }
        sentences.append("Bạn không xem lại hình được nữa.")
        if open > 0 { sentences.append("Còn \(open) cú chưa chấm, xoá rồi thì không xem lại để chấm được.") }
        return sentences.joined(separator: " ")
    }
}
