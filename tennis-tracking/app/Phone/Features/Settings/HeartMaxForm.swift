import Foundation
import TennisCore

/// What is typed about the highest heart rate, and what the app makes of it. Only a number that can be true is kept.
struct HeartMaxForm: Equatable {
    var own: String
    /// From the player's other numbers.
    let birthYear: Int?
    let year: Int

    var knownOwn: Int? { Int(own).flatMap { SessionHealth.hrMaxRange.contains($0) ? $0 : nil } }
    var highest: Int? { SessionHealth.hrMax(own: knownOwn, birthYear: birthYear, year: year) }

    /// Silent while a number is still being typed.
    var problem: String? {
        guard own.count >= 3, knownOwn == nil else { return nil }
        return "Nhịp tim tối đa phải từ \(SessionHealth.hrMaxRange.lowerBound) đến \(SessionHealth.hrMaxRange.upperBound)."
    }

    var status: String {
        highest.map { "Đang dùng \($0) nhịp mỗi phút." } ?? "Chưa có số nào, nên app chưa chia vùng nhịp tim."
    }

    static let note = "Để chia vùng nhịp tim. Chưa gõ số của bạn thì app lấy 220 trừ số tuổi, chỉ là ước tính chung. Khi bạn đồng ý gửi số liệu, số đang dùng ở trên được gửi lên web; năm sinh thì không."
}
